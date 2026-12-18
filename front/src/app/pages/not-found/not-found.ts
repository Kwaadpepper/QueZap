import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'

import { ButtonModule } from '@openng/optimus-ui/button'

import { IconFacade } from '@quezap/shared/components/icon/icon-facade'

@Component({
  selector: 'quizz-not-found',
  imports: [
    RouterLink,
    ButtonModule,
    IconFacade,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './not-found.html',
})
export class NotFound {}
