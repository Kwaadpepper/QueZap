import { NgClass } from '@angular/common'
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'

import { MessageService } from '@openng/optimus-ui/api'
import { DividerModule } from '@openng/optimus-ui/divider'
import { FileSelectEvent, FileUploadModule } from '@openng/optimus-ui/fileupload'
import { Select } from '@openng/optimus-ui/select'

import { PictureUploadService } from '@quezap/core/services/picture-upload/picture-upload'
import { isSuccess } from '@quezap/core/types'
import { QuestionTypeFrom, QuestionWithAnswers, QuestionWithAnswersAndResponses, Theme } from '@quezap/domain/models'
import { THEME_SERVICE } from '@quezap/features/admin/themes/services/theme'
import { MinutesPipe } from '@quezap/shared/pipes/minutes'

import { QuezapEditorStore } from '../../../../stores'

import {
  AnswerEditor, LimitSelector,
  PanelQuestionActions,
  PhraseEditor, PointsSelector, QuestionTimer, TypeSelector,
} from './parts'

export type QuestionEditorInput = Omit<QuestionWithAnswers, 'id'>

@Component({
  selector: 'quizz-question-editor',
  imports: [
    NgClass,
    FormsModule,
    TypeSelector,
    LimitSelector,
    PointsSelector,
    DividerModule,
    PhraseEditor,
    QuestionTimer,
    AnswerEditor,
    PanelQuestionActions,
    FileUploadModule,
    Select,
  ],
  templateUrl: './question-editor.html',
  styleUrl: './question-editor.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionEditor implements OnInit {
  private readonly editorStore = inject(QuezapEditorStore)
  private readonly pictureUploadService = inject(PictureUploadService)
  private readonly messageService = inject(MessageService, { optional: true })
  private readonly themeService = inject(THEME_SERVICE, { optional: true })
  private readonly destroyRef = inject(DestroyRef)

  protected readonly question = computed(() =>
    this.editorStore.selectedQuestion() as QuestionWithAnswersAndResponses & { themeId?: string },
  )

  protected readonly quezapBackgroundPicture = computed(
    () => this.editorStore.quezap().backgroundPicture,
  )

  protected readonly effectiveBackgroundPicture = computed(
    () => this.question().backgroundPicture || this.quezapBackgroundPicture(),
  )

  protected readonly effectiveBackgroundImageStyle = computed<string | null>(() => {
    const url = this.effectiveBackgroundPicture()
    return url ? `url("${url.replaceAll('"', '%22')}")` : null
  })

  protected readonly isUploading = signal(false)
  protected readonly isUploadingSecondary = signal(false)
  protected readonly isUploadingBackground = signal(false)
  protected readonly themes = signal<Theme[]>([])
  protected readonly mobileSettingsOpen = signal(false)

  protected readonly mobileSettingsSummary = computed(() => {
    const q = this.question()
    const typeLabel = QuestionTypeFrom(q.type).toString()
    const seconds = q.limit?.seconds
    const timerLabel = seconds ? MinutesPipe.secondsToLabel(seconds) : '∞'
    const rawPoints = q.answers[0]?.points ?? 1000
    const points = [1000, 2000, 3000].includes(rawPoints) ? rawPoints : 1000
    return `${typeLabel} · ${timerLabel} · ${points} pts`
  })

  protected toggleMobileSettings(): void {
    this.mobileSettingsOpen.update(v => !v)
  }

  ngOnInit(): void {
    if (!this.themeService) {
      return
    }
    this.themeService.getThemePage({ page: 1, pageSize: 50 }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((output) => {
      if (isSuccess(output)) {
        this.themes.set(output.result.data)
      }
    })
  }

  protected onThemeChange(themeId: string | null): void {
    const q = this.question()
    this.editorStore.updateQuestionAtIdx(this.editorStore.selectionQuestionIdx(), {
      ...q,
      themeId: themeId ?? undefined,
    } as QuestionWithAnswersAndResponses & { themeId?: string })
  }

  protected onUpload(event: FileSelectEvent) {
    const file = event.files[0]
    if (!file) {
      return
    }

    this.isUploading.set(true)
    this.pictureUploadService.upload(file, 'QUESTION').pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (output) => {
        this.isUploading.set(false)
        if (isSuccess(output)) {
          const q = this.question()
          this.editorStore.updateQuestionAtIdx(this.editorStore.selectionQuestionIdx(), {
            ...q,
            picture: output.result.pictureUrl,
          })
        }
        else {
          this.messageService?.add({
            severity: 'error',
            summary: 'Erreur d’upload',
            detail: output.error.message || 'Impossible de téléverser l’image',
          })
        }
      },
      error: () => {
        this.isUploading.set(false)
        this.messageService?.add({
          severity: 'error',
          summary: 'Erreur d’upload',
          detail: 'Une erreur inattendue est survenue lors du téléversement',
        })
      },
    })
  }

  protected removePicture() {
    this.editorStore.removeQuestionPicture(this.editorStore.selectionQuestionIdx(), 1)
  }

  protected onSecondaryUpload(event: FileSelectEvent) {
    const file = event.files[0]
    const currentQuestion = this.question()
    if (!file || (currentQuestion.picture && currentQuestion.secondaryPicture)) {
      return
    }

    this.isUploadingSecondary.set(true)
    this.pictureUploadService.upload(file, 'QUESTION').pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (output) => {
        this.isUploadingSecondary.set(false)
        if (isSuccess(output)) {
          const q = this.question()
          const targetIdx = this.editorStore.selectionQuestionIdx()
          if (!q.picture) {
            this.editorStore.updateQuestionAtIdx(targetIdx, {
              ...q,
              picture: output.result.pictureUrl,
            })
          }
          else {
            this.editorStore.updateQuestionAtIdx(targetIdx, {
              ...q,
              secondaryPicture: output.result.pictureUrl,
            })
          }
        }
        else {
          this.messageService?.add({
            severity: 'error',
            summary: 'Erreur d’upload',
            detail: output.error.message || 'Impossible de téléverser la seconde image',
          })
        }
      },
      error: () => {
        this.isUploadingSecondary.set(false)
        this.messageService?.add({
          severity: 'error',
          summary: 'Erreur d’upload',
          detail: 'Une erreur inattendue est survenue lors du téléversement',
        })
      },
    })
  }

  protected removeSecondaryPicture() {
    this.editorStore.removeQuestionPicture(this.editorStore.selectionQuestionIdx(), 2)
  }

  protected swapPictures() {
    this.editorStore.swapQuestionPictures(this.editorStore.selectionQuestionIdx())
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
          const q = this.question()
          this.editorStore.updateQuestionAtIdx(this.editorStore.selectionQuestionIdx(), {
            ...q,
            backgroundPicture: output.result.pictureUrl,
          })
        }
        else {
          this.messageService?.add({
            severity: 'error',
            summary: 'Erreur d’upload',
            detail: output.error.message || 'Impossible de téléverser le fond de la question',
          })
        }
      },
      error: () => {
        this.isUploadingBackground.set(false)
        this.messageService?.add({
          severity: 'error',
          summary: 'Erreur d’upload',
          detail: 'Une erreur inattendue est survenue lors du téléversement du fond',
        })
      },
    })
  }

  protected removeBackgroundPicture() {
    const q = this.question()
    this.editorStore.updateQuestionAtIdx(this.editorStore.selectionQuestionIdx(), {
      ...q,
      backgroundPicture: undefined,
    })
  }
}
