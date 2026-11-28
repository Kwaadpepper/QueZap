import { ComponentFixture, TestBed } from '@angular/core/testing'

import { MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { ValidationError } from '@quezap/core/errors'
import { PictureUploadService } from '@quezap/core/services/picture-upload/picture-upload'
import { AnswerWithResponse, PictureUrl } from '@quezap/domain/models'

import { AnswerComponent, AnswerInput } from './answer'

describe('AnswerComponent', () => {
  let component: AnswerComponent
  let fixture: ComponentFixture<AnswerComponent>
  let uploadService: PictureUploadService

  const initialAnswer: AnswerInput = {
    index: 0,
    value: 'Paris',
    isCorrect: true,
    points: 1000,
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnswerComponent],
      providers: [PictureUploadService, MessageService],
    }).compileComponents()

    uploadService = TestBed.inject(PictureUploadService)
    fixture = TestBed.createComponent(AnswerComponent)
    component = fixture.componentInstance

    fixture.componentRef.setInput('answer', initialAnswer)
    fixture.componentRef.setInput('readonly', false)
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should emit updated answer when removing picture', () => {
    const answerWithPic: AnswerInput = {
      ...initialAnswer,
      picture: '/quezap-public-images/pictures/questions/ans.png' as PictureUrl,
    }
    fixture.componentRef.setInput('answer', answerWithPic)
    fixture.detectChanges()

    let emitted: AnswerWithResponse | undefined
    component.answerChanged.subscribe((val) => {
      emitted = val
    })

    component['removePicture']()

    expect(emitted).toBeDefined()
    expect(emitted?.picture).toBeUndefined()
  })

  it('should upload picture via PictureUploadService and emit updated answer', () => {
    const mockFile = new File(['answer-image'], 'flag.png', { type: 'image/png' })
    const uploadedUrl = '/quezap-public-images/pictures/questions/flag.png' as PictureUrl

    jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          pictureUrl: uploadedUrl,
          objectKey: 'pictures/questions/flag.png',
          expiresAt: '2026-11-02T12:00:00Z',
        },
      }),
    )

    let emitted: AnswerWithResponse | undefined
    component.answerChanged.subscribe((val) => {
      emitted = val
    })

    component['onUpload']({ files: [mockFile], originalEvent: new Event('change') })

    expect(emitted).toBeDefined()
    expect(emitted?.picture).toBe(uploadedUrl)
  })

  it('should hide upload button when readonly is true (Boolean question)', () => {
    fixture.componentRef.setInput('readonly', true)
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('p-fileupload')).toBeNull()
  })

  it('should render container-query answer card with readable textarea and labeled correctness toggle', () => {
    const root: HTMLElement | null = fixture.nativeElement.querySelector('.answer-option')
    expect(root?.classList.contains('@container')).toBe(true)

    const textarea: HTMLTextAreaElement | null = fixture.nativeElement.querySelector('quizz-phrase-input textarea')
    expect(textarea).toBeTruthy()
    expect(textarea?.classList.contains('answer-phrase')).toBe(false)
    expect(textarea?.hasAttribute('cols')).toBe(false)

    const correctnessLabel: HTMLElement | null = fixture.nativeElement.querySelector('quizz-answer-correctness label')
    expect(correctnessLabel?.textContent?.trim()).toBe('Bonne réponse')
    expect(
      fixture.nativeElement.querySelector('quizz-answer-correctness input[type="checkbox"]'),
    ).toBeTruthy()

    const fileUploadBtn: HTMLElement | null = fixture.nativeElement.querySelector('p-fileupload .p-button-label')
    expect(fileUploadBtn?.textContent?.trim()).toBe('Image')
  })

  it('should emit correctness change once when checkbox is clicked', () => {
    const emitted: boolean[] = []
    component.answerChanged.subscribe(val => emitted.push(val.isCorrect))

    const checkbox: HTMLInputElement | null = fixture.nativeElement.querySelector(
      'quizz-answer-correctness input[type="checkbox"]',
    )
    checkbox?.click()
    fixture.detectChanges()

    expect(emitted).toEqual([false])
  })

  it('should show error toast and stop spinner when upload fails', () => {
    const messageService = TestBed.inject(MessageService)
    const toastSpy = jest.spyOn(messageService, 'add')
    const mockFile = new File(['bad'], 'bad.png', { type: 'image/png' })

    jest.spyOn(uploadService, 'upload').mockReturnValue(
      of({
        kind: 'failure' as const,
        error: new ValidationError({}, 'Fichier trop volumineux'),
      }),
    )

    component['onUpload']({ files: [mockFile], originalEvent: new Event('change') })
    fixture.detectChanges()

    expect(component['isUploading']()).toBe(false)
    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'Fichier trop volumineux',
      }),
    )
  })
})
