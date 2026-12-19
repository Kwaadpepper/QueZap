import { signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'

import { AudioPreset, QuizAudioEngine } from '../../services/quiz-audio-engine/quiz-audio-engine'

import { AudioStudioPanel } from './audio-studio-panel'

describe('AudioStudioPanel', () => {
  let fixture: ComponentFixture<AudioStudioPanel>
  let component: AudioStudioPanel

  const mutedSig = signal(false)
  const volumeSig = signal(0.7)
  const presetSig = signal<AudioPreset>('TV_QUIZ')
  const isPlayingSig = signal(false)

  const mockAudioEngine = {
    muted: mutedSig.asReadonly(),
    volume: volumeSig.asReadonly(),
    preset: presetSig.asReadonly(),
    isPlaying: isPlayingSig.asReadonly(),
    setPreset: jest.fn((p: AudioPreset) => presetSig.set(p)),
    setMuted: jest.fn((m: boolean) => mutedSig.set(m)),
    toggleMuted: jest.fn(() => mutedSig.set(!mutedSig())),
    setVolume: jest.fn((v: number) => volumeSig.set(v)),
    previewPreset: jest.fn(() => isPlayingSig.set(true)),
    stopQuestionMusic: jest.fn(() => isPlayingSig.set(false)),
    playQuestionStart: jest.fn(),
    playPodiumFanfare: jest.fn(),
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    mutedSig.set(false)
    volumeSig.set(0.7)
    presetSig.set('TV_QUIZ')
    isPlayingSig.set(false)

    await TestBed.configureTestingModule({
      imports: [AudioStudioPanel],
      providers: [{ provide: QuizAudioEngine, useValue: mockAudioEngine }],
    }).compileComponents()

    fixture = TestBed.createComponent(AudioStudioPanel)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('renders all 5 audio presets with radiogroup semantics', () => {
    expect(component).toBeTruthy()
    const el = fixture.nativeElement as HTMLElement
    const radios = el.querySelectorAll('[role="radio"]')
    expect(radios).toHaveLength(5)
    expect(radios[0].getAttribute('aria-checked')).toBe('true')
    expect(el.textContent).toContain('TV Quiz')
    expect(el.textContent).toContain('Chill')
    expect(el.textContent).toContain('Tension')
    expect(el.textContent).toContain('Arcade')
    expect(el.textContent).toContain('Sans musique')
  })

  it('selects a preset on click and emits presetChange', () => {
    const emitted: AudioPreset[] = []
    component.presetChange.subscribe(p => emitted.push(p))

    const el = fixture.nativeElement as HTMLElement
    const radios = el.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    radios[3].click()
    fixture.detectChanges()

    expect(mockAudioEngine.setPreset).toHaveBeenCalledWith('ARCADE')
    expect(emitted).toEqual(['ARCADE'])
    expect(radios[3].getAttribute('aria-checked')).toBe('true')
  })

  it('supports keyboard arrow navigation across presets', () => {
    const el = fixture.nativeElement as HTMLElement
    const radios = el.querySelectorAll<HTMLButtonElement>('[role="radio"]')

    radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    fixture.detectChanges()
    expect(mockAudioEngine.setPreset).toHaveBeenCalledWith('CHILL')

    radios[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    fixture.detectChanges()
    expect(mockAudioEngine.setPreset).toHaveBeenCalledWith('NONE')
  })

  it('updates volume via slider and unmutes when increasing from muted state', () => {
    mutedSig.set(true)
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    const slider = el.querySelector<HTMLInputElement>('#audio-studio-volume')!
    slider.value = '85'
    slider.dispatchEvent(new Event('input'))
    fixture.detectChanges()

    expect(mockAudioEngine.setMuted).toHaveBeenCalledWith(false)
    expect(mockAudioEngine.setVolume).toHaveBeenCalledWith(0.85)
  })

  it('triggers instant preview buttons for music, start SFX, and podium fanfare', () => {
    const el = fixture.nativeElement as HTMLElement
    const buttons = Array.from(el.querySelectorAll('button'))

    const musicBtn = buttons.find(b => b.textContent?.includes('Tester la musique'))!
    const startBtn = buttons.find(b => b.textContent?.includes('Bruitage départ'))!
    const podiumBtn = buttons.find(b => b.textContent?.includes('Fanfare podium'))!

    musicBtn.click()
    fixture.detectChanges()
    expect(mockAudioEngine.previewPreset).toHaveBeenCalledWith('TV_QUIZ')

    // Clicking again stops preview
    const stopBtn = Array.from(el.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Arrêter'),
    )!
    stopBtn.click()
    fixture.detectChanges()
    expect(mockAudioEngine.stopQuestionMusic).toHaveBeenCalledTimes(1)

    startBtn.click()
    expect(mockAudioEngine.playQuestionStart).toHaveBeenCalledTimes(1)

    podiumBtn.click()
    expect(mockAudioEngine.playPodiumFanfare).toHaveBeenCalledTimes(1)
  })

  it('syncs external selectedPreset input into QuizAudioEngine', () => {
    fixture.componentRef.setInput('selectedPreset', 'TENSION')
    fixture.detectChanges()
    expect(mockAudioEngine.setPreset).toHaveBeenCalledWith('TENSION')
  })
})
