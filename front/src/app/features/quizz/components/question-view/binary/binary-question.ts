import {
  ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal,
} from '@angular/core'
import { form, validateStandardSchema } from '@angular/forms/signals'

import * as zod from 'zod/v4'

import { BinaryQuestion, PictureUrl, QuestionId, QuestionWithAnswers } from '@quezap/domain/models'
import { ActiveSessionStore, TimerStore } from '@quezap/features/quizz/stores'

import {
  createAnswerSubmissionState,
  PrintableAnswer,
  QuestionAlert,
  QuestionAnswer,
  QuestionMediaGallery,
  SubmissionFeedback,
} from '../parts'

type Responses = Record<number, boolean>

@Component({
  selector: 'quizz-question-binary',
  imports: [
    QuestionMediaGallery,
    QuestionAnswer,
    QuestionAlert,
    SubmissionFeedback,
  ],
  templateUrl: './binary-question.html',
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      min-height: 0;
      overflow: hidden;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BinaryQuestionView {
  private readonly timerStore = inject(TimerStore)
  private readonly sessionStore = inject(ActiveSessionStore)
  private readonly submission = createAnswerSubmissionState()

  protected readonly hasSubmitted = this.submission.hasSubmitted
  protected readonly isSubmitting = this.submission.isSubmitting
  protected readonly submissionError = this.submission.submissionError

  protected readonly isRevealing = computed<boolean>(() => this.sessionStore.lastReveal() !== undefined)
  protected readonly isSessionPaused = computed<boolean>(() => this.sessionStore.isSessionPaused())
  protected readonly timeLeft = computed<number | undefined>(() => this.timerStore.timeLeft())

  // Question related signals
  readonly question = input.required<BinaryQuestion & QuestionWithAnswers>()
  protected readonly questionId = computed<QuestionId>(() => this.question().id)
  protected readonly phrase = computed<string>(() => this.question().value)
  protected readonly picture = computed<PictureUrl | undefined>(() => this.question().picture)
  protected readonly secondaryPicture = computed<PictureUrl | undefined>(() => this.question().secondaryPicture)
  protected readonly hasMedia = computed<boolean>(() => Boolean(this.picture() || this.secondaryPicture()))

  // Answers related signals
  protected readonly answers = computed<PrintableAnswer[]>(() => this.question().answers)
  protected readonly responses = model<Responses>({})

  protected readonly hasAnswered = computed<boolean>(() => this.responseForm().valid())
  protected readonly cannotAnswerAnymore = computed<boolean>(() =>
    this.isSessionPaused() || (this.timeLeft() === 0 && this.timeLeft() !== undefined),
  )

  protected readonly responseForm = form(this.responses, (path) => {
    validateStandardSchema(path, zod.record(
      zod.string(), zod.boolean())
      .refine(data => Object.keys(data).length === 2,
        'ERREUR: Le nombre de réponses doit être de 2.')
      .refine(data => Object.values(data).filter(Boolean).length === 1,
        'Il faut choisir une seul réponse correcte.'),
    )
  })

  private readonly lastSelectedKey = signal<'0' | '1' | null>(null)
  private lastQuestionId: QuestionId | undefined

  constructor() {
    effect(() => {
      // * Initialize responses when question changes
      const q = this.question()
      if (q.id === this.lastQuestionId) {
        return
      }
      this.lastQuestionId = q.id

      const choice = this.sessionStore.mySubmittedChoice()
      const restoredChoice = choice?.questionId === q.id ? choice : undefined
      this.responses.set({
        ...Object.fromEntries(q.answers.map(answer => [
          answer.index,
          restoredChoice !== undefined && answer.index === restoredChoice.answerIndex,
        ])),
      })
      this.lastSelectedKey.set(
        restoredChoice ? (restoredChoice.answerIndex === 0 ? '0' : '1') : null,
      )
      this.submission.resetForQuestion(restoredChoice !== undefined)
    })
    effect(() => {
      // * Handle RADIO behavior
      const currentResponses = this.responseForm().value()

      if (currentResponses[0] === true && this.lastSelectedKey() !== '0') {
        this.lastSelectedKey.set('0')
      }
      else if (currentResponses[1] === true && this.lastSelectedKey() !== '1') {
        this.lastSelectedKey.set('1')
      }

      const selectedKeys = Object.entries(currentResponses)
        .filter(([_, value]) => value === true)
        .map(([key]) => key)
      if (selectedKeys.length > 1) {
        this.responses.set({
          0: this.lastSelectedKey() === '0',
          1: this.lastSelectedKey() === '1',
        })
      }
    })
  }

  protected selectAnswer(index: number) {
    if (this.cannotAnswerAnymore()) return

    const previousResponses = this.responses()
    const previousLastSelectedKey = this.lastSelectedKey()
    const currentQuestion = this.question()
    const chosenAnswer = currentQuestion.answers.find(a => a.index === index)
    const choiceLabel = chosenAnswer?.value || `Choix ${index + 1}`

    this.responses.set(
      Object.fromEntries(currentQuestion.answers.map(a => [a.index, a.index === index])),
    )
    this.lastSelectedKey.set(index === 0 ? '0' : '1')

    this.submission.submit({
      questionId: currentQuestion.id,
      answerIndex: index,
      choiceLabel,
      onRollback: () => {
        this.responses.set(previousResponses)
        this.lastSelectedKey.set(previousLastSelectedKey)
      },
    })
  }
}
