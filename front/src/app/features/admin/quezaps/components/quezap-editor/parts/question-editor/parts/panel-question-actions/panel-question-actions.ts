import { Component, computed, inject } from '@angular/core'

import { ConfirmationService } from '@openng/optimus-ui/api'
import { ButtonModule } from '@openng/optimus-ui/button'

import { QuezapEditorStore } from '../../../../../../stores'
import { QuestionEditorInput } from '../../question-editor'

@Component({
  selector: 'quizz-panel-question-actions',
  templateUrl: './panel-question-actions.html',
  imports: [
    ButtonModule,
  ],
})
export class PanelQuestionActions {
  private readonly confirmationService = inject(ConfirmationService)
  private readonly editorStore = inject(QuezapEditorStore)

  protected readonly question = computed<QuestionEditorInput>(() =>
    this.editorStore.selectedQuestion(),
  )

  protected readonly selectedIdx = computed(() =>
    this.editorStore.selectionQuestionIdx(),
  )

  protected readonly questionsCount = computed(() =>
    this.editorStore.questions().length,
  )

  protected onMoveUp() {
    this.editorStore.moveQuestionUp(this.selectedIdx())
  }

  protected onMoveDown() {
    this.editorStore.moveQuestionDown(this.selectedIdx())
  }

  protected onDuplicateQuestion() {
    this.editorStore.duplicateQuestionAtIdx(this.selectedIdx())
  }

  protected onDeleteQuestion($event: Event) {
    this.confirmationService.confirm({
      target: $event.currentTarget ?? undefined,
      modal: true,
      header: 'Confirmer la suppression',
      message: 'Êtes-vous sûr de vouloir supprimer cette question ?',
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      blockScroll: true,
      rejectButtonProps: {
        severity: 'primary',
        outlined: true,
      },
      acceptButtonProps: { severity: 'danger' },
      accept: () => {
        this.editorStore.deleteQuestionAtIdx(
          this.editorStore.selectionQuestionIdx(),
        )
      },
    })
  }
}
