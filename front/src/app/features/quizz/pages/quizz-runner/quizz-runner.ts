import {
  ChangeDetectionStrategy, Component, computed, effect, inject, signal,
} from '@angular/core'
import { Router } from '@angular/router'

import { Button } from '@openng/optimus-ui/button'
import { Message } from '@openng/optimus-ui/message'

import { QRCodeComponent } from 'angularx-qrcode'

import { Config } from '@quezap/core/services/config/config'
import { LayoutSettings } from '@quezap/core/services/layout/layout-settings'
import { matchesTolerant } from '@quezap/core/services/text-normalizer/text-normalizer'
import {
  formatSessionCode,
  isBinaryQuestion,
  isBooleanQuestion,
  isCashQuestion,
  isQuizzQuestion,
  MixedQuestion,
  QuestionType,
  QuestionWithAnswers,
} from '@quezap/domain/models'
import { ParticipantIcon } from '@quezap/shared/components/participant-icon/participant-icon'
import { PodiumBadge } from '@quezap/shared/components/podium-badge/podium-badge'
import { Spinner } from '@quezap/shared/components/spinner/spinner'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { DebugToolbar } from '../../components/debug-toolbar/debug-toolbar'
import { ExitButton } from '../../components/exit-button/exit-button'
import {
  BinaryQuestionView, BooleanQuestionView, CashQuestionView,
  QuestionTimer, QuizzQuestionView,
} from '../../components/question-view'
import { QuestionIcon, QuestionIconType } from '../../components/question-view/parts/question-icon/question-icon'
import { ScoreTransitionCard } from '../../components/score-transition-card/score-transition-card'
import { isNoMoreQuestions, isWaitingQuestion, NoMoreQuestions } from '../../services'
import { ActiveSessionPersistence } from '../../services/active-session-persistence/active-session-persistence'
import { ActiveSessionStore, TimerStore } from '../../stores'

@Component({
  selector: 'quizz-quizz-runner',
  templateUrl: './quizz-runner.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DebugToolbar,
    BinaryQuestionView,
    BooleanQuestionView,
    QuizzQuestionView,
    CashQuestionView,
    Message,
    Spinner,
    Button,
    QuestionTimer,
    ExitButton,
    ParticipantIcon,
    QuestionIcon,
    QRCodeComponent,
    UiIcon,
    PodiumBadge,
    ScoreTransitionCard,
  ],
})
export class QuizzRunner {
  readonly #endedUrl = '/quizz/ended'
  private readonly router = inject(Router)
  private readonly config = inject(Config)
  private readonly layout = inject(LayoutSettings)
  private readonly timerStore = inject(TimerStore)
  private readonly sessionStore = inject(ActiveSessionStore)
  private readonly sessionPersistence = inject(ActiveSessionPersistence)

  protected readonly QuestionType = QuestionType
  protected readonly isBinary = isBinaryQuestion
  protected readonly isBoolean = isBooleanQuestion
  protected readonly isQuizz = isQuizzQuestion
  protected readonly isCash = isCashQuestion

  protected readonly isDebug = computed(() => this.config.debug())
  protected readonly showMockToolbar = computed(() => this.isDebug() && this.config.appConfig.value().useMockData)

  protected readonly participantNickname = computed(() =>
    this.sessionStore.nickname()?.value() ?? this.sessionPersistence.getParticipantName() ?? '',
  )

  protected readonly participantAvatarId = computed(() =>
    this.sessionStore.avatarId() ?? this.sessionPersistence.getParticipantAvatar() ?? null,
  )

  protected readonly question = signal<QuestionWithAnswers | undefined>(undefined)
  protected readonly lastReveal = computed(() => this.sessionStore.lastReveal())
  protected readonly slideProgress = computed(() => this.sessionStore.slideProgress())
  protected readonly myProgressStats = computed(() => this.sessionStore.myProgressStats())
  protected readonly showScoreTransitionCard = computed(
    () => this.myProgressStats() !== undefined || this.slideProgress() !== undefined,
  )

