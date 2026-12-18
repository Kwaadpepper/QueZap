import { computed, inject } from '@angular/core'
import { toObservable } from '@angular/core/rxjs-interop'

import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals'
import { rxMethod } from '@ngrx/signals/rxjs-interop'
import {
  debounceTime, distinctUntilChanged, filter, of, pipe, retry, switchMap, tap,
} from 'rxjs'

import { LoadingStatus } from '@quezap/core/services/loading/loading-status'
import { isFailure, pageComparator, validatePagination } from '@quezap/core/types'
import { QuezapWithTheme } from '@quezap/domain/models'

import { QUEZAP_SERVICE } from '../services'

interface QuezapQuery {
  page: number
  pageSize: number
  search: string
}

interface QuzapPageState {
  query: QuezapQuery
  pageData: QuezapWithTheme[]
  _pageMetaData: {
    totalElements: number
    totalPages: number
    page: number
    pageSize: number
  }
  _isLoading: boolean
  _doReload: boolean
  _isRollingBack: boolean
}

const initialState: QuzapPageState = {
  query: { page: 1, pageSize: 25, search: '' },
  pageData: [],
  _pageMetaData: {
    totalElements: 0,
    totalPages: 0,
    page: 1,
    pageSize: 25,
  },
  _isLoading: false,
  _doReload: false,
  _isRollingBack: false,
}

export const QuezapPageStore = signalStore(
  withState(initialState),
  withComputed(store => ({
    pageInfo: computed(() => {
      const page = store.query().page
      const pageSize = store.query().pageSize
      const totalPages = store._pageMetaData().totalPages
      const totalElements = store._pageMetaData().totalElements

      return {
        page,
        pageSize,
        isFirstPage: page === 1,
        isLastPage: page >= totalPages,
        totalElements,
        totalPages,
      }
    }),
    search: computed(() => store.query().search),
    isLoading: computed(() => store._isLoading() && !store._isRollingBack()),
  })),

  withMethods((store, quezapService = inject(QUEZAP_SERVICE)) => {
    const progression = inject(LoadingStatus)

    const updatePagination = (query: QuezapQuery) => {
      if (!validatePagination(query)) {
        return
      }
      patchState(store, {
        query: { ...query },
        _doReload: false,
      })
    }

    const loadQuezapPage = rxMethod<QuezapQuery>(
      pipe(
        filter(query => validatePagination(query)),
        distinctUntilChanged((a, b) => {
          // Reloading inhibits distinctness
          return (pageComparator(a, b) && a.search === b.search && !store._doReload())
        }),
        // Ignore rolling back after distinctness to consume changes
        filter(() => !store._isRollingBack()),
        // Debounce only valids changes
        debounceTime(300),
        tap(() => patchState(store, { _isLoading: true })),
        switchMap((query) => {
          progression.start()

          return quezapService.getQuezapPage(
            { page: query.page, pageSize: query.pageSize },
            query.search || undefined,
          ).pipe(
            // Retry twice on failure
            retry(2),
            tap({
              next: (result) => {
                if (isFailure(result)) {
                  console.error('Error loading quezaps:', result.error)

                  progression.stop()

                  const lastSuccessfulPage = {
                    page: store._pageMetaData().page,
                    pageSize: store._pageMetaData().pageSize,
                    search: query.search,
                  }

                  // Mark as rolling back
                  patchState(store, { _isRollingBack: true, _isLoading: false, _doReload: false })

                  // Next tick to make sure isRollingBack change is detected
                  setTimeout(() => {
                    patchState(store, {
                      query: { ...lastSuccessfulPage },
                      _pageMetaData: {
                        ...store._pageMetaData(),
                        page: lastSuccessfulPage.page,
                        pageSize: lastSuccessfulPage.pageSize,
                      },
                    })

                    // Next tick to reset isRollingBack
                    setTimeout(() => { // NOSONAR
                      patchState(store, { _isRollingBack: false })
                    })
                  }, 0)

                  return of(void 0)
                }

                const pageResult = result.result

                patchState(store, {
                  pageData: pageResult.data,
                  _pageMetaData: {
                    totalElements: pageResult.totalElements,
                    totalPages: pageResult.totalPages,
                    page: pageResult.page,
                    pageSize: pageResult.pageSize,
                  },
                  _isLoading: false,
                  _doReload: false,
                  _isRollingBack: false,
                })

                progression.stop()

                return of(void 0)
              },
            }),
          )
        },
        ),
      ),
    )

    // Connect query changes to loader
    loadQuezapPage(toObservable(store.query))

    // Public methods
    return {

      /** Reload current page */
      reload: () => {
        patchState(store, {
          query: { ...store.query() },
          _doReload: true,
        })
      },

      /** Set pagination and reload */
      setPagination: (pagination: Partial<{ page: number, pageSize: number }>) => {
        updatePagination({ ...store.query(), ...pagination })
      },

      /** Set search term, reset to page 1, and reload (debounced) */
      setSearch: (term: string) => {
        updatePagination({
          ...store.query(),
          page: 1,
          search: term,
        })
      },
    }
  }),
)
