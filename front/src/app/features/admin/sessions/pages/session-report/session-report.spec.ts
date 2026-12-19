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

    expect(mockSessionService.exportCsv).toHaveBeenCalledWith(sessionId, 20)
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
    expect(el.querySelectorAll('th[scope="col"]').length).toBe(6)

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

  it('should switch scale (/20, /10, /100), forward scale to CSV, and compute accuracy-based grades', () => {
    const reportGraded: SessionReportDto = {
      ...mockReport,
      totalParticipants: 4,
      totalQuestions: 4,
      averageScore: 2200,
      averageAccuracyRate: 62.5,
      medianAccuracyRate: 62.5,
      minAccuracyRate: 25,
      maxAccuracyRate: 100,
      participants: [
        // Slow correct answers (low speed bonus score, 4/4 -> 20/20)
        {
          rank: 1,
          participantName: 'Alice',
          totalScore: 4000,
          correctCount: 4,
          totalQuestions: 4,
          accuracyRate: 100,
        },
        {
          rank: 2,
          participantName: 'Bob',
          totalScore: 2800,
          correctCount: 3,
          totalQuestions: 4,
          accuracyRate: 75,
        },
        {
          rank: 3,
          participantName: 'Chloé',
          totalScore: 1500,
          correctCount: 2,
          totalQuestions: 4,
          accuracyRate: 50,
        },
        {
          rank: 4,
          participantName: 'Dan',
          totalScore: 500,
          correctCount: 1,
          totalQuestions: 4,
          accuracyRate: 25,
        },
      ],
    }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: reportGraded }),
    )
    component['fetchReport'](sessionId)
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    // Default scale /20
    expect(component['selectedScale']()).toBe(20)
    expect(component['meanGrade']()).toBe(12.5)
    expect(component['medianGrade']()).toBe(12.5)
    expect(component['minGrade']()).toBe(5)
    expect(component['maxGrade']()).toBe(20)
    expect(el.querySelector('[data-testid="kpi-mean-grade"]')?.textContent).toContain('12,5')
    expect(el.querySelector('[data-testid="kpi-grade-stats-subtitle"]')?.textContent).toContain('Médiane : 12,5')
    expect(el.querySelector('[data-testid="kpi-grade-stats-subtitle"]')?.textContent).toContain('Min 5 – Max 20')

    // 4-bracket distribution chart (1 participant in each bracket)
    expect(el.querySelector('[data-testid="grade-bracket-low"]')?.textContent).toContain('< 10 / 20')
    expect(el.querySelector('[data-testid="grade-bracket-mid"]')?.textContent).toContain('10 – 13,9 / 20')
    expect(el.querySelector('[data-testid="grade-bracket-good"]')?.textContent).toContain('14 – 16,9 / 20')
    expect(el.querySelector('[data-testid="grade-bracket-excellent"]')?.textContent).toContain('≥ 17 / 20')
    expect(component['gradeDistribution']().map(b => b.count)).toEqual([1, 1, 1, 1])

    // Switch to /10
    const scale10Btn: HTMLButtonElement | null = el.querySelector('[data-testid="scale-btn-10"]')
    scale10Btn?.click()
    fixture.detectChanges()

    expect(component['selectedScale']()).toBe(10)
    expect(component['meanGrade']()).toBe(6.3)
    expect(el.querySelector('[data-testid="grade-bracket-low"]')?.textContent).toContain('< 5 / 10')
    expect(el.querySelector('[data-testid="grade-bracket-excellent"]')?.textContent).toContain('≥ 8,5 / 10')

    const createObjectURL = jest.fn().mockReturnValue('blob:scale10')
    const revokeObjectURL = jest.fn()
    Object.defineProperty(window.URL, 'createObjectURL', { value: createObjectURL, writable: true })
    Object.defineProperty(window.URL, 'revokeObjectURL', { value: revokeObjectURL, writable: true })
    const clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => void 0)

    component['downloadCsv']()
    expect(mockSessionService.exportCsv).toHaveBeenCalledWith(sessionId, 10)
    clickSpy.mockRestore()

    // Switch to /100
    const scale100Btn: HTMLButtonElement | null = el.querySelector('[data-testid="scale-btn-100"]')
    scale100Btn?.click()
    fixture.detectChanges()
    expect(component['selectedScale']()).toBe(100)
    expect(el.querySelector('[data-testid="grade-bracket-good"]')?.textContent).toContain('70 – 84 / 100')
  })

  it('should render response time KPI, table column, question badge, and side-by-side dual question images', () => {
    const reportRich: SessionReportDto = {
      ...mockReport,
      averageResponseTimeMs: 3650,
      participants: [
        { ...mockReport.participants![0], averageResponseTimeMs: 2400 },
        { ...mockReport.participants![1], averageResponseTimeMs: undefined },
      ],
      questions: [
        {
          ...mockReport.questions![0],
          pictureUrl: '/quezap-public-images/pictures/questions/q1-a.webp',
          secondaryPictureUrl: '/quezap-public-images/pictures/questions/q1-b.webp',
          averageResponseTimeMs: 4100,
        },
      ],
    }
    mockSessionService.getSessionReport.mockReturnValueOnce(
      of({ kind: 'success' as const, result: reportRich }),
    )
    component['fetchReport'](sessionId)
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    const avgTimeCard = el.querySelector('[data-testid="kpi-avg-response-time"]')
    const meanGradeCard = el.querySelector('[data-testid="kpi-mean-grade"]')
    expect(avgTimeCard?.textContent).toContain('3,7 s')
    expect(meanGradeCard?.classList.contains('max-md:col-span-2')).toBe(true)
    expect(avgTimeCard?.classList.contains('col-span-2')).toBe(false)
    expect(el.querySelectorAll('th[scope="col"]').length).toBe(7)
    const timeCells = el.querySelectorAll('[data-testid="participant-response-time-cell"]')
    expect(timeCells[0]?.textContent?.trim()).toBe('2,4 s')
    expect(timeCells[1]?.textContent?.trim()).toBe('—')

    expect(el.querySelector('[data-testid="question-avg-response-time"]')?.textContent).toContain('4,1 s')

    const imagesContainer = el.querySelector('[data-testid="question-report-images"]')
    expect(imagesContainer).toBeTruthy()
    const imgs = imagesContainer?.querySelectorAll('p-image img')
    expect(imgs?.length).toBe(2)
    expect(imgs?.[0]?.getAttribute('src')).toBe('/quezap-public-images/pictures/questions/q1-a.webp')
    expect(imgs?.[1]?.getAttribute('src')).toBe('/quezap-public-images/pictures/questions/q1-b.webp')
  })

  it('should avoid redundant outer mobile padding colliding with .main-in-container', () => {
    const rootDiv = (fixture.nativeElement as HTMLElement).firstElementChild as HTMLElement
    expect(rootDiv.className).not.toMatch(/\bp-4\b|\bpx-4\b|\bsm:p-6\b|\blg:p-8\b/)
  })
})
