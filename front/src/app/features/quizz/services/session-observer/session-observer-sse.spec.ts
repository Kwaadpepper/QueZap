import { TestBed } from '@angular/core/testing'

import * as sdk from '@quezap/core/api-client/sdk.gen'

import { ActiveSessionPersistence } from '../active-session-persistence/active-session-persistence'

import { SessionObserverSseService } from './session-observer-sse'

class MockEventSource {
  static readonly CONNECTING = 0
  static readonly OPEN = 1
  static readonly CLOSED = 2
  static instances: MockEventSource[] = []

  public readyState = MockEventSource.OPEN
  public onopen: ((ev: Event) => void) | null = null
  public onmessage: ((ev: MessageEvent) => void) | null = null
  public onerror: ((ev: Event) => void) | null = null
  private listeners = new Map<string, ((ev: MessageEvent) => void)[]>()

  constructor(public readonly url: string) {
    MockEventSource.instances.push(this)
  }

  addEventListener(name: string, listener: (ev: MessageEvent) => void): void {
    const existing = this.listeners.get(name) ?? []
    this.listeners.set(name, [...existing, listener])
  }

  emitNamedEvent(name: string, data: unknown, lastEventId = ''): void {
    const ev = { data: JSON.stringify(data), lastEventId } as MessageEvent
    for (const listener of this.listeners.get(name) ?? []) {
      listener(ev)
    }
  }

  triggerClosedError(): void {
    this.readyState = MockEventSource.CLOSED
    this.onerror?.(new Event('error'))
  }

  close = jest.fn(() => {
    this.readyState = MockEventSource.CLOSED
  })
}

