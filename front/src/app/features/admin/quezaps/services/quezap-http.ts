import { inject, Injectable } from '@angular/core'

import { catchError, from, map, of } from 'rxjs'

import {
  CreateQuezapRequest,
  InlineAnswerRequest,
  InlineQuestionRequest,
  List2Data,
  QuezapSlideRequest,
  UpdateQuezapRequest,
} from '@quezap/core/api-client'
import {
  create2,
  delete_,
  duplicate,
  getById,
  list2,
  update,
} from '@quezap/core/api-client/sdk.gen'
import { NotFoundError, ValidationError } from '@quezap/core/errors'
import { PageOf, Pagination, ServiceOutput, toPageBasedPagination } from '@quezap/core/types'
import {
  PictureUrl, QuestionId, QuestionType, QuestionWithAnswersAndResponses, Quezap, QuezapId,
  QuezapWithQuestionsAndAnswers, QuezapWithTheme, Theme, ThemeId, UserId,
} from '@quezap/domain/models'
import { AuthenticatedUserStore } from '@quezap/shared/stores/authenticated-user'

import { QuezapService } from './quezap'

@Injectable({ providedIn: 'root' })
export class QuezapHttpService implements QuezapService {
  private readonly authStore = inject(AuthenticatedUserStore)

  getQuezapPage(page: Pagination, search?: string): ServiceOutput<PageOf<QuezapWithTheme>> {
    const p = toPageBasedPagination(page)
    const perPage = Math.min(Math.max(p.pageSize, 1), 50)
    const authorId = this.authStore.currentUser()?.id
    const trimmedSearch = search?.trim()

    return from(
      list2({
        query: {
          paginationDto: {
            page: p.page,
            perPage,
          },
          ...(authorId ? { authorId } : {}),
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
        },
        querySerializer: (rawQueryParams: Record<string, unknown>) => {
          const queryParams = rawQueryParams as List2Data['query']
          const params = new URLSearchParams()
          if (queryParams.search) {
            params.set('search', queryParams.search)
          }
          if (queryParams.authorId) {
            params.set('authorId', queryParams.authorId)
          }
          if (queryParams.paginationDto?.page !== undefined) {
            params.set('page', String(queryParams.paginationDto.page))
          }
          if (queryParams.paginationDto?.perPage !== undefined) {
            params.set('perPage', String(queryParams.paginationDto.perPage))
          }
          return params.toString()
        },
      }),
    ).pipe(
      map(({ data, error }) => {
        if (error || !data) {
          return {
            kind: 'failure' as const,
            error: new NotFoundError('Erreur lors du chargement des quezaps'),
          }
        }

        return {
          kind: 'success' as const,
          result: {
            data: (data.data ?? []).map(q => ({
              id: (q.id ?? '') as QuezapId,
              title: q.title ?? '',
              description: q.description || '',
              authorId: q.authorId ? (q.authorId as UserId) : undefined,
              totalQuestions: q.totalQuestions ?? 0,
              isPublic: q.isPublic ?? true,
              createdAt: q.createdAt ? new Date(q.createdAt) : undefined,
              theme: {
                id: '018e3a2b-8888-7def-8123-abcdef888888' as ThemeId,
                name: 'Général',
              } as Theme,
            })),
            totalElements: data.totalElements ?? 0,
            totalPages: data.totalPages ?? 0,
            page: data.page ?? 0,
            pageSize: data.pageSize ?? perPage,
            hasNext: data.hasNext ?? false,
            hasPrevious: data.hasPrevious ?? false,
          },
        }
      }),
      catchError((error: unknown) =>
        of({
          kind: 'failure' as const,
          error: new NotFoundError(
            error instanceof Error ? error.message : 'Erreur lors du chargement des quezaps',
          ),
        }),
      ),
    )
  }

