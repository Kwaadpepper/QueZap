import { QuestionType, QuestionTypeFrom } from './questions'

describe('QuestionTypeFrom', () => {
  it.each<[QuestionType, string]>([
    [QuestionType.Quizz, 'QCM'],
    [QuestionType.Boolean, 'Vrai / Faux'],
    [QuestionType.Binary, 'Deux options'],
    [QuestionType.Cash, 'Cash (saisie libre)'],
  ])('should return French label for %s -> "%s"', (type, expected) => {
    expect(QuestionTypeFrom(type).toString()).toBe(expected)
  })
})
