import { ComponentFixture, TestBed } from '@angular/core/testing'

import { formatFrenchRankOrdinal, ScoreTransitionCard } from './score-transition-card'

describe('ScoreTransitionCard', () => {
  let fixture: ComponentFixture<ScoreTransitionCard>
  let originalMatchMedia: typeof window.matchMedia | undefined
  let originalRaf: typeof window.requestAnimationFrame | undefined
  let originalCancelRaf: typeof window.cancelAnimationFrame | undefined

  beforeEach(async () => {
    originalMatchMedia = window.matchMedia
    originalRaf = window.requestAnimationFrame
    originalCancelRaf = window.cancelAnimationFrame

    await TestBed.configureTestingModule({ imports: [ScoreTransitionCard] }).compileComponents()

    fixture = TestBed.createComponent(ScoreTransitionCard)
  })

  afterEach(() => {
    if (originalMatchMedia) {
      Object.defineProperty(window, 'matchMedia', { value: originalMatchMedia, configurable: true, writable: true })
    }
    if (originalRaf) {
      Object.defineProperty(window, 'requestAnimationFrame', { value: originalRaf, configurable: true, writable: true })
    }
    if (originalCancelRaf) {
      Object.defineProperty(window, 'cancelAnimationFrame', {
        value: originalCancelRaf,
        configurable: true,
        writable: true,
      })
    }
    jest.restoreAllMocks()
  })

  it('should format French rank ordinals accurately', () => {
    expect(formatFrenchRankOrdinal(1)).toBe('1ʳᵉ')
    expect(formatFrenchRankOrdinal(2)).toBe('2ᵉ')
    expect(formatFrenchRankOrdinal(4)).toBe('4ᵉ')
  })

  it('should render progress bar, delta badge, streak badge, personal rank, and gap message', () => {
    Object.defineProperty(window, 'matchMedia', {
      value: jest.fn().mockReturnValue({ matches: true }),
      configurable: true,
      writable: true,
    })

    fixture.componentRef.setInput('slideProgress', { current: 3, total: 10 })
    fixture.componentRef.setInput('stats', {
      rank: 4,
      totalPlayers: 18,
      score: 2450,
      delta: 850,
      previousScore: 1600,
      streak: 3,
      playerAhead: { name: 'Bob', rank: 3, pointsGap: 150 },
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent as string
    expect(text).toContain('Question 3 / 10')
    expect(text).toContain('2450')
    expect(text).toContain('+850 pts')
    expect(text).toContain('Série ×3')
    expect(text).toContain('#4 / 18')
    expect(text).toContain('À 150 pts de la 3ᵉ place')

    const progressBar = fixture.nativeElement.querySelector('[role="progressbar"]') as HTMLElement | null
    expect(progressBar?.getAttribute('aria-valuenow')).toBe('3')
    expect(progressBar?.getAttribute('aria-valuemax')).toBe('10')
    expect(fixture.nativeElement.querySelector('quizz-ui-icon')).toBeTruthy()
  })

  it('should animate score via requestAnimationFrame when reduced motion is not set', () => {
    Object.defineProperty(window, 'matchMedia', {
      value: jest.fn().mockReturnValue({ matches: false }),
      configurable: true,
      writable: true,
    })

    let now = 1000
    jest.spyOn(performance, 'now').mockImplementation(() => now)

    const rafCallbacks: FrameRequestCallback[] = []
    Object.defineProperty(window, 'requestAnimationFrame', {
      value: jest.fn((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb)
        return rafCallbacks.length
      }),
      configurable: true,
      writable: true,
    })
    Object.defineProperty(window, 'cancelAnimationFrame', {
      value: jest.fn(),
      configurable: true,
      writable: true,
    })

    fixture.componentRef.setInput('stats', {
      rank: 2,
      totalPlayers: 10,
      score: 1800,
      delta: 800,
      previousScore: 1000,
      streak: 1,
      playerAhead: { name: 'Alice', rank: 1, pointsGap: 0 },
    })
    fixture.detectChanges()

    // Starts at previousScore
    expect(fixture.nativeElement.textContent).toContain('1000')
    expect(fixture.nativeElement.textContent).not.toContain('Série ×')
    expect(fixture.nativeElement.textContent).toContain('À égalité avec la 1ʳᵉ place !')

    // Mid-animation (~325ms)
    now = 1325
    const firstBatch = rafCallbacks.splice(0)
    for (const cb of firstBatch) {
      cb(now)
    }
    fixture.detectChanges()
    const midValue = fixture.componentInstance['displayedScore']()
    expect(midValue).toBeGreaterThan(1000)
    expect(midValue).toBeLessThan(1800)

    // End of animation (>= 650ms)
    now = 1700
    const finalBatch = rafCallbacks.splice(0)
    for (const cb of finalBatch) {
      cb(now)
    }
    fixture.detectChanges()
    expect(fixture.componentInstance['displayedScore']()).toBe(1800)
  })

  it('should show leader message when playerAhead is null and hide delta when 0', () => {
    Object.defineProperty(window, 'matchMedia', {
      value: jest.fn().mockReturnValue({ matches: true }),
      configurable: true,
      writable: true,
    })

    fixture.componentRef.setInput('stats', {
      rank: 1,
      totalPlayers: 12,
      score: 3000,
      delta: 0,
      previousScore: 3000,
      streak: 2,
      playerAhead: null,
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent as string
    expect(text).toContain('#1 / 12')
    expect(text).toContain('En tête du classement !')
    expect(text).not.toContain('+0 pts')
    expect(text).toContain('Série ×2')
  })
})
