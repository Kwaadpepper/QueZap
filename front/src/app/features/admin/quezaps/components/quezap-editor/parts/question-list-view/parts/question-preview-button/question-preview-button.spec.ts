import { ComponentFixture, TestBed } from '@angular/core/testing'

import { QuestionType, QuestionWithAnswersAndResponses } from '@quezap/domain/models'

import { QuezapEditorStore } from '../../../../../../stores'

import { QuestionPreviewButton } from './question-preview-button'

describe('QuestionPreviewButton', () => {
  let fixture: ComponentFixture<QuestionPreviewButton>

  const baseQuestion: Omit<QuestionWithAnswersAndResponses, 'id'> = {
    type: QuestionType.Quizz,
    value: 'Capitale de la France ?',
    answers: [
      { index: 0, value: 'Paris', isCorrect: true, points: 1000 },
      { index: 1, value: 'Lyon', isCorrect: false, points: 1000 },
    ],
    limit: { seconds: 30 },
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuestionPreviewButton],
      providers: [QuezapEditorStore],
    }).compileComponents()

    fixture = TestBed.createComponent(QuestionPreviewButton)
  })

  it('should show check icon when statement and answers are valid', () => {
    fixture.componentRef.setInput('index', 0)
    fixture.componentRef.setInput('question', baseQuestion)
    fixture.detectChanges()

    const check = fixture.nativeElement.querySelector('.pi-check-circle')
    expect(check).toBeTruthy()
    expect(fixture.nativeElement.querySelector('.pi-exclamation-triangle')).toBeNull()
  })

  it('should show warning icon with explicit title when statement is empty', () => {
    fixture.componentRef.setInput('index', 0)
    fixture.componentRef.setInput('question', { ...baseQuestion, value: '   ' })
    fixture.detectChanges()

    const warning: HTMLElement | null = fixture.nativeElement.querySelector(
      'span:has(.pi-exclamation-triangle)',
    )
    expect(warning).toBeTruthy()
    expect(warning?.getAttribute('title')).toContain('Énoncé')
  })

  it('should show warning icon with explicit title when no valid correct answer exists', () => {
    fixture.componentRef.setInput('index', 0)
    fixture.componentRef.setInput('question', {
      ...baseQuestion,
      answers: baseQuestion.answers.map(a => ({ ...a, isCorrect: false })),
    })
    fixture.detectChanges()

    const warning: HTMLElement | null = fixture.nativeElement.querySelector(
      'span:has(.pi-exclamation-triangle)',
    )
    expect(warning).toBeTruthy()
    expect(warning?.getAttribute('title')).toContain('bonne réponse')
  })

  it('should show combined warning title when both statement and answers are invalid', () => {
    fixture.componentRef.setInput('index', 0)
    fixture.componentRef.setInput('question', {
      ...baseQuestion,
      value: '',
      answers: baseQuestion.answers.map(a => ({ ...a, isCorrect: false })),
    })
    fixture.detectChanges()

    const warning: HTMLElement | null = fixture.nativeElement.querySelector(
      'span:has(.pi-exclamation-triangle)',
    )
    expect(warning?.getAttribute('title')).toBe('Énoncé vide et aucune bonne réponse valide')
  })
})