  protected readonly isSessionPaused = computed(() => this.sessionStore.isSessionPaused())
  protected readonly pauseShowJoinCode = computed(() => this.sessionStore.pauseShowJoinCode())
  protected readonly sessionCode = computed(() => this.sessionStore.session()?.code ?? '')
  protected readonly formattedSessionCode = computed(() => formatSessionCode(this.sessionCode()))
  protected readonly joinUrl = computed(() => {
    const code = this.sessionCode()
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8000'
    return code ? `${origin}/quizz/join/${code}` : `${origin}/quizz/join`
  })

  protected readonly mySubmittedChoice = computed(() => this.sessionStore.mySubmittedChoice())
  protected readonly backgroundPictureUrl = computed<string | undefined>(() =>
    this.question()?.backgroundPicture ?? this.sessionStore.currentBackgroundPicture(),
  )

  protected readonly backgroundImageStyle = computed<string | null>(() => {
    const url = this.backgroundPictureUrl()
    return url ? `url("${url.replaceAll('"', '%22')}")` : null
  })

  protected getChoiceColorClass(index: number): string {
    const q = this.question()
    const isBool = q?.type === 'BOOLEAN' || (q?.answers?.length === 2 && q.answers[0].value === 'Vrai')
    if (isBool) {
      return index === 0 ? 'answer-option-3' : 'answer-option-0'
    }
    return `answer-option-${index % 4}`
  }

  protected getChoiceForm(index: number): QuestionIconType {
    const q = this.question()
    const isBool = q?.type === 'BOOLEAN' || (q?.answers?.length === 2 && q.answers[0].value === 'Vrai')
    if (isBool) {
      return index === 0 ? QuestionIconType.Circle : QuestionIconType.Cross
    }
    const forms = [
      QuestionIconType.Circle,
      QuestionIconType.Diamond,
      QuestionIconType.Cross,
      QuestionIconType.Hexagon,
    ]
    return forms[index % forms.length]
  }

  protected readonly liveAnnouncement = computed<string>(() => {
    if (this.isSessionPaused()) {
      return 'Session en pause. Écoute les consignes de l\'enseignant.'
    }
    const reveal = this.lastReveal()
    if (reveal) {
      return 'Résultats révélés. Regarde le tableau pour les explications.'
    }
    const q = this.question()
    if (q) {
      return `Nouvelle question : ${q.value}`
    }
    return 'En attente de la prochaine question.'
  })

  constructor() {
    effect(() => {
      if (this.sessionStore.lastReveal() !== undefined) {
        this.timerStore.clearTimer()
      }
    })

    effect((onCleanup) => {
      const question = this.sessionStore.question()
      if (!question) {
        return
      }
      if (isWaitingQuestion(question)) {
        this.question.set(undefined)
      }
      else {
        this.handleQuestion(question)
      }
      onCleanup(() => {
        this.timerStore.clearTimer()
      })
    })

    effect((onCleanUp) => {
      this.layout.asWebsite.set(false)
      this.layout.inContainer.set(false)
      onCleanUp(() => {
        this.layout.asWebsite.set(true)
        this.layout.inContainer.set(true)
      })
    })
  }

  protected reloadQuestion() {
    window.location.reload()
  }

  protected onTimeExhausted() {
    console.log('Time exhausted for question', this.question()?.id)
  }

  private handleQuestion(question: MixedQuestion & QuestionWithAnswers | NoMoreQuestions) {
    if (isNoMoreQuestions(question)) {
      this.router.navigate([this.#endedUrl])
      return
    }

    switch (question.type) {
      case QuestionType.Boolean:
      case QuestionType.Binary:
      case QuestionType.Quizz:
      case QuestionType.Cash:
        this.question.set(question)
        this.timerStore.setTimer(question.limit)
        break
      default:
        throw new Error('Unknown question type')
    }
  }

  protected isChoiceCorrect(
    choice: { answerIndex: number, label: string },
    reveal: { correctIndices: number[], acceptedAnswers?: string[] },
  ): boolean {
    if (this.question()?.type === QuestionType.Cash) {
      if (!reveal.acceptedAnswers || reveal.acceptedAnswers.length === 0) {
        return false
      }
      return reveal.acceptedAnswers.some(ans => matchesTolerant(choice.label, ans))
    }
    return reveal.correctIndices.includes(choice.answerIndex)
  }
}
