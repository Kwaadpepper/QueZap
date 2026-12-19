import {
  isQuestionWithPicture,
  PictureUrl,
  Question,
  QuestionId,
  QuestionType,
  QuestionTypeFrom,
} from './questions'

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

describe('Question domain model', () => {
  it('should support an optional secondaryPicture alongside primary picture', () => {
    const question: Question = {
      id: '0195b6f0-0000-7000-8000-000000000001' as QuestionId,
      value: 'Compare both images',
      type: QuestionType.Quizz,
      picture: '/quezap-public-images/pictures/questions/a.webp' as PictureUrl,
      secondaryPicture: '/quezap-public-images/pictures/questions/b.webp' as PictureUrl,
    }

    expect(isQuestionWithPicture(question)).toBe(true)
    expect(question.secondaryPicture).toBe('/quezap-public-images/pictures/questions/b.webp')
  })
})