describe('SessionObserverSseService', () => {
  let service: SessionObserverSseService
  let persistence: ActiveSessionPersistence
  const originalEventSource = globalThis.EventSource

  beforeEach(() => {
    jest.useFakeTimers()
    MockEventSource.instances = []
    Object.defineProperty(globalThis, 'EventSource', {
      value: MockEventSource,
      writable: true,
      configurable: true,
    })
    localStorage.clear()
    sessionStorage.clear()

    TestBed.configureTestingModule({ providers: [SessionObserverSseService, ActiveSessionPersistence] })
    service = TestBed.inject(SessionObserverSseService)
    persistence = TestBed.inject(ActiveSessionPersistence)
  })

  afterEach(() => {
    service.disconnect()
    jest.useRealTimers()
    jest.restoreAllMocks()
    Object.defineProperty(globalThis, 'EventSource', {
      value: originalEventSource,
      writable: true,
      configurable: true,
    })
  })

  it('should acquire an SSE ticket and reconnect with backoff and lastEventId on close', async () => {
    const sessionId = '018e3a2b-8888-7def-8123-000000000001'
    persistence.saveParticipationData(sessionId, 'ptk_abc', 'Léa')

    const ticketSpy = jest.spyOn(sdk, 'createEventsTicket')
      .mockResolvedValueOnce({
        data: { ticket: 'sset_1', expiresInSeconds: 60 },
        error: undefined,
        request: {} as never,
        response: { status: 200 } as never,
      })
      .mockResolvedValueOnce({
        data: { ticket: 'sset_2', expiresInSeconds: 60 },
        error: undefined,
        request: {} as never,
        response: { status: 200 } as never,
      })

    const getByIdSpy = jest.spyOn(sdk, 'getById2').mockResolvedValue({
      data: { id: sessionId, status: 'STARTED' },
      error: undefined,
      request: {} as never,
      response: { status: 200 } as never,
    })

    service.connect(sessionId)
    await Promise.resolve()
    await Promise.resolve()

    expect(ticketSpy).toHaveBeenCalledWith(expect.objectContaining({
      path: { id: sessionId },
      headers: { 'X-Participant-Token': 'ptk_abc' },
    }))
    expect(MockEventSource.instances).toHaveLength(1)
    expect(MockEventSource.instances[0].url).toContain('ticket=sset_1')

    // Receive event with id=42, points=0 (verify ?? 1000 does not overwrite 0), and backgroundPictureUrl
    MockEventSource.instances[0].emitNamedEvent('QUESTION_START', {
      type: 'QUESTION_START',
      sessionNumber: 123,
      sessionId,
      timestamp: new Date().toISOString(),
      payload: {
        questionId: '018e3a2b-8888-7def-8123-000000000010',
        label: 'Sondage',
        type: 'QUIZZ',
        points: 0,
        timerSeconds: 20,
        backgroundPictureUrl: '/quezap-public-images/bg-sondage.webp',
        answers: [{ index: 0, label: 'Oui' }, { index: 1, label: 'Non' }],
      },
    }, '42')

    const q = service.question()
    expect(q.type).toBe('QUIZZ')
    if (q.type === 'QUIZZ') {
      expect(q.answers[0].points).toBe(0)
      expect(q.backgroundPicture).toBe('/quezap-public-images/bg-sondage.webp')
    }

    // Simulate prolonged drop -> EventSource.CLOSED
    MockEventSource.instances[0].triggerClosedError()
    expect(MockEventSource.instances).toHaveLength(1)

    // Advance 1s backoff -> checks session via getById2 and reopens EventSource with fresh ticket + lastEventId=42
    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(getByIdSpy).toHaveBeenCalledWith(expect.objectContaining({
      path: { id: sessionId },
      headers: { 'X-Participant-Token': 'ptk_abc' },
    }))
    expect(ticketSpy).toHaveBeenCalledTimes(2)
    expect(MockEventSource.instances).toHaveLength(2)
    expect(MockEventSource.instances[1].url).toContain('ticket=sset_2')
    expect(MockEventSource.instances[1].url).toContain('lastEventId=42')
  })

  it('should stop reconnecting when server returns 404 or 403 or ENDED', async () => {
    const sessionId = '018e3a2b-8888-7def-8123-000000000002'
    persistence.saveParticipationData(sessionId, 'ptk_2', 'Léa')
    jest.spyOn(sdk, 'createEventsTicket').mockResolvedValue({
      data: { ticket: 'sset_3', expiresInSeconds: 60 },
      error: undefined,
      request: {} as never,
      response: { status: 200 } as never,
    })
    jest.spyOn(sdk, 'getById2').mockResolvedValue({
      data: undefined,
      error: { message: 'Not found' },
      request: {} as never,
      response: { status: 404 } as never,
    })

    service.connect(sessionId)
    await Promise.resolve()
    await Promise.resolve()

    MockEventSource.instances[0].triggerClosedError()

    jest.advanceTimersByTime(1000)
    await Promise.resolve()
    await Promise.resolve()

    // Should NOT create a second EventSource and should NOT schedule more timers
    expect(MockEventSource.instances).toHaveLength(1)
    jest.advanceTimersByTime(60000)
    await Promise.resolve()
    expect(MockEventSource.instances).toHaveLength(1)
  })

  it('should not reconnect after SESSION_ENDED is received', async () => {
    const sessionId = '018e3a2b-8888-7def-8123-000000000003'
    persistence.saveParticipationData(sessionId, 'ptk_3', 'Léa')
    jest.spyOn(sdk, 'createEventsTicket').mockResolvedValue({
      data: { ticket: 'sset_4', expiresInSeconds: 60 },
      error: undefined,
      request: {} as never,
      response: { status: 200 } as never,
    })

    service.connect(sessionId)
    await Promise.resolve()
    await Promise.resolve()

    const source = MockEventSource.instances[0]
    source.emitNamedEvent('SESSION_ENDED', {
      type: 'SESSION_ENDED',
      sessionNumber: 123,
      sessionId,
      timestamp: new Date().toISOString(),
      payload: { finalLeaderboard: [{ rank: 1, participantName: 'Léa', score: 1000, correctAnswers: 1 }] },
    }, '99')

    expect(source.close).toHaveBeenCalled()
    source.triggerClosedError()
    jest.advanceTimersByTime(5000)
    expect(MockEventSource.instances).toHaveLength(1)
  })

  it('should not attempt ticket acquisition before participation token is saved', async () => {
    const sessionId = '018e3a2b-8888-7def-8123-000000000004'
    const ticketSpy = jest.spyOn(sdk, 'createEventsTicket')

    service.connect(sessionId)
    await Promise.resolve()

    expect(ticketSpy).not.toHaveBeenCalled()
    expect(MockEventSource.instances).toHaveLength(0)
  })

  it('should map secondaryPictureUrl, slideProgress, and leaderboard streak from SSE events', async () => {
    const sessionId = '018e3a2b-8888-7def-8123-000000000005'
    persistence.saveParticipationData(sessionId, 'ptk_5', 'Léa')
    jest.spyOn(sdk, 'createEventsTicket').mockResolvedValue({
      data: { ticket: 'sset_5', expiresInSeconds: 60 },
      error: undefined,
      request: {} as never,
      response: { status: 200 } as never,
    })

    service.connect(sessionId)
    await Promise.resolve()
    await Promise.resolve()

    const source = MockEventSource.instances[0]
    source.emitNamedEvent('QUESTION_START', {
      type: 'QUESTION_START',
      sessionNumber: 125,
      sessionId,
      timestamp: new Date().toISOString(),
      payload: {
        slideIndex: 3,
        totalSlides: 10,
        timerSeconds: 25,
        question: {
          id: '018e3a2b-8888-7def-8123-000000000055',
          type: 'QUIZZ',
          label: 'Comparez ces deux schémas',
          pictureUrl: '/quezap-public-images/schema-a.webp',
          secondaryPictureUrl: '/quezap-public-images/schema-b.webp',
          answers: [
            { index: 0, label: 'A' },
            { index: 1, label: 'B' },
          ],
        },
      },
    }, '10')

    const q = service.question()
    expect(q.type).toBe('QUIZZ')
    if (q.type === 'QUIZZ') {
      expect(q.picture).toBe('/quezap-public-images/schema-a.webp')
      expect(q.secondaryPicture).toBe('/quezap-public-images/schema-b.webp')
    }
    expect(service.slideProgress()).toEqual({ current: 3, total: 10 })

    source.emitNamedEvent('INTERMEDIATE_LEADERBOARD', {
      type: 'INTERMEDIATE_LEADERBOARD',
      sessionNumber: 125,
      sessionId,
      timestamp: new Date().toISOString(),
      payload: {
        slideIndex: 3,
        leaderboard: [
          { rank: 1, participantName: 'Alice', score: 2500, delta: 900, streak: 3 },
          { rank: 2, participantName: 'Léa', score: 2100, delta: 700, streak: 2 },
        ],
      },
    }, '11')

    expect(service.leaderboard()?.leaderboard[1]).toMatchObject({
      rank: 2,
      participantName: 'Léa',
      score: 2100,
      delta: 700,
      previousScore: 1400,
      streak: 2,
    })

    service.disconnect()
    expect(service.slideProgress()).toBeUndefined()
  })
})
