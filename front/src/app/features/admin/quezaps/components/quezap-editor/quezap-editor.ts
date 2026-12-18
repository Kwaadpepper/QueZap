import {
  ChangeDetectionStrategy, Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { Router } from '@angular/router'

import { ConfirmationService, MenuItem, MessageService } from '@openng/optimus-ui/api'
import { ButtonModule } from '@openng/optimus-ui/button'
import { ConfirmDialogModule } from '@openng/optimus-ui/confirmdialog'
import { DialogModule } from '@openng/optimus-ui/dialog'
import { FileSelectEvent, FileUploadModule } from '@openng/optimus-ui/fileupload'
import { MenuModule } from '@openng/optimus-ui/menu'
import { TextareaModule } from '@openng/optimus-ui/textarea'
import { ToggleSwitchModule } from '@openng/optimus-ui/toggleswitch'

import { ValidationError } from '@quezap/core/errors'
import { PictureUploadService } from '@quezap/core/services/picture-upload/picture-upload'
import { isSuccess } from '@quezap/core/types'
import { QuestionType, QuestionTypeFrom, QuezapId, QuezapWithQuestionsAndAnswers } from '@quezap/domain/models'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { SESSION_SERVICE } from '../../../sessions/services/session'
import { QuezapEditorStore } from '../../stores'

import { QuestionEditor, QuestionListView, TitleEditor } from './parts'

export type QuezapEditorInput
  = (QuezapWithQuestionsAndAnswers
    | (Omit<QuezapWithQuestionsAndAnswers, 'id'> & { id?: QuezapId })) & {
      isPublic?: boolean
    }

@Component({
  selector: 'quizz-quezap-editor',
  imports: [
    FormsModule,
    QuestionListView,
    QuestionEditor,
    TitleEditor,
    ButtonModule,
    ConfirmDialogModule,
    DialogModule,
    FileUploadModule,
    MenuModule,
    TextareaModule,
    ToggleSwitchModule,
    IconFacade,
    UiIcon,
  ],
  providers: [
    ConfirmationService,
    QuezapEditorStore,
  ],
  host: { '(document:keydown)': 'onDocumentKeydown($event)' },
  templateUrl: './quezap-editor.html',
  styles: ':host { display: block; min-height: 100%; width: 100%; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuezapEditor {
  private readonly editorStore = inject(QuezapEditorStore)
  private readonly confirmation = inject(ConfirmationService)
  private readonly message = inject(MessageService)
  private readonly router = inject(Router)
  private readonly sessionService = inject(SESSION_SERVICE)
  private readonly pictureUploadService = inject(PictureUploadService)
  private readonly destroyRef = inject(DestroyRef)

  readonly quezap = input<QuezapEditorInput>()
  private readonly _quezap = signal<QuezapEditorInput>({
    title: '',
    description: '',
    isPublic: true,
    questionWithAnswersAndResponses: [
      // * Editor requires minimum 1 question
      this.getInitialQuestion(),
    ],
  })

  readonly closeEvent = output<void>()

  protected readonly savedQuezapId = computed(() => this.editorStore.quezap().id)
  protected readonly description = computed(() => this.editorStore.quezap().description)
  protected readonly isPublic = computed(() => this.editorStore.quezap().isPublic ?? true)
  protected readonly backgroundPicture = computed(() => this.editorStore.quezap().backgroundPicture)
  protected readonly isUploadingBackground = signal(false)
  protected readonly detailsDialogVisible = signal(false)
  protected readonly persisting = computed(() => this.editorStore.persisting())
  protected readonly isDirty = computed(() => this.editorStore.isDirty())
  protected readonly hasInvalidAnswers = computed(() => this.editorStore.hasInvalidAnswers())
  protected readonly incompleteQuestionIndices = computed(
    () => this.editorStore.incompleteQuestionIndices(),
  )

  protected readonly incompleteQuestionsLabel = computed(() => {
    const count = this.incompleteQuestionIndices().length
    return count === 1
      ? '1 question à compléter'
      : `${count} questions à compléter`
  })

  protected readonly saveButtonTitle = computed(() => {
    if (this.hasInvalidAnswers()) {
      return 'Chaque question doit comporter au moins une bonne réponse'
    }
    if (this.isDirty()) {
      return 'Enregistrer les modifications (Ctrl+S)'
    }
    return 'Toutes les modifications sont enregistrées (Ctrl+S)'
  })

  protected readonly launchingSession = signal(false)
  protected readonly mobileMenuItems = computed<MenuItem[]>(() => {
    const items: MenuItem[] = [
      {
        label: 'Détails du quiz',
        icon: 'pi pi-sliders-h',
        command: () => this.openDetailsDialog(),
      },
      {
        label: this.isPublic()
          ? 'Visibilité : Public (passer en privé)'
          : 'Visibilité : Privé (passer en public)',
        icon: this.isPublic() ? 'pi pi-globe' : 'pi pi-lock',
        command: () => this.onToggleVisibility(),
      },
    ]

    if (this.savedQuezapId()) {
      items.push({
        label: this.launchingSession() ? 'Lancement en cours…' : 'Lancer en direct',
        icon: this.launchingSession() ? 'pi pi-spin pi-spinner' : 'pi pi-play',
        disabled: this.persisting() || this.hasInvalidAnswers() || this.launchingSession(),
        command: () => this.onLaunchSession(),
      })
    }

    return items
  })

  constructor() {
    this.editorStore.setQuezap(this._quezap())

    effect(() => {
      const newInput = this.quezap()

      if (newInput !== undefined) {
        const inputQuestions = newInput.questionWithAnswersAndResponses
        this._quezap.set({
          ...newInput,
          questionWithAnswersAndResponses:
            inputQuestions.length
              ? inputQuestions
              : [this.getInitialQuestion()],
        })
      }
    }, { debugName: 'Input changed' })

    effect(() => {
      const quezap = this._quezap()
      this.editorStore.setQuezap(quezap)
    }, { debugName: 'Internal Quezap changed' })
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') {
      return
    }
    event.preventDefault()
    if (this.persisting() || this.hasInvalidAnswers()) {
      return
    }
    this.onSaveQuezap()
  }

  protected openDetailsDialog(): void {
    this.detailsDialogVisible.set(true)
  }

  protected onDescriptionChange(description: string): void {
    this.editorStore.updateDescription(description)
  }

  protected onVisibilityChange(isPublic: boolean): void {
    this.editorStore.updateVisibility(isPublic)
  }

  protected jumpToFirstIncompleteQuestion(): void {
    const firstIncompleteIdx = this.incompleteQuestionIndices()[0]
    if (firstIncompleteIdx === undefined) {
      return
    }
    this.editorStore.setSelectionQuestionIdx(firstIncompleteIdx)
  }

  protected onToggleVisibility() {
    this.editorStore.updateVisibility(!this.isPublic())
  }

  protected onBackgroundUpload(event: FileSelectEvent) {
    const file = event.files[0]
    if (!file) {
      return
    }

    this.isUploadingBackground.set(true)
    this.pictureUploadService.upload(file, 'BACKGROUND').pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (output) => {
        this.isUploadingBackground.set(false)
        if (isSuccess(output)) {
          this.editorStore.updateBackgroundPicture(output.result.pictureUrl)
        }
        else {
          this.message.add({
            severity: 'error',
            summary: 'Erreur d’upload',
            detail: output.error.message || 'Impossible de téléverser l\'image de fond du quiz',
          })
        }
      },
      error: () => {
        this.isUploadingBackground.set(false)
        this.message.add({
          severity: 'error',
          summary: 'Erreur d’upload',
          detail: 'Une erreur inattendue est survenue lors du téléversement du fond',
        })
      },
    })
  }

  protected removeBackgroundPicture() {
    this.editorStore.updateBackgroundPicture(undefined)
  }

  protected onSaveQuezap() {
    this.ensureValidQuestionPoints()
    this.editorStore.persist()
      .then(() => this.message.add({
        summary: 'Enregistré !',
        severity: 'success',
      }))
      .catch((err) => {
        if (err instanceof ValidationError) {
          this.message.add({
            summary: 'Validation',
            detail: err.message || 'Vous devez corriger votre questionnaire avant qu\'il soit sauvegardé',
            severity: 'warn',
          })
          return
        }

        this.message.add({
          summary: 'Erreur',
          detail: err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement du questionnaire',
          severity: 'error',
        })
      })
  }

  protected onLaunchSession(): void {
    const q = this.editorStore.quezap()
    const id = q.id
    if (!id) return

    const launch = (quezapId: string) => {
      this.launchingSession.set(true)
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      const name = `${q.title || 'Session'} - ${timeStr}`
      this.sessionService.createSession(quezapId, name).pipe(
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: (output) => {
          this.launchingSession.set(false)
          if (output.kind === 'success') {
            this.message.add({
              summary: 'Session lancée !',
              detail: `Code PIN : ${output.result.code ?? ''}`,
              severity: 'success',
            })
            const url = this.router.serializeUrl(
              this.router.createUrlTree(['/admin/sessions', output.result.id, 'present']),
            )
            const win = window.open(url, '_blank')
            if (!win) {
              this.router.navigate(['/admin/sessions', output.result.id, 'present'])
            }
          }
          else {
            this.message.add({
              summary: 'Erreur',
              detail: 'Impossible de créer la session',
              severity: 'error',
            })
          }
        },
        error: () => {
          this.launchingSession.set(false)
          this.message.add({
            summary: 'Erreur',
            detail: 'Impossible de créer la session',
            severity: 'error',
          })
        },
      })
    }

    if (this.isDirty()) {
      this.ensureValidQuestionPoints()
      this.editorStore.persist()
        .then(saved => launch(saved.id))
        .catch((err) => {
          if (err instanceof ValidationError) {
            this.message.add({
              summary: 'Validation',
              detail: err.message || 'Vous devez corriger votre questionnaire avant de lancer la session',
              severity: 'warn',
            })
            return
          }

          this.message.add({
            summary: 'Erreur',
            detail: err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement avant le lancement',
            severity: 'error',
          })
        })
    }
    else {
      launch(id)
    }
  }

  protected onCloseEditor() {
    if (this.isDirty()) {
      this.confirmation.confirm({
        message: 'Voulez-vous quitter sans enregistrer les modifications ?',
        header: 'Confirmation',
        acceptButtonStyleClass: 'p-button-danger p-button-text',
        acceptLabel: 'Oui',
        rejectLabel: 'Non',
        accept: () => {
          this.closeEvent.emit()
        },
      })
      return
    }

    this.closeEvent.emit()
  }

  private ensureValidQuestionPoints(): void {
    const validPoints = [1000, 2000, 3000]
    this.editorStore.questions().forEach((q, idx) => {
      const currentPoints = q.answers[0]?.points
      const hasValidPoints = currentPoints !== undefined && validPoints.includes(currentPoints)
      if (!hasValidPoints) {
        this.editorStore.updateQuestionAtIdx(idx, {
          ...q,
          answers: q.answers.map(a => ({ ...a, points: 1000 })),
        })
      }
    })
  }

  private getInitialQuestion() {
    const question = QuestionTypeFrom(QuestionType.Quizz).getNewWithAnswers()
    return {
      ...question,
      answers: question.answers.map(a => ({ ...a, points: 1000 })),
    }
  }
}
