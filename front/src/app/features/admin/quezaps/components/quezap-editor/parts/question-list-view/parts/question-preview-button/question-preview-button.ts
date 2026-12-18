import { NgClass } from '@angular/common'
import {
  Component, computed,
  inject, input,
  output,
} from '@angular/core'

import { BadgeModule } from '@openng/optimus-ui/badge'
import { TagModule } from '@openng/optimus-ui/tag'

import { QuestionType, QuestionTypeFrom, QuestionWithAnswersAndResponses } from '@quezap/domain/models'
import { MinutesPipe } from '@quezap/shared/pipes/minutes'

import { isQuestionAnswersValid, QuezapEditorStore } from '../../../../../../stores'

type QuestionPreviewButtonInput = Omit<QuestionWithAnswersAndResponses, 'id'>

@Component({
  selector: 'quizz-question-preview-button',
  imports: [
    NgClass,
    BadgeModule,
    TagModule,
    MinutesPipe,
  ],
  templateUrl: './question-preview-button.html',
  styleUrl: './question-preview-button.css',
})
export class QuestionPreviewButton {
  private readonly editorStore = inject(QuezapEditorStore)
  readonly question = input.required<QuestionPreviewButtonInput>()
  readonly index = input.required<number>()
  readonly selected = output()

  protected readonly _selected = computed(() => this.editorStore.selectionQuestionIdx() === this.index())
  protected readonly type = computed(() => QuestionTypeFrom(this.question().type).toString())
  protected readonly answers = computed(() => {
    switch (this.question().type) {
      case QuestionType.Binary:
        return this.question().answers.slice(0, 2)
      case QuestionType.Boolean:
        return this.question().answers.slice(0, 2).map((a, idx) => ({
          ...a,
          value: idx === 0 ? 'Vrai' : 'Faux',
        }))
      case QuestionType.Quizz:
      default:
        return this.question().answers
    }
  })

  protected readonly hasStatement = computed(() => Boolean(this.question().value?.trim()))
  protected readonly hasValidAnswers = computed(() => isQuestionAnswersValid(this.question()))
  protected readonly isComplete = computed(() => this.hasStatement() && this.hasValidAnswers())

  protected readonly incompleteReason = computed(() => {
    const missingStatement = !this.hasStatement()
    const missingAnswers = !this.hasValidAnswers()
    if (missingStatement && missingAnswers) {
      return 'Énoncé vide et aucune bonne réponse valide'
    }
    if (missingStatement) {
      return 'Énoncé de la question vide'
    }
    if (missingAnswers) {
      return 'Aucune bonne réponse valide configurée'
    }
    return 'Question complète'
  })

  protected onSelectQuestion() {
    this.selected.emit()
  }
}
