import { ChangeDetectionStrategy, Component, input } from '@angular/core'

import { Image } from '@openng/optimus-ui/image'

import { PictureUrl } from '@quezap/domain/models'

@Component({
  selector: 'quizz-picture',
  imports: [Image],
  templateUrl: './picture.html',
  styles: [`
    :host {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Picture {
  readonly pictureUrl = input.required<PictureUrl>()
  readonly altText = input<string>()
  readonly fitContainer = input<boolean>(false)
}
