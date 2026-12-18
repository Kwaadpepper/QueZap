import { ChangeDetectionStrategy, Component, inject } from '@angular/core'

import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { JoinForm } from '../../components/join-form/join-form'
import { ActiveSessionPersistence } from '../../services/active-session-persistence/active-session-persistence'

@Component({
  selector: 'quizz-expired',
  imports: [JoinForm, UiIcon],
  templateUrl: './expired.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Expired {
  private readonly persistence = inject(ActiveSessionPersistence)

  constructor() {
    this.persistence.clearKeepingNickname()
  }
}
