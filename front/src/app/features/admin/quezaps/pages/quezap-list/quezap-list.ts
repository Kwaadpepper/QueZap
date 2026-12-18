import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { Router } from '@angular/router'

import { ButtonModule } from '@openng/optimus-ui/button'
import { InputText } from '@openng/optimus-ui/inputtext'

import { QuezapWithTheme } from '@quezap/domain/models'
import { Paginator } from '@quezap/shared/components/paginator/paginator'
import { AuthenticatedUserStore } from '@quezap/shared/stores/authenticated-user'

import { QuezapCard } from '../../components/quezap-card/quezap-card'
import { QuezapPageStore } from '../../stores'

export type QuezapVisibilityFilter = 'all' | 'public' | 'private'

@Component({
  selector: 'quizz-quezap-list',
  imports: [Paginator, QuezapCard, ButtonModule, InputText],
  templateUrl: './quezap-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuezapList {
  readonly #createPath = '/admin/quezaps/create'
  private readonly router = inject(Router)
  private readonly authStore = inject(AuthenticatedUserStore)

  // Quezap Pagination
  private readonly quezapPage = inject(QuezapPageStore)
  protected readonly isLoading = computed(() => this.quezapPage.isLoading())
  protected readonly pageInfo = computed(() => this.quezapPage.pageInfo())
  protected readonly quezaps = computed(() => this.quezapPage.pageData())

  protected readonly searchTerm = signal<string>('')
  protected readonly visibilityFilter = signal<QuezapVisibilityFilter>('all')

  protected readonly filteredQuezaps = computed(() => {
    const filter = this.visibilityFilter()
    const items = this.quezaps()
    if (filter === 'public') {
      return items.filter(q => (q.isPublic ?? true) === true)
    }
    if (filter === 'private') {
      return items.filter(q => q.isPublic === false)
    }
    return items
  })

  protected readonly hasActiveFilters = computed(() =>
    this.searchTerm().trim().length > 0 || this.visibilityFilter() !== 'all',
  )

  protected isEditable(quezap: QuezapWithTheme): boolean {
    const currentUserId = this.authStore.currentUser()?.id
    if (!quezap.authorId || !currentUserId) {
      return true
    }
    return quezap.authorId === currentUserId
  }

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    const value = target?.value ?? ''
    this.searchTerm.set(value)
    this.quezapPage.setSearch(value)
  }

  protected clearSearch(): void {
    this.searchTerm.set('')
    this.quezapPage.setSearch('')
  }

  protected setVisibilityFilter(filter: QuezapVisibilityFilter): void {
    this.visibilityFilter.set(filter)
  }

  protected resetFilters(): void {
    this.searchTerm.set('')
    this.visibilityFilter.set('all')
    this.quezapPage.setSearch('')
  }

  protected nextPage() {
    this.quezapPage.setPagination({ page: this.quezapPage.pageInfo().page + 1 })
  }

  protected previousPage() {
    this.quezapPage.setPagination({ page: this.quezapPage.pageInfo().page - 1 })
  }

  protected setPageSize(size: number) {
    this.quezapPage.setPagination({ pageSize: size })
  }

  protected onPaginationChanged(pagination: { page: number, pageSize: number }) {
    this.quezapPage.setPagination(pagination)
  }

  protected onCreateQuezap() {
    this.router.navigate([this.#createPath])
  }
}
