import { ComponentFixture, TestBed } from '@angular/core/testing'

import { MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { ValidationError } from '@quezap/core/errors'
import { PictureUploadService } from '@quezap/core/services/picture-upload/picture-upload'
import { PictureUrl } from '@quezap/domain/models'

import { QuezapEditorStore } from '../../../../stores'

import { QuestionEditor } from './question-editor'

describe('QuestionEditor', () => {
  let component: QuestionEditor
  let fixture: ComponentFixture<QuestionEditor>
  let store: InstanceType<typeof QuezapEditorStore>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuestionEditor],
      providers: [MessageService],
    }).compileComponents()

    store = TestBed.inject(QuezapEditorStore)
    fixture = TestBed.createComponent(QuestionEditor)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should display picture when selectedQuestion has a picture and remove it on removePicture()', () => {
    const q = store.selectedQuestion()
    store.updateQuestionAtIdx(0, {
      ...q,
      picture: '/quezap-public-images/pictures/questions/test.png' as PictureUrl,
    })
    fixture.detectChanges()

    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img[alt="Image de la question"]')
    expect(img).toBeTruthy()
    expect(img?.getAttribute('src')).toBe('/quezap-public-images/pictures/questions/test.png')

    const removeBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector(
      'button[aria-label="Supprimer l\'image de la question"]',
    )
    expect(removeBtn).toBeTruthy()
    removeBtn?.click()
    fixture.detectChanges()

    expect(store.selectedQuestion().picture).toBeUndefined()
    expect(fixture.nativeElement.querySelector('img[alt="Image de la question"]')).toBeNull()
  })

  it('should upload picture via PictureUploadService and update store', () => {
    const uploadService = TestBed.inject(PictureUploadService)
    const mockFile = new File(['image-bytes'], 'quiz.png', { type: 'image/png' })
    const uploadedUrl = '/quezap-public-images/pictures/questions/uploaded.png' as PictureUrl

    const uploadSpy = jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          pictureUrl: uploadedUrl,
          objectKey: 'pictures/questions/uploaded.png',
          expiresAt: '2026-11-02T12:00:00Z',
        },
      }),
    )

    component['onUpload']({ files: [mockFile], originalEvent: new Event('change') })
    fixture.detectChanges()

    expect(uploadSpy).toHaveBeenCalledWith(mockFile, 'QUESTION')
    expect(store.selectedQuestion().picture).toBe(uploadedUrl)
  })

  it('should show error toast and stop spinner when upload fails', () => {
    const uploadService = TestBed.inject(PictureUploadService)
    const messageService = TestBed.inject(MessageService)
    const toastSpy = jest.spyOn(messageService, 'add')
    const mockFile = new File(['bad'], 'bad.png', { type: 'image/png' })

    jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'failure' as const,
        error: new ValidationError({}, 'Format non supporté'),
      }),
    )

    component['onUpload']({ files: [mockFile], originalEvent: new Event('change') })
    fixture.detectChanges()

    expect(component['isUploading']()).toBe(false)
    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'Format non supporté',
      }),
    )
  })

  it('should keep mobile settings collapsed by default and expose move actions in panel', () => {
    expect(component['mobileSettingsOpen']()).toBe(false)
    expect(component['mobileSettingsSummary']()).toContain('1000 pts')

    component['toggleMobileSettings']()
    fixture.detectChanges()
    expect(component['mobileSettingsOpen']()).toBe(true)

    const panelText = fixture.nativeElement.querySelector('quizz-panel-question-actions')?.textContent ?? ''
    expect(panelText).toContain('Monter')
    expect(panelText).toContain('Descendre')
  })

  it('should show inherited background mention only when quiz has a background', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Fond du quiz appliqué')

    const quizBg = '/quezap-public-images/pictures/questions/quiz-default-bg.webp' as PictureUrl
    store.updateBackgroundPicture(quizBg)
    fixture.detectChanges()
    expect(fixture.nativeElement.textContent).toContain('Fond du quiz appliqué')

    const uploadService = TestBed.inject(PictureUploadService)
    const bgUrl = '/quezap-public-images/pictures/questions/q-bg.webp' as PictureUrl
    const mockFile = new File(['bg'], 'q-bg.png', { type: 'image/png' })
    const uploadSpy = jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          pictureUrl: bgUrl,
          objectKey: 'pictures/questions/q-bg.webp',
          expiresAt: '2026-11-02T12:00:00Z',
        },
      }),
    )

    component['onBackgroundUpload']({ files: [mockFile], originalEvent: new Event('change') })
    fixture.detectChanges()

    expect(uploadSpy).toHaveBeenCalledWith(mockFile, 'BACKGROUND')
    expect(store.selectedQuestion().backgroundPicture).toBe(bgUrl)
    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img[alt="Fond de la question"]')
    expect(img?.getAttribute('src')).toBe(bgUrl)

    component['removeBackgroundPicture']()
    fixture.detectChanges()

    expect(store.selectedQuestion().backgroundPicture).toBeUndefined()
    expect(fixture.nativeElement.textContent).toContain('Fond du quiz appliqué')
  })

  it('should render WYSIWYG effective background image with veil on canvas and prioritize question background', () => {
    const main: HTMLElement = fixture.nativeElement.querySelector('main')
    expect(main.classList.contains('quezap-theme-background')).toBe(true)
    expect(fixture.nativeElement.querySelector('[data-testid="canvas-background-veil"]')).toBeNull()

    const quizBg = '/quezap-public-images/pictures/questions/quiz-bg.webp' as PictureUrl
    store.updateBackgroundPicture(quizBg)
    fixture.detectChanges()

    expect(component['effectiveBackgroundPicture']()).toBe(quizBg)
    expect(main.classList.contains('quezap-theme-background')).toBe(false)
    expect(main.style.backgroundImage).toContain(quizBg)
    expect(main.style.backgroundSize).toBe('cover')
    expect(main.style.backgroundPosition).toBe('center')
    expect(fixture.nativeElement.querySelector('[data-testid="canvas-background-veil"]')).toBeTruthy()

    const questionBg = '/quezap-public-images/pictures/questions/question-bg.webp' as PictureUrl
    const q = store.selectedQuestion()
    store.updateQuestionAtIdx(0, { ...q, backgroundPicture: questionBg })
    fixture.detectChanges()

    expect(component['effectiveBackgroundPicture']()).toBe(questionBg)
    expect(main.style.backgroundImage).toContain(questionBg)

    store.updateQuestionAtIdx(0, { ...store.selectedQuestion(), backgroundPicture: undefined })
    store.updateBackgroundPicture(undefined)
    fixture.detectChanges()

    expect(main.classList.contains('quezap-theme-background')).toBe(true)
    expect(fixture.nativeElement.querySelector('[data-testid="canvas-background-veil"]')).toBeNull()
  })
})
