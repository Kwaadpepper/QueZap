import { HttpClient } from '@angular/common/http'
import { DestroyRef, inject, Injectable, signal, WritableSignal } from '@angular/core'

import { Observable, Subject } from 'rxjs'

import { createEventsTicket, getById2 } from '@quezap/core/api-client/sdk.gen'
import { ServiceError } from '@quezap/core/errors'
import { Config } from '@quezap/core/services/config/config'
import { ServiceObservable, ServiceState, Tried } from '@quezap/core/types'
import {
  MixedQuestion, normalizeParticipantAvatarId, Participant, ParticipantId, PictureUrl,
  QuestionId, QuestionType, QuestionWithAnswers, Score,
} from '@quezap/domain/models'

import { ActiveSessionPersistence } from '../active-session-persistence/active-session-persistence'

import {
  CurrentQuestion,
  IntermediateLeaderboardData,
  QuestionRevealData,
  SessionEvent,
  SessionObserverService,
  SlideProgress,
} from './session-observer'

interface SsePayloadParticipant {
  name: string
  avatarId?: string | null
  score?: number
}

interface SsePayloadAnswer {
  id?: string
  index?: number
  label?: string
  value?: string
  picture?: string
  pictureUrl?: string
  pictureFilename?: string
}

interface SsePayloadQuestion {
  id?: string
  type?: string
  label?: string
  picture?: string
  pictureUrl?: string
  pictureFilename?: string
  secondaryPicture?: string
  secondaryPictureUrl?: string
  secondaryPictureFilename?: string
  backgroundPictureUrl?: string
  timerSeconds?: number
  answers?: SsePayloadAnswer[]
}

interface SsePayload {
  id?: string
  participantName?: string
  participants?: SsePayloadParticipant[]
  correctAnswerIds?: string[]
  correctAnswerIndices?: number[]
  questionId?: string
  title?: string
  label?: string
  type?: string
  timerSeconds?: number
  remainingSeconds?: number
  deadline?: string
  answeredCount?: number
  slideIndex?: number
  totalSlides?: number
  points?: number
  picture?: string
  pictureUrl?: string
  pictureFilename?: string
  secondaryPicture?: string
  secondaryPictureUrl?: string
  secondaryPictureFilename?: string
  backgroundPictureUrl?: string
  question?: SsePayloadQuestion
  theme?: {
    id: string
    name: string
  }
  answers?: SsePayloadAnswer[]
}

interface SseEnvelope {
  type: string
  sessionNumber: number
  sessionId: string
  timestamp: string
  payload?: SsePayload
}

const MAX_RECONNECT_ATTEMPTS = 10
const BASE_RECONNECT_DELAY_MS = 1000
const MAX_RECONNECT_DELAY_MS = 30000

@Injectable({ providedIn: 'root' })
export class SessionObserverSseService implements SessionObserverService {
  private readonly config = inject(Config)
  private readonly sessionPersistence = inject(ActiveSessionPersistence)
  private readonly httpClient = inject(HttpClient, { optional: true })
  private readonly destroyRef = inject(DestroyRef)

  private eventSource: EventSource | null = null
  private readonly eventsSubject = new Subject<SessionEvent>()

  private readonly _participants: WritableSignal<Participant[]> = signal([])
  private readonly _question: WritableSignal<CurrentQuestion> = signal({ type: 'WaitingQuestion' })
  private readonly _reveal: WritableSignal<QuestionRevealData | undefined> = signal(undefined)
  private readonly _leaderboard: WritableSignal<IntermediateLeaderboardData | undefined> = signal(undefined)
  private readonly _slideProgress: WritableSignal<SlideProgress | undefined> = signal(undefined)

  public readonly participants: ServiceState<Participant[]> = this._participants.asReadonly()
  public readonly question: ServiceState<CurrentQuestion> = this._question.asReadonly()
  public readonly reveal: ServiceState<QuestionRevealData | undefined> = this._reveal.asReadonly()
  public readonly leaderboard: ServiceState<IntermediateLeaderboardData | undefined> = this._leaderboard.asReadonly()
  public readonly slideProgress: ServiceState<SlideProgress | undefined> = this._slideProgress.asReadonly()

