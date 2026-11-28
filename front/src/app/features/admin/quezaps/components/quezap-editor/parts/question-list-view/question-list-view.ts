import {
  ChangeDetectionStrategy, Component,
  computed,
  effect,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core'

import { ConfirmationService } from '@openng/optimus-ui/api'
import { BadgeModule } from '@openng/optimus-ui/badge'
import { ButtonModule } from '@openng/optimus-ui/button'
import { ConfirmPopupModule } from '@openng/optimus-ui/confirmpopup'
import { FocusTrapModule } from '@openng/optimus-ui/focustrap'

import { scrollToElementInContainer } from '@quezap/core/tools/scroll-to'
import { QuestionTypeFrom, QuestionWithAnswersAndResponses } from '@quezap/domain/models'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'

import { QuezapEditorStore } from '../../../../stores'

import { QuestionActionBar, QuestionPreviewButton } from './parts'

export type QuestionListViewInput = Omit<QuestionWithAnswersAndResponses, 'id'>[]

@Component({
  selector: 'quizz-question-list-view',
  imports: [
    ButtonModule,
    ConfirmPopupModule,
    FocusTrapModule,
    BadgeModule,
    IconFacade,
    QuestionPreviewButton,
    QuestionActionBar,
  ],
  providers: [
    ConfirmationService,
  ],
  templateUrl: './question-list-view.html',
  styleUrl: './question-list-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionListView {
  private readonly editorStore = inject(QuezapEditorStore)

  readonly questions = computed<QuestionListViewInput>(() =>
    this.editorStore.quezap().questionWithAnswersAndResponses,
  )

  readonly selectedIdx = computed(() =>
    this.editorStore.selectionQuestionIdx(),
  )

  protected readonly QuestionTypeFrom = QuestionTypeFrom

  protected readonly questionContainer = viewChild.required<ElementRef<HTMLDivElement>>('questionContainer')

  constructor() {
    effect(() => {
      const selectedIdx = this.selectedIdx()
      this.scrollToQuestion(selectedIdx)
    }, { debugName: 'Scroll to selected question' })
  }

  protected onSelectQuestion(index: number) {
    this.selectQuestion(index)
  }

  protected onAddQuestion() {
    this.editorStore.addNewQuestion()
    const idx = this.editorStore.selectionQuestionIdx()
    const added = this.editorStore.selectedQuestion()
    if (added && !added.answers.some(a => [1000, 2000, 3000].includes(a.points))) {
      this.editorStore.updateQuestionAtIdx(idx, {
        ...added,
        answers: added.answers.map(a => ({ ...a, points: 1000 })),
      })
    }
  }

  protected onKeyDown(event: KeyboardEvent) {
    const index = this.selectedIdx()
    if (event.key === 'ArrowDown' || event.key === 'Down') {
      event.preventDefault()
      const nextIndex = Math.min(this.questions().length - 1, index + 1)

      this.selectQuestion(nextIndex)
    }
    if (event.key === 'ArrowUp' || event.key === 'Up') {
      event.preventDefault()
      const prevIndex = Math.max(0, index - 1)

      this.selectQuestion(prevIndex)
    }
  }

  private selectQuestion(index: number) {
    this.editorStore.setSelectionQuestionIdx(index)
  }

  private scrollToQuestion(index: number) {
    setTimeout(() => {
      const container = this.questionContainer().nativeElement
      const selectedQuestionElement = container.children.item(index) as HTMLElement | null

      if (!selectedQuestionElement) {
        return
      }

      const scrollPadding = 80

      scrollToElementInContainer(
        container,
        selectedQuestionElement,
        scrollPadding,
      )
    }, 0)
  }
}