  find(quezapId: QuezapId): ServiceOutput<QuezapWithQuestionsAndAnswers, NotFoundError> {
    return from(
      getById({ path: { id: quezapId } }),
    ).pipe(
      map(({ data, error }) => {
        if (error || !data) {
          return {
            kind: 'failure' as const,
            error: new NotFoundError('Quiz introuvable'),
          }
        }

        const slides = data.slides ?? []

        return {
          kind: 'success' as const,
          result: {
            id: (data.id ?? quezapId) as QuezapId,
            title: data.title ?? '',
            description: data.description || '',
            isPublic: data.isPublic ?? true,
            ...(data.backgroundPictureUrl
              ? { backgroundPicture: data.backgroundPictureUrl as PictureUrl }
              : {}),
            questionWithAnswersAndResponses: slides.map((s) => {
              const rawType = s.question?.type
              const type = rawType?.toUpperCase() === 'AFFIRMATION'
                ? QuestionType.Boolean
                : ((rawType as QuestionType) || QuestionType.Quizz)
              const rawAnswers = s.question?.answers || []
              const points = s.points ?? 1000
              const answers = type === QuestionType.Boolean && rawAnswers.length === 1
                ? [
                    {
                      index: 0,
                      points,
                      value: 'Vrai',
                      isCorrect: Boolean(rawAnswers[0].isCorrect),
                    },
                    {
                      index: 1,
                      points,
                      value: 'Faux',
                      isCorrect: !rawAnswers[0].isCorrect,
                    },
                  ]
                : rawAnswers.map((a, idx) => ({
                    index: idx,
                    points,
                    value: a.label ?? '',
                    isCorrect: a.isCorrect ?? false,
                    ...(a.pictureUrl ? { picture: a.pictureUrl as PictureUrl } : {}),
                  }))

              return {
                id: (s.question?.id ?? '') as QuestionId,
                value: s.question?.label ?? '',
                type,
                ...(s.question?.pictureUrl ? { picture: s.question.pictureUrl as PictureUrl } : {}),
                ...(s.question?.secondaryPictureUrl
                  ? { secondaryPicture: s.question.secondaryPictureUrl as PictureUrl }
                  : {}),
                ...(s.question?.backgroundPictureUrl
                  ? { backgroundPicture: s.question.backgroundPictureUrl as PictureUrl }
                  : {}),
                ...(s.question?.theme?.id ? { themeId: s.question.theme.id } : {}),
                limit: { seconds: s.timer ?? 30 },
                answers,
              }
            }),
          },
        }
      }),
      catchError((error: unknown) =>
        of({
          kind: 'failure' as const,
          error: new NotFoundError(
            error instanceof Error ? error.message : 'Quiz introuvable',
          ),
        }),
      ),
    )
  }

  persistQuezap(
    quezap: (QuezapWithQuestionsAndAnswers | (Omit<QuezapWithQuestionsAndAnswers, 'id'> & { id?: QuezapId })) & {
      isPublic?: boolean
    },
  ): ServiceOutput<Pick<Quezap, 'id'>> {
    const slides = this.buildSlidesPayload(quezap.questionWithAnswersAndResponses)
    const isPublic = quezap.isPublic ?? true

    if (quezap.id && String(quezap.id).length > 0) {
      const payload: UpdateQuezapRequest = {
        title: quezap.title,
        description: quezap.description || '',
        isPublic,
        ...(quezap.backgroundPicture
          ? { backgroundPictureFilename: quezap.backgroundPicture }
          : {}),
        slides,
      }

      return from(
        update({
          path: { id: quezap.id },
          body: payload,
        }),
      ).pipe(
        map(({ error }) => {
          if (error) {
            return {
              kind: 'failure' as const,
              error: new ValidationError({}, 'Erreur lors de la mise à jour du quiz'),
            }
          }

          return {
            kind: 'success' as const,
            result: { id: quezap.id as QuezapId },
          }
        }),
        catchError((error: unknown) =>
          of({
            kind: 'failure' as const,
            error: new ValidationError(
              {},
              error instanceof Error ? error.message : 'Erreur lors de la mise à jour du quiz',
            ),
          }),
        ),
      )
    }

    const payload: CreateQuezapRequest = {
      title: quezap.title,
      description: quezap.description || '',
      isPublic,
      ...(quezap.backgroundPicture
        ? { backgroundPictureFilename: quezap.backgroundPicture }
        : {}),
      slides,
      questions: slides,
    }

    return from(
      create2({ body: payload }),
    ).pipe(
      map(({ data, error }) => {
        if (error || !data?.id) {
          return {
            kind: 'failure' as const,
            error: new ValidationError({}, 'Erreur lors de la sauvegarde du quiz'),
          }
        }

        return {
          kind: 'success' as const,
          result: { id: data.id as QuezapId },
        }
      }),
      catchError((error: unknown) =>
        of({
          kind: 'failure' as const,
          error: new ValidationError(
            {},
            error instanceof Error ? error.message : 'Erreur lors de la sauvegarde du quiz',
          ),
        }),
      ),
    )
  }

