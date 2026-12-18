import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

@Component({
  selector: 'quizz-question-alert',
  imports: [UiIcon],
  templateUrl: './question-alert.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuestionAlert {
  readonly #minSecondsWarning = 15
  readonly timeLeft = input.required<number>()
  readonly isRevealing = input<boolean>(false)

  protected readonly timesUp = computed<boolean>(() => {
    if (this.isRevealing()) return false
    const timeLeft = this.timeLeft()
    return timeLeft !== undefined && timeLeft <= 0
  })

  protected readonly showTimerWarning = computed<boolean>(() => {
    if (this.isRevealing()) return false
    return this.timeLeft() <= this.#minSecondsWarning
      && this.timeLeft() > 0
  })
}
