import { ChangeDetectionStrategy, Component } from '@angular/core'
import { RouterLink } from '@angular/router'

import { ButtonModule } from '@openng/optimus-ui/button'

@Component({
  selector: 'quizz-licence',
  imports: [RouterLink, ButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './licence.html',
})
export class Licence {}
