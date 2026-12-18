import { Component, computed, inject } from '@angular/core'
import { RouterModule } from '@angular/router'

import { Config } from '@quezap/core/services/config/config'
import { BrandLogo } from '@quezap/shared/components/brand-logo/brand-logo'

@Component({
  selector: 'quizz-footer',
  imports: [
    BrandLogo,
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
