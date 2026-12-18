import {
  ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { Router, RouterLink } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'
import { ButtonModule } from '@openng/optimus-ui/button'
import { CardModule } from '@openng/optimus-ui/card'
import { ChipModule } from '@openng/optimus-ui/chip'

import {
  formatSessionCode,
  QuezapWithTheme,
  Session,
  sessionHasEnded,
  sessionHasStarted,
} from '@quezap/domain/models'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'
import { AuthenticatedUserStore } from '@quezap/shared/stores/authenticated-user'

import { QUEZAP_SERVICE } from '../../quezaps/services/quezap'
import { SESSION_SERVICE } from '../../sessions/services/session'
import { THEME_SERVICE } from '../../themes/services/theme'

@Component({
  selector: 'quizz-home',
  imports: [
    RouterLink,
    ButtonModule,
    CardModule,
    ChipModule,
    UiIcon,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit {
  private readonly router = inject(Router)
  private readonly destroyRef = inject(DestroyRef)
  private readonly authStore = inject(AuthenticatedUserStore)
  private readonly messageService = inject(MessageService, { optional: true })
  private readonly quezapService = inject(QUEZAP_SERVICE, { optional: true })
  private readonly sessionService = inject(SESSION_SERVICE, { optional: true })
  private readonly themeService = inject(THEME_SERVICE, { optional: true })

  protected readonly currentUser = this.authStore.currentUser
  protected readonly totalQuezaps = signal<number>(0)
  protected readonly totalSessions = signal<number>(0)
  protected readonly totalThemes = signal<number>(0)
  protected readonly loadingQuezaps = signal<boolean>(false)
  protected readonly loadingSessions = signal<boolean>(false)
  protected readonly loadingThemes = signal<boolean>(false)
  protected readonly recentQuezaps = signal<QuezapWithTheme[]>([])
  protected readonly recentSessions = signal<Session[]>([])
  protected readonly launchingId = signal<string | null>(null)

  protected readonly formatCode = formatSessionCode
  protected readonly isSessionEnded = sessionHasEnded
  protected readonly isSessionLive = (s: Session) => sessionHasStarted(s) && !sessionHasEnded(s)

  ngOnInit(): void {
    if (this.quezapService) {
      this.loadingQuezaps.set(true)
      this.quezapService.getQuezapPage({ page: 1, pageSize: 4 })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.loadingQuezaps.set(false)
            if (res.kind === 'success') {
              this.totalQuezaps.set(res.result.totalElements)
              this.recentQuezaps.set(res.result.data)
            }
          },
          error: () => {
            this.loadingQuezaps.set(false)
          },
        })
    }

    if (this.sessionService) {
      this.loadingSessions.set(true)
      this.sessionService.getSessionPage({ page: 1, pageSize: 4 })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.loadingSessions.set(false)
            if (res.kind === 'success') {
              this.totalSessions.set(res.result.totalElements)
              this.recentSessions.set(res.result.data)
            }
          },
          error: () => {
            this.loadingSessions.set(false)
          },
        })
    }

    if (this.themeService) {
      this.loadingThemes.set(true)
      this.themeService.getThemePage({ page: 1, pageSize: 1 })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (res) => {
            this.loadingThemes.set(false)
            if (res.kind === 'success') {
              this.totalThemes.set(res.result.totalElements)
            }
          },
          error: () => {
            this.loadingThemes.set(false)
          },
        })
    }
  }

  protected formatQuestionCount(count: number | undefined): string {
    const safeCount = count ?? 0
    return `${safeCount} question${safeCount > 1 ? 's' : ''}`
  }

  protected launchQuiz(q: QuezapWithTheme): void {
    if (!this.sessionService) return
    this.launchingId.set(q.id)
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const sessionName = `${q.title} - ${timeStr}`
    this.sessionService.createSession(q.id, sessionName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.launchingId.set(null)
          if (res.kind === 'success') {
            const targetUrl = this.router.serializeUrl(
              this.router.createUrlTree(['/admin/sessions', res.result.id, 'present']),
            )
            const win = window.open(targetUrl, '_blank')
            if (!win) {
              this.router.navigate(['/admin/sessions', res.result.id, 'present'])
            }
          }
          else {
            this.messageService?.add({
              severity: 'error',
              summary: 'Erreur',
              detail: res.error.message || 'Impossible de lancer la session',
            })
          }
        },
        error: () => {
          this.launchingId.set(null)
          this.messageService?.add({
            severity: 'error',
            summary: 'Erreur',
            detail: 'Impossible de lancer la session',
          })
        },
      })
  }
}
