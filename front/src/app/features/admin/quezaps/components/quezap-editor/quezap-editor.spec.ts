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

  it('should expose visibility item in mobile overflow menu before saving', () => {
    const items = component['mobileMenuItems']()
    expect(items.length).toBe(1)
    expect(items[0].label).toContain('Visibilité')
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
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img[alt="Fond du QueZap"]')
    expect(img?.getAttribute('src')).toBe(bgUrl)

    component['removeBackgroundPicture']()
    fixture.detectChanges()

    expect(store.quezap().backgroundPicture).toBeUndefined()
    expect(fixture.nativeElement.querySelector('img[alt="Fond du QueZap"]')).toBeNull()
  })
})
