import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'

import { ButtonModule } from '@openng/optimus-ui/button'
import { InputText } from '@openng/optimus-ui/inputtext'

import { Paginator } from '@quezap/shared/components/paginator/paginator'

import { ThemeCard } from '../../components/theme-card/theme-card'
import { ThemeEditor } from '../../components/theme-editor/theme-editor'
import { ThemesEventsBus } from '../../services'
import { ThemePageStore } from '../../stores'

@Component({
  selector: 'quizz-theme-list',
  imports: [
    ThemeCard,
    Paginator,
    ButtonModule,
    InputText,
    ThemeEditor,
  ],
  templateUrl: './theme-list.html',
  styleUrl: './theme-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeList {
  // Theme Pagination
  protected readonly themePage = inject(ThemePageStore)

  protected readonly isLoading = computed(() => this.themePage.isLoading())
  protected readonly pageInfo = computed(() => this.themePage.pageInfo())
  protected readonly themes = computed(() => this.themePage.pageData())

  protected readonly searchTerm = signal<string>('')
  protected readonly filteredThemes = computed(() => {
    const query = this.searchTerm().trim().toLowerCase()
    const items = this.themes()
    if (!query) {
      return items
    }
    return items.filter(t => t.name.toLowerCase().includes(query))
  })

  // Theme Editor

  private readonly themesEventBus = inject(ThemesEventsBus)
  protected isThemeEditorVisible = signal(false)

  constructor() {
    this.themesEventBus.themeChanged.pipe(
      takeUntilDestroyed(),
    ).subscribe(() => {
      console.log('Theme changed event received in ThemeList')
      this.themePage.reload()
    })
  }

  protected onSearchInput(event: Event): void {
    const target = event.target as HTMLInputElement | null
    this.searchTerm.set(target?.value ?? '')
  }

  protected clearSearch(): void {
    this.searchTerm.set('')
  }

  nextPage() {
    this.themePage.setPagination({ page: this.themePage.pageInfo().page + 1 })
  }

  previousPage() {
    this.themePage.setPagination({ page: this.themePage.pageInfo().page - 1 })
  }

  setPageSize(size: number) {
    this.themePage.setPagination({ pageSize: size })
  }

  onPaginationChanged(pagination: { page: number, pageSize: number }) {
    this.themePage.setPagination(pagination)
  }

  onCreateTheme() {
    this.isThemeEditorVisible.set(true)
  }
}
