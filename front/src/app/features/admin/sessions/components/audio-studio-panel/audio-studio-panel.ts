import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChildren,
} from '@angular/core'

import { Button } from '@openng/optimus-ui/button'

import {
  AUDIO_PRESET_OPTIONS,
  AudioPreset,
  QuizAudioEngine,
} from '../../services/quiz-audio-engine/quiz-audio-engine'

@Component({
  selector: 'quizz-audio-studio-panel',
  imports: [Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="rounded-2xl border border-surface-200 bg-white p-4 shadow-sm
        dark:border-surface-700/80 dark:bg-surface-900"
      aria-label="Studio audio du quiz"
    >
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span
            class="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600
              dark:bg-indigo-950/80 dark:text-indigo-300"
            aria-hidden="true"
          >
            <i
              class="pi text-sm"
              [class.pi-volume-off]="audioEngine.muted()"
              [class.pi-volume-up]="!audioEngine.muted()"
            ></i>
          </span>
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Ambiance sonore
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Synthèse Web Audio en direct, synchronisée au chronomètre
            </p>
          </div>
        </div>

        @if (audioEngine.isPlaying()) {
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50
              px-2.5 py-0.5 text-xs font-semibold text-emerald-700
              dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
          >
            <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"></span>
            En lecture
          </span>
        }
      </div>

      <!-- Visual preset selector -->
      <div
        role="radiogroup"
        aria-label="Choisir un preset musical"
        class="grid gap-2"
        [class.grid-cols-2]="compact()"
        [class.sm:grid-cols-5]="compact()"
        [class.grid-cols-1]="!compact()"
        [class.sm:grid-cols-2]="!compact()"
        [class.lg:grid-cols-5]="!compact()"
      >
        @for (option of presetOptions; track option.id; let idx = $index) {
          <button
            #presetBtn
            type="button"
            role="radio"
            class="flex cursor-pointer flex-col items-start gap-1 rounded-xl border p-3 text-left transition
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
            [class.border-indigo-500]="activePreset() === option.id"
            [class.bg-indigo-50/80]="activePreset() === option.id"
            [class.dark:border-indigo-400]="activePreset() === option.id"
            [class.dark:bg-indigo-950/60]="activePreset() === option.id"
            [class.border-surface-200]="activePreset() !== option.id"
            [class.bg-surface-50/50]="activePreset() !== option.id"
            [class.hover:border-indigo-300]="activePreset() !== option.id"
            [class.dark:border-surface-700]="activePreset() !== option.id"
            [class.dark:bg-surface-800/40]="activePreset() !== option.id"
            [attr.aria-checked]="activePreset() === option.id"
            [attr.tabindex]="activePreset() === option.id ? 0 : -1"
            (click)="selectPreset(option.id)"
            (keydown)="onPresetKeydown($event, idx)"
          >
            <div class="flex w-full items-center justify-between gap-2">
              <span
                class="flex items-center gap-1.5 text-sm font-semibold"
                [class.text-indigo-700]="activePreset() === option.id"
                [class.dark:text-indigo-300]="activePreset() === option.id"
                [class.text-slate-800]="activePreset() !== option.id"
                [class.dark:text-slate-100]="activePreset() !== option.id"
              >
                <i class="pi text-xs" aria-hidden="true" [class]="option.icon"></i>
                <span>{{ option.label }}</span>
              </span>

              @if (activePreset() === option.id) {
                <i class="pi pi-check-circle text-xs text-indigo-600 dark:text-indigo-400" aria-hidden="true"></i>
              }
            </div>

            @if (!compact()) {
              <span class="text-xs leading-snug text-slate-600 dark:text-slate-400">
                {{ option.description }}
              </span>
            }

            @if (option.baseBpm > 0) {
              <span class="mt-auto font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {{ option.baseBpm }}→{{ option.urgentBpm }} BPM
              </span>
            }
            @else {
              <span class="mt-auto font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Bruitages seuls
              </span>
            }
          </button>
        }
      </div>

      <!-- Volume & Mute controls -->
      <div
        class="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-surface-200
          bg-surface-50/70 px-3 py-2.5 dark:border-surface-700 dark:bg-surface-800/60"
      >
        <p-button
          size="small"
          severity="secondary"
          outlined
          [icon]="audioEngine.muted() ? 'pi pi-volume-off' : 'pi pi-volume-up'"
          [label]="audioEngine.muted() ? 'Muet' : 'Son actif'"
          [ariaLabel]="audioEngine.muted() ? 'Réactiver le son' : 'Couper le son'"
          [attr.aria-pressed]="audioEngine.muted()"
          (onClick)="toggleMute()"
        />

        <div class="flex min-w-44 grow items-center gap-3">
          <label
            for="audio-studio-volume"
            class="text-xs font-semibold whitespace-nowrap text-slate-700 dark:text-slate-300"
          >
            Volume
          </label>
          <input
            id="audio-studio-volume"
            type="range"
            min="0"
            max="100"
            step="1"
            class="h-2 w-full cursor-pointer accent-indigo-600 dark:accent-indigo-400"
            aria-label="Volume sonore"
            [value]="volumePercent()"
            (input)="onVolumeInput($event)"
          />
          <span
            class="w-11 text-right font-mono text-xs font-semibold text-slate-700 dark:text-slate-200"
            aria-live="polite"
          >
            {{ audioEngine.muted() ? '0 %' : volumePercent() + ' %' }}
          </span>
        </div>
      </div>

      <!-- Instant preview buttons -->
      <div class="mt-3 flex flex-wrap items-center gap-2">
        <p-button
          size="small"
          severity="primary"
          outlined
          [icon]="audioEngine.isPlaying() ? 'pi pi-stop' : 'pi pi-play'"
          [label]="audioEngine.isPlaying() ? 'Arrêter l’aperçu' : 'Tester la musique'"
          [disabled]="activePreset() === 'NONE' && !audioEngine.isPlaying()"
          (onClick)="onPreviewMusic()"
        />

        <p-button
          label="Bruitage départ"
          icon="pi pi-flag"
          size="small"
          severity="secondary"
          outlined
          (onClick)="onPreviewStartSfx()"
        />

        <p-button
          label="Fanfare podium"
          icon="pi pi-trophy"
          size="small"
          severity="secondary"
          outlined
          (onClick)="onPreviewPodiumSfx()"
        />
      </div>
    </section>
  `,
})
export class AudioStudioPanel {
  protected readonly audioEngine = inject(QuizAudioEngine)
  private readonly presetButtons = viewChildren<ElementRef<HTMLButtonElement>>('presetBtn')

  readonly selectedPreset = input<AudioPreset | null>(null)
  readonly compact = input<boolean>(false)
  readonly presetChange = output<AudioPreset>()

  protected readonly presetOptions = AUDIO_PRESET_OPTIONS
  protected readonly activePreset = computed(() => this.audioEngine.preset())
  protected readonly volumePercent = computed(() => Math.round(this.audioEngine.volume() * 100))

  constructor() {
    effect(() => {
      const externalPreset = this.selectedPreset()
      if (externalPreset !== null && externalPreset !== this.audioEngine.preset()) {
        this.audioEngine.setPreset(externalPreset)
      }
    })
  }

  protected selectPreset(preset: AudioPreset): void {
    this.audioEngine.setPreset(preset)
    this.presetChange.emit(preset)
  }

  protected onPresetKeydown(event: KeyboardEvent, currentIndex: number): void {
    const count = this.presetOptions.length
    let nextIndex: number

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = (currentIndex + 1) % count
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = (currentIndex - 1 + count) % count
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = count - 1
        break
      default:
        return
    }

    event.preventDefault()
    const nextOption = this.presetOptions[nextIndex]
    this.selectPreset(nextOption.id)
    const btn = this.presetButtons()[nextIndex]
    btn?.nativeElement.focus()
  }

  protected toggleMute(): void {
    this.audioEngine.toggleMuted()
  }

  protected onVolumeInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    if (!target) {
      return
    }
    const percent = Number(target.value)
    if (!Number.isFinite(percent)) {
      return
    }
    if (percent > 0 && this.audioEngine.muted()) {
      this.audioEngine.setMuted(false)
    }
    this.audioEngine.setVolume(percent / 100)
  }

  protected onPreviewMusic(): void {
    if (this.audioEngine.isPlaying()) {
      this.audioEngine.stopQuestionMusic()
      return
    }
    this.audioEngine.previewPreset(this.activePreset())
  }

  protected onPreviewStartSfx(): void {
    this.audioEngine.playQuestionStart()
  }

  protected onPreviewPodiumSfx(): void {
    this.audioEngine.playPodiumFanfare()
  }
}
