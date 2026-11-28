import { Component, signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { FieldState } from '@angular/forms/signals'

import { MessageService } from '@openng/optimus-ui/api'

import { FieldError } from './field-error'

@Component({
  template: `<div [quizzFieldError] [fieldState]="mockFieldState"></div>`,
  imports: [FieldError],
})
class TestHostComponent {
  readonly touchedState = signal(false)
  readonly dirtyState = signal(false)

  mockFieldState = () => ({
    touched: this.touchedState,
    dirty: this.dirtyState,
    errors: signal([]),
  } as unknown as FieldState<string, string | number>)
}

describe('FieldError', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let hostComponent: TestHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [MessageService],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create an instance via host component', () => {
    expect(hostComponent).toBeTruthy()
  })

  it('should mark untouched field and clear untouched class once touched', async () => {
    const hostEl: HTMLElement = fixture.nativeElement.querySelector('div')

    expect(hostEl.classList.contains('quizz-field-untouched')).toBe(true)

    hostComponent.touchedState.set(true)
    fixture.detectChanges()
    await fixture.whenStable()

    expect(hostEl.classList.contains('quizz-field-untouched')).toBe(false)
  })
})
