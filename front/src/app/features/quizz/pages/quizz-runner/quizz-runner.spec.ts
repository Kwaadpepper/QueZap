import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'

import { patchState, signalState } from '@ngrx/signals'

import { Config, Environment } from '@quezap/core/services/config/config'

import { ActiveSessionPersistence } from '../../services/active-session-persistence/active-session-persistence'
import { ActiveSessionStore, TimerStore } from '../../stores'

import { QuizzRunner } from './quizz-runner'

describe('QuizzRunner', () => {
  let component: QuizzRunner
  let fixture: ComponentFixture<QuizzRunner>
  let sessionStore: InstanceType<typeof ActiveSessionStore>
  let timerStore: InstanceType<typeof TimerStore>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuizzRunner],
      providers: [ActiveSessionStore, TimerStore, ActiveSessionPersistence],
    }).compileComponents()

    sessionStore = TestBed.inject(ActiveSessionStore)
    timerStore = TestBed.inject(TimerStore)

    fixture = TestBed.createComponent(QuizzRunner)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should clear timer when lastReveal is set', () => {
    const clearTimerSpy = jest.spyOn(timerStore, 'clearTimer')
    patchState(sessionStore, {
      lastReveal: {
        slideIndex: 1,
        correctIndices: [0],
        stats: [],
      },
    })
    fixture.detectChanges()

    expect(clearTimerSpy).toHaveBeenCalled()
  })

  it('should display opaque pause overlay hiding question content and conditionally show join PIN/QR', () => {
    const mockQuestion = {
      id: '018e3a2b-8888-7def-8123-000000000009',
      type: component['QuestionType'].Quizz,
      value: 'Question secrète à masquer',
      limit: { seconds: 20 },
      answers: [],
    }
    patchState(sessionStore, {
      _session: {
        id: '018e3a2b-8888-7def-8123-000000000001' as never,
        code: '482915' as never,
        name: 'Session Test',
        startedAt: new Date(),
        endedAt: null,
      },
      question: mockQuestion as never,
      isSessionPaused: true,
      pauseShowJoinCode: false,
    })
    fixture.detectChanges()

    const dialog = fixture.nativeElement.querySelector('div[role="dialog"]')
    expect(dialog).toBeTruthy()
    expect(dialog?.textContent).toContain('Session en pause')
    expect(fixture.nativeElement.textContent).not.toContain('Question secrète à masquer')
    expect(dialog?.textContent).not.toContain('482 915')
    expect(component['liveAnnouncement']()).toContain('Session en pause')

    patchState(sessionStore, { pauseShowJoinCode: true })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('482 915')
    expect(fixture.nativeElement.textContent).toContain('Code PIN')
  })

  it('should display calm board reminder and submitted choice without score/ranking on reveal', () => {
    patchState(sessionStore, {
      mySubmittedChoice: { answerIndex: 2, label: 'Option C' },
      lastReveal: {
        slideIndex: 1,
        correctIndices: [1],
        explanation: 'Explication détaillée',
        stats: [],
      },
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent
    expect(text).toContain('Regarde le tableau')
    expect(text).toContain('Ta réponse')
    expect(text).toContain('Option C')
    expect(text).toContain('Explication détaillée')
    expect(text).not.toContain('Classement :')
    expect(text).not.toContain('Points gagnés')
    const choiceSpan = Array.from(fixture.nativeElement.querySelectorAll('span')).find(
      el => (el as HTMLElement).textContent?.trim() === 'Option C',
    ) as HTMLElement | undefined
    expect(choiceSpan?.classList.contains('line-clamp-2')).toBe(true)
    expect(choiceSpan?.classList.contains('truncate')).toBe(false)
  })

  it('should display mobile correction indicator when mobileCorrectionAllowed is true', () => {
    patchState(sessionStore, {
      mySubmittedChoice: { answerIndex: 1, label: 'Bonne réponse' },
      lastReveal: {
        slideIndex: 1,
        correctIndices: [1],
        mobileCorrectionAllowed: true,
        stats: [],
      },
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent
    expect(text).toContain('Bonne réponse !')
  })

  it('should display "Aucune réponse envoyée" instead of incorrect when student did not vote', () => {
    patchState(sessionStore, {
      mySubmittedChoice: undefined,
      lastReveal: {
        slideIndex: 1,
        correctIndices: [0],
        mobileCorrectionAllowed: true,
        stats: [],
      },
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent
    expect(text).toContain('Aucune réponse envoyée')
    expect(text).not.toContain('Réponse incorrecte')
    expect(fixture.nativeElement.querySelector('quizz-ui-icon')).not.toBeNull()
  })

  it('should keep question defined when timer is exhausted so question statement stays available on reveal', () => {
    const mockQuestion = {
      id: '018e3a2b-8888-7def-8123-000000000001',
      type: component['QuestionType'].Boolean,
      value: 'La Terre est ronde',
      limit: { seconds: 10 },
      answers: [],
    }
    patchState(sessionStore, { question: mockQuestion as never })
    fixture.detectChanges()

    expect(component['question']()?.value).toBe('La Terre est ronde')

    component['onTimeExhausted']()
    fixture.detectChanges()

    expect(component['question']()?.value).toBe('La Terre est ronde')

    patchState(sessionStore, {
      lastReveal: {
        slideIndex: 1,
        correctIndices: [0],
        stats: [],
      },
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('La Terre est ronde')
  })

  it('should correctly handle and evaluate Cash question responses', () => {
    const cashQuestion = {
      id: '018e3a2b-8888-7def-8123-000000000005',
      type: component['QuestionType'].Cash,
      value: 'Quelle fleur symbole des Pays-Bas ?',
      limit: { seconds: 30 },
      answers: [],
    }
    patchState(sessionStore, { question: cashQuestion as never })
    fixture.detectChanges()

    expect(component['question']()?.value).toBe('Quelle fleur symbole des Pays-Bas ?')

    // Test isChoiceCorrect for Cash with accent and casing tolerance
    const revealWithCash = {
      slideIndex: 1,
      correctIndices: [0],
      acceptedAnswers: ['Tulipe', 'Tulipe rouge'],
      mobileCorrectionAllowed: true,
      stats: [],
    }

    expect(component['isChoiceCorrect']({ answerIndex: 0, label: '  tulipe  ' }, revealWithCash)).toBe(true)
    expect(component['isChoiceCorrect']({ answerIndex: 0, label: 'Tulipé' }, revealWithCash)).toBe(true)
    expect(component['isChoiceCorrect']({ answerIndex: 0, label: 'Rose' }, revealWithCash)).toBe(false)

    patchState(sessionStore, {
      mySubmittedChoice: { answerIndex: 0, label: 'Tulipe' },
      lastReveal: revealWithCash,
    })
    fixture.detectChanges()

    const text = fixture.nativeElement.textContent
    expect(text).toContain('Tulipe')
    expect(text).toContain('Réponse(s) attendue(s)')
    expect(text).toContain('Tulipe / Tulipe rouge')
    expect(text).toContain('Bonne réponse !')
  })

  it('should render timer in header without footer and lock voting root to 100dvh 0-scroll', () => {
    const root = fixture.nativeElement.firstElementChild as HTMLElement
    expect(root.classList.contains('h-dvh')).toBe(true)
    expect(root.classList.contains('max-h-dvh')).toBe(true)
    expect(root.classList.contains('overflow-hidden')).toBe(true)

    const header = fixture.nativeElement.querySelector('header') as HTMLElement
    expect(header.querySelector('quizz-timer')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('footer')).toBeNull()

    // <main> must not trap fixed z-50 lightbox overlays in a z-10 stacking context below <header z-20>
    const main = fixture.nativeElement.querySelector('main') as HTMLElement
    expect(main.classList.contains('z-10')).toBe(false)
  })

  it('should display the board-focused Reveal subtitle and apply custom question background with contrast veil', () => {
    const mockQuestion = {
      id: '018e3a2b-8888-7def-8123-000000000011',
      type: component['QuestionType'].Quizz,
      value: 'Question avec fond personnalisé',
      backgroundPicture: '/quezap-public-images/bg-custom.webp',
      limit: { seconds: 20 },
      answers: [],
    }
    patchState(sessionStore, { question: mockQuestion as never })
    fixture.detectChanges()

    expect(component['backgroundPictureUrl']()).toBe('/quezap-public-images/bg-custom.webp')
    expect(fixture.nativeElement.querySelector('.bg-cover.bg-center')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('.bg-slate-950\\/65')).toBeTruthy()

    patchState(sessionStore, {
      lastReveal: {
        slideIndex: 1,
        correctIndices: [0],
        stats: [],
      },
    })
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain(
      'La bonne réponse et les explications du professeur s\'affichent à l\'écran.',
    )
    expect(fixture.nativeElement.querySelector('.bg-cover.bg-center')).toBeTruthy()
  })

  it('should render participant pill in header when not in mock mode and hide debug toolbar', () => {
    patchState(sessionStore, { _nickname: signalState({ value: 'Alice', remembered: false }) })
    fixture.detectChanges()

    const header = fixture.nativeElement.querySelector('header') as HTMLElement
    expect(header.querySelector('quizz-debug-toolbar')).toBeNull()
    expect(header.textContent).toContain('Alice')
  })

  it('should show debug toolbar only when debug and useMockData are both true', () => {
    const config = TestBed.inject(Config)
    jest.spyOn(config, 'debug').mockReturnValue(true)
    jest.spyOn(config.appConfig, 'value').mockReturnValue({
      ...config.appConfig.value(),
      env: Environment.DEV,
      useMockData: true,
    })

    const mockFixture = TestBed.createComponent(QuizzRunner)
    mockFixture.detectChanges()

    expect(mockFixture.nativeElement.querySelector('quizz-debug-toolbar')).toBeTruthy()
  })

  it('should navigate to /quizz/ended on NoMoreQuestions', () => {
    const router = TestBed.inject(Router)
    const navSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true)

    patchState(sessionStore, { question: { type: 'NoMoreQuestions' } })
    fixture.detectChanges()

    expect(navSpy).toHaveBeenCalledWith(['/quizz/ended'])
  })

  it('should render compact Q X/Y header badge and ScoreTransitionCard on reveal when stats are available', () => {
    patchState(sessionStore, {
      _nickname: signalState({ value: 'Alice', remembered: false }),
      slideProgress: { current: 2, total: 8 },
      lastLeaderboard: {
        slideIndex: 2,
        leaderboard: [
          {
            rank: 1, participantName: 'Bob', score: 1800, previousScore: 1000, delta: 800, rankDelta: 0, streak: 2,
          },
          {
            rank: 2, participantName: 'Alice', score: 1650, previousScore: 900, delta: 750, rankDelta: 0, streak: 2,
          },
        ],
      },
    })
    fixture.detectChanges()

    const header = fixture.nativeElement.querySelector('header') as HTMLElement
    expect(header.textContent).toContain('Q 2/8')

    patchState(sessionStore, {
      lastReveal: {
        slideIndex: 2,
        correctIndices: [0],
        stats: [],
      },
    })
    fixture.detectChanges()

    const card = fixture.nativeElement.querySelector('quizz-score-transition-card') as HTMLElement | null
    expect(card).toBeTruthy()
    expect(card?.textContent).toContain('Question 2 / 8')
    expect(card?.textContent).toContain('#2 / 2')
    expect(card?.textContent).toContain('À 150 pts de la 1ʳᵉ place')
  })
})
