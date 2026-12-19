import { DOCUMENT } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core'

import { Button } from '@openng/optimus-ui/button'

import { isValidYoutubeVideoId } from '@quezap/core/utils/youtube-url'

export interface YoutubePlayerInstance {
  playVideo(): void
  pauseVideo(): void
  stopVideo(): void
  mute(): void
  unMute(): void
  isMuted(): boolean
  setVolume(volume: number): void
  getVolume(): number
  getPlayerState(): number
  destroy(): void
}

export interface YoutubePlayerOptions {
  host?: string
  width?: string | number
  height?: string | number
  videoId: string
  playerVars?: {
    autoplay?: 0 | 1
    loop?: 0 | 1
    playlist?: string
    controls?: 0 | 1
    modestbranding?: 0 | 1
    rel?: 0 | 1
    playsinline?: 0 | 1
  }
  events?: {
    onReady?: (event: { target: YoutubePlayerInstance }) => void
    onStateChange?: (event: { data: number, target: YoutubePlayerInstance }) => void
    onError?: (event: { data: number }) => void
  }
}

export interface YoutubeNamespace {
  Player: new (element: HTMLElement | string, options: YoutubePlayerOptions) => YoutubePlayerInstance
  PlayerState?: {
    UNSTARTED: number
    ENDED: number
    PLAYING: number
    PAUSED: number
    BUFFERING: number
    CUED: number
  }
}

interface YoutubeWindow extends Window {
  YT?: YoutubeNamespace
  onYouTubeIframeAPIReady?: () => void
}

const YOUTUBE_API_SCRIPT_ID = 'quezap-youtube-iframe-api'
const YOUTUBE_API_SCRIPT_SRC = 'https://www.youtube.com/iframe_api'
const YOUTUBE_NOCOOKIE_HOST = 'https://www.youtube-nocookie.com'
const AUTOPLAY_CHECK_DELAY_MS = 1200
const DEFAULT_VOLUME = 60

// Standard YouTube IFrame API player states
const YT_STATE_ENDED = 0
const YT_STATE_PLAYING = 1
const YT_STATE_PAUSED = 2
const YT_STATE_BUFFERING = 3

