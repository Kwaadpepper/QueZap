import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal,
} from '@angular/core'
import { Router } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'
import { Button } from '@openng/optimus-ui/button'
import { CardModule } from '@openng/optimus-ui/card'

import { formatSessionCode, Session } from '@quezap/domain/models'

@Component({
  selector: 'quizz-session-card',
  imports: [
    CardModule,
    Button,
  ],
  templateUrl: './session-card.html',
  styleUrl: './session-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionCard {
  private readonly router = inject(Router)
  private readonly destroyRef = inject(DestroyRef)
  private readonly messageService = inject(MessageService, { optional: true })

  readonly session = input.required<Session>()

  protected readonly copied = signal(false)
  private copyTimeout: ReturnType<typeof setTimeout> | null = null

  protected readonly formattedCode = computed(() => formatSessionCode(this.session().code))
  protected readonly isEnded = computed(() => this.session().status === 'ENDED' || this.session().endedAt !== null)
  protected readonly isLive = computed(() =>
    (this.session().status === 'STARTED' || this.session().startedAt !== null) && !this.isEnded(),
  )

  protected readonly isWaiting = computed(() => !this.isLive() && !this.isEnded())

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.copyTimeout !== null) {
        clearTimeout(this.copyTimeout)
        this.copyTimeout = null
      }
    })
  }

  protected async copyCode(): Promise<void> {
    const code = this.formattedCode()
    if (!code) return

    try {
      await navigator.clipboard?.writeText(code)
      this.copied.set(true)
      this.messageService?.add({
        severity: 'success',
        summary: 'Code copié',
        detail: `Code PIN ${code} copié dans le presse-papiers`,
      })
      if (this.copyTimeout !== null) {
        clearTimeout(this.copyTimeout)
      }
      this.copyTimeout = setTimeout(() => {
        this.copied.set(false)
        this.copyTimeout = null
      }, 2000)
    }
    catch {
      this.messageService?.add({
        severity: 'error',
        summary: 'Erreur',
        detail: 'Impossible de copier le code PIN',
      })
    }
  }

  protected onSessionPresent(): void {
    const url = this.router.serializeUrl(
      this.router.createUrlTree(['/projector', this.session().id]),
    )
    window.open(url, '_blank')
  }

  protected onSessionReport(): void {
    this.router.navigate(['/admin/sessions', this.session().id, 'report'])
  }
}
