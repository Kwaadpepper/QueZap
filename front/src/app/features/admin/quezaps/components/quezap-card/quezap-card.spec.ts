import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { Confirmation, ConfirmationService, MessageService } from '@openng/optimus-ui/api'

import { of } from 'rxjs'

import { SESSION_SERVICE } from '../../../sessions/services/session'
import { QUEZAP_SERVICE } from '../../services/quezap'
import { QuezapPageStore } from '../../stores'

import { QuezapCard } from './quezap-card'

describe('QuezapCard', () => {
  let component: QuezapCard
  let fixture: ComponentFixture<QuezapCard>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuezapCard],
      providers: [
        provideRouter([]),
        MessageService,
        {
          provide: SESSION_SERVICE,
          useValue: {
            createSession: jest.fn().mockReturnValue(
              of({ kind: 'success', result: { id: 's1', code: 'ABC' } }),
            ),
          },
        },
        {
          provide: QUEZAP_SERVICE,
          useValue: {
            getQuezapPage: jest.fn().mockReturnValue(
              of({
                kind: 'success',
                result: {
                  data: [],
                  totalElements: 0,
                  totalPages: 0,
                  page: 1,
                  pageSize: 25,
                  hasNext: false,
                  hasPrevious: false,
                },
              }),
            ),
            duplicateQuezap: jest.fn().mockReturnValue(
              of({ kind: 'success', result: { id: 'q2' } }),
            ),
            deleteQuezap: jest.fn().mockReturnValue(
              of({ kind: 'success', result: undefined }),
            ),
          },
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(QuezapCard)
    component = fixture.componentInstance
    fixture.componentRef.setInput('quezap', {
      id: '1',
      title: 'Plantes caducs',
      description: 'Test description',
      totalQuestions: 4,
      isPublic: false,
      theme: { id: 't1', name: 'Général' },
    })
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render question count and visibility badge instead of theme placeholder', () => {
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('4 questions')
    expect(compiled.textContent).toContain('Privé')
    expect(compiled.textContent).not.toContain('Général')
  })

  it('should allow duplicating a non-editable quiz while hiding edit and delete', () => {
    fixture.componentRef.setInput('editable', false)
    fixture.detectChanges()
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.querySelector('[title="Dupliquer ce quiz"]')).toBeTruthy()
    expect(compiled.querySelector('[title="Modifier ce quiz"]')).toBeNull()
    expect(compiled.querySelector('[title="Supprimer ce quiz"]')).toBeNull()
  })

  it('should create a session and open presenter on onQuezapLaunch', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => ({}) as Window)
    component['onQuezapLaunch']()
    const sessionService = TestBed.inject(SESSION_SERVICE)
    expect(sessionService.createSession).toHaveBeenCalledWith('1', expect.stringContaining('Plantes caducs -'))
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('/admin/sessions/s1/present'), '_blank')
    openSpy.mockRestore()
  })

  it('should confirm and delete quezap when onQuezapDelete is accepted', () => {
    const quezapService = TestBed.inject(QUEZAP_SERVICE)
    const quezapPage = TestBed.inject(QuezapPageStore)
    const reloadSpy = jest.spyOn(quezapPage, 'reload')
    const confirmationService = fixture.debugElement.injector.get(ConfirmationService)
    jest.spyOn(confirmationService, 'confirm').mockImplementation((confirmation: Confirmation) => {
      confirmation.accept?.()
      return confirmationService
    })

    component['onQuezapDelete']({ currentTarget: document.createElement('button') } as unknown as Event)

    expect(quezapService.deleteQuezap).toHaveBeenCalledWith('1')
    expect(reloadSpy).toHaveBeenCalled()
  })
})
