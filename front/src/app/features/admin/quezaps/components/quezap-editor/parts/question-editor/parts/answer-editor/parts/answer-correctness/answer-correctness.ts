import { NgClass } from '@angular/common'
import { Component, effect, input, model, output } from '@angular/core'
import { FormsModule } from '@angular/forms'

import { CheckboxModule } from '@openng/optimus-ui/checkbox'

let uniqueId = 0

@Component({
  selector: 'quizz-answer-correctness',
  template: `
    <label
      class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full
        border px-3 py-1.5 text-sm font-semibold transition-all select-none"
      [for]="inputId"
      [ngClass]="_checked()
        ? 'border-white bg-white text-emerald-700 shadow-md'
        : 'border-white/60 bg-black/25 text-white hover:bg-black/35'"
    >
      <p-checkbox
        type="checkbox"
        [inputId]="inputId"
        [pt]="{
          box: {
            style: _checked()
              ? 'border-radius: 9999px; border: 2px solid #047857; background: #059669; color: #fff;'
              : 'border-radius: 9999px; border: 2px solid #fff; background: rgba(255, 255, 255, 0.92);',
          },
        }"
        [binary]="true"
        [value]="true"
        [trueValue]="true"
        [falseValue]="false"
        (onChange)="onCorrectnessChanged($event.checked)"
        [(ngModel)]="_checked"
      />
      <span class="whitespace-nowrap">Bonne réponse</span>
    </label>
  `,
  imports: [
    NgClass,
    CheckboxModule,
    FormsModule,
  ],
})
export class AnswerCorrectnessComponent {
  // * PrimeNg Checkbox requires ngModel binding
  protected readonly _checked = model<boolean>(false)
  protected readonly inputId = `quezap-answer-correctness-${uniqueId++}`

  readonly checked = input.required<boolean>()
  readonly correctnessChanged = output<boolean>()

  constructor() {
    effect(() => {
      this._checked.update(() => this.checked())
    }, { debugName: 'AnswerCorrectnessComponent:checked' })
  }

  protected onCorrectnessChanged(isCorrect: boolean) {
    this.correctnessChanged.emit(isCorrect)
  }
}
