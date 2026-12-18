import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { of } from 'rxjs'

import { SESSION_SERVICE } from '../../services/session'
import { SessionPageStore } from '../../stores'

import { SessionList } from './session-list'

describe('SessionList', () => {
  let component: SessionList
  let fixture: ComponentFixture<SessionList>

  beforeEach(async () => {
    jest.useFakeTimers()
    await TestBed.configureTestingModule({
      imports: [SessionList],
      providers: [
        provideRouter([]),
        SessionPageStore,
        {
          provide: SESSION_SERVICE,
          useValue: {
            getSessionPage: jest.fn().mockReturnValue(
              of({
                kind: 'success' as const,
                result: {
                  data: [
                    {
                      id: 's1',
                      code: '111222',
                      name: 'Session Live',
                      status: 'STARTED',
                      startedAt: new Date('2026-05-01T10:00:00Z'),
                      endedAt: null,
                    },
                    {
                      id: 's2',
                      code: '333444',
                      name: 'Session Attente',
                      status: 'LOBBY',
                      startedAt: null,
                      endedAt: null,
                    },
                    {
                      id: 's3',
                      code: '555666',
                      name: 'Session Finie',
                      status: 'ENDED',
                      startedAt: new Date('2026-05-01T09:00:00Z'),
                      endedAt: new Date('2026-05-01T09:30:00Z'),
                    },
                  ],
                  totalElements: 3,
                  totalPages: 1,
                  page: 1,
                  pageSize: 25,
                  hasNext: false,
                  hasPrevious: false,
                },
              }),
            ),
          },
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(SessionList)
    component = fixture.componentInstance
    fixture.detectChanges()
    jest.advanceTimersByTime(350)
    fixture.detectChanges()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should create and filter sessions by status and PIN/name', () => {
    expect(component).toBeTruthy()
    expect(component['filteredSessions']().length).toBe(3)

    component['setStatusFilter']('live')
    expect(component['filteredSessions']().map(s => s.id)).toEqual(['s1'])

    component['setStatusFilter']('waiting')
    expect(component['filteredSessions']().map(s => s.id)).toEqual(['s2'])

    component['setStatusFilter']('ended')
    expect(component['filteredSessions']().map(s => s.id)).toEqual(['s3'])

    component['resetFilters']()
    component['onSearchInput']({ target: { value: '333 444' } } as unknown as Event)
    expect(component['filteredSessions']().map(s => s.id)).toEqual(['s2'])

    component['onSearchInput']({ target: { value: 'aucun' } } as unknown as Event)
    fixture.detectChanges()
    expect(component['filteredSessions']().length).toBe(0)
    expect(fixture.nativeElement.textContent).toContain('Réinitialiser les filtres')
  })
})
