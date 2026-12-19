import { NgClass } from '@angular/common'
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef,
  inject, OnDestroy, OnInit, signal, viewChild, WritableSignal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'

import { QRCodeComponent } from 'angularx-qrcode'

import { ForbidenError, ServiceError, UnauthorizedError } from '@quezap/core/errors'
import { Config } from '@quezap/core/services/config/config'
import { LayoutSettings } from '@quezap/core/services/layout/layout-settings'
import { isFailure, isSuccess } from '@quezap/core/types'
import { extractYoutubeVideoId } from '@quezap/core/utils/youtube-url'
import { formatSessionCode } from '@quezap/domain/models'
import { BrandLogo } from '@quezap/shared/components/brand-logo/brand-logo'
import { ParticipantIcon } from '@quezap/shared/components/participant-icon/participant-icon'
import { PodiumBadge } from '@quezap/shared/components/podium-badge/podium-badge'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import {
  QuestionIcon,
  QuestionIconType,
  QuestionMediaGallery,
} from '../../../../quizz/components/question-view/parts'
import { AudioStudioPanel } from '../../components/audio-studio-panel/audio-studio-panel'
import { LobbyYoutubePlayer } from '../../components/lobby-youtube-player/lobby-youtube-player'
import {
  AUDIO_PRESETS,
  AudioPreset,
  QuizAudioEngine,
} from '../../services/quiz-audio-engine/quiz-audio-engine'
import { SESSION_SERVICE } from '../../services/session'

export type PresenterStage = 'LOBBY' | 'SYNCING' | 'QUESTION' | 'REVEAL' | 'LEADERBOARD' | 'PODIUM'

export interface IntermediateLeaderboardEntry {
  rank: number
  participantName: string
  avatarId?: string | null
  score: number
  delta: number
  streak: number
}

interface QuestionPresenterModel {
  id: string
  title: string
  type?: string
  pictureUrl?: string
  secondaryPictureUrl?: string
  backgroundPictureUrl?: string
  explanation?: string
  acceptedAnswers?: string[]
  answers: {
    id: string
    label: string
    pictureFilename?: string
    isCorrect: boolean
    count?: number
    percentage?: number
  }[]
}

interface LeaderboardItem {
  name: string
  avatarId?: string | null
  score: number
}

// SSE interfaces
interface SseParticipant {
  name: string
  avatarId?: string | null
}

interface SseAnswer {
  id?: string
  index?: number
  label?: string
  value?: string
  pictureUrl?: string
  pictureFilename?: string
}

interface SseQuestion {
  id?: string
  type?: string
  label?: string
  pictureUrl?: string
  pictureFilename?: string
  secondaryPictureUrl?: string
  backgroundPictureUrl?: string
  answers?: SseAnswer[]
}

interface SsePayload {
  id?: string
  pictureUrl?: string
  pictureFilename?: string
  secondaryPictureUrl?: string
  backgroundPictureUrl?: string
  participants?: SseParticipant[]
  timerSeconds?: number
  deadline?: string
  remainingSeconds?: number
  points?: number
  slideIndex?: number
  totalSlides?: number
  questionId?: string
  title?: string
  label?: string
  answers?: SseAnswer[]
  question?: SseQuestion
  correctAnswerIds?: string[]
  correctAnswerIndices?: number[]
  acceptedAnswers?: string[]
  answeredCount?: number
  totalCount?: number
  leaderboard?: IntermediateLeaderboardEntry[]
}

interface SseEnvelope {
  type: string
  payload?: SsePayload
}