  private currentConnectedSessionId: string | null = null
  private connectingSessionId: string | null = null
  private lastEventId: string | null = null
  private reconnectAttempts = 0
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null
  private isSessionTerminated = false

  constructor() {
    this.destroyRef.onDestroy(() => this.disconnect())
  }

  private get apiUrl(): string {
    return this.config.appConfig.value().apiUrl
  }

  sessionEvents(): ServiceObservable<SessionEvent> {
    this.connect()
    return new Observable<Tried<SessionEvent, ServiceError>>((subscriber) => {
      const subscription = this.eventsSubject.subscribe({
        next: val => subscriber.next({ kind: 'success', result: val }),
        error: err => subscriber.next({ kind: 'failure', error: new ServiceError(err.message || 'SSE error') }),
      })
      return () => subscription.unsubscribe()
    })
  }

  public connect(customSessionId?: string): void {
    const sessionId = customSessionId || this.sessionPersistence.getSessionId()
    if (!sessionId || sessionId === 'active') {
      console.debug('No valid sessionId available yet for SSE connection')
      return
    }
    if (!this.sessionPersistence.getParticipationToken()) {
      console.debug('No participation token available yet for SSE connection')
      return
    }

    if (this.currentConnectedSessionId === sessionId) {
      if (this.isSessionTerminated) {
        return
      }
      if (this.eventSource && this.eventSource.readyState !== EventSource.CLOSED) {
        return
      }
      if (this.connectingSessionId === sessionId) {
        return
      }
      if (this.reconnectTimeout !== null) {
        return
      }
    }
    else if (this.currentConnectedSessionId !== null) {
      this.disconnect()
    }

    this.currentConnectedSessionId = sessionId
    this.isSessionTerminated = false
    void this.openEventSource(sessionId)
  }

  private async openEventSource(sessionId: string): Promise<void> {
    if (typeof EventSource === 'undefined') {
      return
    }

    this.clearReconnectTimer()

    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }

    this.connectingSessionId = sessionId
    let ticket: string

    try {
      const token = this.sessionPersistence.getParticipationToken()
      const { data, error, response } = await createEventsTicket({
        path: { id: sessionId },
        ...(token ? { headers: { 'X-Participant-Token': token } } : {}),
        ...(this.httpClient ? { httpClient: this.httpClient } : {}),
      })

      if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
        return
      }

      const status = response?.status
      if (status === 404 || status === 403 || status === 410 || (status === 401 && Boolean(token))) {
        this.isSessionTerminated = true
        return
      }

      if (error || !data?.ticket) {
        this.scheduleReconnect(sessionId)
        return
      }

