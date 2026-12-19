import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'

import { of, Subject } from 'rxjs'

import { NotFoundError } from '@quezap/core/errors'
import { QuezapWithTheme } from '@quezap/domain/models'

import { QUEZAP_SERVICE } from '../../../quezaps/services/quezap'
import { SESSION_SERVICE } from '../../services/session'

import { SessionCreate } from './session-create'

describe('SessionCreate', () => {
  let component: SessionCreate
  let fixture: ComponentFixture<SessionCreate>
  let router: Router

  const mockQuezapService = {
    getQuezapPage: jest.fn().mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          data: [
            { id: 'quiz-1', title: 'Maths', totalQuestions: 5 } as QuezapWithTheme,
          ],
          totalElements: 1,
          totalPages: 1,
          page: 1,
          pageSize: 50,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    ),
  }

  const mockSessionService = { createSession: jest.fn() }

  const mockMessageService = { add: jest.fn() }

  beforeEach(async () => {
    jest.clearAllMocks()
    await TestBed.configureTestingModule({
      imports: [SessionCreate],
      providers: [
        provideRouter([]),
        { provide: QUEZAP_SERVICE, useValue: mockQuezapService },
        { provide: SESSION_SERVICE, useValue: mockSessionService },
        { provide: MessageService, useValue: mockMessageService },
      ],
    }).compileComponents()

    router = TestBed.inject(Router)
    fixture = TestBed.createComponent(SessionCreate)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create and load quezaps', () => {
    expect(component).toBeTruthy()
    expect(component.quezapOptions().length).toBe(1)
  })

  it('should track submitting() and navigate to presenter when presentAfterCreate is true', async () => {
    const response$ = new Subject<{ kind: 'success', result: { id: string, code: string } }>()
    mockSessionService.createSession.mockReturnValueOnce(response$.asObservable())
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true)

    component.model.set({ name: 'Séance 1', quezapId: 'quiz-1' })
    fixture.detectChanges()

    const savePromise = component.onSave(true)
    expect(component.sessionForm().submitting()).toBe(true)

    response$.next({ kind: 'success', result: { id: 'sess-42', code: 'QZ4242' } })
    response$.complete()
    await savePromise

    expect(component.sessionForm().submitting()).toBe(false)
    expect(mockSessionService.createSession).toHaveBeenCalledWith('quiz-1', 'Séance 1', {
      progressionMode: 'MANUAL',
      explanationDurationSeconds: 15,
      audioPreset: 'TV_QUIZ',
    })
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/sessions', 'sess-42', 'present'])
  })

  it('should show error toast when creation fails', async () => {
    mockSessionService.createSession.mockReturnValueOnce(
      of({ kind: 'failure', error: new NotFoundError('Quiz introuvable') }),
    )

    component.model.set({ name: 'Séance 2', quezapId: 'quiz-1' })
    fixture.detectChanges()

    await component.onSave(false)

    expect(mockMessageService.add).toHaveBeenCalledWith({
      severity: 'error',
      summary: 'Erreur',
      detail: 'Quiz introuvable',
    })
  })

  it('should display explanation duration when AUTOMATIC mode is selected and forward options', async () => {
    expect(fixture.nativeElement.querySelector('#explanationDuration')).toBeNull()

    component.updateProgressionMode('AUTOMATIC')
    component.updateExplanationDuration(20)
    fixture.detectChanges()

    expect(fixture.nativeElement.textContent).toContain('Durée d\'explication')

    mockSessionService.createSession.mockReturnValueOnce(
      of({ kind: 'success' as const, result: { id: 'sess-auto', code: 'QZ9999' } }),
    )
    jest.spyOn(router, 'navigate').mockResolvedValue(true)

    component.model.set({ name: 'Séance Auto', quezapId: 'quiz-1' })
    fixture.detectChanges()

    await component.onSave(false)

    expect(mockSessionService.createSession).toHaveBeenCalledWith('quiz-1', 'Séance Auto', {
      progressionMode: 'AUTOMATIC',
      explanationDurationSeconds: 20,
      audioPreset: 'TV_QUIZ',
    })
  })

  it('should auto-suggest session name when selecting a quiz if name is empty', () => {
    expect(component.model().name).toBe('')
    component.updateQuezapId('quiz-1')
    expect(component.model().name).toMatch(/^Maths - \d{2}\/\d{2} \d{2}:\d{2}$/)
  })

  it('should show progression mode helper text for both modes', () => {
    expect(fixture.nativeElement.textContent).toContain('Vous contrôlez l\'affichage des réponses')
    component.updateProgressionMode('AUTOMATIC')
    fixture.detectChanges()
    expect(fixture.nativeElement.textContent).toContain('Les questions s\'enchaînent automatiquement')
  })

  it('should display helper link to create a quiz when no quiz exists', () => {
    component.quezaps.set([])
    component.quezapsLoaded.set(true)
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('a[href="/admin/quezaps/create"]')).toBeTruthy()
  })

  it('should embed AudioStudioPanel, validate YouTube lobby URL with badge, and forward audio options', async () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.querySelector('quizz-audio-studio-panel')).toBeTruthy()
    expect(el.textContent).toContain('Ambiance & Studio Audio')

    component.updateAudioPreset('TENSION')
    component.updateLobbyYoutubeUrl('https://youtu.be/dQw4w9WgXcQ')
    fixture.detectChanges()

    const badge = el.querySelector('[data-testid="lobby-youtube-valid-badge"]')
    expect(badge?.textContent).toContain('dQw4w9WgXcQ')
    expect(el.querySelector('[data-testid="lobby-youtube-error"]')).toBeNull()

    mockSessionService.createSession.mockReturnValueOnce(
      of({ kind: 'success' as const, result: { id: 'sess-yt', code: 'QZ7777' } }),
    )
    jest.spyOn(router, 'navigate').mockResolvedValue(true)

    component.model.set({ name: 'Séance Audio', quezapId: 'quiz-1' })
    fixture.detectChanges()

    await component.onSave(false)

    expect(mockSessionService.createSession).toHaveBeenCalledWith('quiz-1', 'Séance Audio', {
      progressionMode: 'MANUAL',
      explanationDurationSeconds: 15,
      audioPreset: 'TENSION',
      lobbyYoutubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
    })
  })

  it('should reject invalid YouTube lobby URL and block submission', async () => {
    const el = fixture.nativeElement as HTMLElement
    component.model.set({ name: 'Séance Invalide', quezapId: 'quiz-1' })
    component.updateLobbyYoutubeUrl('https://evil.example.com/watch?v=dQw4w9WgXcQ')
    fixture.detectChanges()

    expect(component.isLobbyYoutubeUrlInvalid()).toBe(true)
    expect(el.querySelector('[data-testid="lobby-youtube-error"]')).toBeTruthy()
    expect(el.querySelector('[data-testid="lobby-youtube-valid-badge"]')).toBeNull()

    const saved = await component.onSave(false)
    expect(saved).toBe(false)
    expect(mockSessionService.createSession).not.toHaveBeenCalled()
  })
})