@Component({
  selector: 'quizz-session-presenter',
  templateUrl: './session-presenter.html',
  styleUrls: ['./session-presenter.css'],
  imports: [
    NgClass,
    RouterLink,
    QRCodeComponent,
    QuestionIcon,
    QuestionMediaGallery,
    AudioStudioPanel,
    LobbyYoutubePlayer,
    ParticipantIcon,
    BrandLogo,
    UiIcon,
    PodiumBadge,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown)': 'onDocumentKeydown($event)',
    '(document:fullscreenchange)': 'onFullscreenChange()',
  },
})
export class SessionPresenter implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly sessionService = inject(SESSION_SERVICE)
  private readonly config = inject(Config)
  private readonly messageService = inject(MessageService, { optional: true })
  private readonly layout = inject(LayoutSettings)
  protected readonly audioEngine = inject(QuizAudioEngine)

  protected readonly sessionAudioPreset = signal<AudioPreset>('TV_QUIZ')
  protected readonly lobbyYoutubeVideoId = signal<string | null>(null)
  protected readonly autoReveal = signal<boolean>(true)
  protected readonly intermediateLeaderboard = signal<IntermediateLeaderboardEntry[]>([])

  protected readonly progressionMode = signal<'MANUAL' | 'AUTOMATIC'>('MANUAL')
  protected readonly explanationDurationSeconds = signal<number>(15)
  protected readonly explanationDurationOptions = [5, 10, 15, 20, 30]
  protected readonly mobileCorrectionEnabled = signal<boolean>(false)
  protected readonly isPaused = signal<boolean>(false)
  protected readonly showJoinOverlay = signal<boolean>(false)
  protected readonly pausedByJoinOverlay = signal<boolean>(false)
  protected readonly explanationTimer = signal<number>(15)
  protected readonly isTransitioningNext = signal<boolean>(false)
  protected readonly transitionProgressPercent = signal<number>(0)
  protected readonly classMetrics = signal<{
    totalParticipants: number
    averageScore: number
    globalSuccessRate: number
  } | null>(null)

  protected readonly shortcutsOpen = signal<boolean>(false)
  protected readonly isFullscreen = signal<boolean>(false)
  protected readonly sseReconnecting = signal<boolean>(false)

  protected readonly top5Entries = computed(() => this.leaderboard().slice(0, 5))

  protected readonly hasQuestionMedia = computed<boolean>(() => {
    const q = this.currentQuestion()
    return Boolean(q.pictureUrl || q.secondaryPictureUrl)
  })

  protected readonly isCenteredTextQuestion = computed<boolean>(() => {
    const q = this.currentQuestion()
    return !q.pictureUrl && !q.secondaryPictureUrl && q.type !== 'CASH'
  })

  protected readonly shouldHighlightReveal = computed<boolean>(() => {
    if (this.stage() !== 'QUESTION') {
      return false
    }
    const total = this.participants().length
    return this.timer() === 0 || (total > 0 && this.answersReceived() >= total)
  })

  protected readonly cashRevealStats = computed<{ count: number, total: number, percentage: number } | null>(() => {
    const q = this.currentQuestion()
    if (q.type !== 'CASH') {
      return null
    }
    const firstAnswer = q.answers[0]
    if (!firstAnswer || firstAnswer.percentage === undefined) {
      return null
    }
    return {
      count: firstAnswer.count ?? 0,
      total: this.participants().length,
      percentage: firstAnswer.percentage ?? 0,
    }
  })

  protected readonly lobbyCardDensity = computed<'xl' | 'lg' | 'md'>(() => {
    const count = this.participants().length
    if (count <= 12) return 'xl'
    if (count <= 24) return 'lg'
    return 'md'
  })

  protected readonly activeBackgroundPictureUrl = computed<string | undefined>(() => {
    const currentStage = this.stage()
    if (currentStage !== 'QUESTION' && currentStage !== 'REVEAL') {
      return undefined
    }
    return this.currentQuestion().backgroundPictureUrl || undefined
  })

  protected readonly activeBackgroundImageStyle = computed<string | null>(() => {
    const url = this.activeBackgroundPictureUrl()
    return url ? `url("${url.replaceAll('"', '%22')}")` : null
  })

  protected toggleAutoReveal(): void {
    if (this.progressionMode() === 'AUTOMATIC') {
      this.autoReveal.set(true)
      return
    }
    this.autoReveal.update(v => !v)
  }

  protected toggleProgressionMode(): void {
    const nextMode = this.progressionMode() === 'MANUAL' ? 'AUTOMATIC' : 'MANUAL'
    this.setProgressionMode(nextMode)
  }

  protected setProgressionMode(mode: 'MANUAL' | 'AUTOMATIC'): void {
    const previousMode = this.progressionMode()
    this.progressionMode.set(mode)
    if (mode === 'AUTOMATIC') {
      this.autoReveal.set(true)
    }
    this.sessionService.updateSettings(this.sessionId(), {
      progressionMode: mode,
      explanationDurationSeconds: this.explanationDurationSeconds(),
      mobileCorrectionEnabled: this.mobileCorrectionEnabled(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((output) => {
      if (isFailure(output)) {
        this.progressionMode.set(previousMode)
        if (previousMode === 'MANUAL') {
          this.stopExplanationCountdown()
          this.stopNextTransition()
        }
        this.handleCommandFailure(output.error, 'Impossible de modifier le mode de progression')
      }
    })

    if (
      mode === 'AUTOMATIC'
      && (this.stage() === 'REVEAL' || this.stage() === 'LEADERBOARD')
      && !this.explanationTimerInterval
      && !this.isTransitioningNext()
    ) {
      this.startExplanationCountdown()
    }
    else if (mode === 'MANUAL') {
      this.stopExplanationCountdown()
      this.stopNextTransition()
    }
  }

  protected onExplanationDurationChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null
    const value = Number(target?.value)
    if (!Number.isNaN(value) && value > 0) {
      this.setExplanationDuration(value)
    }
  }

  protected setExplanationDuration(seconds: number): void {
    const previousDuration = this.explanationDurationSeconds()
    this.explanationDurationSeconds.set(seconds)
    this.sessionService.updateSettings(this.sessionId(), {
      progressionMode: this.progressionMode(),
      explanationDurationSeconds: seconds,
      mobileCorrectionEnabled: this.mobileCorrectionEnabled(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((output) => {
      if (isFailure(output)) {
        this.explanationDurationSeconds.set(previousDuration)
        this.handleCommandFailure(output.error, 'Impossible de modifier la durée d’explication')
      }
    })
  }

  protected toggleMobileCorrection(): void {
    const previous = this.mobileCorrectionEnabled()
    const next = !previous
    this.mobileCorrectionEnabled.set(next)
    this.sessionService.updateSettings(this.sessionId(), {
      progressionMode: this.progressionMode(),
      explanationDurationSeconds: this.explanationDurationSeconds(),
      mobileCorrectionEnabled: next,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((output) => {
      if (isFailure(output)) {
        this.mobileCorrectionEnabled.set(previous)
        this.handleCommandFailure(output.error, 'Impossible de modifier la correction mobile')
      }
    })
  }

  protected togglePause(): void {
    const previousPaused = this.isPaused()
    const previousOverlay = this.showJoinOverlay()
    const nextPaused = !previousPaused
    this.isPaused.set(nextPaused)
    if (!nextPaused) {
      this.showJoinOverlay.set(false)
      this.pausedByJoinOverlay.set(false)
    }
    this.syncPauseTiming(nextPaused)
    this.sessionService.pauseSession(this.sessionId(), nextPaused, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.isPaused.set(previousPaused)
          this.showJoinOverlay.set(previousOverlay)
          this.syncPauseTiming(previousPaused)
          this.handleCommandFailure(output.error, 'Impossible de modifier l’état de pause')
        }
        else if (isSuccess(output) && output.result.isPaused !== undefined) {
          this.isPaused.set(output.result.isPaused)
          this.showJoinOverlay.set(Boolean(output.result.isPaused && output.result.showJoinCode))
          this.syncPauseTiming(output.result.isPaused)
        }
      })
  }

  protected openJoinOverlay(): void {
    if (this.showJoinOverlay()) {
      return
    }
    const wasAlreadyPaused = this.isPaused()
    this.pausedByJoinOverlay.set(!wasAlreadyPaused)
    this.showJoinOverlay.set(true)
    this.isPaused.set(true)
    this.syncPauseTiming(true)

    this.sessionService.pauseSession(this.sessionId(), true, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.showJoinOverlay.set(false)
          this.pausedByJoinOverlay.set(false)
          this.isPaused.set(wasAlreadyPaused)
          this.syncPauseTiming(wasAlreadyPaused)
          this.handleCommandFailure(output.error, 'Impossible d’afficher le code de session')
        }
        else if (isSuccess(output) && output.result.isPaused !== undefined) {
          this.isPaused.set(output.result.isPaused)
          this.showJoinOverlay.set(Boolean(output.result.isPaused && output.result.showJoinCode))
          this.syncPauseTiming(output.result.isPaused)
        }
      })
  }

  protected closeJoinOverlay(resumeSession: boolean): void {
    const previousOverlay = this.showJoinOverlay()
    const previousPaused = this.isPaused()
    const targetPaused = !resumeSession

    this.showJoinOverlay.set(false)
    this.pausedByJoinOverlay.set(false)
    this.isPaused.set(targetPaused)
    this.syncPauseTiming(targetPaused)

    this.sessionService.pauseSession(this.sessionId(), targetPaused, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.showJoinOverlay.set(previousOverlay)
          this.isPaused.set(previousPaused)
          this.syncPauseTiming(previousPaused)
          this.handleCommandFailure(output.error, 'Impossible de fermer l’affichage du code')
        }
        else if (isSuccess(output) && output.result.isPaused !== undefined) {
          this.isPaused.set(output.result.isPaused)
          this.showJoinOverlay.set(Boolean(output.result.isPaused && output.result.showJoinCode))
          this.syncPauseTiming(output.result.isPaused)
        }
      })
  }

  protected showIntermediateLeaderboard(): void {
    this.audioEngine.stopQuestionMusic()
    this.audioEngine.playLeaderboard()
    this.stage.set('LEADERBOARD')
  }

  protected toggleAudioMute(): void {
    void this.audioEngine.unlock()
    this.audioEngine.toggleMuted()
  }

  protected onAudioPresetChange(preset: AudioPreset): void {
    this.sessionAudioPreset.set(preset)
    if (preset === 'NONE') {
      this.audioEngine.stopQuestionMusic()
      return
    }
    if (
      this.stage() === 'QUESTION'
      && !this.isPaused()
      && this.questionDeadlineMs !== null
      && this.questionDeadlineMs > Date.now()
    ) {
      this.audioEngine.startQuestionMusic(this.questionDeadlineMs, this.initialQuestionDuration() || 30)
    }
  }

  protected readonly sessionId = signal<string>('')
  protected readonly sessionCode = signal<string>('')
  protected readonly formattedSessionCode = computed(() => formatSessionCode(this.sessionCode()))
  protected readonly sessionName = signal<string>('')
  protected readonly stage: WritableSignal<PresenterStage> = signal('LOBBY')

  protected readonly confettiCanvas = viewChild<ElementRef<HTMLCanvasElement>>('confettiCanvas')
  private confettiAnimId: number | null = null

  protected readonly podiumStep = signal<number>(0)
  private podiumTimeouts: ReturnType<typeof setTimeout>[] = []

  protected readonly displayJoinUrl = computed(() => {
    const host = typeof window !== 'undefined' ? window.location.host : 'localhost:8000'
    return `${host}/quizz/join`
  })

  protected readonly joinUrl = computed(() => {
    const code = this.sessionCode()
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000'
    if (!code) return `${origin}/quizz/join`
    return `${origin}/quizz/join/${code}`
  })

  protected readonly participants = signal<{ name: string, avatarId?: string | null }[]>([])

  protected readonly currentQuestionIndex = signal(0)
  protected readonly totalQuestions = signal(1)
  protected readonly timer = signal(30)
  protected readonly initialQuestionDuration = signal(30)

  protected readonly timerProgressPercent = computed(() => {
    const total = this.initialQuestionDuration() || 30
    return Math.max(0, Math.min(100, (this.timer() / total) * 100))
  })

  protected readonly answersReceived = signal(0)

  protected readonly currentQuestion = signal<QuestionPresenterModel>({
    id: '',
    title: '',
    answers: [],
  })

  protected readonly leaderboard = signal<LeaderboardItem[]>([])

  protected readonly liveAnnouncement = computed<string>(() => {
    switch (this.stage()) {
      case 'LOBBY':
        return `Salon d'attente. ${this.participants().length} participants connectés.`
      case 'SYNCING':
        return 'Synchronisation de la session en cours.'
      case 'QUESTION':
        return (
          `Question ${this.currentQuestionIndex() + 1} sur ${this.totalQuestions()} : `
          + `${this.currentQuestion().title}`
        )
      case 'REVEAL':
        return 'Bonne réponse révélée.'
      case 'LEADERBOARD':
        return 'Classement intermédiaire affiché.'
      case 'PODIUM':
        return 'Podium final de la classe.'
      default:
        return ''
    }
  })

  private readonly destroyRef = inject(DestroyRef)
  private eventSource: EventSource | null = null
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private hasReceivedInitialQuestionEvent = false

  protected readonly qrZoomed = signal(false)
  protected readonly optionsOpen = signal(false)
  protected readonly optionsMenuContainer = viewChild<ElementRef<HTMLElement>>('optionsMenuContainer')

  protected toggleQrZoom(): void {
    this.qrZoomed.update(v => !v)
  }

  protected toggleOptionsMenu(): void {
    this.optionsOpen.update(v => !v)
  }

  protected toggleShortcuts(): void {
    this.shortcutsOpen.update(v => !v)
  }

  protected onBackdropClick(event: MouseEvent, modal: 'shortcuts' | 'qr' | 'kick'): void {
    if (event.target !== event.currentTarget) {
      return
    }
    this.closeBackdropModal(modal)
  }

  protected onBackdropKeydown(event: KeyboardEvent, modal: 'shortcuts' | 'qr' | 'kick'): void {
    if (event.key !== 'Enter' || event.target !== event.currentTarget) {
      return
    }
    this.closeBackdropModal(modal)
  }

  private closeBackdropModal(modal: 'shortcuts' | 'qr' | 'kick'): void {
    if (modal === 'shortcuts') {
      this.shortcutsOpen.set(false)
    }
    else if (modal === 'qr') {
      this.qrZoomed.set(false)
    }
    else {
      this.cancelKick()
    }
  }

  protected openShortcutsFromMenu(): void {
    this.optionsOpen.set(false)
    this.shortcutsOpen.set(true)
  }

  protected onFullscreenChange(): void {
    this.isFullscreen.set(typeof document !== 'undefined' && Boolean(document.fullscreenElement))
  }

  protected onEscapeKey(): void {
    if (this.playerToKick() !== null) {
      this.cancelKick()
    }
    else if (this.shortcutsOpen()) {
      this.shortcutsOpen.set(false)
    }
    else if (this.qrZoomed()) {
      this.qrZoomed.set(false)
    }
    else if (this.showJoinOverlay()) {
      this.closeJoinOverlay(this.pausedByJoinOverlay())
    }
    else if (this.optionsOpen()) {
      this.optionsOpen.set(false)
    }
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (
        this.playerToKick() !== null
        || this.shortcutsOpen()
        || this.qrZoomed()
        || this.showJoinOverlay()
        || this.optionsOpen()
      ) {
        event.preventDefault()
        this.onEscapeKey()
      }
      return
    }

    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
      return
    }

    const target = event.target as HTMLElement | null
    const tag = target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
      return
    }

    if (this.playerToKick() !== null) {
      return
    }

    if (event.key === '?') {
      event.preventDefault()
      if (!this.shortcutsOpen()) {
        this.optionsOpen.set(false)
      }
      this.toggleShortcuts()
      return
    }

    if (this.shortcutsOpen()) {
      return
    }

    const currentStage = this.stage()
    const keyLower = event.key.toLowerCase()

    if (event.key === ' ' || event.key === 'ArrowRight' || event.key === 'PageDown') {
      if (event.key === ' ' && (tag === 'BUTTON' || tag === 'A')) {
        return
      }
      if (currentStage === 'QUESTION' && !this.isPaused() && !this.showJoinOverlay()) {
        event.preventDefault()
        this.revealAnswers()
      }
      else if ((currentStage === 'REVEAL' || currentStage === 'LEADERBOARD') && !this.showJoinOverlay()) {
        event.preventDefault()
        this.nextStep()
      }
      else if (currentStage === 'PODIUM' && this.podiumStep() < 3) {
        event.preventDefault()
        this.skipPodiumAnimation()
      }
      return
    }

    if (keyLower === 'p') {
      if (currentStage === 'QUESTION' || currentStage === 'REVEAL' || currentStage === 'LEADERBOARD') {
        event.preventDefault()
        this.togglePause()
      }
      return
    }

    if (keyLower === 'q') {
      if (currentStage === 'LOBBY') {
        event.preventDefault()
        this.toggleQrZoom()
      }
      else if (currentStage === 'QUESTION' || currentStage === 'REVEAL' || currentStage === 'LEADERBOARD') {
        event.preventDefault()
        if (this.showJoinOverlay()) {
          this.closeJoinOverlay(this.pausedByJoinOverlay())
        }
        else {
          this.openJoinOverlay()
        }
      }
      return
    }

    if (keyLower === 'c' || keyLower === 'l') {
      if (!this.showJoinOverlay() && this.intermediateLeaderboard().length > 0) {
        if (currentStage === 'REVEAL') {
          event.preventDefault()
          this.showIntermediateLeaderboard()
        }
        else if (currentStage === 'LEADERBOARD') {
          event.preventDefault()
          this.stage.set('REVEAL')
        }
      }
      return
    }

    if (keyLower === 'f') {
      event.preventDefault()
      this.toggleFullscreen()
      return
    }

    if (keyLower === 'm') {
      event.preventDefault()
      this.toggleAudioMute()
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (!this.optionsOpen()) {
      return
    }
    const container = this.optionsMenuContainer()?.nativeElement
    if (container && event.target instanceof Node && !container.contains(event.target)) {
      this.optionsOpen.set(false)
    }
  }

  private handleCommandFailure(error: ServiceError, fallbackDetail: string): void {
    const detail = error.message || fallbackDetail
    this.messageService?.add({
      severity: 'error',
      summary: 'Erreur',
      detail,
    })
    if (error instanceof UnauthorizedError) {
      this.router.navigate(['/auth/login'])
    }
  }

  private syncPauseTiming(paused: boolean): void {
    if (paused) {
      this.clearEarlyRevealTimeout()
      this.audioEngine.stopQuestionMusic()
      if (this.pausedAtMs === null) {
        this.pausedAtMs = Date.now()
      }
    }
    else if (this.pausedAtMs !== null) {
      if (this.questionDeadlineMs !== null) {
        this.questionDeadlineMs += Date.now() - this.pausedAtMs
      }
      this.pausedAtMs = null
      const total = this.lastKnownActiveTotal || this.participants().length
      this.maybeScheduleEarlyReveal(this.answersReceived(), total)
      if (
        this.stage() === 'QUESTION'
        && this.questionDeadlineMs !== null
        && this.questionDeadlineMs > Date.now()
      ) {
        this.audioEngine.startQuestionMusic(this.questionDeadlineMs, this.initialQuestionDuration() || 30)
      }
    }
  }

  ngOnInit(): void {
    this.layout.asWebsite.set(false)
    this.layout.inContainer.set(false)
    this.isFullscreen.set(typeof document !== 'undefined' && Boolean(document.fullscreenElement))

    const id = this.route.snapshot.paramMap.get('id') || '018e3a2b-8888-7def-8123-abcdef888888'
    this.sessionId.set(id)

    const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)

    this.sessionService.getSession(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((output) => {
      if (isFailure(output)) {
        this.handleCommandFailure(output.error, 'Impossible de charger la session')
        return
      }
      const session = output.result
      this.sessionId.set(session.id || '')
      this.sessionCode.set(session.code || '')
      this.sessionName.set(session.name || '')
      if (session.participants && session.participants.length > 0) {
        const mapped = session.participants.map(p => ({ name: p.name || '', avatarId: p.avatarId ?? null }))
        this.knownParticipantKeys = new Set(
          mapped.map(p => p.name.trim().toLowerCase()).filter(key => key.length > 0),
        )
        this.participants.set(mapped)
      }
      if (session.audioPreset && AUDIO_PRESETS.includes(session.audioPreset as AudioPreset)) {
        const preset = session.audioPreset as AudioPreset
        this.sessionAudioPreset.set(preset)
        this.audioEngine.setPreset(preset)
      }
      const ytId = session.lobbyYoutubeVideoId || extractYoutubeVideoId(session.lobbyYoutubeUrl)
      this.lobbyYoutubeVideoId.set(ytId ?? null)
      if (!isUuid && session.id) {
        if (this.eventSource) {
          this.eventSource.close()
        }
        this.connectSse(session.id)
      }
      if (session.progressionMode === 'AUTOMATIC' || session.progressionMode === 'MANUAL') {
        this.progressionMode.set(session.progressionMode)
        if (session.progressionMode === 'AUTOMATIC') {
          this.autoReveal.set(true)
        }
      }
      if (session.explanationDurationSeconds) {
        this.explanationDurationSeconds.set(session.explanationDurationSeconds)
      }
      if (session.mobileCorrectionEnabled !== undefined) {
        this.mobileCorrectionEnabled.set(session.mobileCorrectionEnabled)
      }
      if (session.isPaused !== undefined) {
        this.isPaused.set(session.isPaused)
        this.showJoinOverlay.set(Boolean(session.isPaused && session.pauseShowJoinCode))
        this.syncPauseTiming(session.isPaused)
      }
      const isStartedAndNotEnded = session.status === 'STARTED'
        || (session.startedAt != null && session.endedAt == null)
      if (session.status === 'ENDED' || session.endedAt != null) {
        this.stage.set('PODIUM')
        this.fetchScores()
        this.podiumStep.set(3)
      }
      else if (isStartedAndNotEnded && !this.hasReceivedInitialQuestionEvent) {
        this.stage.set('SYNCING')
      }
    })
    if (isUuid) {
      this.connectSse(id)
    }
  }

  protected launchPodiumAnimation(): void {
    this.clearPodiumTimeouts()
    this.audioEngine.stopQuestionMusic()
    this.audioEngine.playPodiumFanfare()
    const count = this.leaderboard().length
    if (count === 0) {
      this.podiumStep.set(3)
      return
    }
    if (count === 1) {
      this.podiumStep.set(2)
      this.podiumTimeouts.push(
        setTimeout(() => {
          this.podiumStep.set(3)
          this.triggerCanvasConfetti()
        }, 650),
      )
      return
    }
    if (count === 2) {
      this.podiumStep.set(1)
      this.podiumTimeouts.push(
        setTimeout(() => this.podiumStep.set(2), 500),
        setTimeout(() => {
          this.podiumStep.set(3)
          this.triggerCanvasConfetti()
        }, 1250),
      )
      return
    }
    this.podiumStep.set(0)
    this.podiumTimeouts.push(
      setTimeout(() => this.podiumStep.set(1), 450),
      setTimeout(() => this.podiumStep.set(2), 1150),
      setTimeout(() => {
        this.podiumStep.set(3)
        this.triggerCanvasConfetti()
      }, 1950),
    )
  }

  protected skipPodiumAnimation(): void {
    this.clearPodiumTimeouts()
    this.podiumStep.set(3)
    if (this.leaderboard().length > 0) {
      this.triggerCanvasConfetti()
    }
  }

  private triggerCanvasConfetti(): void {
    if (typeof window === 'undefined') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    setTimeout(() => {
      const canvasEl = this.confettiCanvas()?.nativeElement
      if (canvasEl) {
        this.startCanvasConfetti(canvasEl)
      }
    }, 80)
  }

  private startCanvasConfetti(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    const particles: {
      x: number
      y: number
      size: number
      color: string
      vx: number
      vy: number
      angle: number
      dAngle: number
    }[] = []

    const colors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#fbbf24']
    for (let i = 0; i < 65; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 180,
        size: 7 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 3.5,
        vy: 2.8 + Math.random() * 3.8,
        angle: Math.random() * Math.PI * 2,
        dAngle: (Math.random() - 0.5) * 0.12,
      })
    }

    const startTime = performance.now()
    const totalDurationMs = 4200
    const fadeStartMs = 2800

    const draw = (now: number) => {
      const elapsed = now - startTime
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (elapsed >= totalDurationMs) {
        this.confettiAnimId = null
        return
      }

      const alpha = elapsed > fadeStartMs
        ? Math.max(0, 1 - (elapsed - fadeStartMs) / (totalDurationMs - fadeStartMs))
        : 1
      ctx.globalAlpha = alpha

      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        p.angle += p.dAngle

        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.angle)
        ctx.fillStyle = p.color
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.35)
        ctx.restore()

        if (p.y > canvas.height + 24 && elapsed < fadeStartMs) {
          p.y = -16
          p.x = Math.random() * canvas.width
        }
      }
      ctx.globalAlpha = 1
      this.confettiAnimId = requestAnimationFrame(draw)
    }
    this.confettiAnimId = requestAnimationFrame(draw)
  }

  private clearPodiumTimeouts(): void {
    if (this.confettiAnimId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.confettiAnimId)
      this.confettiAnimId = null
    }
    for (const t of this.podiumTimeouts) {
      clearTimeout(t)
    }
    this.podiumTimeouts = []
  }

  private timerInterval: ReturnType<typeof setInterval> | null = null
  private zeroRevealTimeout: ReturnType<typeof setTimeout> | null = null
  private earlyRevealTimeout: ReturnType<typeof setTimeout> | null = null
  private explanationTimerInterval: ReturnType<typeof setInterval> | null = null
  private transitionInterval: ReturnType<typeof setInterval> | null = null
  private transitionElapsedMs = 0
  private readonly transitionDurationMs = 2000
  private questionDeadlineMs: number | null = null
  private pausedAtMs: number | null = null
  private revealedSlideIndex: number | null = null
  private revealInFlight = false
  private nextStepInFlight = false
  private lastKnownActiveTotal = 0
  private knownParticipantKeys = new Set<string>()
  private revealSoundPlayedForSlide: number | null = null
  private timeUpPlayedForSlide: number | null = null

  ngOnDestroy(): void {
    this.layout.asWebsite.set(true)
    this.layout.inContainer.set(true)
    this.audioEngine.stopQuestionMusic()
    this.stopCountdown()
    this.clearEarlyRevealTimeout()
    this.stopExplanationCountdown()
    this.stopNextTransition()
    this.clearPodiumTimeouts()
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }
  }

  private isAutoRevealEffective(): boolean {
    return this.autoReveal() || this.progressionMode() === 'AUTOMATIC'
  }

  private clearEarlyRevealTimeout(): void {
    if (this.earlyRevealTimeout) {
      clearTimeout(this.earlyRevealTimeout)
      this.earlyRevealTimeout = null
    }
  }

  private maybeScheduleEarlyReveal(answered: number, total: number): void {
    const targetSlideIndex = this.currentQuestionIndex()
    if (
      this.stage() !== 'QUESTION'
      || this.isPaused()
      || !this.isAutoRevealEffective()
      || total <= 0
      || answered < total
      || this.revealedSlideIndex === targetSlideIndex
      || this.revealInFlight
      || this.earlyRevealTimeout !== null
    ) {
      return
    }
    this.earlyRevealTimeout = setTimeout(() => {
      this.earlyRevealTimeout = null
      if (
        this.stage() === 'QUESTION'
        && !this.isPaused()
        && this.isAutoRevealEffective()
        && this.currentQuestionIndex() === targetSlideIndex
        && this.revealedSlideIndex !== targetSlideIndex
      ) {
        this.revealAnswers()
      }
    }, 1000)
  }

  private startCountdown(seconds: number, deadline?: string): void {
    this.stopCountdown()

    const parsedDeadline = deadline ? Date.parse(deadline) : Number.NaN
    const effectiveSeconds = !Number.isNaN(parsedDeadline)
      ? Math.max(0, Math.ceil((parsedDeadline - Date.now()) / 1000))
      : Math.max(0, seconds)

    this.questionDeadlineMs = !Number.isNaN(parsedDeadline)
      ? parsedDeadline
      : Date.now() + effectiveSeconds * 1000
    this.pausedAtMs = this.isPaused() ? Date.now() : null

    this.initialQuestionDuration.set(effectiveSeconds)
    this.timer.set(effectiveSeconds)

    if (effectiveSeconds <= 0) {
      if (this.isAutoRevealEffective() && this.stage() === 'QUESTION') {
        this.zeroRevealTimeout = setTimeout(() => {
          this.zeroRevealTimeout = null
          if (this.isAutoRevealEffective() && this.stage() === 'QUESTION' && !this.isPaused()) {
            this.revealAnswers()
          }
        }, 250)
      }
      return
    }

    this.timerInterval = setInterval(() => {
      if (this.isPaused() || this.questionDeadlineMs === null) {
        return
      }
      const remaining = Math.max(0, Math.ceil((this.questionDeadlineMs - Date.now()) / 1000))
      this.timer.set(remaining)
      if (remaining <= 0) {
        this.stopCountdown()
        this.audioEngine.stopQuestionMusic()
        const slideIdx = this.currentQuestionIndex()
        if (this.stage() === 'QUESTION' && this.timeUpPlayedForSlide !== slideIdx) {
          this.timeUpPlayedForSlide = slideIdx
          this.audioEngine.playTimeUp()
        }
        if (this.isAutoRevealEffective() && this.stage() === 'QUESTION') {
          this.revealAnswers()
        }
      }
    }, 250)
  }

  private stopCountdown(): void {
    this.questionDeadlineMs = null
    this.pausedAtMs = null
    if (this.zeroRevealTimeout) {
      clearTimeout(this.zeroRevealTimeout)
      this.zeroRevealTimeout = null
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval)
      this.timerInterval = null
    }
  }

  private startExplanationCountdown(): void {
    this.stopExplanationCountdown()
    this.stopNextTransition()
    const duration = this.explanationDurationSeconds()
    this.explanationTimer.set(duration)

    if (this.progressionMode() !== 'AUTOMATIC') {
      return
    }

    this.explanationTimerInterval = setInterval(() => {
      if (this.isPaused()) {
        return
      }
      const current = this.explanationTimer()
      if (current <= 1) {
        this.explanationTimer.set(0)
        this.stopExplanationCountdown()
        if (this.stage() === 'REVEAL' || this.stage() === 'LEADERBOARD') {
          this.startNextTransition()
        }
      }
      else {
        this.explanationTimer.set(current - 1)
      }
    }, 1000)
  }

  private stopExplanationCountdown(): void {
    if (this.explanationTimerInterval) {
      clearInterval(this.explanationTimerInterval)
      this.explanationTimerInterval = null
    }
  }

  private startNextTransition(): void {
    this.stopNextTransition()
    if (
      this.progressionMode() !== 'AUTOMATIC'
      || (this.stage() !== 'REVEAL' && this.stage() !== 'LEADERBOARD')
    ) {
      return
    }
    this.transitionElapsedMs = 0
    this.transitionProgressPercent.set(0)
    this.isTransitioningNext.set(true)

    this.transitionInterval = setInterval(() => {
      if (this.isPaused()) {
        return
      }
      this.transitionElapsedMs += 50
      const pct = Math.min(100, (this.transitionElapsedMs / this.transitionDurationMs) * 100)
      this.transitionProgressPercent.set(pct)
      if (this.transitionElapsedMs >= this.transitionDurationMs) {
        this.stopNextTransition()
        if (this.stage() === 'REVEAL' || this.stage() === 'LEADERBOARD') {
          this.nextStep()
        }
      }
    }, 50)
  }

  private stopNextTransition(): void {
    if (this.transitionInterval) {
      clearInterval(this.transitionInterval)
      this.transitionInterval = null
    }
    this.transitionElapsedMs = 0
    this.transitionProgressPercent.set(0)
    this.isTransitioningNext.set(false)
  }

  private currentConnectedSessionId = ''
  private isConnectingSse = false

  private scheduleSseReconnect(id: string): void {
    this.sseReconnecting.set(true)
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
    }
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 15000)
    this.reconnectAttempts++
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null
      this.connectSse(id)
    }, delay)
  }

  private connectSse(id: string): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return
    }
    if (
      this.eventSource
      && this.currentConnectedSessionId === id
      && this.eventSource.readyState !== EventSource.CLOSED
    ) {
      return
    }
    if (this.isConnectingSse && this.currentConnectedSessionId === id) {
      return
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }
    this.currentConnectedSessionId = id
    this.isConnectingSse = true

    this.sessionService.createEventsTicket(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (this.currentConnectedSessionId !== id) {
          this.isConnectingSse = false
          return
        }
        this.isConnectingSse = false

        if (isFailure(output) || !output.result.ticket) {
          const err = isFailure(output)
            ? output.error
            : new ServiceError('Ticket SSE manquant')
          if (err instanceof UnauthorizedError || err instanceof ForbidenError) {
            this.sseReconnecting.set(false)
            this.handleCommandFailure(err, 'Impossible de se connecter au flux en direct')
            return
          }
          this.scheduleSseReconnect(id)
          return
        }

        this.openSseStream(id, output.result.ticket)
      })
  }

  private openSseStream(id: string, ticket: string): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return
    }
    const apiUrl = this.config.appConfig.value().apiUrl
    this.eventSource = new EventSource(
      `${apiUrl}/sessions/${id}/events?ticket=${encodeURIComponent(ticket)}&ngsw-bypass=true`,
    )

    const parseAndHandle = (data: string) => {
      try {
        const envelope: SseEnvelope = JSON.parse(data)
        this.handleEvent(envelope)
      }
      catch (e) {
        console.debug('Failed to parse SSE payload', e)
      }
    }

    this.eventSource.onopen = () => {
      this.reconnectAttempts = 0
      this.sseReconnecting.set(false)
    }

    this.eventSource.onerror = (err) => {
      console.warn('SSE connection error, scheduling reconnect...', err)
      if (this.eventSource?.readyState !== EventSource.OPEN) {
        this.sseReconnecting.set(true)
      }
      if (this.eventSource?.readyState === EventSource.CLOSED) {
        this.eventSource.close()
        this.eventSource = null
        this.scheduleSseReconnect(id)
      }
    }

    this.eventSource.onmessage = (event: MessageEvent) => {
      parseAndHandle(event.data)
    }

    const eventNames = [
      'LOBBY_STATE',
      'SESSION_STARTED',
      'QUESTION_START',
      'QUESTION_TIME_WARNING',
      'QUESTION_REVEAL',
      'INTERMEDIATE_LEADERBOARD',
      'ANSWER_RECEIVED',
      'SESSION_ENDED',
      'PARTICIPANT_KICKED',
      'SESSION_PAUSE_STATUS',
    ]

    for (const name of eventNames) {
      this.eventSource.addEventListener(name, (e: MessageEvent) => {
        parseAndHandle(e.data)
      })
    }
  }

  private handleEvent(envelope: SseEnvelope): void {
    switch (envelope.type) {
      case 'LOBBY_STATE':
        if (envelope.payload?.participants) {
          const incoming = envelope.payload.participants.map((p: SseParticipant) => ({
            name: p.name,
            avatarId: p.avatarId ?? null,
          }))
          const hasNewParticipant = incoming.some((p) => {
            const key = p.name.trim().toLowerCase()
            return key.length > 0 && !this.knownParticipantKeys.has(key)
          })
          this.knownParticipantKeys = new Set(
            incoming.map(p => p.name.trim().toLowerCase()).filter(key => key.length > 0),
          )
          this.participants.set(incoming)
          if (hasNewParticipant && this.stage() === 'LOBBY') {
            this.audioEngine.playPlayerJoined()
          }
        }
        break
      case 'SESSION_STARTED':
        this.stage.set('QUESTION')
        break
      case 'QUESTION_START': {
        this.hasReceivedInitialQuestionEvent = true
        const payload = envelope.payload
        if (payload) {
          this.clearEarlyRevealTimeout()
          this.stopExplanationCountdown()
          this.stopNextTransition()
          this.revealedSlideIndex = null
          this.revealSoundPlayedForSlide = null
          this.timeUpPlayedForSlide = null
          this.revealInFlight = false
          this.nextStepInFlight = false
          this.lastKnownActiveTotal = this.participants().length
          this.isPaused.set(false)
          this.showJoinOverlay.set(false)
          this.pausedByJoinOverlay.set(false)
          this.stage.set('QUESTION')
          if (payload.answeredCount !== undefined) {
            this.answersReceived.set(payload.answeredCount)
          }
          else {
            this.answersReceived.set(0)
          }
          if (payload.slideIndex !== undefined) {
            this.currentQuestionIndex.set(payload.slideIndex - 1)
          }
          if (payload.totalSlides !== undefined) {
            this.totalQuestions.set(payload.totalSlides)
          }
          const q = payload.question || payload
          const qType = (q as { type?: string }).type || (payload as { type?: string }).type || ''
          const rawAnswers = q.answers || payload.answers || []
          const picture
            = q.pictureUrl
              || q.pictureFilename
              || payload.pictureUrl
              || payload.pictureFilename
              || (q as { picture?: string }).picture
          const secondaryPictureUrl
            = q.secondaryPictureUrl
              || payload.secondaryPictureUrl
              || undefined
          const backgroundPictureUrl = q.backgroundPictureUrl || payload.backgroundPictureUrl || undefined
          let mappedAnswers = rawAnswers.map((a: SseAnswer, idx: number) => ({
            id: a.id || String(a.index ?? idx),
            label: a.label || a.value || '',
            pictureFilename: a.pictureUrl || a.pictureFilename || (a as { picture?: string }).picture,
            isCorrect: false,
          }))
          if (qType === 'BOOLEAN' && mappedAnswers.length <= 1) {
            mappedAnswers = [
              { id: '0', label: 'Vrai', pictureFilename: undefined, isCorrect: false },
              { id: '1', label: 'Faux', pictureFilename: undefined, isCorrect: false },
            ]
          }
          this.currentQuestion.set({
            id: q.id || payload.questionId || '',
            title: q.label || payload.title || payload.label || '',
            type: qType,
            pictureUrl: picture,
            secondaryPictureUrl,
            backgroundPictureUrl,
            answers: mappedAnswers,
          })
          const seconds = payload.remainingSeconds ?? payload.timerSeconds ?? 30
          const totalDuration = payload.timerSeconds ?? seconds
          this.startCountdown(seconds, payload.deadline)
          this.initialQuestionDuration.set(totalDuration)
          this.audioEngine.playQuestionStart()
          if (!this.isPaused() && this.questionDeadlineMs !== null && this.questionDeadlineMs > Date.now()) {
            this.audioEngine.startQuestionMusic(this.questionDeadlineMs, totalDuration)
          }
          else {
            this.audioEngine.stopQuestionMusic()
          }
        }
        break
      }
      case 'QUESTION_REVEAL': {
        this.hasReceivedInitialQuestionEvent = true
        this.stopCountdown()
        this.clearEarlyRevealTimeout()
        this.audioEngine.stopQuestionMusic()
        this.revealedSlideIndex = this.currentQuestionIndex()
        this.playRevealSoundOnce(this.currentQuestionIndex())
        this.stage.set('REVEAL')
        if (this.progressionMode() === 'AUTOMATIC' && !this.explanationTimerInterval && !this.isTransitioningNext()) {
          this.startExplanationCountdown()
        }
        else if (this.progressionMode() !== 'AUTOMATIC') {
          this.explanationTimer.set(this.explanationDurationSeconds())
        }
        const payload = envelope.payload
        if (payload) {
          const correctIds: string[] = payload.correctAnswerIds || []
          const correctIndices: number[] = payload.correctAnswerIndices || []
          const stats = (
            payload as { answersStats?: { answerIndex: number, count: number, percentage: number }[] }
          ).answersStats || []
          const explanation = (payload as { explanation?: string }).explanation
          const acceptedAnswers: string[] = payload.acceptedAnswers || []

          this.currentQuestion.update((q) => {
            const updatedAnswers = (q.type === 'CASH' && acceptedAnswers.length > 0)
              ? acceptedAnswers.map((label, idx) => {
                  const stat = stats.find(s => s.answerIndex === idx)
                  return {
                    id: String(idx),
                    label,
                    isCorrect: true,
                    count: stat?.count ?? 0,
                    percentage: stat ? Math.round(stat.percentage) : 0,
                  }
                })
              : q.answers.map((a, idx) => {
                  const stat = stats.find(s => s.answerIndex === idx)
                  return {
                    ...a,
                    isCorrect: correctIds.includes(a.id) || correctIndices.includes(idx),
                    count: stat?.count ?? 0,
                    percentage: stat ? Math.round(stat.percentage) : 0,
                  }
                })

            return {
              ...q,
              explanation: explanation || q.explanation,
              acceptedAnswers: acceptedAnswers.length > 0 ? acceptedAnswers : q.acceptedAnswers,
              answers: updatedAnswers,
            }
          })
        }
        break
      }
      case 'INTERMEDIATE_LEADERBOARD': {
        const payload = envelope.payload as {
          slideIndex?: number
          leaderboard?: IntermediateLeaderboardEntry[]
        } | undefined
        if (payload?.leaderboard) {
          this.intermediateLeaderboard.set(payload.leaderboard)
        }
        break
      }
      case 'ANSWER_RECEIVED': {
        const payload = envelope.payload as {
          slideIndex?: number
          answeredCount?: number
          totalCount?: number
        } | undefined
        if (payload && payload.answeredCount !== undefined) {
          this.answersReceived.set(payload.answeredCount)
          const total = payload.totalCount ?? this.participants().length
          this.lastKnownActiveTotal = total
          this.maybeScheduleEarlyReveal(payload.answeredCount, total)
        }
        break
      }
      case 'PARTICIPANT_KICKED': {
        const payload = envelope.payload as { participantName?: string } | undefined
        if (payload?.participantName) {
          const kickedName = payload.participantName.trim().toLowerCase()
          this.knownParticipantKeys.delete(kickedName)
          this.participants.update(list => list.filter(p => p.name.trim().toLowerCase() !== kickedName))
        }
        break
      }
      case 'SESSION_PAUSE_STATUS': {
        const payload = envelope.payload as { isPaused?: boolean, showJoinCode?: boolean } | undefined
        if (payload?.isPaused !== undefined) {
          this.isPaused.set(payload.isPaused)
          this.showJoinOverlay.set(Boolean(payload.isPaused && payload.showJoinCode))
          if (!payload.isPaused) {
            this.pausedByJoinOverlay.set(false)
          }
          this.syncPauseTiming(payload.isPaused)
        }
        break
      }
      case 'SESSION_ENDED': {
        this.hasReceivedInitialQuestionEvent = true
        this.stopCountdown()
        this.clearEarlyRevealTimeout()
        this.stopExplanationCountdown()
        this.stopNextTransition()
        this.nextStepInFlight = false
        this.revealInFlight = false
        this.isPaused.set(false)
        this.showJoinOverlay.set(false)
        this.pausedByJoinOverlay.set(false)
        this.stage.set('PODIUM')
        const payload = envelope.payload as {
          finalLeaderboard?: {
            participantName: string
            avatarId?: string | null
            score?: number
            totalScore?: number
          }[]
          metrics?: { totalParticipants: number, averageScore: number, globalSuccessRate: number }
        } | undefined
        if (payload?.metrics) {
          this.classMetrics.set(payload.metrics)
        }
        if (payload?.finalLeaderboard && payload.finalLeaderboard.length > 0) {
          const seen = new Set<string>()
          const cleanLeaderboard: LeaderboardItem[] = []
          for (const item of payload.finalLeaderboard) {
            const key = (item.participantName || '').trim().toLowerCase()
            if (key && !seen.has(key)) {
              seen.add(key)
              cleanLeaderboard.push({
                name: item.participantName || '',
                avatarId: item.avatarId ?? null,
                score: item.totalScore ?? item.score ?? 0,
              })
            }
          }
          this.leaderboard.set(cleanLeaderboard)
        }
        this.fetchScores()
        this.launchPodiumAnimation()
        break
      }
    }
  }

  private fetchScores(): void {
    this.sessionService.getScores(this.sessionId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((output) => {
      if (isFailure(output)) {
        this.handleCommandFailure(output.error, 'Impossible de récupérer les scores')
        return
      }
      const leaderboard = output.result.leaderboard || []
      const seen = new Set<string>()
      const cleanLeaderboard: LeaderboardItem[] = []
      for (const item of leaderboard) {
        const key = (item.participantName || '').trim().toLowerCase()
        if (key && !seen.has(key)) {
          seen.add(key)
          cleanLeaderboard.push({
            name: item.participantName || '',
            avatarId: item.avatarId ?? null,
            score: item.score ?? 0,
          })
        }
      }
      this.leaderboard.set(cleanLeaderboard)
      const existingMetrics = this.classMetrics()
      if (!existingMetrics && cleanLeaderboard.length > 0) {
        const totalScore = cleanLeaderboard.reduce((acc, cur) => acc + (cur.score ?? 0), 0)
        const avg = Math.round(totalScore / cleanLeaderboard.length)
        this.classMetrics.set({
          totalParticipants: cleanLeaderboard.length,
          averageScore: avg,
          globalSuccessRate: 0,
        })
      }
      const needsReport = !existingMetrics || existingMetrics.globalSuccessRate == null
      if (needsReport) {
        this.sessionService.getSessionReport(this.sessionId())
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((reportOutput) => {
            if (isSuccess(reportOutput)) {
              const report = reportOutput.result
              this.classMetrics.set({
                totalParticipants: report.totalParticipants ?? cleanLeaderboard.length,
                averageScore: Math.round(report.averageScore ?? 0),
                globalSuccessRate: report.averageAccuracyRate ?? 0,
              })
            }
          })
      }
    })
  }

  protected startQuiz(): void {
    void this.audioEngine.unlock()
    const previousStage = this.stage()
    this.stage.set('QUESTION')
    this.sessionService.startSession(this.sessionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.stage.set(previousStage)
          this.handleCommandFailure(output.error, 'Impossible de démarrer la session')
        }
      })
  }

  private playRevealSoundOnce(slideIndex: number): void {
    if (this.revealSoundPlayedForSlide === slideIndex) {
      return
    }
    this.revealSoundPlayedForSlide = slideIndex
    this.audioEngine.playReveal()
  }

  protected revealAnswers(): void {
    const slideIdx = this.currentQuestionIndex()
    if (this.revealInFlight || this.revealedSlideIndex === slideIdx) {
      return
    }
    void this.audioEngine.unlock()
    this.clearEarlyRevealTimeout()
    this.stopCountdown()
    this.audioEngine.stopQuestionMusic()
    const previousStage = this.stage()
    const previousRevealedSlideIndex = this.revealedSlideIndex
    this.revealInFlight = true
    this.revealedSlideIndex = slideIdx
    this.playRevealSoundOnce(slideIdx)
    this.stage.set('REVEAL')
    this.sessionService.revealAnswers(this.sessionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        this.revealInFlight = false
        if (isFailure(output)) {
          this.revealedSlideIndex = previousRevealedSlideIndex
          this.revealSoundPlayedForSlide = null
          this.stage.set(previousStage)
          this.handleCommandFailure(output.error, 'Impossible de révéler les réponses')
          return
        }
        if (
          this.progressionMode() === 'AUTOMATIC'
          && this.stage() === 'REVEAL'
          && !this.explanationTimerInterval
          && !this.isTransitioningNext()
        ) {
          this.startExplanationCountdown()
        }
      })
  }

  protected downloadCsv(): void {
    this.sessionService.exportCsv(this.sessionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.handleCommandFailure(output.error, 'Échec du téléchargement du fichier CSV')
          return
        }
        const url = window.URL.createObjectURL(output.result)
        const a = document.createElement('a')
        a.href = url
        a.download = `session-${this.sessionId()}-resultats.csv`
        a.click()
        window.URL.revokeObjectURL(url)
      })
  }

  protected nextStep(): void {
    if (this.nextStepInFlight) {
      return
    }
    void this.audioEngine.unlock()
    this.audioEngine.stopQuestionMusic()
    this.nextStepInFlight = true
    this.stopExplanationCountdown()
    this.stopNextTransition()
    this.sessionService.nextQuestion(this.sessionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.nextStepInFlight = false
          this.handleCommandFailure(output.error, 'Impossible de passer à la question suivante')
        }
      })
  }

  protected isLastQuestion(): boolean {
    return this.currentQuestionIndex() + 1 >= this.totalQuestions()
  }

  protected readonly playerToKick = signal<string | null>(null)
  protected readonly banNicknameOnKick = signal(false)

  protected requestKick(name: string): void {
    this.banNicknameOnKick.set(false)
    this.playerToKick.set(name)
  }

  protected cancelKick(): void {
    this.playerToKick.set(null)
    this.banNicknameOnKick.set(false)
  }

  protected onBanNicknameChange(event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.banNicknameOnKick.set(Boolean(target?.checked))
  }

  protected confirmKick(): void {
    const name = this.playerToKick()
    const banNickname = this.banNicknameOnKick()
    if (name) {
      this.kick(name, banNickname)
      this.playerToKick.set(null)
      this.banNicknameOnKick.set(false)
    }
  }

  protected kick(name: string, banNickname = false): void {
    this.sessionService.kickParticipant(this.sessionId(), name, banNickname)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        if (isFailure(output)) {
          this.handleCommandFailure(output.error, 'Impossible d’exclure le participant')
          return
        }

        if (banNickname) {
          this.messageService?.add({
            severity: 'info',
            summary: 'Pseudo banni définitivement',
            detail: `« ${name} » et ses variantes ne pourront plus être utilisés.`,
            life: 4000,
          })
        }
      })
  }

  protected toggleFullscreen(): void {
    if (typeof document !== 'undefined') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => void 0)
      }
      else {
        document.exitFullscreen().catch(() => void 0)
      }
    }
  }

  protected getInitials(name: string): string {
    return name ? name.slice(0, 2).toUpperCase() : '?'
  }

  protected getParticipantColor(name: string): string {
    const colors = [
      'bg-rose-500 text-white',
      'bg-blue-500 text-white',
      'bg-amber-500 text-white',
      'bg-emerald-500 text-white',
      'bg-purple-500 text-white',
      'bg-pink-500 text-white',
      'bg-cyan-500 text-white',
    ]
    let hash = 0
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash)
    }
    return colors[Math.abs(hash) % colors.length]
  }

  protected getChoiceForm(index: number): QuestionIconType {
    const isBool
      = this.currentQuestion().type === 'BOOLEAN'
        || (this.currentQuestion().answers.length === 2
          && this.currentQuestion().answers[0].label === 'Vrai')
    if (isBool) {
      return index === 0 ? QuestionIconType.Circle : QuestionIconType.Cross
    }
    const forms = [
      QuestionIconType.Circle,
      QuestionIconType.Diamond,
      QuestionIconType.Cross,
      QuestionIconType.Hexagon,
      QuestionIconType.Triangle,
      QuestionIconType.Square,
      QuestionIconType.Star,
      QuestionIconType.Pentagon,
    ]
    return forms[index % forms.length]
  }

  protected getSymbol(index: number): string {
    return String(index + 1)
  }

  protected getChoiceColorClass(index: number): string {
    const isBool
      = this.currentQuestion().type === 'BOOLEAN'
        || (this.currentQuestion().answers.length === 2
          && this.currentQuestion().answers[0].label === 'Vrai')
    if (isBool) {
      return index === 0 ? 'choice-green' : 'choice-red'
    }
    const colors = [
      'choice-red',
      'choice-blue',
      'choice-yellow',
      'choice-green',
      'choice-purple',
      'choice-cyan',
      'choice-pink',
      'choice-teal',
    ]
    return colors[index % colors.length]
  }
}
