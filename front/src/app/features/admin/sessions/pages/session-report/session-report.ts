import { DatePipe } from '@angular/common'
import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'
import { Button } from '@openng/optimus-ui/button'
import { Image } from '@openng/optimus-ui/image'
import { Message } from '@openng/optimus-ui/message'
import { TableModule } from '@openng/optimus-ui/table'

import { SessionReportDto } from '@quezap/core/api-client'
import { formatSessionCode } from '@quezap/domain/models'
import { ParticipantIcon } from '@quezap/shared/components/participant-icon/participant-icon'
import { PodiumBadge } from '@quezap/shared/components/podium-badge/podium-badge'
import { Spinner } from '@quezap/shared/components/spinner/spinner'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { SESSION_SERVICE } from '../../services/session'

export type QuestionReportFilter = 'all' | 'review'

const QUESTION_TYPE_LABELS: Record<string, string> = {
  QUIZZ: 'QCM',
  BOOLEAN: 'Vrai / Faux',
  AFFIRMATION: 'Vrai / Faux',
  BINARY: 'Deux options',
  CASH: 'Cash',
}

@Component({
  selector: 'quizz-session-report',
  templateUrl: './session-report.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Button,
    Image,
    Message,
    TableModule,
    Spinner,
    ParticipantIcon,
    PodiumBadge,
    UiIcon,
  ],
})
export class SessionReport implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly sessionService = inject(SESSION_SERVICE)
  private readonly messageService = inject(MessageService, { optional: true })
  private readonly destroyRef = inject(DestroyRef)

  protected readonly sessionId = signal<string>('')
  protected readonly report = signal<SessionReportDto | null>(null)
  protected readonly loading = signal<boolean>(true)
  protected readonly error = signal<string | null>(null)
  protected readonly questionFilter = signal<QuestionReportFilter>('all')

  protected readonly formattedSessionCode = computed(() =>
    formatSessionCode(this.report()?.sessionCode),
  )

  protected readonly roundedAverageScore = computed(() =>
    Math.round(this.report()?.averageScore ?? 0),
  )

  protected readonly reviewQuestionsCount = computed(() =>
    (this.report()?.questions ?? []).filter(q => (q.successRate ?? 0) < 60).length,
  )

  protected readonly filteredQuestions = computed(() => {
    const questions = this.report()?.questions ?? []
    if (this.questionFilter() === 'review') {
      return questions.filter(q => (q.successRate ?? 0) < 60)
    }
    return questions
  })

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id') || ''
    this.sessionId.set(id)
    if (!id) {
      this.error.set('Identifiant de session invalide')
      this.loading.set(false)
      return
    }

    this.fetchReport(id)
  }

  protected fetchReport(id: string): void {
    this.loading.set(true)
    this.error.set(null)

    this.sessionService.getSessionReport(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((output) => {
        this.loading.set(false)
        if (output.kind === 'success') {
          this.report.set(output.result)
        }
        else {
          this.error.set(output.error.message || 'Impossible de charger le bilan de la session')
        }
      })
  }

  protected setQuestionFilter(filter: QuestionReportFilter): void {
    this.questionFilter.set(filter)
  }

  protected getQuestionTypeLabel(rawType: string | undefined): string {
    if (!rawType) return 'QCM'
    const normalized = rawType.toUpperCase()
    return QUESTION_TYPE_LABELS[normalized] ?? rawType
  }

  protected printReport(): void {
    window.print()
  }

  protected downloadCsv(): void {
    this.sessionService.exportCsv(this.sessionId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (output) => {
          if (output.kind === 'success') {
            const url = window.URL.createObjectURL(output.result)
            const a = document.createElement('a')
            a.href = url
            a.download = `session-${this.report()?.sessionNumber ?? this.sessionId()}-resultats.csv`
            a.click()
            window.URL.revokeObjectURL(url)
          }
          else {
            const detail = output.error.message || 'Échec du téléchargement du fichier CSV'
            this.messageService?.add({
              severity: 'error',
              summary: 'Erreur',
              detail,
            })
          }
        },
        error: () => {
          const detail = 'Échec du téléchargement du fichier CSV'
          this.messageService?.add({
            severity: 'error',
            summary: 'Erreur',
            detail,
          })
        },
      })
  }

  protected getSuccessBadgeSeverity(rate: number): 'success' | 'warn' | 'danger' {
    if (rate >= 70) return 'success'
    if (rate >= 40) return 'warn'
    return 'danger'
  }
}
