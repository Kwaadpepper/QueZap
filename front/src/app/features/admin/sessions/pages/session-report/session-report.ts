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

import { SessionParticipantReportDto, SessionReportDto } from '@quezap/core/api-client'
import { formatSessionCode } from '@quezap/domain/models'
import { ParticipantIcon } from '@quezap/shared/components/participant-icon/participant-icon'
import { PodiumBadge } from '@quezap/shared/components/podium-badge/podium-badge'
import { Spinner } from '@quezap/shared/components/spinner/spinner'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'

import { ReportGradeScale, SESSION_SERVICE } from '../../services/session'

export type QuestionReportFilter = 'all' | 'review'

export interface GradeBracket {
  readonly id: 'low' | 'mid' | 'good' | 'excellent'
  readonly label: string
  readonly rangeHint: string
  readonly count: number
  readonly percentage: number
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  QUIZZ: 'QCM',
  BOOLEAN: 'Vrai / Faux',
  AFFIRMATION: 'Vrai / Faux',
  BINARY: 'Deux options',
  CASH: 'Cash',
}

const GRADE_SCALE_LABELS: Record<ReportGradeScale, readonly [string, string, string, string]> = {
  20: ['< 10 / 20', '10 – 13,9 / 20', '14 – 16,9 / 20', '≥ 17 / 20'],
  10: ['< 5 / 10', '5 – 6,9 / 10', '7 – 8,4 / 10', '≥ 8,5 / 10'],
  100: ['< 50 / 100', '50 – 69 / 100', '70 – 84 / 100', '≥ 85 / 100'],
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

  protected readonly gradeScales: readonly ReportGradeScale[] = [20, 10, 100]

  protected readonly sessionId = signal<string>('')
  protected readonly report = signal<SessionReportDto | null>(null)
  protected readonly loading = signal<boolean>(true)
  protected readonly error = signal<string | null>(null)
  protected readonly questionFilter = signal<QuestionReportFilter>('all')
  protected readonly selectedScale = signal<ReportGradeScale>(20)

  protected readonly formattedSessionCode = computed(() =>
    formatSessionCode(this.report()?.sessionCode),
  )

  protected readonly roundedAverageScore = computed(() =>
    Math.round(this.report()?.averageScore ?? 0),
  )

  protected readonly hasSessionResponseTime = computed(() =>
    this.report()?.averageResponseTimeMs != null,
  )

  protected readonly hasParticipantResponseTime = computed(() =>
    this.hasSessionResponseTime()
    || (this.report()?.participants ?? []).some(p => p.averageResponseTimeMs != null),
  )

  protected readonly meanGrade = computed(() => {
    const rep = this.report()
    if (!rep) {
      return 0
    }
    const participants = rep.participants ?? []
    if (participants.length === 0) {
      return this.round1(((rep.averageAccuracyRate ?? 0) / 100) * this.selectedScale())
    }
    const sum = participants.reduce((acc, p) => acc + this.computeParticipantAccuracyPercent(p), 0)
    return this.round1(((sum / participants.length) / 100) * this.selectedScale())
  })

  protected readonly medianGrade = computed(() => {
    const rep = this.report()
    if (!rep) {
      return 0
    }
    if (rep.medianAccuracyRate !== undefined) {
      return this.round1((rep.medianAccuracyRate / 100) * this.selectedScale())
    }
    const rates = (rep.participants ?? [])
      .map(p => this.computeParticipantAccuracyPercent(p))
      .sort((a, b) => a - b)
    if (rates.length === 0) {
      return 0
    }
    const mid = Math.floor(rates.length / 2)
    const medianRate = rates.length % 2 === 1 ? rates[mid] : (rates[mid - 1] + rates[mid]) / 2
    return this.round1((medianRate / 100) * this.selectedScale())
  })

  protected readonly minGrade = computed(() => {
    const rep = this.report()
    if (!rep) {
      return 0
    }
    if (rep.minAccuracyRate !== undefined) {
      return this.round1((rep.minAccuracyRate / 100) * this.selectedScale())
    }
    const rates = (rep.participants ?? []).map(p => this.computeParticipantAccuracyPercent(p))
    if (rates.length === 0) {
      return 0
    }
    return this.round1((Math.min(...rates) / 100) * this.selectedScale())
  })

  protected readonly maxGrade = computed(() => {
    const rep = this.report()
    if (!rep) {
      return 0
    }
    if (rep.maxAccuracyRate !== undefined) {
      return this.round1((rep.maxAccuracyRate / 100) * this.selectedScale())
    }
    const rates = (rep.participants ?? []).map(p => this.computeParticipantAccuracyPercent(p))
    if (rates.length === 0) {
      return 0
    }
    return this.round1((Math.max(...rates) / 100) * this.selectedScale())
  })

  protected readonly gradeDistribution = computed<readonly GradeBracket[]>(() => {
    const participants = this.report()?.participants ?? []
    const total = participants.length
    const counts = [0, 0, 0, 0]

    for (const p of participants) {
      const pct = this.computeParticipantAccuracyPercent(p)
      if (pct < 50) {
        counts[0]++
      }
      else if (pct < 70) {
        counts[1]++
      }
      else if (pct < 85) {
        counts[2]++
      }
      else {
        counts[3]++
      }
    }

    const labels = GRADE_SCALE_LABELS[this.selectedScale()]
    const ids: readonly GradeBracket['id'][] = ['low', 'mid', 'good', 'excellent']
    const hints = ['< 50 %', '50 – 69 %', '70 – 84 %', '≥ 85 %'] as const

    return ids.map((id, idx) => ({
      id,
      label: labels[idx],
      rangeHint: hints[idx],
      count: counts[idx],
      percentage: total > 0 ? Math.round((counts[idx] / total) * 100) : 0,
    }))
  })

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

  protected setScale(scale: ReportGradeScale): void {
    this.selectedScale.set(scale)
  }

  protected setQuestionFilter(filter: QuestionReportFilter): void {
    this.questionFilter.set(filter)
  }

  protected computeParticipantAccuracyPercent(p: SessionParticipantReportDto): number {
    const totalQuestions = p.totalQuestions ?? this.report()?.totalQuestions ?? 0
    if (totalQuestions > 0 && p.correctCount !== undefined) {
      return (p.correctCount / totalQuestions) * 100
    }
    return p.accuracyRate ?? 0
  }

  protected computeParticipantGrade(p: SessionParticipantReportDto): number {
    const totalQuestions = p.totalQuestions ?? this.report()?.totalQuestions ?? 0
    if (totalQuestions <= 0) {
      return 0
    }
    const correctCount = p.correctCount ?? 0
    return this.round1((correctCount / totalQuestions) * this.selectedScale())
  }

  protected formatDecimal(value: number): string {
    const rounded = this.round1(value)
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
  }

  protected formatResponseTime(ms: number | null | undefined): string {
    if (ms == null) {
      return '—'
    }
    return `${this.formatDecimal(ms / 1000)} s`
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
    this.sessionService.exportCsv(this.sessionId(), this.selectedScale())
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

  private round1(value: number): number {
    return Math.round(value * 10) / 10
  }
}
