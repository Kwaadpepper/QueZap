import { Component, computed, DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { form, FormField, submit, validateStandardSchema } from '@angular/forms/signals'
import { Router, RouterLink } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'
import { Button } from '@openng/optimus-ui/button'
import { InputText } from '@openng/optimus-ui/inputtext'
import { Select } from '@openng/optimus-ui/select'

import { firstValueFrom } from 'rxjs'
import * as zod from 'zod/v4'

import { Pagination } from '@quezap/core/types'
import { extractYoutubeVideoId } from '@quezap/core/utils/youtube-url'
import { QuezapWithTheme } from '@quezap/domain/models'
import { FieldError } from '@quezap/shared/directives/field-error'

import { QUEZAP_SERVICE } from '../../../quezaps/services/quezap'
import { AudioStudioPanel } from '../../components/audio-studio-panel/audio-studio-panel'
import { AudioPreset } from '../../services/quiz-audio-engine/quiz-audio-engine'
import { SESSION_SERVICE, SessionProgressionMode } from '../../services/session'
import { SessionPageStore } from '../../stores'

@Component({
  selector: 'quizz-session-create',
  standalone: true,
  imports: [
    Button,
    InputText,
    Select,
    FormsModule,
    FormField,
    FieldError,
    RouterLink,
    AudioStudioPanel,
  ],
  templateUrl: './session-create.html',
})
export class SessionCreate {
  private readonly sessionService = inject(SESSION_SERVICE)
  private readonly quezapService = inject(QUEZAP_SERVICE)
  private readonly sessionPage = inject(SessionPageStore, { optional: true })
  private readonly router = inject(Router)
  private readonly messageService = inject(MessageService)
  private readonly destroyRef = inject(DestroyRef)

  readonly quezaps = signal<QuezapWithTheme[]>([])
  readonly quezapsLoaded = signal(false)

  readonly quezapOptions = computed(() => {
    return this.quezaps().map(q => ({
      id: q.id,
      title: `${q.title} (${q.totalQuestions ?? 0} question${(q.totalQuestions ?? 0) > 1 ? 's' : ''})`,
      disabled: (q.totalQuestions ?? 0) === 0,
    }))
  })

  readonly model = signal({ name: '', quezapId: '' })
  readonly progressionMode = signal<SessionProgressionMode>('MANUAL')
  readonly explanationDurationSeconds = signal<number>(15)
  readonly audioPreset = signal<AudioPreset>('TV_QUIZ')
  readonly lobbyYoutubeUrl = signal<string>('')

  readonly lobbyYoutubeVideoId = computed(() =>
    extractYoutubeVideoId(this.lobbyYoutubeUrl()),
  )

  readonly isLobbyYoutubeUrlInvalid = computed(() =>
    this.lobbyYoutubeUrl().trim().length > 0 && this.lobbyYoutubeVideoId() === null,
  )

  readonly progressionModeOptions: { label: string, value: SessionProgressionMode }[] = [
    { label: 'Manuel', value: 'MANUAL' },
    { label: 'Automatique', value: 'AUTOMATIC' },
  ]

  readonly explanationDurationOptions: { label: string, value: number }[] = [
    { label: '5 secondes', value: 5 },
    { label: '10 secondes', value: 10 },
    { label: '15 secondes', value: 15 },
    { label: '20 secondes', value: 20 },
    { label: '30 secondes', value: 30 },
  ]

  readonly sessionForm = form(this.model, (path) => {
    validateStandardSchema(path, zod.object({
      name: zod.string().min(1, 'Le nom est requis'),
      quezapId: zod.string().min(1, 'Le quiz est requis'),
    }))
  })

  constructor() {
    this.quezapService
      .getQuezapPage({ page: 1, pageSize: 50 } as Pagination)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (res) => {
          this.quezapsLoaded.set(true)
          if (res.kind === 'success') {
            this.quezaps.set(res.result.data)
          }
        },
        error: () => {
          this.quezapsLoaded.set(true)
        },
      })
  }

  private buildSuggestedSessionName(title: string): string {
    const now = new Date()
    const day = String(now.getDate()).padStart(2, '0')
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const hours = String(now.getHours()).padStart(2, '0')
    const minutes = String(now.getMinutes()).padStart(2, '0')
    return `${title} - ${day}/${month} ${hours}:${minutes}`
  }

  updateQuezapId(quezapId: string) {
    const selectedQuiz = this.quezaps().find(q => q.id === quezapId)
    this.model.update(m => ({
      ...m,
      quezapId,
      name: !m.name.trim() && selectedQuiz
        ? this.buildSuggestedSessionName(selectedQuiz.title)
        : m.name,
    }))
    this.sessionForm.quezapId().markAsTouched()
    this.sessionForm.quezapId().markAsDirty()
  }

  updateProgressionMode(mode: SessionProgressionMode) {
    this.progressionMode.set(mode)
  }

  updateExplanationDuration(seconds: number) {
    this.explanationDurationSeconds.set(seconds)
  }

  updateAudioPreset(preset: AudioPreset) {
    this.audioPreset.set(preset)
  }

  updateLobbyYoutubeUrl(url: string) {
    this.lobbyYoutubeUrl.set(url)
  }

  onSave(presentAfterCreate = false): Promise<boolean> {
    if (!this.sessionForm().valid() || this.isLobbyYoutubeUrlInvalid()) {
      this.sessionForm().markAsTouched()
      this.sessionForm.name().markAsDirty()
      this.sessionForm.quezapId().markAsDirty()
      return Promise.resolve(false)
    }

    const trimmedLobbyYoutubeUrl = this.lobbyYoutubeUrl().trim()

    return submit(this.sessionForm, async (f) => {
      try {
        const res = await firstValueFrom(
          this.sessionService
            .createSession(f.quezapId().value(), f.name().value(), {
              progressionMode: this.progressionMode(),
              explanationDurationSeconds: this.explanationDurationSeconds(),
              audioPreset: this.audioPreset(),
              ...(trimmedLobbyYoutubeUrl ? { lobbyYoutubeUrl: trimmedLobbyYoutubeUrl } : {}),
            })
            .pipe(takeUntilDestroyed(this.destroyRef)),
          { defaultValue: undefined },
        )

        if (!res) {
          return
        }

        if (res.kind === 'success') {
          this.sessionPage?.reload()
          this.messageService.add({
            severity: 'success',
            summary: 'Succès',
            detail: `Session créée (Code PIN : ${res.result.code ?? ''})`,
          })

          if (presentAfterCreate && res.result.id) {
            await this.router.navigate(['/admin/sessions', res.result.id, 'present'])
          }
          else {
            await this.router.navigate(['/admin/sessions'])
          }
        }
        else {
          this.messageService.add({
            severity: 'error',
            summary: 'Erreur',
            detail: res.error.message || 'Création échouée',
          })
        }
      }
      catch {
        this.messageService.add({
          severity: 'error',
          summary: 'Erreur',
          detail: 'Création échouée',
        })
      }
    })
  }
}
