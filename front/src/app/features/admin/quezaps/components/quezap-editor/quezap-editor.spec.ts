import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { PictureUploadService } from '@quezap/core/services/picture-upload/picture-upload'
import { PictureUrl, QuezapId } from '@quezap/domain/models'

import { SESSION_SERVICE } from '../../../sessions/services/session'
import { QuezapEditorStore } from '../../stores'

import { QuezapEditor } from './quezap-editor'

describe('QuezapEditor', () => {
  let component: QuezapEditor
  let fixture: ComponentFixture<QuezapEditor>

  const mockSessionService = {
    createSession: jest.fn().mockReturnValue(
      of({ kind: 'success', result: { id: 's1', code: 'ABC' } }),
    ),
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuezapEditor],
      providers: [
        provideRouter([]),
        MessageService,
        { provide: SESSION_SERVICE, useValue: mockSessionService },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(QuezapEditor)
    component = fixture.componentInstance
    await fixture.whenStable()
  })

  it('should create and initialize default question answers with 1000 points', () => {
    expect(component).toBeTruthy()
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    expect(store.questions()[0].answers.every(a => a.points === 1000)).toBe(true)
  })

  it('should normalize missing or zero points to 1000 before saving', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    const persistSpy = jest.spyOn(store, 'persist').mockResolvedValue({
      id: '018e3a2b-1111-7def-8123-abcdef111111' as QuezapId,
      title: 'Test',
      description: '',
      questionWithAnswersAndResponses: store.questions(),
    })

    const q = store.questions()[0]
    store.updateQuestionAtIdx(0, {
      ...q,
      answers: q.answers.map(a => ({ ...a, points: 0 })),
    })

    component['onSaveQuezap']()

    expect(store.questions()[0].answers.every(a => a.points === 1000)).toBe(true)
    expect(persistSpy).toHaveBeenCalled()
  })

  it('should expose savedQuezapId when store quezap gets an id', () => {
    expect(component['savedQuezapId']()).toBeUndefined()
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    store.setQuezap({
      id: '018e3a2b-1111-7def-8123-abcdef111111' as QuezapId,
      title: 'Test',
      description: '',
      questionWithAnswersAndResponses: store.questions(),
    })
    expect(component['savedQuezapId']()).toBe('018e3a2b-1111-7def-8123-abcdef111111')
    expect(component['mobileMenuItems']().some(item => item.label === 'Lancer en direct')).toBe(true)
  })

  it('should expose details and visibility items in mobile overflow menu before saving', () => {
    const items = component['mobileMenuItems']()
    expect(items.length).toBe(2)
    expect(items[0].label).toBe('Détails du quiz')
    expect(items[1].label).toContain('Visibilité')
  })

  it('should show error toast when persist fails on save', async () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    const messageService = TestBed.inject(MessageService)
    const toastSpy = jest.spyOn(messageService, 'add')
    jest.spyOn(store, 'persist').mockRejectedValue(new Error('Erreur serveur'))

    component['onSaveQuezap']()
    await Promise.resolve()
    await Promise.resolve()
    await fixture.whenStable()

    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'Erreur serveur',
      }),
    )
  })

  it('should upload and remove quezap background picture with BACKGROUND usage', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    const uploadService = TestBed.inject(PictureUploadService)
    const bgUrl = '/quezap-public-images/pictures/questions/quiz-bg.webp' as PictureUrl
    const mockFile = new File(['bg'], 'bg.png', { type: 'image/png' })
    const uploadSpy = jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          pictureUrl: bgUrl,
          objectKey: 'pictures/questions/quiz-bg.webp',
          expiresAt: '2026-11-02T12:00:00Z',
        },
      }),
    )

    component['onBackgroundUpload']({ files: [mockFile], originalEvent: new Event('change') })
    fixture.detectChanges()

    expect(uploadSpy).toHaveBeenCalledWith(mockFile, 'BACKGROUND')
    expect(store.quezap().backgroundPicture).toBe(bgUrl)
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img[alt="Image de fond du quiz"]')
    expect(img?.getAttribute('src')).toBe(bgUrl)

    component['removeBackgroundPicture']()
    fixture.detectChanges()

    expect(store.quezap().backgroundPicture).toBeUndefined()
    expect(fixture.nativeElement.querySelector('img[alt="Image de fond du quiz"]')).toBeNull()
  })

  it('should save on Ctrl+S / Cmd+S only when valid and not persisting', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    const saveSpy = jest.spyOn(component as unknown as { onSaveQuezap: () => void }, 'onSaveQuezap')
      .mockImplementation(() => undefined)

    // Invalid by default -> prevented, no save
    const invalidEvent = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true })
    document.dispatchEvent(invalidEvent)
    expect(invalidEvent.defaultPrevented).toBe(true)
    expect(saveSpy).not.toHaveBeenCalled()

    // Make question valid
    const q = store.questions()[0]
    store.updateQuestionAtIdx(0, {
      ...q,
      value: 'Question valide ?',
      answers: q.answers.map((a, i) => (i === 0 ? { ...a, isCorrect: true } : a)),
    })

    const cmdEvent = new KeyboardEvent('keydown', { key: 'S', metaKey: true, cancelable: true })
    document.dispatchEvent(cmdEvent)
    expect(cmdEvent.defaultPrevented).toBe(true)
    expect(saveSpy).toHaveBeenCalledTimes(1)
  })

  it('should jump to the first incomplete question when clicking the warning pill', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    const q0 = store.questions()[0]
    store.updateQuestionAtIdx(0, {
      ...q0,
      value: 'Q1 complète',
      answers: q0.answers.map((a, i) => (i === 0 ? { ...a, isCorrect: true } : a)),
    })
    store.addNewQuestion() // idx 1 incomplete
    store.addNewQuestion() // idx 2 incomplete & selected
    store.setSelectionQuestionIdx(2)
    fixture.detectChanges()

    const pill: HTMLButtonElement | null = fixture.nativeElement.querySelector(
      '[data-testid="incomplete-questions-pill"]',
    )
    expect(pill).toBeTruthy()
    expect(pill?.textContent).toContain('2 questions à compléter')

    pill?.click()
    fixture.detectChanges()
    expect(store.selectionQuestionIdx()).toBe(1)
  })

  it('should adjust save button visual hierarchy based on isDirty while keeping ariaLabel="Enregistrer"', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)
    fixture.detectChanges()

    // Initially dirty (new question has no valid answers, isDirty is false right after setQuezap -> mark dirty)
    store.updateTitle('Quiz hiérarchie')
    fixture.detectChanges()
    expect(store.isDirty()).toBe(true)
    expect(fixture.nativeElement.querySelector('[data-testid="dirty-indicator"]')).toBeTruthy()

    const saveBtnDirty = fixture.nativeElement.querySelector('button[aria-label="Enregistrer"]')
    expect(saveBtnDirty?.textContent).toContain('Enregistrer')

    // After setQuezap -> clean state
    store.setQuezap({
      id: '018e3a2b-1111-7def-8123-abcdef111111' as QuezapId,
      title: 'Quiz sauvegardé',
      description: '',
      questionWithAnswersAndResponses: store.questions(),
    })
    fixture.detectChanges()

    expect(store.isDirty()).toBe(false)
    expect(fixture.nativeElement.querySelector('[data-testid="dirty-indicator"]')).toBeNull()
    const saveBtnClean = fixture.nativeElement.querySelector('button[aria-label="Enregistrer"]')
    expect(saveBtnClean?.textContent).toContain('Enregistré')
  })

  it('should open details dialog and update description and visibility', () => {
    const store = fixture.debugElement.injector.get(QuezapEditorStore)

    component['openDetailsDialog']()
    fixture.detectChanges()
    expect(component['detailsDialogVisible']()).toBe(true)

    component['onDescriptionChange']('Quiz pour réviser la géographie')
    component['onVisibilityChange'](false)
    fixture.detectChanges()

    expect(store.quezap().description).toBe('Quiz pour réviser la géographie')
    expect(store.quezap().isPublic).toBe(false)
    expect(store.isDirty()).toBe(true)
  })
})
