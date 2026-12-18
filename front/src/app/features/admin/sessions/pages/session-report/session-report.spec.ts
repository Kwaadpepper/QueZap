import { ComponentFixture, TestBed } from '@angular/core/testing'
import { ActivatedRoute, provideRouter } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { SessionReportDto } from '@quezap/core/api-client'
import { NotFoundError } from '@quezap/core/errors'

import { SESSION_SERVICE } from '../../services/session'

import { SessionReport } from './session-report'

describe('SessionReport', () => {
  let component: SessionReport
  let fixture: ComponentFixture<SessionReport>

  const sessionId = '018e3a2b-8888-7def-8123-abcdef888888'

  const mockReport: SessionReportDto = {
    sessionId,
    sessionNumber: 1042,
    sessionCode: 'QZ-1042',
    sessionName: 'Session Finale',
    startedAt: '2026-10-11T10:00:00Z',
    endedAt: '2026-10-11T10:30:00Z',
    totalParticipants: 2,
    totalQuestions: 1,
    averageScore: 500,
    averageAccuracyRate: 50,
    participants: [
      {
        rank: 1,
        participantName: 'Alice',
        totalScore: 1000,
        correctCount: 1,
        totalQuestions: 1,
        accuracyRate: 100,
      },
      {
        rank: 2,
        participantName: 'Bob',
        totalScore: 0,
        correctCount: 0,
        totalQuestions: 1,
        accuracyRate: 0,
      },
    ],
    questions: [
      {
        questionOrder: 1,
        questionLabel: 'Speed of light?',
        questionType: 'QUIZZ',
        totalAnswers: 2,
        correctAnswers: 1,
        successRate: 50,
        answers: [
          {
            answerIndex: 0,
            label: '300,000 km/s',
            isCorrect: true,
            count: 1,
            percentage: 50,
          },
          {
            answerIndex: 1,
            label: '150,000 km/s',
            isCorrect: false,
            count: 1,
            percentage: 50,
          },
        ],
      },
    ],
  }

  const successResult = of({ kind: 'success' as const, result: mockReport })
  const mockSessionService = {
    getSessionReport: jest.fn().mockReturnValue(successResult),
    exportCsv: jest.fn().mockReturnValue(
      of({ kind: 'success' as const, result: new Blob(['rank,name\n1,Alice\n'], { type: 'text/csv' }) }),
    ),
  }

  const mockMessageService = { add: jest.fn() }
  const mockRoute = { snapshot: { paramMap: { get: jest.fn().mockReturnValue(sessionId) } } }

  beforeEach(async () => {
    jest.clearAllMocks()
    await TestBed.configureTestingModule({
      imports: [SessionReport],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: SESSION_SERVICE, useValue: mockSessionService },
        { provide: MessageService, useValue: mockMessageService },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(SessionReport)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create and load report on init', () => {
    expect(component).toBeTruthy()
    expect(mockSessionService.getSessionReport).toHaveBeenCalledWith(sessionId)
    expect(component['report']()).toEqual(mockReport)
    expect(component['loading']()).toBe(false)
  })

  it('should display error when report fetching fails', () => {
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Session introuvable') }),
    )
    component['fetchReport'](sessionId)
    expect(component['error']()).toBe('Session introuvable')
    expect(component['loading']()).toBe(false)
  })

  it('should export CSV via SessionService without raw HttpClient', () => {
    const createObjectURL = jest.fn().mockReturnValue('blob:mock-url')
    const revokeObjectURL = jest.fn()
    Object.defineProperty(window.URL, 'createObjectURL', { value: createObjectURL, writable: true })
    Object.defineProperty(window.URL, 'revokeObjectURL', { value: revokeObjectURL, writable: true })
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => void 0)

    component['downloadCsv']()

    expect(mockSessionService.exportCsv).toHaveBeenCalledWith(sessionId)
    expect(createObjectURL).toHaveBeenCalled()
    expect(clickSpy).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url')
    clickSpy.mockRestore()
  })

  it('should show error toast without clearing report when CSV export fails', () => {
    mockSessionService.exportCsv.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Erreur export CSV') }),
    )

    component['downloadCsv']()

    expect(component['error']()).toBeNull()
    expect(component['report']()).toEqual(mockReport)
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Erreur export CSV',
    })
  })

  it('should map question types to readable French badges and round averageScore', () => {
    expect(component['getQuestionTypeLabel']('QUIZZ')).toBe('QCM')
    expect(component['getQuestionTypeLabel']('BOOLEAN')).toBe('Vrai / Faux')
    expect(component['getQuestionTypeLabel']('BINARY')).toBe('Deux options')
    expect(component['getQuestionTypeLabel']('CASH')).toBe('Cash')

    const reportWithDecimals: SessionReportDto = {
      ...mockReport,
      sessionCode: '123456',
      averageScore: 642.78,
    }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: reportWithDecimals }),
    )
    component['fetchReport'](sessionId)
    fixture.detectChanges()

    expect(component['formattedSessionCode']()).toBe('123 456')
    expect(component['roundedAverageScore']()).toBe(643)
  })

  it('should filter questions needing review (< 60%)', () => {
    const reportMulti: SessionReportDto = {
      ...mockReport,
      questions: [
        { ...mockReport.questions![0], questionOrder: 1, successRate: 50 },
        { ...mockReport.questions![0], questionOrder: 2, questionLabel: 'Easy Q', successRate: 85 },
      ],
    }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: reportMulti }),
    )
    component['fetchReport'](sessionId)
    component['setQuestionFilter']('review')
    fixture.detectChanges()

    expect(component['filteredQuestions']().length).toBe(1)
    expect(component['filteredQuestions']()[0].questionOrder).toBe(1)
    expect(fixture.nativeElement.textContent).not.toContain('Easy Q')
  })

  it('should render accessible leaderboard table and empty participants state', () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('[role="region"][aria-labelledby="leaderboard-heading"]')).toBeTruthy()
    expect(el.querySelector('caption.sr-only')?.textContent).toContain('Classement des élèves')
    expect(el.querySelectorAll('th[scope="col"]').length).toBe(5)

    const emptyReport: SessionReportDto = { ...mockReport, participants: [], totalParticipants: 0 }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: emptyReport }),
    )
    component['fetchReport'](sessionId)
    fixture.detectChanges()

    expect(el.textContent).toContain('Aucun participant n\'a rejoint cette session')
    expect(el.querySelector('table')).toBeNull()
  })

  it('should determine success badge severity based on rate', () => {
    expect(component['getSuccessBadgeSeverity'](85)).toBe('success')
    expect(component['getSuccessBadgeSeverity'](55)).toBe('warn')
    expect(component['getSuccessBadgeSeverity'](25)).toBe('danger')
  })

  it('should render question illustration with preview when pictureUrl is present', () => {
    expect(fixture.nativeElement.querySelector('p-image')).toBeNull()

    const reportWithImage: SessionReportDto = {
      ...mockReport,
      questions: [
        {
          ...mockReport.questions![0],
          pictureUrl: '/quezap-public-images/pictures/questions/light.webp',
        },
      ],
    }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: reportWithImage }),
    )

    component['fetchReport'](sessionId)
    fixture.detectChanges()

    const pImage: HTMLElement | null = fixture.nativeElement.querySelector('p-image')
    expect(pImage).toBeTruthy()
    const img: HTMLImageElement | null = pImage?.querySelector('img') ?? null
    expect(img?.getAttribute('src')).toBe('/quezap-public-images/pictures/questions/light.webp')
  })
})
