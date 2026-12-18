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

  it('should show error toast when CSV export fails', () => {
    mockSessionService.exportCsv.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Erreur export CSV') }),
    )

    component['downloadCsv']()

    expect(component['error']()).toBe('Erreur export CSV')
    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Erreur export CSV',
    })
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
