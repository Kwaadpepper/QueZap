import { TestBed } from '@angular/core/testing'

import { AUDIO_PRESET_OPTIONS, AUDIO_PRESETS, QuizAudioEngine } from './quiz-audio-engine'

interface MockAudioParam {
  value: number
  setValueAtTime: jest.Mock
  linearRampToValueAtTime: jest.Mock
  exponentialRampToValueAtTime: jest.Mock
  cancelScheduledValues: jest.Mock
}

interface MockGainNode {
  gain: MockAudioParam
  connect: jest.Mock
}

interface MockOscillatorNode {
  type: OscillatorType
  frequency: MockAudioParam
  connect: jest.Mock
  start: jest.Mock
  stop: jest.Mock
}

interface MockAudioContext {
  state: AudioContextState
  currentTime: number
  destination: object
  resume: jest.Mock<Promise<void>>
  close: jest.Mock<Promise<void>>
  createGain: jest.Mock<MockGainNode>
  createOscillator: jest.Mock<MockOscillatorNode>
}

function createMockAudioParam(initial = 1): MockAudioParam {
  const param: MockAudioParam = {
    value: initial,
    setValueAtTime: jest.fn((val: number) => {
      param.value = val
    }),
    linearRampToValueAtTime: jest.fn(),
    exponentialRampToValueAtTime: jest.fn(),
    cancelScheduledValues: jest.fn(),
  }
  return param
}

function createMockAudioContext(): {
  ctx: MockAudioContext
  gains: MockGainNode[]
  oscillators: MockOscillatorNode[]
} {
  const gains: MockGainNode[] = []
  const oscillators: MockOscillatorNode[] = []

  const ctx: MockAudioContext = {
    state: 'running',
    currentTime: 10,
    destination: {},
    resume: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    createGain: jest.fn(() => {
      const node: MockGainNode = {
        gain: createMockAudioParam(1),
        connect: jest.fn(),
      }
      gains.push(node)
      return node
    }),
    createOscillator: jest.fn(() => {
      const node: MockOscillatorNode = {
        type: 'sine',
        frequency: createMockAudioParam(440),
        connect: jest.fn(),
        start: jest.fn(),
        stop: jest.fn(),
      }
      oscillators.push(node)
      return node
    }),
  }

  return { ctx, gains, oscillators }
}

