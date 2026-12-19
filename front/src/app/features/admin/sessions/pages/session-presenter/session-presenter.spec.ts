import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { NotFoundError, UnauthorizedError } from '@quezap/core/errors'
import { isAuthenticatedGuard } from '@quezap/core/guards/auth/authenticated-guard'

import { routes as featureRoutes } from '../../../../routes'
import { QuizAudioEngine } from '../../services/quiz-audio-engine/quiz-audio-engine'
import { SESSION_SERVICE } from '../../services/session'

import { SessionPresenter } from './session-presenter'

describe('SessionPresenter', () => {
  let component: SessionPresenter
  let fixture: ComponentFixture<SessionPresenter>
  let router: Router

  const mockMessageService = { add: jest.fn() }

  const mockSessionService = {
    getSession: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: { id: 'test-session-id', code: 'ABCDEF', name: 'Test Session', status: 'WAITING' },
      }),
    ),
    createEventsTicket: jest.fn().mockReturnValue(
      of({ kind: 'success', result: { ticket: 'sset_test', expiresInSeconds: 60 } }),
    ),
    getScores: jest.fn().mockReturnValue(of({ kind: 'success', result: { leaderboard: [] } })),
    getSessionReport: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: { totalParticipants: 0, averageScore: 0, averageAccuracyRate: 0 },
      }),
    ),
    startSession: jest.fn().mockReturnValue(of({ kind: 'success', result: undefined })),
    nextQuestion: jest.fn().mockReturnValue(of({ kind: 'success', result: undefined })),
    revealAnswers: jest.fn().mockReturnValue(of({ kind: 'success', result: undefined })),
    exportCsv: jest.fn().mockReturnValue(of({ kind: 'success', result: new Blob(['name,score\nAlice,100']) })),
    kickParticipant: jest.fn().mockReturnValue(of({ kind: 'success', result: undefined })),
    pauseSession: jest.fn().mockImplementation((_id: string, paused: boolean, showJoinCode = false) =>
      of({ kind: 'success', result: { isPaused: paused, showJoinCode: Boolean(paused && showJoinCode) } }),
    ),
    updateSettings: jest.fn().mockReturnValue(of({ kind: 'success', result: {} })),
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    mockSessionService.getSession.mockReturnValue(
      of({
        kind: 'success',
        result: { id: 'test-session-id', code: 'ABCDEF', name: 'Test Session', status: 'WAITING' },
      }),
    )
    mockSessionService.getScores.mockReturnValue(of({ kind: 'success', result: { leaderboard: [] } }))
    mockSessionService.getSessionReport.mockReturnValue(
      of({
        kind: 'success',
        result: { totalParticipants: 0, averageScore: 0, averageAccuracyRate: 0 },
      }),
    )
    mockSessionService.startSession.mockReturnValue(of({ kind: 'success', result: undefined }))
    mockSessionService.nextQuestion.mockReturnValue(of({ kind: 'success', result: undefined }))
    mockSessionService.revealAnswers.mockReturnValue(of({ kind: 'success', result: undefined }))
    mockSessionService.exportCsv.mockReturnValue(of({ kind: 'success', result: new Blob(['name,score\nAlice,100']) }))
    mockSessionService.kickParticipant.mockReturnValue(of({ kind: 'success', result: undefined }))
    mockSessionService.pauseSession.mockImplementation((_id: string, paused: boolean, showJoinCode = false) =>
      of({ kind: 'success', result: { isPaused: paused, showJoinCode: Boolean(paused && showJoinCode) } }),
    )
    mockSessionService.updateSettings.mockReturnValue(of({ kind: 'success', result: {} }))

    await TestBed.configureTestingModule({
      imports: [SessionPresenter],
      providers: [
        provideRouter([]),
        { provide: SESSION_SERVICE, useValue: mockSessionService },
        { provide: MessageService, useValue: mockMessageService },
      ],
    }).compileComponents()

    router = TestBed.inject(Router)
    fixture = TestBed.createComponent(SessionPresenter)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should transition from LOBBY to QUESTION when startQuiz is called', () => {
    expect(component['stage']()).toBe('LOBBY')
    component['startQuiz']()
    expect(component['stage']()).toBe('QUESTION')
    expect(mockSessionService.startSession).toHaveBeenCalled()
  })

  it('should transition to REVEAL and call revealAnswers when revealAnswers is called', () => {
    component['revealAnswers']()
    expect(component['stage']()).toBe('REVEAL')
    expect(mockSessionService.revealAnswers).toHaveBeenCalled()
  })

  it('should progress through podium steps based on leaderboard size and allow skipping', () => {
    jest.useFakeTimers()
    // 0 players -> immediate reveal without waiting
    component['leaderboard'].set([])
    component['launchPodiumAnimation']()
    expect(component['podiumStep']()).toBe(3)

    // 1 player -> skips empty 3rd/2nd steps
    component['leaderboard'].set([{ name: 'Salut', score: 1000 }])
    component['launchPodiumAnimation']()
    expect(component['podiumStep']()).toBe(2)
    jest.advanceTimersByTime(650)
    expect(component['podiumStep']()).toBe(3)
    jest.advanceTimersByTime(100)

    // 3 players -> reveals 3rd, 2nd, 1st cleanly
    component['leaderboard'].set([
      { name: 'Alice', score: 3000 },
      { name: 'Bob', score: 2000 },
      { name: 'Charlie', score: 1000 },
    ])
    component['launchPodiumAnimation']()
    expect(component['podiumStep']()).toBe(0)

    jest.advanceTimersByTime(450)
    expect(component['podiumStep']()).toBe(1)

    jest.advanceTimersByTime(700)
    expect(component['podiumStep']()).toBe(2)

    jest.advanceTimersByTime(800)
    expect(component['podiumStep']()).toBe(3)
    jest.advanceTimersByTime(100)

    component['launchPodiumAnimation']()
    expect(component['podiumStep']()).toBe(0)
    component['skipPodiumAnimation']()
    expect(component['podiumStep']()).toBe(3)
    jest.advanceTimersByTime(100)
  })

  it('should toggle qrZoomed when toggleQrZoom is called', () => {
    expect(component['qrZoomed']()).toBe(false)
    component['toggleQrZoom']()
    expect(component['qrZoomed']()).toBe(true)
    component['toggleQrZoom']()
    expect(component['qrZoomed']()).toBe(false)
  })

  it('should compute displayJoinUrl dynamically based on host', () => {
    expect(component['displayJoinUrl']()).toContain('/quizz/join')
  })

  it('should format BOOLEAN question with Vrai and Faux and correct choice colors', () => {
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 1,
        timerSeconds: 30,
        question: {
          id: 'q1',
          type: 'BOOLEAN',
          label: 'La Terre est ronde ?',
          answers: [{ id: 'ans1', label: 'True' }],
        },
      },
    })

    const q = component['currentQuestion']()
    expect(q.answers.length).toBe(2)
    expect(q.answers[0].label).toBe('Vrai')
    expect(q.answers[1].label).toBe('Faux')
    expect(component['getChoiceColorClass'](0)).toBe('choice-green')
    expect(component['getChoiceColorClass'](1)).toBe('choice-red')
  })

  it('should return appropriate shape icons for choices', () => {
    expect(component['getChoiceForm'](0)).toBe('circle')
    expect(component['getChoiceForm'](1)).toBe('diamond')
    expect(component['getChoiceForm'](2)).toBe('cross')
    expect(component['getChoiceForm'](3)).toBe('hexagon')
  })

  it('should restore answeredCount from QUESTION_START payload', () => {
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 20,
        answeredCount: 4,
        question: {
          id: 'q1',
          type: 'QUIZZ',
          label: 'Test',
          answers: [
            { id: 'a1', label: '1' },
            { id: 'a2', label: '2' },
          ],
        },
      },
    })

    expect(component['answersReceived']()).toBe(4)
  })

  it('should update intermediateLeaderboard and transition to LEADERBOARD on showIntermediateLeaderboard', () => {
    component['handleEvent']({
      type: 'INTERMEDIATE_LEADERBOARD',
      payload: {
        slideIndex: 1,
        totalSlides: 3,
        leaderboard: [
          { rank: 1, participantName: 'Alice', score: 1000, streak: 3 },
          { rank: 2, participantName: 'Bob', score: 800, streak: 1 },
        ],
      },
    })

    expect(component['intermediateLeaderboard']().length).toBe(2)
    expect(component['intermediateLeaderboard']()[0].participantName).toBe('Alice')

    component['showIntermediateLeaderboard']()
    expect(component['stage']()).toBe('LEADERBOARD')
  })

  it('should automatically reveal answers at countdown 0 when autoReveal is enabled', () => {
    jest.useFakeTimers()
    component.autoReveal.set(true)
    mockSessionService.revealAnswers.mockClear()

    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 3,
        question: {
          id: 'q1',
          type: 'QUIZZ',
          label: 'Test',
          answers: [
            { id: 'a1', label: '1' },
            { id: 'a2', label: '2' },
          ],
        },
      },
    })

    expect(component['timer']()).toBe(3)
    jest.advanceTimersByTime(3500)
    expect(component['timer']()).toBe(0)
    expect(mockSessionService.revealAnswers).toHaveBeenCalled()
    expect(component['stage']()).toBe('REVEAL')
  })

  it('should not automatically reveal answers at countdown 0 when autoReveal is disabled', () => {
    jest.useFakeTimers()
    component.autoReveal.set(false)
    mockSessionService.revealAnswers.mockClear()

    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 3,
        question: {
          id: 'q1',
          type: 'QUIZZ',
          label: 'Test',
          answers: [
            { id: 'a1', label: '1' },
            { id: 'a2', label: '2' },
          ],
        },
      },
    })

    jest.advanceTimersByTime(3500)
    expect(component['timer']()).toBe(0)
    expect(mockSessionService.revealAnswers).not.toHaveBeenCalled()
  })

  it('should manage accessible kick confirmation workflow safely', () => {
    mockSessionService.kickParticipant.mockClear()
    expect(component['playerToKick']()).toBeNull()

    component['requestKick']('BadPlayer')
    expect(component['playerToKick']()).toBe('BadPlayer')
    expect(mockSessionService.kickParticipant).not.toHaveBeenCalled()

    component['cancelKick']()
    expect(component['playerToKick']()).toBeNull()
    expect(mockSessionService.kickParticipant).not.toHaveBeenCalled()

    component['requestKick']('BadPlayer')
    component['confirmKick']()
    expect(mockSessionService.kickParticipant).toHaveBeenCalledWith(expect.any(String), 'BadPlayer', false)
    expect(component['playerToKick']()).toBeNull()
    expect(component['banNicknameOnKick']()).toBe(false)
  })

  it('should permanently ban nickname when the ban option is checked on kick', () => {
    mockSessionService.kickParticipant.mockClear()
    mockMessageService.add.mockClear()

    component['requestKick']('Troll42')
    expect(component['banNicknameOnKick']()).toBe(false)

    component['onBanNicknameChange']({ target: { checked: true } } as unknown as Event)
    expect(component['banNicknameOnKick']()).toBe(true)

    component['confirmKick']()
    expect(mockSessionService.kickParticipant).toHaveBeenCalledWith(expect.any(String), 'Troll42', true)
    expect(component['playerToKick']()).toBeNull()
    expect(component['banNicknameOnKick']()).toBe(false)
    expect(mockMessageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'info',
        summary: 'Pseudo banni définitivement',
      }),
    )
  })

  it('should allow returning to REVEAL view from LEADERBOARD view', () => {
    component['showIntermediateLeaderboard']()
    expect(component['stage']()).toBe('LEADERBOARD')

    component['stage'].set('REVEAL')
    expect(component['stage']()).toBe('REVEAL')
  })

  it('should toggle progression mode and call updateSettings', () => {
    expect(component['progressionMode']()).toBe('MANUAL')
    component['toggleProgressionMode']()
    expect(component['progressionMode']()).toBe('AUTOMATIC')
    expect(mockSessionService.updateSettings).toHaveBeenCalledWith('test-session-id', {
      progressionMode: 'AUTOMATIC',
      explanationDurationSeconds: 15,
      mobileCorrectionEnabled: false,
    })

    component['toggleProgressionMode']()
    expect(component['progressionMode']()).toBe('MANUAL')
  })

  it('should toggle pause, call pauseSession API, and freeze timer countdown', () => {
    jest.useFakeTimers()
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 1,
        timerSeconds: 10,
      },
    })
    expect(component['timer']()).toBe(10)
    expect(component['isPaused']()).toBe(false)

    jest.advanceTimersByTime(2000)
    expect(component['timer']()).toBe(8)

    // Pause
    component['togglePause']()
    expect(component['isPaused']()).toBe(true)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', true, false)

    // Timer should be frozen while paused
    jest.advanceTimersByTime(3000)
    expect(component['timer']()).toBe(8)

    // Resume
    component['togglePause']()
    expect(component['isPaused']()).toBe(false)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', false, false)

    jest.advanceTimersByTime(2000)
    expect(component['timer']()).toBe(6)
  })

  it('should handle SESSION_PAUSE_STATUS SSE event', () => {
    expect(component['isPaused']()).toBe(false)
    component['handleEvent']({
      type: 'SESSION_PAUSE_STATUS',
      payload: { isPaused: true } as unknown as SsePayload,
    })
    expect(component['isPaused']()).toBe(true)

    component['handleEvent']({
      type: 'SESSION_PAUSE_STATUS',
      payload: { isPaused: false } as unknown as SsePayload,
    })
    expect(component['isPaused']()).toBe(false)
  })

  it('should auto-advance after explanation countdown and 2s transition in AUTOMATIC mode during REVEAL', () => {
    jest.useFakeTimers()
    mockSessionService.nextQuestion.mockClear()
    component['setProgressionMode']('AUTOMATIC')
    component['setExplanationDuration'](5)

    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: {
        slideIndex: 1,
        correctAnswerIndices: [0],
      },
    })

    expect(component['stage']()).toBe('REVEAL')
    expect(component['explanationTimer']()).toBe(5)
    expect(component['isTransitioningNext']()).toBe(false)

    jest.advanceTimersByTime(3000)
    expect(component['explanationTimer']()).toBe(2)
    expect(component['isTransitioningNext']()).toBe(false)
    expect(mockSessionService.nextQuestion).not.toHaveBeenCalled()

    jest.advanceTimersByTime(2000)
    expect(component['explanationTimer']()).toBe(0)
    expect(component['isTransitioningNext']()).toBe(true)
    expect(mockSessionService.nextQuestion).not.toHaveBeenCalled()

    // Pause freezes the 2s transition
    component['isPaused'].set(true)
    jest.advanceTimersByTime(1500)
    expect(component['isTransitioningNext']()).toBe(true)
    expect(mockSessionService.nextQuestion).not.toHaveBeenCalled()

    // Resume completes the 2s transition and triggers nextQuestion
    component['isPaused'].set(false)
    jest.advanceTimersByTime(2000)
    expect(component['isTransitioningNext']()).toBe(false)
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(1)
  })

  it('should auto-advance after countdown and 2s transition in AUTOMATIC mode when viewing LEADERBOARD', () => {
    jest.useFakeTimers()
    mockSessionService.nextQuestion.mockClear()
    component['setProgressionMode']('AUTOMATIC')
    component['setExplanationDuration'](5)

    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: {
        slideIndex: 1,
        correctAnswerIndices: [0],
      },
    })

    expect(component['stage']()).toBe('REVEAL')
    expect(component['explanationTimer']()).toBe(5)

    jest.advanceTimersByTime(2000)
    expect(component['explanationTimer']()).toBe(3)

    // Presenter clicks intermediate leaderboard during countdown
    component['showIntermediateLeaderboard']()
    expect(component['stage']()).toBe('LEADERBOARD')

    jest.advanceTimersByTime(3000)
    expect(component['explanationTimer']()).toBe(0)
    expect(component['isTransitioningNext']()).toBe(true)
    expect(mockSessionService.nextQuestion).not.toHaveBeenCalled()

    jest.advanceTimersByTime(2000)
    expect(component['isTransitioningNext']()).toBe(false)
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(1)
  })

  it('should store class metrics on SESSION_ENDED event', () => {
    component['handleEvent']({
      type: 'SESSION_ENDED',
      payload: {
        metrics: {
          totalParticipants: 20,
          averageScore: 7500,
          globalSuccessRate: 85.0,
        },
      } as unknown as Parameters<SessionPresenter['handleEvent']>[0]['payload'],
    })

    expect(component['classMetrics']()).toEqual({
      totalParticipants: 20,
      averageScore: 7500,
      globalSuccessRate: 85.0,
    })
  })

  it('should protect /projector/:id and /present/:id routes with isAuthenticatedGuard', () => {
    const projectorRoute = featureRoutes.find(r => r.path === 'projector/:id')
    const presentRoute = featureRoutes.find(r => r.path === 'present/:id')
    expect(projectorRoute?.canActivate).toContain(isAuthenticatedGuard)
    expect(presentRoute?.canActivate).toContain(isAuthenticatedGuard)
  })

  it('should toggle mobileCorrectionEnabled and send full settings payload', () => {
    expect(component['mobileCorrectionEnabled']()).toBe(false)
    component['toggleMobileCorrection']()
    expect(component['mobileCorrectionEnabled']()).toBe(true)
    expect(mockSessionService.updateSettings).toHaveBeenCalledWith('test-session-id', {
      progressionMode: 'MANUAL',
      explanationDurationSeconds: 15,
      mobileCorrectionEnabled: true,
    })
  })

  it('should rollback and display error toast on presenter command failures', () => {
    mockSessionService.startSession.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Session introuvable') }),
    )
    component['startQuiz']()
    expect(component['stage']()).toBe('LOBBY')
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Session introuvable',
    })

    mockSessionService.pauseSession.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Pause refusée') }),
    )
    component['togglePause']()
    expect(component['isPaused']()).toBe(false)
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Pause refusée',
    })

    mockSessionService.updateSettings.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Réglages refusés') }),
    )
    component['toggleMobileCorrection']()
    expect(component['mobileCorrectionEnabled']()).toBe(false)
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Réglages refusés',
    })
  })

  it('should redirect to /auth/login when a presenter command returns UnauthorizedError (401)', () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true)
    mockSessionService.nextQuestion.mockReturnValueOnce(
      of({ kind: 'failure', error: new UnauthorizedError('Session expirée') }),
    )

    component['nextStep']()

    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Session expirée',
    })
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login'])
  })

  it('should export CSV via SessionService.exportCsv and toast on failure', () => {
    const createObjectUrlSpy = jest.fn().mockReturnValue('blob:mock-url')
    const revokeObjectUrlSpy = jest.fn()
    Object.defineProperty(window.URL, 'createObjectURL', { value: createObjectUrlSpy, writable: true })
    Object.defineProperty(window.URL, 'revokeObjectURL', { value: revokeObjectUrlSpy, writable: true })

    component['downloadCsv']()
    expect(mockSessionService.exportCsv).toHaveBeenCalledWith('test-session-id')
    expect(createObjectUrlSpy).toHaveBeenCalled()
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:mock-url')

    mockSessionService.exportCsv.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('CSV indisponible') }),
    )
    component['downloadCsv']()
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'CSV indisponible',
    })
  })

  it('should synchronize timer with payload.deadline in QUESTION_START', () => {
    jest.useFakeTimers()
    const futureDeadline = new Date(Date.now() + 12000).toISOString()
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 20,
        deadline: futureDeadline,
        question: {
          id: 'q1',
          type: 'QUIZZ',
          label: 'Deadline Test',
          answers: [{ id: 'a1', label: 'A' }, { id: 'a2', label: 'B' }],
        },
      },
    })

    expect(component['timer']()).toBe(12)
    jest.advanceTimersByTime(3000)
    expect(component['timer']()).toBe(9)
  })

  it('should enter SYNCING stage on reload when session is STARTED until QUESTION_START arrives', () => {
    mockSessionService.getSession.mockReturnValueOnce(
      of({
        kind: 'success',
        result: {
          id: 'started-id',
          code: 'XYZ123',
          name: 'Started Session',
          status: 'STARTED',
          startedAt: '2026-11-20T18:00:00Z',
          endedAt: undefined,
        },
      }),
    )

    const reloadFixture = TestBed.createComponent(SessionPresenter)
    const reloadComponent = reloadFixture.componentInstance
    reloadFixture.detectChanges()

    expect(reloadComponent['stage']()).toBe('SYNCING')

    reloadComponent['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 2,
        totalSlides: 5,
        timerSeconds: 20,
        question: { id: 'q2', type: 'QUIZZ', label: 'Question 2', answers: [] },
      },
    })

    expect(reloadComponent['stage']()).toBe('QUESTION')
    expect(reloadComponent['currentQuestionIndex']()).toBe(1)
    expect(reloadComponent['totalQuestions']()).toBe(5)
  })

  it('should format 6-digit numeric session codes into two spaced groups', () => {
    component['sessionCode'].set('482915')
    expect(component['formattedSessionCode']()).toBe('482 915')
  })

  it('should pause session with showJoinCode for Code/QR overlay and support resume or stay paused', () => {
    component['stage'].set('QUESTION')
    component['sessionCode'].set('482915')
    mockSessionService.pauseSession.mockClear()

    component['openJoinOverlay']()
    expect(component['showJoinOverlay']()).toBe(true)
    expect(component['isPaused']()).toBe(true)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', true, true)

    component['closeJoinOverlay'](false)
    expect(component['showJoinOverlay']()).toBe(false)
    expect(component['isPaused']()).toBe(true)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', true, false)

    component['openJoinOverlay']()
    component['closeJoinOverlay'](true)
    expect(component['showJoinOverlay']()).toBe(false)
    expect(component['isPaused']()).toBe(false)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', false, false)
  })

  it('should toggle secondary options popover and close it when clicking outside', () => {
    component['stage'].set('QUESTION')
    fixture.detectChanges()

    expect(component['optionsOpen']()).toBe(false)
    component['toggleOptionsMenu']()
    fixture.detectChanges()
    expect(component['optionsOpen']()).toBe(true)

    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('Auto-révélation (0s)')

    document.body.click()
    fixture.detectChanges()
    expect(component['optionsOpen']()).toBe(false)
  })

  it('should expose Options & Mode Auto from LOBBY and enforce autoReveal in AUTOMATIC mode', () => {
    expect(component['stage']()).toBe('LOBBY')
    const optionsBtn = fixture.nativeElement.querySelector('button[aria-label="Options de session"]')
    expect(optionsBtn).toBeTruthy()

    component['autoReveal'].set(false)
    component['setProgressionMode']('AUTOMATIC')
    fixture.detectChanges()

    expect(component['autoReveal']()).toBe(true)
    expect(fixture.nativeElement.textContent).toContain('Mode Auto (15s)')

    // Cannot disable autoReveal while in AUTOMATIC mode
    component['toggleAutoReveal']()
    expect(component['autoReveal']()).toBe(true)
  })

  it('should compute lobbyCardDensity adaptively and render full-width lobby without max-w-4xl', () => {
    component['participants'].set(Array.from({ length: 8 }, (_, i) => ({ name: `P${i}` })))
    expect(component['lobbyCardDensity']()).toBe('xl')

    component['participants'].set(Array.from({ length: 18 }, (_, i) => ({ name: `P${i}` })))
    expect(component['lobbyCardDensity']()).toBe('lg')

    component['participants'].set(Array.from({ length: 30 }, (_, i) => ({ name: `P${i}` })))
    expect(component['lobbyCardDensity']()).toBe('md')

    fixture.detectChanges()
    const main = fixture.nativeElement.querySelector('main') as HTMLElement
    expect(main.querySelector('.max-w-4xl')).toBeNull()
  })

  it('should trigger early reveal on 100% answers, cancel on pause, and guard against duplicates', () => {
    jest.useFakeTimers()
    mockSessionService.revealAnswers.mockClear()
    component['setProgressionMode']('AUTOMATIC')

    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 30,
        question: { id: 'q1', type: 'QUIZZ', label: 'Q1', answers: [{ id: 'a1', label: 'A' }] },
      },
    })

    // 2 of 3 answered -> no early reveal
    component['handleEvent']({
      type: 'ANSWER_RECEIVED',
      payload: { slideIndex: 1, answeredCount: 2, totalCount: 3 },
    })
    jest.advanceTimersByTime(1500)
    expect(mockSessionService.revealAnswers).not.toHaveBeenCalled()

    // 3 of 3 answered -> scheduled for 1s, then cancelled by pause
    component['handleEvent']({
      type: 'ANSWER_RECEIVED',
      payload: { slideIndex: 1, answeredCount: 3, totalCount: 3 },
    })
    jest.advanceTimersByTime(500)
    component['togglePause']()
    jest.advanceTimersByTime(1500)
    expect(mockSessionService.revealAnswers).not.toHaveBeenCalled()

    // Unpause -> re-schedules and triggers reveal once
    component['togglePause']()
    jest.advanceTimersByTime(1000)
    expect(mockSessionService.revealAnswers).toHaveBeenCalledTimes(1)
    expect(component['stage']()).toBe('REVEAL')

    // Duplicate reveal call on same slide is ignored
    component['revealAnswers']()
    expect(mockSessionService.revealAnswers).toHaveBeenCalledTimes(1)
  })

  it('should guard nextStep against duplicate in-flight calls until next slide starts', () => {
    mockSessionService.nextQuestion.mockClear()
    component['nextStep']()
    component['nextStep']()
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(1)

    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 2,
        totalSlides: 2,
        timerSeconds: 20,
        question: { id: 'q2', type: 'QUIZZ', label: 'Q2', answers: [] },
      },
    })
    component['nextStep']()
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(2)
  })

  it('should render custom backgroundPictureUrl with contrast veil during QUESTION and REVEAL only', () => {
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 20,
        question: {
          id: 'q1',
          type: 'QUIZZ',
          label: 'Background Test',
          backgroundPictureUrl: '/quezap-public-images/bg-space.webp',
          answers: [{ id: 'a1', label: 'A' }],
        },
      },
    })
    fixture.detectChanges()

    expect(component['activeBackgroundPictureUrl']()).toBe('/quezap-public-images/bg-space.webp')
    const bgLayer = fixture.nativeElement.querySelector('.bg-cover.bg-center') as HTMLElement | null
    const veil = fixture.nativeElement.querySelector('.bg-slate-950\\/65') as HTMLElement | null
    expect(bgLayer).toBeTruthy()
    expect(veil).toBeTruthy()

    component['stage'].set('REVEAL')
    fixture.detectChanges()
    expect(component['activeBackgroundPictureUrl']()).toBe('/quezap-public-images/bg-space.webp')

    component['stage'].set('PODIUM')
    fixture.detectChanges()
    expect(component['activeBackgroundPictureUrl']()).toBeUndefined()
  })

  it('should handle keyboard shortcuts respecting focus, kick modal, and Escape priority', () => {
    const dispatchKey = (key: string, target: EventTarget = document.body) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      target.dispatchEvent(event)
      return event
    }

    // Space does NOT start the quiz on LOBBY
    mockSessionService.startSession.mockClear()
    dispatchKey(' ')
    expect(component['stage']()).toBe('LOBBY')
    expect(mockSessionService.startSession).not.toHaveBeenCalled()

    // Q toggles QR zoom on LOBBY
    dispatchKey('q')
    expect(component['qrZoomed']()).toBe(true)
    dispatchKey('Escape')
    expect(component['qrZoomed']()).toBe(false)

    // Ignore non-Escape shortcuts while typing inside an input
    const input = document.createElement('input')
    document.body.appendChild(input)
    dispatchKey('q', input)
    expect(component['qrZoomed']()).toBe(false)

    // Escape closes modals in priority order even when focus is inside an input
    component['optionsOpen'].set(true)
    component['qrZoomed'].set(true)
    component['shortcutsOpen'].set(true)
    component['requestKick']('Alice')
    dispatchKey('Escape', input)
    expect(component['playerToKick']()).toBeNull()
    expect(component['shortcutsOpen']()).toBe(true)
    dispatchKey('Escape', input)
    expect(component['shortcutsOpen']()).toBe(false)
    expect(component['qrZoomed']()).toBe(true)
    dispatchKey('Escape', input)
    expect(component['qrZoomed']()).toBe(false)
    expect(component['optionsOpen']()).toBe(true)
    dispatchKey('Escape', input)
    expect(component['optionsOpen']()).toBe(false)
    document.body.removeChild(input)

    // Non-Escape shortcuts ignored while playerToKick modal is open
    component['requestKick']('Bob')
    dispatchKey('?')
    expect(component['shortcutsOpen']()).toBe(false)
    component['cancelKick']()

    // ? toggles shortcuts modal and renders accessible dialog
    dispatchKey('?')
    fixture.detectChanges()
    expect(component['shortcutsOpen']()).toBe(true)
    const dialog = fixture.nativeElement.querySelector('[role="dialog"][aria-modal="true"]') as HTMLElement | null
    expect(dialog?.textContent).toContain('Raccourcis clavier')
    dispatchKey('?')
    expect(component['shortcutsOpen']()).toBe(false)

    // In-game shortcuts: Space/ArrowRight/PageDown, P, Q, C/L, F
    component['stage'].set('QUESTION')
    mockSessionService.revealAnswers.mockClear()
    dispatchKey(' ')
    expect(mockSessionService.revealAnswers).toHaveBeenCalledTimes(1)
    expect(component['stage']()).toBe('REVEAL')

    // C and L toggle REVEAL <-> LEADERBOARD when intermediateLeaderboard has entries
    component['intermediateLeaderboard'].set([{ rank: 1, participantName: 'Alice', score: 500, delta: 500, streak: 1 }])
    dispatchKey('c')
    expect(component['stage']()).toBe('LEADERBOARD')
    dispatchKey('L')
    expect(component['stage']()).toBe('REVEAL')

    // ArrowRight calls nextStep from REVEAL
    mockSessionService.nextQuestion.mockClear()
    dispatchKey('ArrowRight')
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(1)

    // PageDown calls nextStep from LEADERBOARD after next slide reset
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: { slideIndex: 2, totalSlides: 3, timerSeconds: 20, question: { id: 'q2', label: 'Q2', answers: [] } },
    })
    component['stage'].set('LEADERBOARD')
    dispatchKey('PageDown')
    expect(mockSessionService.nextQuestion).toHaveBeenCalledTimes(2)

    // P toggles pause during QUESTION/REVEAL/LEADERBOARD
    component['stage'].set('QUESTION')
    mockSessionService.pauseSession.mockClear()
    dispatchKey('p')
    expect(component['isPaused']()).toBe(true)
    expect(mockSessionService.pauseSession).toHaveBeenCalledWith('test-session-id', true, false)
    dispatchKey('P')
    expect(component['isPaused']()).toBe(false)

    // Q opens and closes join overlay restoring previous pause state
    dispatchKey('q')
    expect(component['showJoinOverlay']()).toBe(true)
    expect(component['isPaused']()).toBe(true)
    dispatchKey('Q')
    expect(component['showJoinOverlay']()).toBe(false)
    expect(component['isPaused']()).toBe(false)

    // Escape closes join overlay restoring pause state
    dispatchKey('q')
    expect(component['showJoinOverlay']()).toBe(true)
    dispatchKey('Escape')
    expect(component['showJoinOverlay']()).toBe(false)
    expect(component['isPaused']()).toBe(false)

    // Space skips podium animation when podiumStep < 3
    component['stage'].set('PODIUM')
    component['podiumStep'].set(1)
    dispatchKey(' ')
    expect(component['podiumStep']()).toBe(3)

    // F invokes toggleFullscreen
    const fullscreenSpy = jest.spyOn(
      component as unknown as { toggleFullscreen: () => void },
      'toggleFullscreen',
    ).mockImplementation(() => void 0)
    dispatchKey('f')
    expect(fullscreenSpy).toHaveBeenCalledTimes(1)
  })

  it('should open shortcuts modal from Options menu', () => {
    component['toggleOptionsMenu']()
    fixture.detectChanges()
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    const shortcutsBtn = buttons.find(b => b.textContent?.includes('Raccourcis clavier'))
    expect(shortcutsBtn).toBeTruthy()
    shortcutsBtn!.click()
    fixture.detectChanges()
    expect(component['optionsOpen']()).toBe(false)
    expect(component['shortcutsOpen']()).toBe(true)
  })

  it('should center text-only questions and show reassuring Cash hint without duplicated counter', () => {
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 3,
        timerSeconds: 20,
        question: {
          id: 'q-bool',
          type: 'BOOLEAN',
          label: 'La Terre est ronde ?',
          answers: [{ id: '0', label: 'Vrai' }, { id: '1', label: 'Faux' }],
        },
      },
    })
    fixture.detectChanges()
    expect(component['isCenteredTextQuestion']()).toBe(true)
    expect(fixture.nativeElement.querySelector('.choice-card-lg')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('h2.text-3xl')).toBeTruthy()

    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 2,
        totalSlides: 3,
        timerSeconds: 20,
        question: {
          id: 'q-cash',
          type: 'CASH',
          label: 'Capitale du Japon ?',
          answers: [],
        },
      },
    })
    fixture.detectChanges()
    expect(component['isCenteredTextQuestion']()).toBe(false)
    expect(fixture.nativeElement.textContent).toContain('Accents et petites fautes tolérés')
    expect(fixture.nativeElement.textContent).not.toContain('réponses reçues')
  })

  it('should display Cash reveal stats, readable QCM opacity, no doubled emojis, and dark Silver podium text', () => {
    component['participants'].set(Array.from({ length: 10 }, (_, i) => ({ name: `P${i}` })))
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 20,
        question: { id: 'q-cash', type: 'CASH', label: 'Capitale ?', answers: [] },
      },
    })
    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: {
        slideIndex: 1,
        acceptedAnswers: ['Tokyo', 'Tōkyō'],
        answersStats: [{ answerIndex: 0, count: 7, percentage: 70 }],
      } as unknown as Parameters<SessionPresenter['handleEvent']>[0]['payload'],
    })
    component['intermediateLeaderboard'].set([{ rank: 1, participantName: 'P0', score: 900, delta: 900, streak: 1 }])
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('7 / 10 ont trouvé (70%)')
    expect(fixture.nativeElement.textContent).not.toContain('⏸️')
    expect(fixture.nativeElement.textContent).not.toContain('▶️')
    expect(fixture.nativeElement.textContent).not.toContain('📊')

    // QCM non-correct answers use opacity-60
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 2,
        totalSlides: 2,
        timerSeconds: 20,
        question: {
          id: 'q-qcm',
          type: 'QUIZZ',
          label: 'QCM ?',
          answers: [{ id: 'a1', label: 'A' }, { id: 'a2', label: 'B' }],
        },
      },
    })
    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: { slideIndex: 2, correctAnswerIndices: [0] },
    })
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('.opacity-60')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('.opacity-40')).toBeNull()

    // Podium 2nd place uses dark text on silver gradient
    component['leaderboard'].set([
      { name: 'Alice', score: 3000 },
      { name: 'Bob', score: 2000 },
      { name: 'Charlie', score: 1000 },
    ])
    component['stage'].set('PODIUM')
    component['podiumStep'].set(3)
    fixture.detectChanges()
    const secondStep = fixture.nativeElement.querySelector('.step-second') as HTMLElement
    expect(secondStep.querySelector('.podium-name')?.classList.contains('text-slate-900')).toBe(true)
    expect(secondStep.textContent).toContain('2000 pts')
    expect(secondStep.querySelector('.text-slate-800')?.textContent).toContain('2000 pts')
  })

  it('should render compact LEADERBOARD container for 1280x720 visibility', () => {
    component['intermediateLeaderboard'].set(
      Array.from({ length: 5 }, (_, i) => ({
        rank: i + 1,
        participantName: `Joueur${i + 1}`,
        score: 1000 - i * 100,
        delta: 100,
        streak: 2,
      })),
    )
    component['totalQuestions'].set(3)
    component['stage'].set('LEADERBOARD')
    fixture.detectChanges()

    const main = fixture.nativeElement.querySelector('main') as HTMLElement
    expect(main.querySelector('h2')?.textContent).toContain('Classement')
    expect(main.textContent).toContain('Question 1 / 3')
    expect(main.textContent).toContain('Revoir les réponses')
    expect(main.textContent).toContain('Question suivante')
    expect(main.querySelector('.overflow-y-auto')).toBeTruthy()
    expect(main.querySelectorAll('.player-card-anim').length).toBe(5)
  })

  it('should fetch session report metrics when reloading an ended session without classMetrics', () => {
    mockSessionService.getSession.mockReturnValueOnce(
      of({
        kind: 'success',
        result: {
          id: 'ended-id',
          code: '999999',
          name: 'Ended Session',
          status: 'ENDED',
          endedAt: '2026-11-20T19:00:00Z',
        },
      }),
    )
    mockSessionService.getScores.mockReturnValueOnce(
      of({
        kind: 'success',
        result: {
          leaderboard: [
            { participantName: 'Alice', score: 3000 },
            { participantName: 'Bob', score: 1500 },
          ],
        },
      }),
    )
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({
        kind: 'success',
        result: {
          totalParticipants: 2,
          averageScore: 2250.4,
          averageAccuracyRate: 75.5,
        },
      }),
    )

    const endedFixture = TestBed.createComponent(SessionPresenter)
    const endedComponent = endedFixture.componentInstance
    endedFixture.detectChanges()

    expect(mockSessionService.getSessionReport).toHaveBeenCalledWith('ended-id')
    expect(endedComponent['classMetrics']()).toEqual({
      totalParticipants: 2,
      averageScore: 2250,
      globalSuccessRate: 75.5,
    })
  })

  it('should keep SSE SESSION_ENDED metrics without calling getSessionReport when globalSuccessRate is 0', () => {
    mockSessionService.getSessionReport.mockClear()
    component['handleEvent']({
      type: 'SESSION_ENDED',
      payload: { metrics: { totalParticipants: 5, averageScore: 0, globalSuccessRate: 0 } } as unknown as Parameters<
        SessionPresenter['handleEvent']
      >[0]['payload'],
    })

    expect(mockSessionService.getSessionReport).not.toHaveBeenCalled()
    expect(component['classMetrics']()).toEqual({
      totalParticipants: 5,
      averageScore: 0,
      globalSuccessRate: 0,
    })
  })

  it('should track fullscreen, sseReconnecting, lobby hints, reveal highlight, and 8 choices', () => {
    // Lobby back link and waiting help text when 0 players
    expect(fixture.nativeElement.querySelector('a[href="/admin/sessions"]')).toBeTruthy()
    expect(fixture.nativeElement.textContent).toContain('En attente d\'au moins 1 participant pour démarrer…')

    // Fullscreen change tracking
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.documentElement })
    document.dispatchEvent(new Event('fullscreenchange'))
    fixture.detectChanges()
    expect(component['isFullscreen']()).toBe(true)
    expect(fixture.nativeElement.querySelector('button[aria-label="Quitter le plein écran (F)"]')).toBeTruthy()

    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null })
    document.dispatchEvent(new Event('fullscreenchange'))
    fixture.detectChanges()
    expect(component['isFullscreen']()).toBe(false)
    expect(fixture.nativeElement.querySelector('button[aria-label="Passer en plein écran (F)"]')).toBeTruthy()

    // SSE reconnecting badge
    component['sseReconnecting'].set(true)
    fixture.detectChanges()
    expect(fixture.nativeElement.textContent).toContain('Reconnexion…')

    // Reveal highlight at timer 0 or when all players answered
    component['stage'].set('QUESTION')
    component['participants'].set([{ name: 'Alice' }, { name: 'Bob' }])
    component['timer'].set(10)
    component['answersReceived'].set(1)
    expect(component['shouldHighlightReveal']()).toBe(false)

    component['answersReceived'].set(2)
    expect(component['shouldHighlightReveal']()).toBe(true)

    component['answersReceived'].set(0)
    component['timer'].set(0)
    expect(component['shouldHighlightReveal']()).toBe(true)

    // 8 distinct choice colors and shapes
    component['currentQuestion'].set({
      id: 'q8',
      type: 'QUIZZ',
      title: '8 choix',
      answers: Array.from({ length: 8 }, (_, i) => ({ id: String(i), label: `R${i}`, isCorrect: false })),
    })
    expect(Array.from({ length: 8 }, (_, i) => component['getChoiceColorClass'](i))).toEqual([
      'choice-red',
      'choice-blue',
      'choice-yellow',
      'choice-green',
      'choice-purple',
      'choice-cyan',
      'choice-pink',
      'choice-teal',
    ])
    expect(Array.from({ length: 8 }, (_, i) => component['getChoiceForm'](i))).toEqual([
      'circle',
      'diamond',
      'cross',
      'hexagon',
      'triangle',
      'square',
      'star',
      'pentagon',
    ])
  })

  it('should render QuestionMediaGallery with primary and secondary images in QUESTION and REVEAL stages', () => {
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 20,
        question: {
          id: 'q-dual',
          type: 'QUIZZ',
          label: 'Comparez les deux images',
          pictureUrl: '/quezap-public-images/img-a.webp',
          secondaryPictureUrl: '/quezap-public-images/img-b.webp',
          answers: [
            { id: '0', label: 'A' },
            { id: '1', label: 'B' },
          ],
        },
      },
    })
    fixture.detectChanges()

    expect(component['isCenteredTextQuestion']()).toBe(false)
    expect(component['hasQuestionMedia']()).toBe(true)
    const questionGallery = fixture.nativeElement.querySelector('quizz-question-media-gallery') as HTMLElement | null
    expect(questionGallery).toBeTruthy()
    expect(questionGallery?.querySelectorAll('img')).toHaveLength(2)

    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: {
        slideIndex: 1,
        correctAnswerIndices: [0],
      },
    })
    fixture.detectChanges()

    const revealGallery = fixture.nativeElement.querySelector('quizz-question-media-gallery') as HTMLElement | null
    expect(revealGallery).toBeTruthy()
    expect(revealGallery?.querySelectorAll('img')).toHaveLength(2)
  })

  it('should wire QuizAudioEngine across lobby, question, pause, timeup, reveal, leaderboard, podium', () => {
    jest.useFakeTimers()
    const audioEngine = TestBed.inject(QuizAudioEngine)
    const joinSpy = jest.spyOn(audioEngine, 'playPlayerJoined').mockImplementation(() => void 0)
    const startSfxSpy = jest.spyOn(audioEngine, 'playQuestionStart').mockImplementation(() => void 0)
    const startMusicSpy = jest.spyOn(audioEngine, 'startQuestionMusic').mockImplementation(() => void 0)
    const stopMusicSpy = jest.spyOn(audioEngine, 'stopQuestionMusic').mockImplementation(() => void 0)
    const timeUpSpy = jest.spyOn(audioEngine, 'playTimeUp').mockImplementation(() => void 0)
    const revealSpy = jest.spyOn(audioEngine, 'playReveal').mockImplementation(() => void 0)
    const leaderboardSpy = jest.spyOn(audioEngine, 'playLeaderboard').mockImplementation(() => void 0)
    const podiumSpy = jest.spyOn(audioEngine, 'playPodiumFanfare').mockImplementation(() => void 0)

    // 1-click Mute button in top bar
    const muteBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Couper le son (M)"]',
    ) as HTMLButtonElement | null
    expect(muteBtn).toBeTruthy()
    muteBtn?.click()
    fixture.detectChanges()
    expect(audioEngine.muted()).toBe(true)
    expect(fixture.nativeElement.querySelector('button[aria-label="Réactiver le son (M)"]')).toBeTruthy()
    audioEngine.setMuted(false)

    // Audio Studio panel embedded in Options popover
    component['toggleOptionsMenu']()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('quizz-audio-studio-panel')).toBeTruthy()
    component['toggleOptionsMenu']()

    // New participant in LOBBY triggers playPlayerJoined once
    component['handleEvent']({
      type: 'LOBBY_STATE',
      payload: { participants: [{ name: 'Alice' }] },
    })
    expect(joinSpy).toHaveBeenCalledTimes(1)
    component['handleEvent']({
      type: 'LOBBY_STATE',
      payload: { participants: [{ name: 'Alice' }] },
    })
    expect(joinSpy).toHaveBeenCalledTimes(1)

    // QUESTION_START triggers playQuestionStart and startQuestionMusic
    component['autoReveal'].set(false)
    component['handleEvent']({
      type: 'QUESTION_START',
      payload: {
        slideIndex: 1,
        totalSlides: 2,
        timerSeconds: 5,
        question: {
          id: 'q-audio',
          type: 'QUIZZ',
          label: 'Question audio',
          answers: [{ id: '0', label: 'Oui' }, { id: '1', label: 'Non' }],
        },
      },
    })
    expect(startSfxSpy).toHaveBeenCalledTimes(1)
    expect(startMusicSpy).toHaveBeenCalledWith(expect.any(Number), 5)

    // Pause stops music, resume restarts music cleanly
    stopMusicSpy.mockClear()
    startMusicSpy.mockClear()
    component['togglePause']()
    expect(stopMusicSpy).toHaveBeenCalled()
    jest.advanceTimersByTime(1000)
    component['togglePause']()
    expect(startMusicSpy).toHaveBeenCalledWith(expect.any(Number), 5)

    // Countdown hits 0 -> stopQuestionMusic + playTimeUp
    jest.advanceTimersByTime(6000)
    expect(timeUpSpy).toHaveBeenCalledTimes(1)

    // Reveal triggers playReveal once (even if SSE QUESTION_REVEAL arrives after optimistic click)
    component['revealAnswers']()
    component['handleEvent']({
      type: 'QUESTION_REVEAL',
      payload: { slideIndex: 1, correctAnswerIndices: [0] },
    })
    expect(revealSpy).toHaveBeenCalledTimes(1)

    // Intermediate leaderboard triggers playLeaderboard
    component['showIntermediateLeaderboard']()
    expect(leaderboardSpy).toHaveBeenCalledTimes(1)

    // SESSION_ENDED triggers playPodiumFanfare
    component['handleEvent']({
      type: 'SESSION_ENDED',
      payload: { finalLeaderboard: [{ participantName: 'Alice', score: 1000 }] },
    })
    expect(podiumSpy).toHaveBeenCalledTimes(1)
  })

  it('should mount LobbyYoutubePlayer only in LOBBY when videoId is set and destroy it on leave', () => {
    mockSessionService.getSession.mockReturnValueOnce(
      of({
        kind: 'success',
        result: {
          id: 'test-session-yt',
          code: '123456',
          name: 'Session YouTube',
          status: 'WAITING',
          audioPreset: 'ARCADE',
          lobbyYoutubeVideoId: 'dQw4w9WgXcQ',
        },
      }),
    )

    const ytFixture = TestBed.createComponent(SessionPresenter)
    const ytComponent = ytFixture.componentInstance
    ytFixture.detectChanges()

    expect(ytComponent['sessionAudioPreset']()).toBe('ARCADE')
    expect(ytComponent['lobbyYoutubeVideoId']()).toBe('dQw4w9WgXcQ')
    expect(ytFixture.nativeElement.querySelector('quizz-lobby-youtube-player')).toBeTruthy()

    // Leaving LOBBY destroys LobbyYoutubePlayer immediately
    ytComponent['startQuiz']()
    ytFixture.detectChanges()
    expect(ytComponent['stage']()).toBe('QUESTION')
    expect(ytFixture.nativeElement.querySelector('quizz-lobby-youtube-player')).toBeNull()

    ytFixture.destroy()
  })
})
