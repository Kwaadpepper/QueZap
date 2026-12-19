import { DestroyRef, inject, Injectable, signal } from '@angular/core'

export type AudioPreset = 'TV_QUIZ' | 'CHILL' | 'TENSION' | 'ARCADE' | 'NONE'

export interface AudioPresetOption {
  readonly id: AudioPreset
  readonly label: string
  readonly description: string
  readonly icon: string
  readonly baseBpm: number
  readonly urgentBpm: number
}

export const AUDIO_PRESETS: readonly AudioPreset[] = [
  'TV_QUIZ',
  'CHILL',
  'TENSION',
  'ARCADE',
  'NONE',
]

export const AUDIO_PRESET_OPTIONS: readonly AudioPresetOption[] = [
  {
    id: 'TV_QUIZ',
    label: 'TV Quiz',
    description: 'Arpège dynamique Do majeur, basse et kick entraînants',
    icon: 'pi-bolt',
    baseBpm: 132,
    urgentBpm: 168,
  },
  {
    id: 'CHILL',
    label: 'Chill',
    description: 'Ambiance chaleureuse et douce en ondes triangle et sinus',
    icon: 'pi-sun',
    baseBpm: 104,
    urgentBpm: 128,
  },
  {
    id: 'TENSION',
    label: 'Tension',
    description: 'Synthé mineur pulsé à suspense progressif',
    icon: 'pi-eye',
    baseBpm: 118,
    urgentBpm: 156,
  },
  {
    id: 'ARCADE',
    label: 'Arcade',
    description: 'Chiptune rétro lumineux et rythmé',
    icon: 'pi-star',
    baseBpm: 142,
    urgentBpm: 176,
  },
  {
    id: 'NONE',
    label: 'Sans musique',
    description: 'Effets sonores uniquement (bruitages sans boucle musicale)',
    icon: 'pi-volume-off',
    baseBpm: 0,
    urgentBpm: 0,
  },
]

const STORAGE_MUTED_KEY = 'quezap.audio.muted'
const STORAGE_VOLUME_KEY = 'quezap.audio.volume'
const DEFAULT_VOLUME = 0.7
const PLAYER_JOINED_THROTTLE_MS = 250
const URGENCY_WINDOW_MS = 5000
const FADE_OUT_SECONDS = 0.03
const SCHEDULER_INTERVAL_MS = 40
const SCHEDULE_AHEAD_SECONDS = 0.1
const PREVIEW_DURATION_MS = 2600

interface PresetPattern {
  readonly baseBpm: number
  readonly urgentBpm: number
  readonly leadWave: OscillatorType
  readonly bassWave: OscillatorType
  readonly leadNotes: readonly number[]
  readonly bassNotes: readonly number[]
  readonly leadGain: number
  readonly bassGain: number
  readonly kickEnabled: boolean
  readonly kickGain: number
}

const PRESET_PATTERNS: Record<Exclude<AudioPreset, 'NONE'>, PresetPattern> = {
  TV_QUIZ: {
    baseBpm: 132,
    urgentBpm: 168,
    leadWave: 'triangle',
    bassWave: 'sine',
    // C major energetic arpeggio (C4, E4, G4, C5, B4, G4, E4, G4)
    leadNotes: [261.63, 329.63, 392.0, 523.25, 493.88, 392.0, 329.63, 392.0],
    // C2, C2, G2, G2, A2, A2, F2, G2
    bassNotes: [65.41, 65.41, 98.0, 98.0, 110.0, 110.0, 87.31, 98.0],
    leadGain: 0.16,
    bassGain: 0.22,
    kickEnabled: true,
    kickGain: 0.34,
  },
  CHILL: {
    baseBpm: 104,
    urgentBpm: 128,
    leadWave: 'sine',
    bassWave: 'triangle',
    // Warm Fmaj7 / Cmaj7 arpeggio
    leadNotes: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0],
    bassNotes: [87.31, 87.31, 130.81, 130.81, 110.0, 110.0, 98.0, 98.0],
    leadGain: 0.14,
    bassGain: 0.16,
    kickEnabled: false,
    kickGain: 0,
  },
  TENSION: {
    baseBpm: 118,
    urgentBpm: 156,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    // A minor suspenseful pulsing motif
    leadNotes: [220.0, 261.63, 329.63, 311.13, 220.0, 246.94, 261.63, 196.0],
    bassNotes: [55.0, 55.0, 55.0, 61.74, 55.0, 55.0, 49.0, 51.91],
    leadGain: 0.1,
    bassGain: 0.24,
    kickEnabled: true,
    kickGain: 0.26,
  },
  ARCADE: {
    baseBpm: 142,
    urgentBpm: 176,
    leadWave: 'square',
    bassWave: 'square',
    // Bright chiptune C-major high arpeggio
    leadNotes: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 493.88],
    bassNotes: [130.81, 130.81, 196.0, 196.0, 164.81, 164.81, 146.83, 196.0],
    leadGain: 0.09,
    bassGain: 0.1,
    kickEnabled: true,
    kickGain: 0.28,
  },
}

