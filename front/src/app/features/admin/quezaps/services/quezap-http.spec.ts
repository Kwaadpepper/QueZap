import { TestBed } from '@angular/core/testing'

import { of } from 'rxjs'

import * as sdk from '@quezap/core/api-client/sdk.gen'
import { isSuccess } from '@quezap/core/types'
import { PictureUrl, QuestionId, QuestionType, QuezapId } from '@quezap/domain/models'

import { QuezapHttpService } from './quezap-http'

describe('QuezapHttpService', () => {
  let service: QuezapHttpService

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [QuezapHttpService] })
    service = TestBed.inject(QuezapHttpService)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should send perPage (and not pageSize) via sdk.list2 in getQuezapPage', (done) => {
    const listSpy = jest.spyOn(sdk, 'list2').mockReturnValue(
      of({
        data: {
          data: [],
          totalElements: 0,
          totalPages: 0,
          page: 2,
          pageSize: 10,
          hasNext: false,
          hasPrevious: true,
        },
        error: undefined,
      }) as never,
    )

    service.getQuezapPage({ page: 2, pageSize: 10 }).subscribe((output) => {
      expect(isSuccess(output)).toBe(true)
      expect(listSpy).toHaveBeenCalledTimes(1)
      const callArg = listSpy.mock.calls[0][0]
      expect(callArg.query.paginationDto).toEqual({ page: 2, perPage: 10 })
      const serialized = callArg.querySerializer?.(callArg.query)
      expect(serialized).toContain('perPage=10')
      expect(serialized).not.toContain('pageSize')
      done()
    })
  })

  it('should preserve points: 0, isPublic and themeId in find()', (done) => {
    jest.spyOn(sdk, 'getById').mockReturnValue(
      of({
        data: {
          id: 'q1',
          title: 'Quiz 0 pt',
          description: '',
          isPublic: false,
          slides: [
            {
              order: 1,
              timer: 20,
              points: 0,
              question: {
                id: 'qu1',
                type: 'QUIZZ',
                label: 'Sondage',
                theme: { id: 'theme-1', name: 'Science' },
                answers: [{ id: 'a1', label: 'Oui', isCorrect: true }],
              },
            },
          ],
        },
        error: undefined,
      }) as never,
    )

    service.find('q1' as QuezapId).subscribe((output) => {
      expect(isSuccess(output)).toBe(true)
      if (isSuccess(output)) {
        const result = output.result as typeof output.result & { isPublic?: boolean }
        expect(result.isPublic).toBe(false)
        expect(result.questionWithAnswersAndResponses[0].answers[0].points).toBe(0)
        expect((result.questionWithAnswersAndResponses[0] as { themeId?: string }).themeId).toBe('theme-1')
      }
      done()
    })
  })

  it('should preserve points: 0, isPublic and themeId in persistQuezap()', (done) => {
    const updateSpy = jest.spyOn(sdk, 'update').mockReturnValue(
      of({ data: undefined, error: undefined }) as never,
    )

    service.persistQuezap({
      id: 'q1' as QuezapId,
      title: 'Quiz 0 pt',
      description: '',
      isPublic: false,
      questionWithAnswersAndResponses: [
        {
          id: 'qu1' as QuestionId,
          value: 'Sondage',
          type: QuestionType.Quizz,
          limit: { seconds: 20 },
          themeId: 'theme-1',
          answers: [{ index: 0, points: 0, value: 'Oui', isCorrect: true }],
        } as never,
      ],
    } as never).subscribe((output) => {
      expect(isSuccess(output)).toBe(true)
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          path: { id: 'q1' },
          body: expect.objectContaining({
            isPublic: false,
            slides: [
              expect.objectContaining({
                points: 0,
                question: expect.objectContaining({ themeId: 'theme-1' }),
              }),
            ],
          }),
        }),
      )
      done()
    })
  })

  it('should forward search query and map isPublic, totalQuestions and createdAt in getQuezapPage', (done) => {
    const isoDate = '2026-05-10T14:30:00Z'
    const listSpy = jest.spyOn(sdk, 'list2').mockReturnValue(
      of({
        data: {
          data: [
            {
              id: 'q-42',
              title: 'Histoire moderne',
              description: 'Révolution',
              isPublic: false,
              totalQuestions: 7,
              createdAt: isoDate,
            },
          ],
          totalElements: 1,
          totalPages: 1,
          page: 1,
          pageSize: 25,
          hasNext: false,
          hasPrevious: false,
        },
        error: undefined,
      }) as never,
    )

    service.getQuezapPage({ page: 1, pageSize: 25 }, '  Histoire  ').subscribe((output) => {
      expect(isSuccess(output)).toBe(true)
      const callArg = listSpy.mock.calls[0][0]
      expect(callArg.query.search).toBe('Histoire')
      const serialized = callArg.querySerializer?.(callArg.query)
      expect(serialized).toContain('search=Histoire')
      if (isSuccess(output)) {
        expect(output.result.data[0].isPublic).toBe(false)
        expect(output.result.data[0].totalQuestions).toBe(7)
        expect(output.result.data[0].createdAt).toEqual(new Date(isoDate))
      }
      done()
    })
  })

  it('should cap perPage at 50 when pageSize exceeds 50', (done) => {
    const listSpy = jest.spyOn(sdk, 'list2').mockReturnValue(
      of({
        data: {
          data: [],
          totalElements: 0,
          totalPages: 0,
          page: 1,
          pageSize: 50,
          hasNext: false,
          hasPrevious: false,
        },
        error: undefined,
      }) as never,
    )

    service.getQuezapPage({ page: 1, pageSize: 100 }).subscribe(() => {
      const callArg = listSpy.mock.calls[0][0]
      expect(callArg.query.paginationDto).toEqual({ page: 1, perPage: 50 })
      done()
    })
  })

  it('should map backgroundPictureUrl on quezap and question in find() and persistQuezap()', (done) => {
    const quezapBg = '/quezap-public-images/pictures/questions/qbg.webp' as PictureUrl
    const questionBg = '/quezap-public-images/pictures/questions/sbg.webp' as PictureUrl

    jest.spyOn(sdk, 'getById').mockReturnValue(
      of({
        data: {
          id: 'q2',
          title: 'Quiz Fonds',
          description: '',
          isPublic: true,
          backgroundPictureUrl: quezapBg,
          slides: [
            {
              order: 1,
              timer: 30,
              points: 1000,
              question: {
                id: 'qu2',
                type: 'QUIZZ',
                label: 'Question 1',
                backgroundPictureUrl: questionBg,
                answers: [{ id: 'a1', label: 'A', isCorrect: true }],
              },
            },
          ],
        },
        error: undefined,
      }) as never,
    )

    const updateSpy = jest.spyOn(sdk, 'update').mockReturnValue(
      of({ data: undefined, error: undefined }) as never,
    )

    service.find('q2' as QuezapId).subscribe((findOutput) => {
      expect(isSuccess(findOutput)).toBe(true)
      if (!isSuccess(findOutput)) return
      expect(findOutput.result.backgroundPicture).toBe(quezapBg)
      expect(findOutput.result.questionWithAnswersAndResponses[0].backgroundPicture).toBe(questionBg)

      service.persistQuezap(findOutput.result).subscribe((saveOutput) => {
        expect(isSuccess(saveOutput)).toBe(true)
        const expectedQuestion = expect.objectContaining({ backgroundPictureFilename: questionBg })
        expect(updateSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            body: expect.objectContaining({
              backgroundPictureFilename: quezapBg,
              slides: [expect.objectContaining({ question: expectedQuestion })],
            }),
          }),
        )
        done()
      })
    })
  })

  it('should map secondaryPictureUrl on load and secondaryPictureFilename on create/update', (done) => {
    const pic1 = '/quezap-public-images/pictures/questions/pic1.webp' as PictureUrl
    const pic2 = '/quezap-public-images/pictures/questions/pic2.webp' as PictureUrl

    jest.spyOn(sdk, 'getById').mockReturnValue(
      of({
        data: {
          id: 'q-dual',
          title: 'Quiz 2 images',
          description: '',
          isPublic: true,
          slides: [
            {
              order: 1,
              timer: 30,
              points: 1000,
              question: {
                id: 'qu-dual',
                type: 'QUIZZ',
                label: 'Comparer ces 2 images',
                pictureUrl: pic1,
                secondaryPictureUrl: pic2,
                answers: [{ id: 'a1', label: 'A', isCorrect: true }],
              },
            },
          ],
        },
        error: undefined,
      }) as never,
    )

    const updateSpy = jest.spyOn(sdk, 'update').mockReturnValue(
      of({ data: undefined, error: undefined }) as never,
    )

    service.find('q-dual' as QuezapId).subscribe((findOutput) => {
      expect(isSuccess(findOutput)).toBe(true)
      if (!isSuccess(findOutput)) return

      const loadedQuestion = findOutput.result.questionWithAnswersAndResponses[0]
      expect(loadedQuestion.picture).toBe(pic1)
      expect(loadedQuestion.secondaryPicture).toBe(pic2)

      service.persistQuezap(findOutput.result).subscribe((saveOutput) => {
        expect(isSuccess(saveOutput)).toBe(true)
        expect(updateSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            body: expect.objectContaining({
              slides: [
                expect.objectContaining({
                  question: expect.objectContaining({
                    pictureFilename: pic1,
                    secondaryPictureFilename: pic2,
                  }),
                }),
              ],
            }),
          }),
        )
        done()
      })
    })
  })
})
