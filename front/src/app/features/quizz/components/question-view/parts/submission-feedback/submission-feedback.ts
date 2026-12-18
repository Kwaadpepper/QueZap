import { ChangeDetectionStrategy, Component, input } from '@angular/core'

import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

@Component({
  selector: 'quizz-submission-feedback',
  imports: [UiIcon],
  templateUrl: './submission-feedback.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubmissionFeedback {
  readonly error = input<string | null>(null)
  readonly isSubmitting = input<boolean>(false)
  readonly hasSubmitted = input<boolean>(false)
  readonly submittedMessage = input<string>('Choix enregistré !')
  readonly hintMessage = input<string>('Modifiable tant que le chrono tourne')
}
