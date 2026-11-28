import {
  computed, DestroyRef, effect, ErrorHandler, inject, Injector, isDevMode, runInInjectionContext,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { Router } from '@angular/router'

import {
  patchState, signalState, SignalState, signalStore, withComputed, withHooks, withMethods, withState,
} from '@ngrx/signals'
import {
  catchError, concatMap, finalize,
  Observable, of,
  retry,
  switchMap,
  throwError,
} from 'rxjs'

import { ForbidenError, NotFoundError, ValidationError } from '@quezap/core/errors'
import { ExpiredError } from '@quezap/core/errors/expired-error'
import { isFailure } from '@quezap/core/types'
import {
  MixedQuestion,
  Participant, ParticipantId, QuestionWithAnswers, Score, Session, SessionCode,
  sessionHasStarted, sessionMayStart,
} from '@quezap/domain/models'

import {
  IntermediateLeaderboardData,
  NoMoreQuestions, QuestionRevealData, SESSION_API_SERVICE,
  SESSION_OBSERVER_SERVICE, sessionEnded, sessionKicked, sessionPauseStatus, sessionStarted,
  sessionSwitchedQuestion,
  sessionWaitingStart,
  WaitingQuestion,
} from '../services'

import { ActiveSessionPersistence } from './../services/active-session-persistence/active-session-persistence'

interface ActiveSessionState {
  _session: Session | undefined
  question: WaitingQuestion | MixedQuestion & QuestionWithAnswers | NoMoreQuestions | undefined
  _nickname: SignalState<{
    value: string | undefined
    remembered: boolean
  }> | undefined
  _sessionIsLoaded: boolean
  _sessionIsRunning: boolean
  _participants: Participant[]
  lastReveal: QuestionRevealData | undefined
  lastLeaderboard: IntermediateLeaderboardData | undefined
  isSessionPaused: boolean
  pauseShowJoinCode: boolean
  mySubmittedChoice: { answerIndex: number, label: string, questionId?: string } | undefined
}

const initialState: ActiveSessionState = {
  _session: undefined,
  question: undefined,
  _nickname: undefined,
  _sessionIsLoaded: false,
  _sessionIsRunning: false,
  _participants: [],
  lastReveal: undefined,
  lastLeaderboard: undefined,
  isSessionPaused: false,
  pauseShowJoinCode: false,
  mySubmittedChoice: undefined,
}

export const ActiveSessionStore = signalStore(
  withState(initialState),
  withComputed((store, sessionPersistence = inject(ActiveSessionPersistence)) => ({
    session: computed(() => store._session?.()),
    nickname: computed(() => store._nickname?.()),
    restorationComplete: computed(() => store._sessionIsLoaded()),
    participants: computed(() => store._participants()),
    sessionHasStarted: computed(() => {
      const q = store.question()
      return store._sessionIsRunning()
        || (q !== undefined && q.type !== 'WaitingQuestion' && q.type !== 'NoMoreQuestions')
    }),
    myRanking: computed(() => {
      const myName = sessionPersistence.getParticipantName()
      const lb = store.lastLeaderboard()
      if (!myName || !lb) return undefined
      return lb.leaderboard.find(
        e => e.participantName.trim().toLowerCase() === myName.trim().toLowerCase(),
      )
    }),
  })),

  withMethods((
    store,
    sessionApi = inject(SESSION_API_SERVICE),
    sessionObserver = inject(SESSION_OBSERVER_SERVICE),
    activeSessionPersistence = inject(ActiveSessionPersistence),
    destroyRef = inject(DestroyRef),
  ) => ({

    submitMyChoice: (answerIndex: number, label: string, questionId?: string): void => {
      const currentQuestion = store.question()
      const currentId = currentQuestion && 'id' in currentQuestion ? (currentQuestion.id as string) : undefined
      const resolvedQuestionId = questionId ?? currentId
      if (resolvedQuestionId) {
        activeSessionPersistence.saveSubmittedChoice(resolvedQuestionId, { answerIndex, label })
      }
      patchState(store, { mySubmittedChoice: { answerIndex, label, questionId: resolvedQuestionId } })
    },

    clearMyChoice: (): void => {
      activeSessionPersistence.clearSubmittedChoice()
      patchState(store, { mySubmittedChoice: undefined })
    },

    leaveSession: (): void => {
      sessionApi.leaveSession?.()?.pipe(
        takeUntilDestroyed(destroyRef),
      ).subscribe()
      sessionObserver.disconnect?.()
      activeSessionPersistence.clear()
      patchState(store, {
        ...initialState,
        _sessionIsLoaded: true,
      })
    },

    joinSession: (code: SessionCode): Observable<void | NotFoundError | ExpiredError> => {
      return sessionApi.joinSessionWith(code).pipe(
        concatMap((response) => {
          if (isFailure(response)) {
            patchState(store, initialState)
            patchState(store, { _sessionIsLoaded: true })

            const error = response.error
            if (error instanceof NotFoundError) {
              return of(error)
            }
            if (error instanceof ExpiredError) {
              return of(error)
            }

            return throwError(() => response.error)
          }

          const session = response.result

          if (sessionMayStart(session)) {
            console.debug('Session may start soon.')
          }

          if (sessionHasStarted(session)) {
            console.debug('Session is already running.')
          }

          const previousSessionId = store._session?.()?.id ?? activeSessionPersistence.getSessionId()
          const isSwitchingSession = Boolean(previousSessionId && previousSessionId !== (session.id as string))
          if (isSwitchingSession) {
            sessionObserver.disconnect?.()
            activeSessionPersistence.clearParticipationAuth()
          }

          patchState(store, state => ({
            _session: session,
            _sessionIsRunning: sessionHasStarted(session),
            ...(isSwitchingSession
              ? {
                  _nickname: undefined,
                  _participants: [],
                  question: undefined,
                  lastReveal: undefined,
                  lastLeaderboard: undefined,
                  mySubmittedChoice: undefined,
                  isSessionPaused: false,
                  pauseShowJoinCode: false,
                }
              : { question: state.question?.type === 'NoMoreQuestions' ? undefined : state.question }),
          }))
          activeSessionPersistence.patch({ code, sessionId: session.id as string })
          return of(void 0)
        }),
        catchError((err) => {
          activeSessionPersistence.clear()
          patchState(store, initialState)
          patchState(store, { _sessionIsLoaded: true })

          return throwError(() => err)
        }),
      )
    },

    chooseNickname: (nickname: string, remember: boolean): Observable<void | ForbidenError | ValidationError> => {
      return sessionApi.chooseNickname(nickname).pipe(
        concatMap((response) => {
          if (isFailure(response)) {
            patchState(store, { _nickname: undefined })

            if (response.error instanceof ValidationError) {
              return of(response.error)
            }
            if (response.error instanceof ForbidenError) {
              return of(response.error)
            }

            activeSessionPersistence.persistNickname(remember ? nickname : undefined)

            return throwError(() => response.error)
          }

          const canonicalName = (typeof response.result === 'string' && response.result.trim())
            ? response.result.trim()
            : nickname.trim()
          const normalizedKey = canonicalName.toLowerCase()

          activeSessionPersistence.persistNickname(remember ? canonicalName : undefined)

          patchState(store, state => ({
            _nickname: signalState({
              value: canonicalName,
              remembered: remember,
            }),
            _participants: state._participants.some(p => p.nickname.trim().toLowerCase() === normalizedKey)
              ? state._participants
              : [
                  ...state._participants,
                  {
                    id: '018e3a2b-8888-7def-8123-000000000000' as ParticipantId,
                    nickname: canonicalName,
                    score: 0 as Score,
                  },
                ],
          }))

          const activeSessionId = store._session?.()?.id ?? activeSessionPersistence.getSessionId()
          if (activeSessionId) {
            sessionObserver.connect?.(activeSessionId as string)
          }

          return of(void 0)
        }),
        catchError((err) => {
          patchState(store, { _nickname: undefined })

          activeSessionPersistence.persistNickname()

          return throwError(() => err)
        }),
      )
    },

    renameNickname: (nickname: string, remember: boolean): Observable<void | ForbidenError | ValidationError> => {
      if (!sessionApi.renameNickname) {
        return of(new ForbidenError('Modification du pseudo non disponible.'))
      }
      const previousName = store._nickname?.()?.value()?.trim()
      return sessionApi.renameNickname(nickname).pipe(
        concatMap((response) => {
          if (isFailure(response)) {
            if (response.error instanceof ValidationError) {
              return of(response.error)
            }
            if (response.error instanceof ForbidenError) {
              return of(response.error)
            }
            return throwError(() => response.error)
          }

          const canonicalName = response.result.trim() || nickname.trim()
          const previousKey = previousName?.toLowerCase()
          const nextKey = canonicalName.toLowerCase()

          activeSessionPersistence.persistNickname(remember ? canonicalName : undefined)

          patchState(store, (state) => {
            const withoutPrevious = previousKey
              ? state._participants.filter(p => p.nickname.trim().toLowerCase() !== previousKey)
              : state._participants
            const alreadyPresent = withoutPrevious.some(
              p => p.nickname.trim().toLowerCase() === nextKey,
            )
            return {
              _nickname: signalState({
                value: canonicalName,
                remembered: remember,
              }),
              _participants: alreadyPresent
                ? withoutPrevious
                : [
                    ...withoutPrevious,
                    {
                      id: '018e3a2b-8888-7def-8123-000000000000' as ParticipantId,
                      nickname: canonicalName,
                      score: 0 as Score,
                    },
                  ],
            }
          })

          return of(void 0)
        }),
      )
    },
  })),

  withHooks({
    onInit(store,
      sessionObserver = inject(SESSION_OBSERVER_SERVICE),
      activeSessionPersistence = inject(ActiveSessionPersistence),
      destroyRef = inject(DestroyRef),
      injector = inject(Injector),
      errorHandler = inject(ErrorHandler),
      router = inject(Router),
    ) {
      let lastObservedQuestionId: string | undefined

      // * Run Listeners in injection context
      runInInjectionContext(injector, () => {
        if (isDevMode()) {
          console.debug('Running listeners')
        }

        // * Auto-connect observer when active session and participation auth are resolved
        effect(() => {
          const session = store.session()
          const nickname = store.nickname()
          if (
            session
            && session.id
            && session.endedAt == null
            && session.status !== 'ENDED'
            && Boolean(nickname || activeSessionPersistence.getParticipationToken())
          ) {
            sessionObserver.connect?.(session.id as string)
          }
        })

        // * React to participants updates with deduplication
        effect(() => {
          const incoming = sessionObserver.participants()
          console.debug('Updating participants list from session observer', incoming)
          const seen = new Set<string>()
          const list: Participant[] = []
          for (const p of incoming) {
            const key = p.nickname.trim().toLowerCase()
            if (!seen.has(key)) {
              seen.add(key)
              list.push(p)
            }
          }
          patchState(store, { _participants: list })
        })

        // * React to question updates (preserving mySubmittedChoice on SSE reconnect/reload for same question)
        effect(() => {
          const question = sessionObserver.question()
          console.debug('Updating current question from session observer', question)
          const currentId = question && 'id' in question ? (question.id as string) : undefined
          const isSameQuestion = Boolean(currentId && currentId === lastObservedQuestionId)
          lastObservedQuestionId = currentId

          if (currentId) {
            const persisted = activeSessionPersistence.getSubmittedChoice(currentId)
            const inMemory = store.mySubmittedChoice()
            const restoredChoice = (isSameQuestion && inMemory?.questionId === currentId)
              ? inMemory
              : (persisted ? { ...persisted, questionId: currentId } : undefined)
            patchState(store, state => ({
              question,
              lastReveal: isSameQuestion ? state.lastReveal : undefined,
              mySubmittedChoice: restoredChoice,
              _sessionIsRunning: true,
              ...(state._session && !state._session.startedAt
                ? { _session: { ...state._session, status: 'STARTED' as const, startedAt: new Date() } }
                : {}),
            }))
          }
          else {
            patchState(store, {
              question,
              lastReveal: undefined,
              mySubmittedChoice: undefined,
            })
          }
        })

        // * React to reveal updates
        effect(() => {
          const lastReveal = sessionObserver.reveal()
          patchState(store, { lastReveal })
        })

        // * React to leaderboard updates
        effect(() => {
          const lastLeaderboard = sessionObserver.leaderboard()
          patchState(store, { lastLeaderboard })
        })

        // * Listen to session status updates
        sessionObserver.sessionEvents().pipe(
          // Prevent memory leaks if the store is destroyed
          takeUntilDestroyed(destroyRef),
          retry({ count: Infinity, delay: 1000 }),
          concatMap((response) => {
            if (isDevMode()) {
              console.debug('Session events stream response:', JSON.stringify(response))
            }
            if (isFailure(response)) {
              const error = response.error
              console.error('Error listening to session status:', error)
              errorHandler.handleError(error)
              return of(void 0)
            }

            const session = store.session()
            const event = response.result

            if (!session) {
              return of(void 0)
            }

            if (sessionWaitingStart(event)) {
              patchState(store, state => ({
                _session: { ...session },
                _sessionIsRunning: state._sessionIsRunning || sessionHasStarted(session),
              }))
            }

            if (sessionStarted(event)) {
              patchState(store, {
                _session: {
                  ...session,
                  status: 'STARTED',
                  startedAt: event.session.startedAt ?? session.startedAt ?? new Date(),
                },
                _sessionIsRunning: true,
              })
            }

            if (sessionSwitchedQuestion(event)) {
              patchState(store, {
                _session: {
                  ...session,
                  status: 'STARTED',
                  startedAt: session.startedAt ?? new Date(),
                },
                _sessionIsRunning: true,
                isSessionPaused: false,
                pauseShowJoinCode: false,
              })
            }

            if (sessionEnded(event)) {
              patchState(store, {
                _session: {
                  ...session,
                  status: 'ENDED',
                  endedAt: event.session.endedAt,
                },
                _sessionIsRunning: false,
                isSessionPaused: false,
                pauseShowJoinCode: false,
              })
            }

            if (sessionPauseStatus(event)) {
              patchState(store, {
                isSessionPaused: event.isPaused,
                pauseShowJoinCode: Boolean(event.isPaused && event.showJoinCode),
              })
            }

            if (sessionKicked(event)) {
              const myNickname = store.nickname()?.value() ?? activeSessionPersistence.getParticipantName(session.id)
              if (myNickname && myNickname.trim().toLowerCase() === event.participantName.trim().toLowerCase()) {
                sessionObserver.disconnect?.()
                activeSessionPersistence.clear()
                patchState(store, {
                  ...initialState,
                  _sessionIsLoaded: true,
                })
                router.navigate(['/quizz/ended'], {
                  state: {
                    kicked: true,
                    message: 'Vous avez été exclu de la session',
                  },
                })
              }
            }

            return of(void 0)
          }),
          catchError((err) => {
            console.error('Error listening to session status:', err)
            errorHandler.handleError(err)
            return of(void 0)
          }),
        ).subscribe()
      })

      const data = activeSessionPersistence.retrieve()
      if (data === null) {
        patchState(store, { _sessionIsLoaded: true })
        return
      }

      if (isDevMode()) {
        console.debug('Restoring active session from persistence:', data)
      }

      const rememberedNickname = data.nickname?.trim()
      const activeNickname = rememberedNickname || activeSessionPersistence.getParticipantName(data.sessionId)?.trim()

      patchState(store, { ...initialState })

      if (data.code) {
        store.joinSession(data.code).pipe(
          takeUntilDestroyed(destroyRef),
          switchMap((joinResult) => {
            if (joinResult instanceof NotFoundError || joinResult instanceof ExpiredError) {
              return of(void 0)
            }
            const restoredSession = store.session()
            if (restoredSession && (restoredSession.endedAt !== null || restoredSession.status === 'ENDED')) {
              return of(void 0)
            }
            if (activeNickname) {
              return store.chooseNickname(activeNickname, Boolean(rememberedNickname)).pipe(
                catchError(() => of(void 0)),
              )
            }
            return of(void 0)
          }),
          catchError(() => of(void 0)),
          finalize(() => {
            patchState(store, { _sessionIsLoaded: true })
          }),
        ).subscribe()
      }
      else {
        patchState(store, { _sessionIsLoaded: true })
      }
    },
  }),
)
