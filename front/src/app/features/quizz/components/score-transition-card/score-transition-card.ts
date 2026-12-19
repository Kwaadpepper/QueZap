import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core'

import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { SlideProgress } from '../../services/session-observer/session-observer'
import { PlayerProgressStats } from '../../stores/active-session'

const SCORE_ANIMATION_DURATION_MS = 650

export function formatFrenchRankOrdinal(rank: number): string {
  return rank === 1 ? '1ʳᵉ' : `${rank}ᵉ`
}

@Component({
  selector: 'quizz-score-transition-card',
  imports: [UiIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (slideProgress() || stats()) {
      <section
        class="flex flex-col gap-3.5 rounded-3xl border border-indigo-400/45 bg-slate-900/95 p-4
          text-white shadow-2xl backdrop-blur-xl sm:p-5"
        aria-label="Ta progression dans la session"
      >
        @if (slideProgress(); as progress) {
          <div class="flex flex-col gap-1.5">
            <div
              class="flex items-center justify-between text-xs font-extrabold tracking-wide
                text-indigo-200 uppercase"
            >
              <span>Question {{ progress.current }} / {{ progress.total }}</span>
              <span class="font-mono text-indigo-300">{{ progressPercent() }}%</span>
            </div>
            <div
              class="h-2 w-full overflow-hidden rounded-full border border-slate-700/80 bg-slate-800"
              role="progressbar"
              aria-label="Progression du quiz"
              aria-valuemin="0"
              [attr.aria-valuenow]="progress.current"
              [attr.aria-valuemax]="progress.total"
            >
              <div
                class="h-full rounded-full bg-gradient-to-r from-indigo-400 via-violet-400
                  to-emerald-400 transition-[width] duration-500 ease-out"
                [style.width.%]="progressPercent()"
              ></div>
            </div>
          </div>
        }

        @if (stats(); as s) {
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-baseline gap-2">
              <span class="font-mono text-3xl font-black tracking-tight text-white tabular-nums sm:text-4xl">
                {{ displayedScore() }}
              </span>
              <span class="text-sm font-extrabold text-slate-400 uppercase">pts</span>
            </div>

            <div class="flex flex-wrap items-center gap-1.5">
              @if (s.delta > 0) {
                <span
                  class="inline-flex items-center rounded-xl border border-emerald-400/50
                    bg-emerald-500/20 px-2.5 py-1 font-mono text-xs font-black text-emerald-300 shadow-sm"
                >
                  +{{ s.delta }} pts
                </span>
              }

              @if (s.streak >= 2) {
                <span
                  class="inline-flex items-center gap-1 rounded-xl border border-amber-400/50
                    bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300 shadow-sm"
                >
                  <quizz-ui-icon name="flame" size="xs" />
                  <span>Série ×{{ s.streak }}</span>
                </span>
              }
            </div>
          </div>

          <div
            class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border
              border-slate-700/80 bg-slate-800/75 px-3.5 py-2.5 text-xs sm:text-sm"
          >
            <span class="inline-flex items-center gap-1.5 font-black text-indigo-200">
              <quizz-ui-icon name="trophy" size="xs" class="text-amber-400" />
              <span class="font-mono">#{{ s.rank }} / {{ s.totalPlayers }}</span>
            </span>

            @if (emulationMessage(); as gapMsg) {
              <span
                class="inline-flex items-center gap-1 font-bold"
                [class.text-amber-300]="s.playerAhead === null"
                [class.text-emerald-300]="s.playerAhead !== null && s.playerAhead.pointsGap === 0"
                [class.text-slate-200]="s.playerAhead !== null && s.playerAhead.pointsGap > 0"
              >
                @if (s.playerAhead === null) {
                  <quizz-ui-icon name="sparkles" size="xs" />
                }
                <span>{{ gapMsg }}</span>
              </span>
            }
          </div>
        }
      </section>
    }
  `,
})
export class ScoreTransitionCard {
  private readonly destroyRef = inject(DestroyRef)

  readonly stats = input<PlayerProgressStats | undefined>(undefined)
  readonly slideProgress = input<SlideProgress | undefined>(undefined)

  protected readonly displayedScore = signal<number>(0)

  protected readonly progressPercent = computed<number>(() => {
    const progress = this.slideProgress()
    if (!progress || progress.total <= 0) {
      return 0
    }
    return Math.min(100, Math.max(0, Math.round((progress.current / progress.total) * 100)))
  })

  protected readonly emulationMessage = computed<string | null>(() => {
    const s = this.stats()
    if (!s) {
      return null
    }
    if (s.playerAhead === null) {
      return 'En tête du classement !'
    }
    const ordinal = formatFrenchRankOrdinal(s.playerAhead.rank)
    if (s.playerAhead.pointsGap === 0) {
      return `À égalité avec la ${ordinal} place !`
    }
    return `À ${s.playerAhead.pointsGap} pts de la ${ordinal} place`
  })

  private activeRafId: number | null = null

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.cancelActiveAnimation()
    })

    effect((onCleanup) => {
      const s = this.stats()
      this.cancelActiveAnimation()

      if (!s) {
        this.displayedScore.set(0)
        return
      }

      const from = s.previousScore
      const to = s.score
      const prefersReducedMotion = typeof window !== 'undefined'
        && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

      if (prefersReducedMotion || from === to || typeof requestAnimationFrame === 'undefined') {
        this.displayedScore.set(to)
        return
      }

      this.displayedScore.set(from)
      const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now()

      const tick = (now: number) => {
        const elapsed = Math.max(0, now - startTime)
        const ratio = Math.min(1, elapsed / SCORE_ANIMATION_DURATION_MS)
        const eased = 1 - Math.pow(1 - ratio, 3)
        const value = Math.round(from + (to - from) * eased)
        this.displayedScore.set(value)

        if (ratio < 1) {
          this.activeRafId = requestAnimationFrame(tick)
        }
        else {
          this.activeRafId = null
          this.displayedScore.set(to)
        }
      }

      this.activeRafId = requestAnimationFrame(tick)

      onCleanup(() => {
        this.cancelActiveAnimation()
      })
    })
  }

  private cancelActiveAnimation(): void {
    if (this.activeRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.activeRafId)
      this.activeRafId = null
    }
  }
}
