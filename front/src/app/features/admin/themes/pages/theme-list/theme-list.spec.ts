import { ComponentFixture, TestBed } from '@angular/core/testing'

import { of } from 'rxjs'

import { THEME_SERVICE } from '../../services/theme'
import { ThemePageStore } from '../../stores'

import { ThemeList } from './theme-list'

describe('ThemeList', () => {
  let component: ThemeList
  let fixture: ComponentFixture<ThemeList>

  beforeEach(async () => {
    jest.useFakeTimers()
    await TestBed.configureTestingModule({
      imports: [ThemeList],
      providers: [
        ThemePageStore,
        {
          provide: THEME_SERVICE,
          useValue: {
            getThemePage: jest.fn().mockReturnValue(
              of({
                kind: 'success' as const,
                result: {
                  data: [
                    { id: 't1', name: 'Mathématiques' },
                    { id: 't2', name: 'Histoire' },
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
          },
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(ThemeList)
    component = fixture.componentInstance
    fixture.detectChanges()
    jest.advanceTimersByTime(350)
    fixture.detectChanges()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should create and filter themes instantly', () => {
    expect(component).toBeTruthy()
    expect(component['filteredThemes']().length).toBe(2)

    component['onSearchInput']({ target: { value: 'math' } } as unknown as Event)
    fixture.detectChanges()
    expect(component['filteredThemes']().map(t => t.name)).toEqual(['Mathématiques'])

    component['onSearchInput']({ target: { value: 'inconnu' } } as unknown as Event)
    fixture.detectChanges()
    expect(component['filteredThemes']().length).toBe(0)
    expect(fixture.nativeElement.textContent).toContain('Créer un thème')

    component['clearSearch']()
    fixture.detectChanges()
    expect(component['filteredThemes']().length).toBe(2)
  })
})