@Component({
  selector: 'quizz-lobby-youtube-player',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (validVideoId()) {
      <div
        class="flex flex-wrap items-center gap-3 rounded-xl border border-surface-200 bg-white/95
          px-3.5 py-2.5 shadow-sm backdrop-blur dark:border-surface-700/80 dark:bg-surface-900/95"
        role="region"
        aria-label="Musique d'attente YouTube"
      >
        <!-- Visually hidden host for the YouTube IFrame -->
        <div
          #playerHost
          class="pointer-events-none absolute h-px w-px overflow-hidden opacity-0"
          aria-hidden="true"
        ></div>

        <div class="flex items-center gap-2">
          <span
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600
              dark:bg-rose-950/70 dark:text-rose-400"
            aria-hidden="true"
          >
            <i class="pi pi-youtube text-sm"></i>
          </span>
          <div class="leading-tight">
            <p class="text-xs font-bold text-slate-900 dark:text-white">
              Musique du lobby
            </p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              @if (hasError()) {
                Vidéo indisponible
              }
              @else if (isPlaying()) {
                Lecture en boucle
              }
              @else if (autoplayBlocked()) {
                Lecture bloquée par le navigateur
              }
              @else if (isReady()) {
                En pause
              }
              @else {
                Chargement…
              }
            </p>
          </div>
        </div>

        @if (autoplayBlocked() && !isPlaying()) {
          <p-button
            label="Lancer la musique du lobby"
            icon="pi pi-play"
            size="small"
            severity="primary"
            (onClick)="startFromFallback()"
          />
        }
        @else {
          <p-button
            size="small"
            severity="secondary"
            outlined
            [icon]="isPlaying() ? 'pi pi-pause' : 'pi pi-play'"
            [label]="isPlaying() ? 'Pause' : 'Lecture'"
            [ariaLabel]="isPlaying() ? 'Mettre en pause la musique du lobby' : 'Lire la musique du lobby'"
            [disabled]="!isReady() || hasError()"
            (onClick)="togglePlay()"
          />
        }

        <div class="flex items-center gap-2">
          <p-button
            size="small"
            severity="secondary"
            outlined
            [icon]="isMuted() ? 'pi pi-volume-off' : 'pi pi-volume-up'"
            [ariaLabel]="isMuted() ? 'Réactiver le son YouTube' : 'Couper le son YouTube'"
            [attr.aria-pressed]="isMuted()"
            [disabled]="!isReady() || hasError()"
            (onClick)="toggleMute()"
          />

          <input
            type="range"
            min="0"
            max="100"
            step="1"
            class="h-1.5 w-24 cursor-pointer accent-indigo-600 dark:accent-indigo-400"
            aria-label="Volume de la musique du lobby"
            [value]="volume()"
            [disabled]="!isReady() || hasError()"
            (input)="onVolumeInput($event)"
          />
          <span class="w-9 text-right font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {{ isMuted() ? '0 %' : volume() + ' %' }}
          </span>
        </div>
      </div>
    }
  `,
})
export class LobbyYoutubePlayer implements OnDestroy {
  private readonly document = inject(DOCUMENT)
  private readonly playerHost = viewChild<ElementRef<HTMLDivElement>>('playerHost')

  readonly videoId = input<string | null>(null)
  readonly autoplay = input<boolean>(true)

  protected readonly validVideoId = computed(() => {
    const raw = this.videoId()
    return isValidYoutubeVideoId(raw) ? raw : null
  })

  protected readonly isReady = signal(false)
  protected readonly isPlaying = signal(false)
  protected readonly isMuted = signal(false)
  protected readonly volume = signal(DEFAULT_VOLUME)
  protected readonly autoplayBlocked = signal(false)
  protected readonly hasError = signal(false)

  private player: YoutubePlayerInstance | null = null
  private autoplayCheckTimer: ReturnType<typeof setTimeout> | null = null
  private userPaused = false
  private destroyed = false
  private activeMountToken = 0

  constructor() {
    effect(() => {
      const id = this.validVideoId()
      const hostEl = this.playerHost()?.nativeElement

      this.teardownPlayer()
      this.resetState()

      if (!id || !hostEl) {
        return
      }

      const mountToken = ++this.activeMountToken
      void this.loadYoutubeApi().then(() => {
        if (this.destroyed || mountToken !== this.activeMountToken) {
          return
        }
        this.mountPlayer(hostEl, id)
      })
    })
  }

  ngOnDestroy(): void {
    this.destroyed = true
    this.activeMountToken += 1
    this.teardownPlayer()
  }

  protected togglePlay(): void {
    if (!this.player || !this.isReady()) {
      return
    }
    if (this.isPlaying()) {
      this.userPaused = true
      this.autoplayBlocked.set(false)
      this.player.pauseVideo()
      this.isPlaying.set(false)
    }
    else {
      this.userPaused = false
      this.autoplayBlocked.set(false)
      this.player.playVideo()
    }
  }

  protected startFromFallback(): void {
    if (!this.player) {
      return
    }
    this.userPaused = false
    this.autoplayBlocked.set(false)
    if (!this.isMuted()) {
      this.player.unMute()
    }
    this.player.setVolume(this.volume())
    this.player.playVideo()
  }

  protected toggleMute(): void {
    if (!this.player || !this.isReady()) {
      return
    }
    if (this.isMuted()) {
      this.player.unMute()
      this.isMuted.set(false)
    }
    else {
      this.player.mute()
      this.isMuted.set(true)
    }
  }

  protected onVolumeInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    if (!target) {
      return
    }
    const nextVolume = Math.min(100, Math.max(0, Math.round(Number(target.value))))
    if (!Number.isFinite(nextVolume)) {
      return
    }
    this.volume.set(nextVolume)

    if (this.player && this.isReady()) {
      if (nextVolume > 0 && this.isMuted()) {
        this.player.unMute()
        this.isMuted.set(false)
      }
      this.player.setVolume(nextVolume)
    }
  }

  private loadYoutubeApi(): Promise<void> {
    const win = this.document.defaultView as YoutubeWindow | null
    if (!win) {
      return Promise.resolve()
    }

    if (win.YT?.Player) {
      return Promise.resolve()
    }

    return new Promise<void>((resolve) => {
      const previousReady = win.onYouTubeIframeAPIReady
      win.onYouTubeIframeAPIReady = () => {
        previousReady?.()
        resolve()
      }

      if (!this.document.getElementById(YOUTUBE_API_SCRIPT_ID)) {
        const script = this.document.createElement('script')
        script.id = YOUTUBE_API_SCRIPT_ID
        script.src = YOUTUBE_API_SCRIPT_SRC
        script.async = true
        this.document.head.appendChild(script)
      }
    })
  }

  private mountPlayer(hostElement: HTMLElement, videoId: string): void {
    const win = this.document.defaultView as YoutubeWindow | null
    if (!win?.YT?.Player) {
      return
    }

    // Create a fresh child container so YT.Player.destroy() does not remove our #playerHost element
    const container = this.document.createElement('div')
    hostElement.replaceChildren(container)

    this.player = new win.YT.Player(container, {
      host: YOUTUBE_NOCOOKIE_HOST,
      width: 1,
      height: 1,
      videoId,
      playerVars: {
        autoplay: this.autoplay() ? 1 : 0,
        loop: 1,
        playlist: videoId,
        controls: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
      },
      events: {
        onReady: (event) => {
          if (this.destroyed) {
            return
          }
          this.isReady.set(true)
          event.target.setVolume(this.volume())
          if (this.isMuted()) {
            event.target.mute()
          }
          if (this.autoplay()) {
            this.attemptAutoplay(event.target)
          }
        },
        onStateChange: (event) => {
          if (this.destroyed) {
            return
          }
          if (event.data === YT_STATE_PLAYING) {
            this.clearAutoplayTimer()
            this.isPlaying.set(true)
            this.autoplayBlocked.set(false)
          }
          else if (event.data === YT_STATE_PAUSED) {
            this.isPlaying.set(false)
          }
          else if (event.data === YT_STATE_ENDED) {
            // Reinforce loop playback across browsers
            event.target.playVideo()
          }
        },
        onError: () => {
          if (this.destroyed) {
            return
          }
          this.clearAutoplayTimer()
          this.hasError.set(true)
          this.isPlaying.set(false)
        },
      },
    })
  }

  private attemptAutoplay(target: YoutubePlayerInstance): void {
    try {
      target.playVideo()
    }
    catch {
      this.autoplayBlocked.set(true)
      return
    }

    this.clearAutoplayTimer()
    this.autoplayCheckTimer = setTimeout(() => {
      this.autoplayCheckTimer = null
      if (this.destroyed || this.userPaused || !this.player) {
        return
      }
      const state = this.player.getPlayerState()
      if (state !== YT_STATE_PLAYING && state !== YT_STATE_BUFFERING) {
        this.autoplayBlocked.set(true)
      }
    }, AUTOPLAY_CHECK_DELAY_MS)
  }

  private clearAutoplayTimer(): void {
    if (this.autoplayCheckTimer !== null) {
      clearTimeout(this.autoplayCheckTimer)
      this.autoplayCheckTimer = null
    }
  }

  private resetState(): void {
    this.isReady.set(false)
    this.isPlaying.set(false)
    this.autoplayBlocked.set(false)
    this.hasError.set(false)
    this.userPaused = false
  }

  private teardownPlayer(): void {
    this.clearAutoplayTimer()
    if (!this.player) {
      return
    }
    const instance = this.player
    this.player = null
    try {
      instance.stopVideo()
    }
    catch {
      // Ignore stop errors if iframe already detached
    }
    try {
      instance.destroy()
    }
    catch {
      // Ignore destroy errors if iframe already detached
    }
  }
}