interface WebkitWindow extends Window {
  webkitAudioContext?: typeof AudioContext
}

@Injectable({ providedIn: 'root' })
export class QuizAudioEngine {
  private readonly destroyRef = inject(DestroyRef)

  private readonly _muted = signal<boolean>(this.readStoredMuted())
  private readonly _volume = signal<number>(this.readStoredVolume())
  private readonly _preset = signal<AudioPreset>('TV_QUIZ')
  private readonly _isPlaying = signal<boolean>(false)

  readonly muted = this._muted.asReadonly()
  readonly volume = this._volume.asReadonly()
  readonly preset = this._preset.asReadonly()
  readonly isPlaying = this._isPlaying.asReadonly()

  private audioCtx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private activeMusicGain: GainNode | null = null

  private schedulerTimer: ReturnType<typeof setInterval> | null = null
  private previewTimeout: ReturnType<typeof setTimeout> | null = null
  private nextStepTime = 0
  private stepIndex = 0
  private musicDeadlineEpochMs = 0
  private musicTotalDurationSec = 0
  private activeMusicPreset: Exclude<AudioPreset, 'NONE'> = 'TV_QUIZ'
  private lastPlayerJoinedAt = -Infinity

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopQuestionMusic()
      if (this.audioCtx) {
        void this.audioCtx.close().catch(() => undefined)
        this.audioCtx = null
        this.masterGain = null
      }
    })
  }

  setMuted(muted: boolean): void {
    this._muted.set(muted)
    this.persistBoolean(STORAGE_MUTED_KEY, muted)
    this.syncMasterGain()
  }

  toggleMuted(): void {
    this.setMuted(!this._muted())
  }

  setVolume(volume: number): void {
    const clamped = this.clampVolume(volume)
    this._volume.set(clamped)
    this.persistNumber(STORAGE_VOLUME_KEY, clamped)
    this.syncMasterGain()
  }

  setPreset(preset: AudioPreset): void {
    this._preset.set(preset)
    if (preset === 'NONE' && this._isPlaying()) {
      this.stopQuestionMusic()
    }
    else if (preset !== 'NONE') {
      this.activeMusicPreset = preset
    }
  }

  async unlock(): Promise<void> {
    const ctx = this.ensureContext()
    if (!ctx) {
      return
    }
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      }
      catch {
        // Ignore browser autoplay rejection until next user gesture
      }
    }
  }

  computeBpm(preset: Exclude<AudioPreset, 'NONE'>, remainingMs: number, totalDurationSec: number): number {
    const pattern = PRESET_PATTERNS[preset]
    if (remainingMs > URGENCY_WINDOW_MS) {
      return pattern.baseBpm
    }

    const effectiveWindowMs = Math.min(URGENCY_WINDOW_MS, Math.max(1000, totalDurationSec * 1000))
    const clampedRemaining = Math.max(0, remainingMs)
    const urgencyRatio = 1 - clampedRemaining / effectiveWindowMs
    return pattern.baseBpm + (pattern.urgentBpm - pattern.baseBpm) * urgencyRatio
  }

  startQuestionMusic(deadlineEpochMs: number, totalDurationSec: number): void {
    this.stopQuestionMusic()

    const currentPreset = this._preset()
    if (currentPreset === 'NONE') {
      return
    }

    if (deadlineEpochMs <= Date.now()) {
      return
    }

    this.startMusicLoop(currentPreset, deadlineEpochMs, Math.max(1, totalDurationSec))
  }

  stopQuestionMusic(): void {
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer)
      this.schedulerTimer = null
    }

    if (this.previewTimeout !== null) {
      clearTimeout(this.previewTimeout)
      this.previewTimeout = null
    }

    if (this.activeMusicGain && this.audioCtx) {
      const fadingGain = this.activeMusicGain
      this.activeMusicGain = null
      const now = this.audioCtx.currentTime
      const currentValue = Math.max(0.0001, fadingGain.gain.value)
      fadingGain.gain.cancelScheduledValues(now)
      fadingGain.gain.setValueAtTime(currentValue, now)
      fadingGain.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT_SECONDS)
    }
    else {
      this.activeMusicGain = null
    }

    this._isPlaying.set(false)
  }

  previewPreset(preset: AudioPreset): void {
    this.stopQuestionMusic()

    if (preset === 'NONE') {
      return
    }

    const deadline = Date.now() + PREVIEW_DURATION_MS
    this.startMusicLoop(preset, deadline, PREVIEW_DURATION_MS / 1000)

    this.previewTimeout = setTimeout(() => {
      this.previewTimeout = null
      this.stopQuestionMusic()
    }, PREVIEW_DURATION_MS)
  }

  playPlayerJoined(): void {
    const nowMs = Date.now()
    if (nowMs - this.lastPlayerJoinedAt < PLAYER_JOINED_THROTTLE_MS) {
      return
    }
    this.lastPlayerJoinedAt = nowMs

    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 587.33,
      endFrequency: 880.0,
      startTime: now,
      duration: 0.11,
      wave: 'sine',
      peakGain: 0.18,
    })
  }

  playQuestionStart(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 440.0,
      startTime: now,
      duration: 0.1,
      wave: 'triangle',
      peakGain: 0.24,
    })
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 659.25,
      startTime: now + 0.09,
      duration: 0.18,
      wave: 'triangle',
      peakGain: 0.28,
    })
  }

  playUrgencyTick(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 1120,
      endFrequency: 760,
      startTime: now,
      duration: 0.055,
      wave: 'triangle',
      peakGain: 0.22,
    })
  }

  playTimeUp(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 392.0,
      startTime: now,
      duration: 0.18,
      wave: 'sawtooth',
      peakGain: 0.2,
    })
    this.scheduleTone(ctx, this.masterGain, {
      frequency: 261.63,
      startTime: now + 0.18,
      duration: 0.34,
      wave: 'sawtooth',
      peakGain: 0.22,
    })
  }

  playReveal(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, this.masterGain!, {
        frequency: freq,
        startTime: now + idx * 0.055,
        duration: 0.24,
        wave: 'triangle',
        peakGain: 0.18,
      })
    })
  }

  playLeaderboard(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    const notes = [392.0, 493.88, 587.33, 783.99]
    notes.forEach((freq, idx) => {
      this.scheduleTone(ctx, this.masterGain!, {
        frequency: freq,
        startTime: now + idx * 0.08,
        duration: 0.22,
        wave: 'triangle',
        peakGain: 0.2,
      })
    })
  }

  playPodiumFanfare(): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const now = ctx.currentTime
    const sequence: readonly { freq: number, offset: number, duration: number }[] = [
      { freq: 523.25, offset: 0.0, duration: 0.14 },
      { freq: 659.25, offset: 0.13, duration: 0.14 },
      { freq: 783.99, offset: 0.26, duration: 0.14 },
      { freq: 1046.5, offset: 0.4, duration: 0.45 },
      { freq: 783.99, offset: 0.4, duration: 0.45 },
      { freq: 659.25, offset: 0.4, duration: 0.45 },
    ]

    for (const note of sequence) {
      this.scheduleTone(ctx, this.masterGain, {
        frequency: note.freq,
        startTime: now + note.offset,
        duration: note.duration,
        wave: 'triangle',
        peakGain: 0.2,
      })
    }
  }

  private startMusicLoop(
    preset: Exclude<AudioPreset, 'NONE'>,
    deadlineEpochMs: number,
    totalDurationSec: number,
  ): void {
    const ctx = this.ensureContextAndResume()
    if (!ctx || !this.masterGain) {
      return
    }

    const musicGain = ctx.createGain()
    musicGain.gain.setValueAtTime(1, ctx.currentTime)
    musicGain.connect(this.masterGain)
    this.activeMusicGain = musicGain

    this.activeMusicPreset = preset
    this.musicDeadlineEpochMs = deadlineEpochMs
    this.musicTotalDurationSec = totalDurationSec
    this.stepIndex = 0
    this.nextStepTime = ctx.currentTime + 0.02
    this._isPlaying.set(true)

    this.schedulePendingSteps()
    this.schedulerTimer = setInterval(() => {
      this.schedulePendingSteps()
    }, SCHEDULER_INTERVAL_MS)
  }

  private schedulePendingSteps(): void {
    const ctx = this.audioCtx
    const musicGain = this.activeMusicGain
    if (!ctx || !musicGain) {
      return
    }

    const remainingMs = this.musicDeadlineEpochMs - Date.now()
    if (remainingMs <= 0) {
      this.stopQuestionMusic()
      return
    }

    const pattern = PRESET_PATTERNS[this.activeMusicPreset]
    const bpm = this.computeBpm(this.activeMusicPreset, remainingMs, this.musicTotalDurationSec)
    // Eighth-note step duration
    const stepDurationSec = 60 / bpm / 2

    while (this.nextStepTime < ctx.currentTime + SCHEDULE_AHEAD_SECONDS) {
      this.schedulePatternStep(ctx, musicGain, pattern, this.stepIndex, this.nextStepTime, stepDurationSec)
      this.nextStepTime += stepDurationSec
      this.stepIndex += 1
    }
  }

  private schedulePatternStep(
    ctx: AudioContext,
    destination: GainNode,
    pattern: PresetPattern,
    step: number,
    time: number,
    stepDurationSec: number,
  ): void {
    const leadFreq = pattern.leadNotes[step % pattern.leadNotes.length]
    const bassFreq = pattern.bassNotes[step % pattern.bassNotes.length]

    this.scheduleTone(ctx, destination, {
      frequency: leadFreq,
      startTime: time,
      duration: Math.max(0.05, stepDurationSec * 0.78),
      wave: pattern.leadWave,
      peakGain: pattern.leadGain,
    })

    if (step % 2 === 0) {
      this.scheduleTone(ctx, destination, {
        frequency: bassFreq,
        startTime: time,
        duration: Math.max(0.08, stepDurationSec * 1.45),
        wave: pattern.bassWave,
        peakGain: pattern.bassGain,
      })
    }

    if (pattern.kickEnabled && step % 4 === 0) {
      this.scheduleKick(ctx, destination, time, pattern.kickGain)
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    destination: AudioNode,
    options: {
      frequency: number
      endFrequency?: number
      startTime: number
      duration: number
      wave: OscillatorType
      peakGain: number
    },
  ): void {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()

    osc.type = options.wave
    osc.frequency.setValueAtTime(options.frequency, options.startTime)
    if (options.endFrequency !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, options.endFrequency),
        options.startTime + options.duration,
      )
    }

    const attackEnd = options.startTime + Math.min(0.012, options.duration * 0.25)
    const releaseEnd = options.startTime + options.duration

    env.gain.setValueAtTime(0.0001, options.startTime)
    env.gain.linearRampToValueAtTime(options.peakGain, attackEnd)
    env.gain.exponentialRampToValueAtTime(0.0001, releaseEnd)

    osc.connect(env)
    env.connect(destination)

    osc.start(options.startTime)
    osc.stop(releaseEnd + 0.01)
  }

  private scheduleKick(ctx: AudioContext, destination: AudioNode, startTime: number, peakGain: number): void {
    const osc = ctx.createOscillator()
    const env = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(150, startTime)
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.09)

    env.gain.setValueAtTime(peakGain, startTime)
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11)

    osc.connect(env)
    env.connect(destination)

    osc.start(startTime)
    osc.stop(startTime + 0.12)
  }

  private ensureContextAndResume(): AudioContext | null {
    const ctx = this.ensureContext()
    if (!ctx) {
      return null
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined)
    }
    return ctx
  }

  private ensureContext(): AudioContext | null {
    if (this.audioCtx) {
      return this.audioCtx
    }

    if (typeof window === 'undefined') {
      return null
    }

    const AudioCtxCtor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext
    if (!AudioCtxCtor) {
      return null
    }

    try {
      const ctx = new AudioCtxCtor()
      const master = ctx.createGain()
      master.gain.setValueAtTime(this.effectiveMasterGain(), ctx.currentTime)
      master.connect(ctx.destination)
      this.audioCtx = ctx
      this.masterGain = master
      return ctx
    }
    catch {
      return null
    }
  }

  private syncMasterGain(): void {
    if (!this.audioCtx || !this.masterGain) {
      return
    }
    const now = this.audioCtx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setValueAtTime(this.effectiveMasterGain(), now)
  }

  private effectiveMasterGain(): number {
    return this._muted() ? 0 : this._volume()
  }

  private clampVolume(value: number): number {
    if (!Number.isFinite(value)) {
      return DEFAULT_VOLUME
    }
    return Math.min(1, Math.max(0, value))
  }

  private readStoredMuted(): boolean {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_MUTED_KEY)
      return raw === 'true'
    }
    catch {
      return false
    }
  }

  private readStoredVolume(): number {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_VOLUME_KEY)
      if (raw === null || raw === undefined) {
        return DEFAULT_VOLUME
      }
      const parsed = Number(raw)
      return Number.isFinite(parsed) ? this.clampVolume(parsed) : DEFAULT_VOLUME
    }
    catch {
      return DEFAULT_VOLUME
    }
  }

  private persistBoolean(key: string, value: boolean): void {
    try {
      globalThis.localStorage?.setItem(key, String(value))
    }
    catch {
      // Ignore storage quota or private mode restrictions
    }
  }

  private persistNumber(key: string, value: number): void {
    try {
      globalThis.localStorage?.setItem(key, String(value))
    }
    catch {
      // Ignore storage quota or private mode restrictions
    }
  }
}
