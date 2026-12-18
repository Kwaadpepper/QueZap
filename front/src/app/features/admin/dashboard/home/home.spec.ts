import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { of } from 'rxjs'

import { QuezapWithTheme, Session } from '@quezap/domain/models'

import { QUEZAP_SERVICE } from '../../quezaps/services/quezap'
import { SESSION_SERVICE } from '../../sessions/services/session'
import { THEME_SERVICE } from '../../themes/services/theme'

import { Home } from './home'

describe('Home', () => {
  let component: Home
  let fixture: ComponentFixture<Home>

  const mockQuezapService = {
    getQuezapPage: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: {
          data: [
            {
              id: 'quiz-1',
              title: 'Quiz Maths',
              totalQuestions: 3,
              isPublic: false,
              theme: { id: 'theme-1', name: 'Maths' },
            } as QuezapWithTheme,
          ],
          totalElements: 1,
          totalPages: 1,
          page: 1,
          pageSize: 4,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    ),
  }

  const mockSessionService = {
    getSessionPage: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: {
          data: [
            {
              id: 'session-ended',
              code: '123456',
              name: 'Session Terminée',
              status: 'ENDED',
              startedAt: new Date('2026-05-01T10:00:00Z'),
              endedAt: new Date('2026-05-01T10:30:00Z'),
            } as Session,
          ],
          totalElements: 3,
          totalPages: 1,
          page: 1,
          pageSize: 4,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    ),
    createSession: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: {
          id: 'session-xyz',
          sessionNumber: 12345,
          name: 'Session',
        },
      }),
    ),
  }

  const mockThemeService = {
    getThemePage: jest.fn().mockReturnValue(
      of({
        kind: 'success',
        result: {
          data: [],
          totalElements: 5,
          totalPages: 1,
          page: 1,
          pageSize: 1,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    ),
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: QUEZAP_SERVICE, useValue: mockQuezapService },
        { provide: SESSION_SERVICE, useValue: mockSessionService },
        { provide: THEME_SERVICE, useValue: mockThemeService },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(Home)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render real backend metrics including themes without synthetic hardcoded KPIs', () => {
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('Quiz')
    expect(compiled.textContent).toContain('Sessions')
    expect(compiled.textContent).toContain('Thèmes')
    expect(compiled.textContent).toContain('5')
    expect(compiled.textContent).not.toContain('Actions rapides')
    expect(compiled.textContent).not.toContain('Espace pédagogique')
    expect(compiled.textContent).not.toContain('Thèmes Visuels')
    expect(compiled.textContent).not.toContain('Participants Accueillis')
    expect(compiled.textContent).not.toContain('Taux de Réussite Moyen')
    expect(compiled.textContent).not.toContain('78%')
    expect(compiled.textContent).not.toContain('SSE Direct')
    expect(compiled.textContent).not.toContain('16:9 HD')
  })

  it('should display real quiz metadata and ended session report + present links', () => {
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('3 questions')
    expect(compiled.textContent).toContain('Privé')
    expect(compiled.textContent).toContain('Terminée')
    expect(compiled.textContent).toContain('123 456')
    expect(compiled.querySelector('a[href="/admin/sessions/session-ended/report"]')).toBeTruthy()
    expect(compiled.querySelector('a[href="/admin/sessions/session-ended/present"]')).toBeTruthy()
  })

  it('should launch session directly when launch button is clicked', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => ({}) as Window)
    const quiz = {
      id: 'quiz-1',
      title: 'Quiz Maths',
      theme: { id: 'theme-1', name: 'Maths' },
    } as QuezapWithTheme

    component['launchQuiz'](quiz)

    expect(mockSessionService.createSession).toHaveBeenCalledWith(
      'quiz-1',
      expect.stringContaining('Quiz Maths -'),
    )
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining('/admin/sessions/session-xyz/present'),
      '_blank',
    )
    openSpy.mockRestore()
  })
})
