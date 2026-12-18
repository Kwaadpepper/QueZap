import {
  ChangeDetectionStrategy, Component, computed, effect, inject, signal,
} from '@angular/core'
import { Router } from '@angular/router'

import { Button, ButtonIcon } from '@openng/optimus-ui/button'

import { QRCodeComponent } from 'angularx-qrcode'

import { Config } from '@quezap/core/services/config/config'
import { LayoutSettings } from '@quezap/core/services/layout/layout-settings'
import { formatSessionCode } from '@quezap/domain/models'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'

import { ExitButton } from '../../components/exit-button/exit-button'
import { NicknameChooser } from '../../components/nickname-chooser/nickname-chooser'
import { ParticipantList } from '../../components/participant-list/participant-list'
import { SESSION_OBSERVER_SERVICE, SessionObserverMockService } from '../../services'
import { ActiveSessionStore } from '../../stores'

@Component({
  selector: 'quizz-lobby',
  imports: [
    NicknameChooser,
    ParticipantList,
    Button,
    ExitButton,
    ButtonIcon,
    IconFacade,
    QRCodeComponent,
  ],
  templateUrl: './lobby.html',
  styleUrl: './lobby.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeQrModal()' },
})
export class Lobby {
  private readonly router = inject(Router)
  private readonly config = inject(Config)
  private readonly layout = inject(LayoutSettings)
  private readonly sessionStore = inject(ActiveSessionStore)
  private readonly sessionObserver = inject(SESSION_OBSERVER_SERVICE)

  protected readonly isDebug = computed(() => this.config.debug())
  protected readonly isMockMode = computed(() => this.config.appConfig.value().useMockData)
  protected readonly showQrModal = signal<boolean>(false)

  protected readonly sessionCode = computed<string>(() => this.sessionStore.session()?.code ?? '')
  protected readonly sessionName = computed<string>(() => this.sessionStore.session()?.name?.trim() ?? '')
  protected readonly formattedSessionCode = computed<string>(() => formatSessionCode(this.sessionCode()))
  protected readonly joinUrl = computed<string>(() => {
    const code = this.sessionCode()
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000'
    return code ? `${origin}/quizz/join/${code}` : `${origin}/quizz/join`
  })

  private readonly nickname = computed(() => this.sessionStore.nickname()?.value())

  private readonly hasNickname = computed(() => {
    const name = this.nickname()
    return name !== undefined && name !== ''
  })

  protected readonly readyTonJoinQuizz = computed(() => this.hasNickname())

  protected openQrModal(): void {
    if (!this.sessionCode()) {
      return
    }
    this.showQrModal.set(true)
  }

  protected closeQrModal(): void {
    if (this.showQrModal()) {
      this.showQrModal.set(false)
    }
  }

  constructor() {
    let wasReady = false
    effect(() => {
      const ready = this.readyTonJoinQuizz()
      if (ready && !wasReady) {
        this.scrollToTop()
      }
      wasReady = ready
    })

    effect(() => {
      const session = this.sessionStore.session()
      if (session && (session.endedAt != null || session.status === 'ENDED')) {
        this.router.navigateByUrl('/quizz/ended', { skipLocationChange: true })
        return
      }
      if (this.sessionStore.sessionHasStarted() && this.readyTonJoinQuizz()) {
        this.navigateToQuizz()
      }
    })

    effect((onCleanUp) => {
      this.layout.asWebsite.set(false)
      this.layout.inContainer.set(false)
      onCleanUp(() => {
        this.layout.asWebsite.set(true)
        this.layout.inContainer.set(true)
      })
    })

    if (this.sessionObserver instanceof SessionObserverMockService) {
      this.sessionObserver.mockParticipants()
    }
  }

  /** Debug function */
  protected onStartSession() {
    if (!(this.sessionObserver instanceof SessionObserverMockService)) {
      alert('Cette fonctionnalité n\'est disponible qu\'avec le service de mock')
      return
    }

    this.sessionObserver.mockSessionStart(this.sessionStore.session()!.code)
    this.sessionObserver.mockWaitingQuestion(this.sessionStore.session()!.code)
  }

  private scrollToTop(): void {
    if (typeof document !== 'undefined') {
      const root = document.querySelector('quizz-root')
      if (root && typeof root.scrollTo === 'function') {
        root.scrollTo({ top: 0 })
      }
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0)
    }
  }

  private navigateToQuizz() {
    this.router.navigateByUrl('/quizz', { skipLocationChange: true })
  }
}
