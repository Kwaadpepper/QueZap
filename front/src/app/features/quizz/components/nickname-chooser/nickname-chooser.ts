import {
  ChangeDetectionStrategy, Component, computed, effect, ErrorHandler, inject, signal,
} from '@angular/core'
import {
  form, FormField, maxLength, minLength, pattern, required, submit,
} from '@angular/forms/signals'

import { MessageService } from '@openng/optimus-ui/api'
import { Button, ButtonIcon } from '@openng/optimus-ui/button'
import { CheckboxModule } from '@openng/optimus-ui/checkbox'
import { InputText } from '@openng/optimus-ui/inputtext'

import { catchError, exhaustMap, finalize, firstValueFrom, of } from 'rxjs'

import { ForbidenError, HandledFrontError, ValidationError } from '@quezap/core/errors'
import { Config } from '@quezap/core/services/config/config'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { FieldError } from '@quezap/shared/directives/field-error'

import { ActiveSessionPersistence } from '../../services/active-session-persistence/active-session-persistence'
import { ActiveSessionStore } from '../../stores'

@Component({
  selector: 'quizz-nickname-chooser',
  imports: [
    Button, FieldError, FormField, InputText, CheckboxModule,
    IconFacade,
    ButtonIcon,
  ],
  templateUrl: './nickname-chooser.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NicknameChooser {
  readonly #mockedPseudo = 'Alice'
  private readonly errorHandler = inject(ErrorHandler)
  private readonly config = inject(Config)
  private readonly message = inject(MessageService)
  private readonly sessionStore = inject(ActiveSessionStore)
  private readonly sessionPersistence = inject(ActiveSessionPersistence)

  protected readonly loading = signal(false)
  protected readonly isDebug = computed(() => this.config.debug())
  protected readonly selectedNickname = computed(() => this.sessionStore.nickname()?.value())
  protected readonly sessionHasStarted = computed(() => this.sessionStore.sessionHasStarted())
  protected readonly nicknameValidated = signal(this.selectedNickname() !== undefined)
  protected readonly isEditing = signal(false)
  protected readonly conflictError = signal<string | null>(null)

  private readonly nickname = signal({
    nicknameValue: this.sessionStore.nickname()?.value() ?? this.sessionPersistence.retrieve()?.nickname ?? '',
    rememberMe: this.sessionStore.nickname()?.remembered() ?? Boolean(this.sessionPersistence.retrieve()?.nickname),
  })

  protected nicknameForm = form(this.nickname, (path) => {
    required(path.nicknameValue, { message: 'Le pseudo est requis' })
    minLength(path.nicknameValue, 2, { message: 'Le pseudo doit faire au moins 2 caractères' })
    maxLength(path.nicknameValue, 50, { message: 'Le pseudo ne peut pas dépasser 50 caractères' })
    pattern(path.nicknameValue, /^[^<>]*$/, { message: 'Les caractères < et > ne sont pas autorisés dans le pseudo' })
  })

  constructor() {
    effect(() => {
      this.nickname()
      this.conflictError.set(null)
    })

    effect(() => {
      const validated = this.selectedNickname() !== undefined
      this.nicknameValidated.set(validated)
      if (!validated || this.sessionHasStarted()) {
        this.isEditing.set(false)
      }
    })
  }

  protected startEditingNickname(): void {
    if (this.sessionHasStarted()) {
      return
    }
    const current = this.selectedNickname() ?? ''
    const remembered = this.sessionStore.nickname()?.remembered()
      ?? Boolean(this.sessionPersistence.retrieve()?.nickname)
    this.nickname.set({
      nicknameValue: current,
      rememberMe: remembered,
    })
    this.conflictError.set(null)
    this.isEditing.set(true)
  }

  protected cancelEditingNickname(): void {
    const current = this.selectedNickname() ?? ''
    this.nickname.update(prev => ({
      ...prev,
      nicknameValue: current,
    }))
    this.conflictError.set(null)
    this.isEditing.set(false)
  }

  protected readonly currentNicknameText = computed(() => {
    const fromForm = this.nickname().nicknameValue.trim()
    return fromForm || this.selectedNickname() || '?'
  })

  protected readonly avatarInitial = computed(() => {
    const name = this.currentNicknameText()
    if (name === '?') return '⚡'
    return name.slice(0, 2).toUpperCase()
  })

  protected readonly avatarGradientClass = computed(() => {
    const name = this.currentNicknameText()
    const gradients = [
      'from-rose-500 to-red-600 shadow-red-500/30',
      'from-blue-500 to-indigo-600 shadow-indigo-500/30',
      'from-amber-400 to-orange-500 shadow-amber-500/30',
      'from-emerald-400 to-green-600 shadow-emerald-500/30',
      'from-purple-500 to-indigo-600 shadow-purple-500/30',
      'from-pink-500 to-rose-600 shadow-pink-500/30',
      'from-cyan-400 to-blue-600 shadow-cyan-500/30',
    ]
    let hash = 0
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash)
    }
    const index = Math.abs(hash) % gradients.length
    return gradients[index]
  })

  protected onChooseNickname(): void {
    if (this.nicknameForm().invalid()) {
      return
    }
    const editingExisting = this.isEditing() && this.selectedNickname() !== undefined
    const requestedValue = this.nicknameForm.nicknameValue().value().trim()
    const currentValue = this.selectedNickname()?.trim()

    if (editingExisting && currentValue && requestedValue === currentValue) {
      const remember = this.nicknameForm.rememberMe().value()
      this.sessionPersistence.persistNickname(remember ? currentValue : undefined)
      this.isEditing.set(false)
      return
    }

    this.loading.set(true)

    submit(this.nicknameForm, (form) => {
      const action$ = editingExisting
        ? this.sessionStore.renameNickname(form.nicknameValue().value(), form.rememberMe().value())
        : this.sessionStore.chooseNickname(form.nicknameValue().value(), form.rememberMe().value())

      return firstValueFrom(action$.pipe(
        exhaustMap((result) => {
          if (result instanceof ValidationError) {
            const errs = result.getErrors().get('nicknameValue') || result.getErrors().get('nickname')
            const msg = (errs && errs.length > 0)
              ? errs[0].message
              : 'Ce pseudo est déjà utilisé dans ce salon. Choisis un autre prénom ou ajoute une initiale.'
            this.conflictError.set(msg)
            return of(result.getErrorsForForm(this.nicknameForm))
          }
          if (result instanceof ForbidenError) {
            this.errorHandler.handleError(
              HandledFrontError.from(result),
            )

            this.message.add({
              severity: 'error',
              summary: 'Erreur',
              detail: editingExisting
                ? (result.message || 'Impossible de modifier le pseudo maintenant.')
                : 'Vous devrez rejoindre une session avant de choisir un pseudo.',
              life: 5000,
            })
            if (editingExisting) {
              this.isEditing.set(false)
            }
            return of(void 0)
          }

          this.nicknameValidated.set(true)
          this.isEditing.set(false)
          if (editingExisting) {
            this.message.add({
              severity: 'success',
              summary: 'Pseudo modifié',
              detail: `Tu apparaîtras désormais sous le nom « ${requestedValue} ».`,
              life: 3000,
            })
          }

          return of(void 0)
        }),
        catchError((err) => {
          this.message.add({
            severity: 'error',
            summary: 'Erreur',
            detail: editingExisting
              ? 'Une erreur est survenue lors du changement de pseudo. Veuillez réessayer.'
              : 'Une erreur est survenue lors de la prise de pseudo. Veuillez réessayer.',
            life: 5000,
          })

          this.errorHandler.handleError(
            HandledFrontError.from(err),
          )

          return of(void 0)
        }),
        finalize(() => this.loading.set(false)),
      ))
    })
  }

  protected onFillMockedValue() {
    this.nickname.update(() => ({
      ...this.nickname(),
      nicknameValue: this.#mockedPseudo,
    }))
  }
}