  private buildSlidesPayload(
    questions: (QuestionWithAnswersAndResponses & { themeId?: string })[],
  ): QuezapSlideRequest[] {
    return questions.map((q) => {
      const answers: InlineAnswerRequest[] = q.answers.map((a, aIdx) => ({
        label: a.value || (a.picture ? '' : `Option ${aIdx + 1}`),
        isCorrect: a.isCorrect,
        ...(a.picture ? { pictureFilename: a.picture } : {}),
        answerOrder: aIdx + 1,
      }))

      const inlineQuestion: InlineQuestionRequest = {
        id: q.id && String(q.id).length > 0 ? q.id : undefined,
        label: q.value,
        type: q.type || 'QUIZZ',
        ...(q.picture ? { pictureFilename: q.picture } : {}),
        ...(q.secondaryPicture ? { secondaryPictureFilename: q.secondaryPicture } : {}),
        ...(q.backgroundPicture ? { backgroundPictureFilename: q.backgroundPicture } : {}),
        ...(q.themeId ? { themeId: q.themeId } : {}),
        answers,
      }

      return {
        timer: q.limit?.seconds ?? 30,
        timerSeconds: q.limit?.seconds ?? 30,
        points: q.answers[0]?.points ?? 1000,
        question: inlineQuestion,
        ...(q.id && String(q.id).length > 0 ? { questionId: q.id } : {}),
      }
    })
  }

  duplicateQuezap(quezapId: QuezapId): ServiceOutput<Pick<Quezap, 'id'>> {
    return from(
      duplicate({ path: { id: quezapId } }),
    ).pipe(
      map(({ data, error }) => {
        if (error || !data?.id) {
          return {
            kind: 'failure' as const,
            error: new ValidationError({}, 'Erreur lors de la duplication du quiz'),
          }
        }

        return {
          kind: 'success' as const,
          result: { id: data.id as QuezapId },
        }
      }),
      catchError((error: unknown) =>
        of({
          kind: 'failure' as const,
          error: new ValidationError(
            {},
            error instanceof Error ? error.message : 'Erreur lors de la duplication du quiz',
          ),
        }),
      ),
    )
  }

  deleteQuezap(quezapId: QuezapId): ServiceOutput<void> {
    return from(
      delete_({ path: { id: quezapId } }),
    ).pipe(
      map(({ error }) => {
        if (error) {
          return {
            kind: 'failure' as const,
            error: new ValidationError({}, 'Erreur lors de la suppression du quiz'),
          }
        }

        return {
          kind: 'success' as const,
          result: undefined,
        }
      }),
      catchError((error: unknown) =>
        of({
          kind: 'failure' as const,
          error: new ValidationError(
            {},
            error instanceof Error ? error.message : 'Erreur lors de la suppression du quiz',
          ),
        }),
      ),
    )
  }
}
