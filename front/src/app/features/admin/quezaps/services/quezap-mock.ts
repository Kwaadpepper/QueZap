import { Injectable, signal } from '@angular/core'

import { delay, map, of, tap } from 'rxjs'

import { NotFoundError, ServiceError } from '@quezap/core/errors'
import { PageOf, Pagination, ServiceOutput, toPageBasedPagination } from '@quezap/core/types'
import { Quezap, QuezapId, QuezapWithQuestionsAndAnswers, QuezapWithTheme } from '@quezap/domain/models'

import { QuezapService } from './quezap'
import { MOCK_QUEZAPS } from './quezap.mock'

@Injectable()
export class QuezapMockService implements QuezapService {
  private readonly MOCK_DELAY = () => Math.max(100, Math.random() * 3000)
  private readonly MOCK_ERROR = () => Math.random() < 0.2

  private readonly mockedQuezaps = signal(MOCK_QUEZAPS)

  getQuezapPage(page: Pagination, search?: string): ServiceOutput<PageOf<QuezapWithTheme>> {
    const pagination = toPageBasedPagination(page)
    const normalizedSearch = search?.trim().toLowerCase() ?? ''
    const allQuezaps: QuezapWithTheme[] = this.mockedQuezaps().map(quezap => ({
      id: quezap.id,
      title: quezap.title,
      description: quezap.description,
      totalQuestions: quezap.questionWithAnswersAndResponses.length,
      isPublic: quezap.isPublic ?? true,
      createdAt: quezap.createdAt,
      theme: quezap.theme,
    }))
    const quezaps = normalizedSearch
      ? allQuezaps.filter(q =>
          q.title.toLowerCase().includes(normalizedSearch)
          || q.description.toLowerCase().includes(normalizedSearch),
        )
      : allQuezaps

    const startIndex = (pagination.page - 1) * pagination.pageSize
    const endIndex = startIndex + pagination.pageSize
    const pagedQuezaps = quezaps.slice(startIndex, endIndex)

    const pageOfQuezaps: PageOf<QuezapWithTheme> = {
      data: pagedQuezaps,
      totalElements: quezaps.length,
      totalPages: Math.ceil(quezaps.length / pagination.pageSize),
      page: pagination.page,
      pageSize: pagination.pageSize,
      hasNext: endIndex < quezaps.length,
      hasPrevious: startIndex > 0,
    }

    return of(pageOfQuezaps).pipe(
      delay(this.MOCK_DELAY()),
      tap(() => {
        if (this.MOCK_ERROR()) {
          console.debug('Mock: error while fetching quezaps')
          throw new ServiceError('Mock service error: quezaps')
        }
      }),
      map((obs) => {
        console.debug('Mock: fetched quezaps page', pageOfQuezaps)
        return {
          kind: 'success',
          result: obs,
        }
      }),
    )
  }

  find(quezapId: QuezapId): ServiceOutput<QuezapWithQuestionsAndAnswers, NotFoundError> {
    const quezap = this.mockedQuezaps().find(q => q.id === quezapId)

    return of(quezap).pipe(
      delay(this.MOCK_DELAY()),
      tap(() => {
        if (this.MOCK_ERROR()) {
          console.debug('Mock: error while finding quezap', quezapId)
          throw new ServiceError('Mock service error: quezap find')
        }
      }),
      map((obs) => {
        if (!obs) {
          console.debug('Mock: quezap not found', quezapId)
          throw new NotFoundError(`Quezap with id ${quezapId} not found`)
        }

        console.debug('Mock: found quezap', obs)
        return {
          kind: 'success',
          result: obs,
        }
      }),
    )
  }

  persistQuezap(
    quezap: QuezapWithQuestionsAndAnswers | (Omit<QuezapWithQuestionsAndAnswers, 'id'> & { id?: QuezapId }),
  ): ServiceOutput<Pick<Quezap, 'id'>> {
    return of(quezap).pipe(
      delay(this.MOCK_DELAY()),
      tap(() => {
        if (this.MOCK_ERROR()) {
          console.debug('Mock: error while persisting quezap')
          throw new ServiceError('Mock service error: quezap persist')
        }
      }),
      map((q) => {
        console.debug('Mock: persisted quezap')
        const id = q.id ?? this.mockedQuezaps()[0].id
        return {
          kind: 'success',
          result: { id },
        }
      }),
    )
  }

  duplicateQuezap(quezapId: QuezapId): ServiceOutput<Pick<Quezap, 'id'>> {
    return of({ id: quezapId }).pipe(
      delay(this.MOCK_DELAY()),
      map(() => ({
        kind: 'success',
        result: { id: quezapId },
      })),
    )
  }

  deleteQuezap(quezapId: QuezapId): ServiceOutput<void> {
    this.mockedQuezaps.update(quezaps => quezaps.filter(q => q.id !== quezapId))
    return of(undefined).pipe(
      delay(this.MOCK_DELAY()),
      map(() => ({
        kind: 'success' as const,
        result: undefined,
      })),
    )
  }
}
