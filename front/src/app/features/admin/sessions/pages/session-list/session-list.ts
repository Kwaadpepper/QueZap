import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'

import { ButtonModule } from '@openng/optimus-ui/button'
import { InputText } from '@openng/optimus-ui/inputtext'

import { formatSessionCode, sessionHasEnded, sessionHasStarted } from '@quezap/domain/models'
import { Paginator } from '@quezap/shared/components/paginator/paginator'

import { SessionCard } from '../../components/session-card/session-card'
import { SessionPageStore } from '../../stores'

export type SessionStatusFilter = 'all' | 'live' | 'waiting' | 'ended'

@Component({
  selector: 'quizz-session-list',
  imports: [Paginator, SessionCard, ButtonModule, InputText],
  templateUrl: './session-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionList {
  readonly #createPath = '/admin/sessions/create'
  private readonly router = inject(Router)

  // Session Pagination
  private readonly sessionPage = inject(SessionPageStore)
  protected readonly isLoading = computed(() => this.sessionPage.isLoading())
  protected readonly pageInfo = computed(() => this.sessionPage.pageInfo())
  protected readonly sessions = computed(() => this.sessionPage.pageData())

  protected readonly statusFilter = signal<SessionStatusFilter>('all')
  protected readonly searchTerm = signal<string>('')

  protected readonly filteredSessions = computed(() => {
    const status = this.statusFilter()
    const rawQuery = this.searchTerm().trim().toLowerCase()
    const digitsQuery = rawQuery.replace(/\s+/g, '')

    return this.sessions().filter((s) => {
      const ended = sessionHasEnded(s)
      const live = sessionHasStarted(s) && !ended
      const waiting = !live && !ended

      if (status === 'live' && !live) return false
      if (status === 'waiting' && !waiting) return false
      if (status === 'ended' && !ended) return false

      if (rawQuery) {
        const nameMatch = s.name.toLowerCase().includes(rawQuery)
        const rawCode = (s.code ?? '').toLowerCase()
        const formattedCode = formatSessionCode(s.code).toLowerCase()
        const codeMatch = rawCode.includes(digitsQuery) || formattedCode.includes(rawQuery)
        if (!nameMatch && !codeMatch) return false
      }

      return true
    })
  })

  protected readonly hasActiveFilters = computed(() =>
    this.statusFilter() !== 'all' || this.searchTerm().trim().length > 0,
  )

  protected setStatusFilter(filter: SessionStatusFilter): void {
    this.statusFilter.set(filter)
  }

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.searchTerm.set(target?.value ?? '')
  }

  protected clearSearch(): void {
    this.searchTerm.set('')
  }

  protected resetFilters(): void {
    this.statusFilter.set('all')
    this.searchTerm.set('')
  }

  protected nextPage() {
    this.sessionPage.setPagination({ page: this.sessionPage.pageInfo().page + 1 })
  }

  protected previousPage() {
    this.sessionPage.setPagination({ page: this.sessionPage.pageInfo().page - 1 })
  }

  protected setPageSize(size: number) {
    this.sessionPage.setPagination({ pageSize: size })
  }

  protected onPaginationChanged(pagination: { page: number, pageSize: number }) {
    this.sessionPage.setPagination(pagination)
  }

  protected onCreateSession() {
    this.router.navigate([this.#createPath])
  }
}
