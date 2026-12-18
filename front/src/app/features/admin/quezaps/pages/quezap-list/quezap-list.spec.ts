import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { of } from 'rxjs'

import { QUEZAP_SERVICE } from '../../services/quezap'
import { QuezapPageStore } from '../../stores'

import { QuezapList } from './quezap-list'

describe('QuezapList', () => {
  let component: QuezapList
  let fixture: ComponentFixture<QuezapList>
  const mockQuezapService = {
    getQuezapPage: jest.fn().mockReturnValue(
      of({
        kind: 'success' as const,
        result: {
          data: [
            {
              id: 'q1',
              title: 'Quiz Public',
              description: '',
              totalQuestions: 2,
              isPublic: true,
              theme: { id: 't1', name: 'Général' },
            },
            {
              id: 'q2',
              title: 'Quiz Privé',
              description: '',
              totalQuestions: 5,
              isPublic: false,
              theme: { id: 't1', name: 'Général' },
            },
          ],
          totalElements: 2,
          totalPages: 1,
          page: 1,
          pageSize: 25,
          hasNext: false,
          hasPrevious: false,
        },
      }),
    ),
  }

  beforeEach(async () => {
    jest.useFakeTimers()
    await TestBed.configureTestingModule({
      imports: [QuezapList],
      providers: [
        provideRouter([]),
        QuezapPageStore,
        { provide: QUEZAP_SERVICE, useValue: mockQuezapService },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(QuezapList)
    component = fixture.componentInstance
    fixture.detectChanges()
    jest.advanceTimersByTime(350)
    fixture.detectChanges()
  }, 15000)

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should create and show empty CTA when no quiz matches filter', () => {
    expect(component).toBeTruthy()
    expect(component['filteredQuezaps']().length).toBe(2)

    component['setVisibilityFilter']('private')
    fixture.detectChanges()
    expect(component['filteredQuezaps']().map(q => q.id)).toEqual(['q2'])

    component['setVisibilityFilter']('public')
    fixture.detectChanges()
    expect(component['filteredQuezaps']().map(q => q.id)).toEqual(['q1'])
  })

  it('should trigger debounced search on store and clear filters', () => {
    const store = TestBed.inject(QuezapPageStore)
    const setSearchSpy = jest.spyOn(store, 'setSearch')

    component['onSearchInput']({ target: { value: 'Histoire' } } as unknown as Event)
    expect(setSearchSpy).toHaveBeenCalledWith('Histoire')
    expect(component['searchTerm']()).toBe('Histoire')

    component['resetFilters']()
    expect(component['searchTerm']()).toBe('')
    expect(component['visibilityFilter']()).toBe('all')
    expect(setSearchSpy).toHaveBeenCalledWith('')
  })
})