describe('QuizAudioEngine', () => {
  let service: QuizAudioEngine
  let mockCtx: MockAudioContext
  let mockGains: MockGainNode[]
  let mockOscillators: MockOscillatorNode[]
  const originalAudioContext = window.AudioContext

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-06-01T12:00:00.000Z'))
    localStorage.clear()

    const created = createMockAudioContext()
    mockCtx = created.ctx
    mockGains = created.gains
    mockOscillators = created.oscillators

    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: jest.fn(() => mockCtx),
    })

    TestBed.configureTestingModule({})
    service = TestBed.inject(QuizAudioEngine)
  })

  afterEach(() => {
    service.stopQuestionMusic()
    jest.useRealTimers()
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: originalAudioContext,
    })
  })

  it('exposes all 5 presets and defaults to TV_QUIZ, unmuted, volume 0.7', () => {
    expect(AUDIO_PRESETS).toEqual(['TV_QUIZ', 'CHILL', 'TENSION', 'ARCADE', 'NONE'])
    expect(AUDIO_PRESET_OPTIONS).toHaveLength(5)
    expect(service.preset()).toBe('TV_QUIZ')
    expect(service.muted()).toBe(false)
    expect(service.volume()).toBe(0.7)
    expect(service.isPlaying()).toBe(false)
  })

  it('persists muted and volume state to localStorage and restores them', () => {
    service.setVolume(0.42)
    service.setMuted(true)

    expect(localStorage.getItem('quezap.audio.volume')).toBe('0.42')
    expect(localStorage.getItem('quezap.audio.muted')).toBe('true')

    TestBed.resetTestingModule()
    TestBed.configureTestingModule({})
    const reloaded = TestBed.inject(QuizAudioEngine)
    expect(reloaded.volume()).toBe(0.42)
    expect(reloaded.muted()).toBe(true)
  })

  it('clamps volume to [0, 1] and syncs master gain on mute/volume updates', () => {
    service.playQuestionStart()
    const masterGain = mockGains[0]

    service.setVolume(1.8)
    expect(service.volume()).toBe(1)
    expect(masterGain.gain.setValueAtTime).toHaveBeenLastCalledWith(1, mockCtx.currentTime)

    service.setVolume(-0.5)
    expect(service.volume()).toBe(0)

    service.setVolume(0.6)
    service.toggleMuted()
    expect(service.muted()).toBe(true)
    expect(masterGain.gain.setValueAtTime).toHaveBeenLastCalledWith(0, mockCtx.currentTime)
  })

  it('accelerates BPM in the last 5 seconds for all musical presets', () => {
    expect(service.computeBpm('TV_QUIZ', 10000, 20)).toBe(132)
    expect(service.computeBpm('TV_QUIZ', 0, 20)).toBe(168)
    expect(service.computeBpm('TV_QUIZ', 2500, 20)).toBe(150)

    expect(service.computeBpm('CHILL', 8000, 20)).toBe(104)
    expect(service.computeBpm('CHILL', 0, 20)).toBe(128)

    expect(service.computeBpm('TENSION', 8000, 20)).toBe(118)
    expect(service.computeBpm('TENSION', 0, 20)).toBe(156)

    expect(service.computeBpm('ARCADE', 8000, 20)).toBe(142)
    expect(service.computeBpm('ARCADE', 0, 20)).toBe(176)
  })

  it('starts question music synced to deadline and fades out in 30ms on stopQuestionMusic', () => {
    const deadline = Date.now() + 15000
    service.startQuestionMusic(deadline, 15)

    expect(service.isPlaying()).toBe(true)
    expect(mockOscillators.length).toBeGreaterThan(0)

    // Music gain is the second gain created (after masterGain)
    const musicGain = mockGains[1]
    service.stopQuestionMusic()

    expect(service.isPlaying()).toBe(false)
    expect(musicGain.gain.cancelScheduledValues).toHaveBeenCalledWith(mockCtx.currentTime)
    expect(musicGain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      0.0001,
      mockCtx.currentTime + 0.03,
    )
  })

  it('does not start music loop when preset is NONE', () => {
    service.setPreset('NONE')
    service.startQuestionMusic(Date.now() + 15000, 15)
    expect(service.isPlaying()).toBe(false)
    expect(mockOscillators).toHaveLength(0)
  })

  it('auto-stops question music once deadline passes', () => {
    const deadline = Date.now() + 500
    service.startQuestionMusic(deadline, 10)
    expect(service.isPlaying()).toBe(true)

    jest.advanceTimersByTime(600)
    expect(service.isPlaying()).toBe(false)
  })

  it('throttles playPlayerJoined calls to 250ms', () => {
    service.playPlayerJoined()
    const afterFirst = mockOscillators.length
    expect(afterFirst).toBe(1)

    jest.advanceTimersByTime(100)
    service.playPlayerJoined()
    expect(mockOscillators.length).toBe(afterFirst)

    jest.advanceTimersByTime(200)
    service.playPlayerJoined()
    expect(mockOscillators.length).toBe(afterFirst + 1)
  })

  it('plays all SFX methods without throwing', () => {
    service.playQuestionStart()
    service.playUrgencyTick()
    service.playTimeUp()
    service.playReveal()
    service.playLeaderboard()
    service.playPodiumFanfare()

    expect(mockOscillators.length).toBeGreaterThanOrEqual(15)
  })

  it('previews a preset temporarily and stops automatically', () => {
    service.previewPreset('ARCADE')
    expect(service.isPlaying()).toBe(true)

    jest.advanceTimersByTime(3000)
    expect(service.isPlaying()).toBe(false)
  })

  it('resumes suspended AudioContext on unlock()', async () => {
    mockCtx.state = 'suspended'
    await service.unlock()
    expect(mockCtx.resume).toHaveBeenCalledTimes(1)
  })
})