      ticket = data.ticket
    }
    catch (e) {
      console.debug('Could not acquire SSE ticket', e)
      if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
        return
      }
      this.scheduleReconnect(sessionId)
      return
    }
    finally {
      if (this.connectingSessionId === sessionId) {
        this.connectingSessionId = null
      }
    }

    try {
      const params = new URLSearchParams({
        ticket,
        'ngsw-bypass': 'true',
      })
      if (this.lastEventId) {
        params.set('lastEventId', this.lastEventId)
      }
      const url = `${this.apiUrl}/sessions/${sessionId}/events?${params.toString()}`
      const source = new EventSource(url)
      this.eventSource = source

      const handleMessage = (event: MessageEvent) => {
        if (event.lastEventId) {
          this.lastEventId = event.lastEventId
        }
        this.reconnectAttempts = 0
        try {
          const envelope: SseEnvelope = JSON.parse(event.data)
          this.handleEvent(envelope)
        }
        catch (e) {
          console.debug('Failed to parse SSE payload', e)
        }
      }

      source.onopen = () => {
        this.reconnectAttempts = 0
      }

      source.onmessage = (event: MessageEvent) => {
        handleMessage(event)
      }

      const eventNames = [
        'LOBBY_STATE',
        'SESSION_STARTED',
        'QUESTION_START',
        'QUESTION_TIME_WARNING',
        'QUESTION_REVEAL',
        'INTERMEDIATE_LEADERBOARD',
        'SESSION_ENDED',
        'PARTICIPANT_KICKED',
        'SESSION_PAUSE_STATUS',
      ]

      for (const name of eventNames) {
        source.addEventListener(name, (e: MessageEvent) => {
          handleMessage(e)
        })
      }

      source.onerror = (error) => {
        if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
          return
        }
        if (source.readyState === EventSource.CLOSED) {
          console.debug('SSE connection closed, scheduling reconnect with backoff...', error)
          source.close()
          if (this.eventSource === source) {
            this.eventSource = null
          }
          this.scheduleReconnect(sessionId)
          return
        }
        console.debug('SSE connection error, browser retrying...', error)
      }
    }
    catch (e) {
      console.debug('Could not create EventSource', e)
      this.scheduleReconnect(sessionId)
    }
  }

  private scheduleReconnect(sessionId: string): void {
    this.clearReconnectTimer()

    if (
      this.isSessionTerminated
      || this.currentConnectedSessionId !== sessionId
      || this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS
    ) {
      return
    }

    const delayMs = Math.min(
      BASE_RECONNECT_DELAY_MS * Math.pow(2, this.reconnectAttempts),
      MAX_RECONNECT_DELAY_MS,
    )
    this.reconnectAttempts++

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null
      void this.attemptReconnect(sessionId)
    }, delayMs)
  }

  private async attemptReconnect(sessionId: string): Promise<void> {
    if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
      return
    }

    if (this.httpClient) {
      try {
        const token = this.sessionPersistence.getParticipationToken()
        const { data, error, response } = await getById2({
          path: { id: sessionId },
          ...(token ? { headers: { 'X-Participant-Token': token } } : {}),
          httpClient: this.httpClient,
        })

        if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
          return
        }

        const status = response?.status
        if (status === 404 || status === 403 || status === 401 || status === 410) {
          this.isSessionTerminated = true
          return
        }

        if (data && (data.status === 'ENDED' || Boolean(data.endedAt))) {
          this.isSessionTerminated = true
          return
        }

        if (error || !data) {
          this.scheduleReconnect(sessionId)
          return
        }
      }
      catch {
        if (this.isSessionTerminated || this.currentConnectedSessionId !== sessionId) {
          return
        }
        this.scheduleReconnect(sessionId)
        return
      }
    }

    await this.openEventSource(sessionId)
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimeout !== null) {
      clearTimeout(this.reconnectTimeout)
      this.reconnectTimeout = null
    }
  }

  private handleEvent(envelope: SseEnvelope): void {
    switch (envelope.type) {
      case 'LOBBY_STATE': {
        if (envelope.payload?.participants) {
          const participantsList: Participant[] = envelope.payload.participants.map((p, idx) => ({
            id: `018e3a2b-8888-7def-8123-00000000000${idx}` as ParticipantId,
            nickname: p.name,
            avatarId: normalizeParticipantAvatarId(p.avatarId) ?? null,
            score: (p.score ?? 0) as Score,
          }))
          this._participants.set(participantsList)
        }
        this.eventsSubject.next({ type: 'SessionWaitingStart' })
        break
      }
      case 'SESSION_STARTED': {
        const parsedStartedAt = envelope.timestamp ? new Date(envelope.timestamp) : new Date()
        const startedAt = Number.isNaN(parsedStartedAt.getTime()) ? new Date() : parsedStartedAt
        this.eventsSubject.next({
          type: 'SessionStarted',
          session: { startedAt },
        })
        break
      }
      case 'QUESTION_START': {
        const payload = envelope.payload || {}
        const q = payload.question || payload
        const questionId = (q.id || payload.questionId || '018e3a2b-8888-7def-8123-abcdef888888') as QuestionId
        const rawAnswers = q.answers || payload.answers || []
        const seconds = payload.remainingSeconds ?? (payload.deadline
          ? Math.max(1, Math.round((new Date(payload.deadline).getTime() - Date.now()) / 1000))
          : (payload.timerSeconds ?? q.timerSeconds ?? 30))
        const questionObj: MixedQuestion & QuestionWithAnswers = {
          type: (q.type as QuestionType) || (payload.type as QuestionType) || QuestionType.Quizz,
          id: questionId,
          value: q.label || payload.title || payload.label || 'Question',
          picture: (q.pictureUrl
            || q.pictureFilename
            || q.picture
            || payload.pictureUrl
            || payload.picture) as PictureUrl | undefined,
          secondaryPicture: (q.secondaryPictureUrl
            || q.secondaryPictureFilename
            || q.secondaryPicture
            || payload.secondaryPictureUrl
            || payload.secondaryPictureFilename
            || payload.secondaryPicture
            || undefined) as PictureUrl | undefined,
          backgroundPicture: (q.backgroundPictureUrl
            || payload.backgroundPictureUrl
            || undefined) as PictureUrl | undefined,
          limit: { seconds, deadline: payload.deadline },
          answers: rawAnswers.map((a, idx) => ({
            index: typeof a.index === 'number' ? a.index : idx,
            points: payload.points ?? 1000,
            value: a.label || a.value || '',
            picture: (a.pictureUrl || a.pictureFilename || a.picture) as PictureUrl | undefined,
          })),
        }
        if (payload.slideIndex !== undefined && payload.totalSlides !== undefined && payload.totalSlides > 0) {
          this._slideProgress.set({
            current: payload.slideIndex,
            total: payload.totalSlides,
          })
        }
        this._reveal.set(undefined)
        this._question.set(questionObj)
        this.eventsSubject.next({
          type: 'SessionSwitchedQuestion',
          questionId,
        })
        break
      }
      case 'QUESTION_REVEAL': {
        const payload = (envelope.payload || {}) as {
          slideIndex?: number
          correctAnswerIndices?: number[]
          correctIndices?: number[]
          acceptedAnswers?: string[]
          explanation?: string
          mobileCorrectionAllowed?: boolean
          answersStats?: { answerIndex: number, count: number, percentage: number }[]
          stats?: { answerIndex: number, count: number, percentage: number }[]
        }
        const revealData: QuestionRevealData = {
          slideIndex: payload.slideIndex ?? 0,
          correctIndices: payload.correctAnswerIndices || payload.correctIndices || [],
          acceptedAnswers: payload.acceptedAnswers,
          explanation: payload.explanation,
          mobileCorrectionAllowed: payload.mobileCorrectionAllowed,
          stats: (payload.answersStats || payload.stats || []).map(s => ({
            answerIndex: s.answerIndex ?? 0,
            count: s.count ?? 0,
            percentage: s.percentage ?? 0,
          })),
        }
        this._reveal.set(revealData)
        this.eventsSubject.next({
          type: 'SessionQuestionRevealed',
          reveal: revealData,
        })
        break
      }
      case 'INTERMEDIATE_LEADERBOARD': {
        const payload = (envelope.payload || {}) as {
          slideIndex?: number
          leaderboard?: {
            rank: number
            participantName: string
            avatarId?: string | null
            score: number
            delta?: number
            previousScore?: number
            rankDelta?: number
            streak?: number
          }[]
        }
        const lbData: IntermediateLeaderboardData = {
          slideIndex: payload.slideIndex ?? 0,
          leaderboard: (payload.leaderboard || []).map(l => ({
            rank: l.rank,
            participantName: l.participantName,
            avatarId: normalizeParticipantAvatarId(l.avatarId) ?? null,
            score: l.score,
            delta: l.delta ?? (l.previousScore !== undefined ? Math.max(0, l.score - l.previousScore) : 0),
            previousScore: l.previousScore !== undefined ? l.previousScore : (l.score - (l.delta ?? 0)),
            rankDelta: l.rankDelta ?? 0,
            streak: l.streak ?? 0,
          })),
        }
        this._leaderboard.set(lbData)
        this.eventsSubject.next({
          type: 'SessionLeaderboardUpdated',
          data: lbData,
        })
        break
      }
      case 'SESSION_ENDED': {
        this.isSessionTerminated = true
        this.clearReconnectTimer()
        if (this.eventSource) {
          this.eventSource.close()
          this.eventSource = null
        }

        this._question.set({ type: 'NoMoreQuestions' })
        const payload = envelope.payload as {
          leaderboard?: {
            rank: number
            participantName: string
            avatarId?: string | null
            score?: number
            totalScore?: number
            correctAnswers?: number
            correctCount?: number
          }[]
          finalLeaderboard?: {
            rank: number
            participantName: string
            avatarId?: string | null
            score?: number
            totalScore?: number
            correctAnswers?: number
            correctCount?: number
          }[]
          metrics?: {
            totalParticipants?: number
            averageScore?: number
            globalSuccessRate?: number
          }
          podium?: { first: string, second?: string, third?: string }
        } | undefined
        const leaderboardList = payload?.finalLeaderboard || payload?.leaderboard
        if (leaderboardList) {
          const resolvedSessionId = envelope.sessionId || this.currentConnectedSessionId || undefined
          const myNickname = this.sessionPersistence.getParticipantName(resolvedSessionId) || ''
          const myEntry = leaderboardList.find(
            e => e.participantName.trim().toLowerCase() === myNickname.trim().toLowerCase(),
          )
          const finalScore = myEntry ? (myEntry.totalScore ?? myEntry.score ?? 0) : 0
          const correctCount = myEntry ? (myEntry.correctCount ?? myEntry.correctAnswers ?? 0) : 0
          const classAvg = payload?.metrics?.averageScore
            ?? (leaderboardList.length > 0
              ? Math.round(
                  leaderboardList.reduce((acc, cur) => acc + (cur.totalScore ?? cur.score ?? 0), 0)
                  / leaderboardList.length,
                )
              : 0)

          this.sessionPersistence.saveFinalResults(
            {
              rank: myEntry ? myEntry.rank : leaderboardList.length + 1,
              totalParticipants: payload?.metrics?.totalParticipants ?? leaderboardList.length,
              score: finalScore,
              correctAnswers: correctCount,
              isPodium: myEntry ? myEntry.rank <= 3 : false,
              classAverageScore: classAvg,
              classSuccessRate: payload?.metrics?.globalSuccessRate ?? 0,
              fullLeaderboard: leaderboardList.map(l => ({
                rank: l.rank,
                participantName: l.participantName,
                avatarId: normalizeParticipantAvatarId(l.avatarId) ?? null,
                score: l.totalScore ?? l.score ?? 0,
                correctCount: l.correctCount ?? l.correctAnswers,
              })),
            },
            resolvedSessionId,
          )
        }
        const parsedEndedAt = envelope.timestamp ? new Date(envelope.timestamp) : new Date()
        const endedAt = Number.isNaN(parsedEndedAt.getTime()) ? new Date() : parsedEndedAt
        this.eventsSubject.next({
          type: 'SessionEnded',
          session: { endedAt },
        })
        break
      }
      case 'SESSION_PAUSE_STATUS': {
        const payload = envelope.payload as { isPaused?: boolean, showJoinCode?: boolean } | undefined
        if (payload?.isPaused !== undefined) {
          this.eventsSubject.next({
            type: 'SessionPauseStatus',
            isPaused: payload.isPaused,
            showJoinCode: Boolean(payload.isPaused && payload.showJoinCode),
          })
        }
        break
      }
      case 'PARTICIPANT_KICKED': {
        const payload = envelope.payload || {}
        this.eventsSubject.next({
          type: 'SessionKicked',
          participantName: payload.participantName || '',
        })
        break
      }
      default:
        break
    }
  }

  public disconnect(): void {
    this.clearReconnectTimer()
    if (this.eventSource) {
      this.eventSource.close()
      this.eventSource = null
    }
    this.currentConnectedSessionId = null
    this.connectingSessionId = null
    this.lastEventId = null
    this.reconnectAttempts = 0
    this.isSessionTerminated = false
    this._participants.set([])
    this._question.set({ type: 'WaitingQuestion' })
    this._reveal.set(undefined)
    this._leaderboard.set(undefined)
    this._slideProgress.set(undefined)
  }
}
