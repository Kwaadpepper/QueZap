import { ComponentFixture, TestBed } from '@angular/core/testing'

import { patchState, signalState } from '@ngrx/signals'

import { ParticipantId, Score } from '@quezap/domain/models'

import { ActiveSessionStore } from '../../stores'

import { ParticipantList } from './participant-list'

describe('ParticipantList', () => {
  let component: ParticipantList
  let fixture: ComponentFixture<ParticipantList>
  let sessionStore: InstanceType<typeof ActiveSessionStore>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ParticipantList] })
      .compileComponents()

    sessionStore = TestBed.inject(ActiveSessionStore)
    fixture = TestBed.createComponent(ParticipantList)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should remove list indentation and highlight current participant with (Toi) badge', () => {
    patchState(sessionStore, {
      _nickname: signalState({ value: 'Alice', remembered: false }),
      _participants: [
        { id: '018e3a2b-0000-7000-8000-000000000001' as ParticipantId, nickname: 'Alice', score: 0 as Score },
        { id: '018e3a2b-0000-7000-8000-000000000002' as ParticipantId, nickname: 'Bob', score: 0 as Score },
      ],
    })
    fixture.detectChanges()

    const list = fixture.nativeElement.querySelector('ul') as HTMLElement
    expect(list.classList.contains('list-none')).toBe(true)
    expect(list.classList.contains('pl-0')).toBe(true)

    const items = Array.from(list.querySelectorAll('li')) as HTMLElement[]
    expect(items.length).toBe(2)
    expect(items[0].textContent).toContain('(Toi)')
    expect(items[0].classList.contains('border-indigo-500')).toBe(true)
    expect(items[1].textContent).not.toContain('(Toi)')
  })
})
