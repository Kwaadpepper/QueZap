import { Component, computed, inject } from '@angular/core'
import { RouterModule } from '@angular/router'

import { Image } from '@openng/optimus-ui/image'

import { Config } from '@quezap/core/services/config/config'

@Component({
  selector: 'quizz-footer',
  imports: [
    Image,
    RouterModule,
  ],
  templateUrl: './footer.html',
})
export class Footer {
  private readonly config = inject(Config)
  protected readonly footer = computed(() => {
    const config = this.config.appConfig.value()
    const authorName = config.authorName.trim()
    const contactLabel = !authorName || authorName === 'Author User'
      ? 'Contact'
      : `Contact (${authorName})`

    return {
      appName: config.appName,
      authorName,
      authorEmail: config.authorEmail,
      contactLabel,
    }
  })
}
