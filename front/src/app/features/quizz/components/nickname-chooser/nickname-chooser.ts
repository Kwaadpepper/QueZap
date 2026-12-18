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
import {
  DEFAULT_PARTICIPANT_AVATAR_ID,
  normalizeParticipantAvatarId,
  PARTICIPANT_AVATAR_CATEGORIES,
  PARTICIPANT_AVATARS,
  ParticipantAvatarCategory,
  ParticipantAvatarId,
  resolveParticipantAvatar,
} from '@quezap/domain/models'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { ParticipantIcon } from '@quezap/shared/components/participant-icon/participant-icon'
import { UiIcon } from '@quezap/shared/components/ui-icon/ui-icon'
import { FieldError } from '@quezap/shared/directives/field-error'

import { ActiveSessionPersistence } from '../../services/active-session-persistence/active-session-persistence'
import { ActiveSessionStore } from '../../stores'

@Component({
  selector: 'quizz-nickname-chooser',
  imports: [
    Button, FieldError, FormField, InputText, CheckboxModule,
    IconFacade,
    ButtonIcon,
    ParticipantIcon,
    UiIcon,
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

  protected readonly avatarCategories = PARTICIPANT_AVATAR_CATEGORIES
  protected readonly selectedCategory = signal<'all' | ParticipantAvatarCategory>('all')
  protected readonly filteredAvatars = computed(() => {
    const category = this.selectedCategory()
    if (category === 'all') {
      return PARTICIPANT_AVATARS
    }
    return PARTICIPANT_AVATARS.filter(a => a.category === category)
  })

  protected readonly loading = signal(false)
  protected readonly isDebug = computed(() => this.config.debug())
  protected readonly selectedNickname = computed(() => this.sessionStore.nickname()?.value())
  protected readonly validatedAvatarId = computed<ParticipantAvatarId>(
    () => this.sessionStore.avatarId()
      ?? this.sessionPersistence.getParticipantAvatar()
      ?? normalizeParticipantAvatarId(this.sessionPersistence.retrieve()?.avatarId)
      ?? DEFAULT_PARTICIPANT_AVATAR_ID,
  )

  protected readonly sessionHasStarted = computed(() => this.sessionStore.sessionHasStarted())
  protected readonly nicknameValidated = signal(this.selectedNickname() !== undefined)
  protected readonly isEditing = signal(false)
  protected readonly conflictError = signal<string | null>(null)

  protected readonly chosenAvatarId = signal<ParticipantAvatarId>(
    this.sessionStore.avatarId()
    ?? this.sessionPersistence.getParticipantAvatar()
    ?? normalizeParticipantAvatarId(this.sessionPersistence.retrieve()?.avatarId)
    ?? DEFAULT_PARTICIPANT_AVATAR_ID,
  )

  protected readonly chosenAvatarLabel = computed(
    () => resolveParticipantAvatar(this.chosenAvatarId())?.label ?? 'Avatar',
  )

  private readonly nickname = signal({
    nicknameValue: this.sessionStore.nickname()?.value() ?? this.sessionPersistence.retrieve()?.nickname ?? '',
    rememberMe: this.sessionStore.nickname()?.remembered()
      ?? Boolean(this.sessionPersistence.retrieve()?.nickname || this.sessionPersistence.retrieve()?.avatarId),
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

  protected selectCategory(category: 'all' | ParticipantAvatarCategory): void {
    this.selectedCategory.set(category)
  }

  protected selectAvatar(avatarId: ParticipantAvatarId): void {
    this.chosenAvatarId.set(avatarId)
  }

  protected pickRandomAvatar(): void {
    const currentId = this.chosenAvatarId()
    const pool = this.filteredAvatars()
    const candidates = pool.filter(avatar => avatar.id !== currentId)
    const source = candidates.length > 0
      ? candidates
      : PARTICIPANT_AVATARS.filter(avatar => avatar.id !== currentId)
    if (source.length === 0) {
      return
    }
    const next = source[Math.floor(Math.random() * source.length)]
    if (!pool.some(avatar => avatar.id === next.id)) {
      this.selectedCategory.set('all')
    }
    this.chosenAvatarId.set(next.id)
  }

  protected startEditingNickname(): void {
    if (this.sessionHasStarted()) {
      return
    }
    const current = this.selectedNickname() ?? ''
    const remembered = this.sessionStore.nickname()?.remembered()
      ?? Boolean(this.sessionPersistence.retrieve()?.nickname || this.sessionPersistence.retrieve()?.avatarId)
    this.nickname.set({
      nicknameValue: current,
      rememberMe: remembered,
    })
    this.chosenAvatarId.set(this.validatedAvatarId())
    this.conflictError.set(null)
    this.isEditing.set(true)
  }

  protected cancelEditingNickname(): void {
    const current = this.selectedNickname() ?? ''
    this.nickname.update(prev => ({
      ...prev,
      nicknameValue: current,
    }))
    this.chosenAvatarId.set(this.validatedAvatarId())
    this.conflictError.set(null)
    this.isEditing.set(false)
  }

  protected readonly currentNicknameText = computed(() => {
    const fromForm = this.nickname().nicknameValue.trim()
    return fromForm || this.selectedNickname() || '?'
  })

  protected onChooseNickname(): void {
    if (this.nicknameForm().invalid()) {
      return
    }
    const editingExisting = this.isEditing() && this.selectedNickname() !== undefined
    const requestedValue = this.nicknameForm.nicknameValue().value().trim()
    const currentValue = this.selectedNickname()?.trim()
    const requestedAvatar = this.chosenAvatarId()
    const currentAvatar = this.sessionStore.avatarId()

    if (
      editingExisting
      && currentValue
      && requestedValue === currentValue
      && requestedAvatar === currentAvatar
    ) {
      const remember = this.nicknameForm.rememberMe().value()
      this.sessionPersistence.persistProfile(
        remember ? currentValue : undefined,
        remember ? requestedAvatar : undefined,
      )
      this.isEditing.set(false)
      return
    }

    this.loading.set(true)

    submit(this.nicknameForm, (form) => {
      const action$ = editingExisting
        ? this.sessionStore.renameNickname(
            form.nicknameValue().value(),
            form.rememberMe().value(),
            requestedAvatar,
          )
        : this.sessionStore.chooseNickname(
            form.nicknameValue().value(),
            form.rememberMe().value(),
            requestedAvatar,
          )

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
                ? (result.message || 'Impossible de modifier le profil maintenant.')
                : 'Tu dois rejoindre une session avant de choisir un pseudo.',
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
              summary: 'Profil modifié',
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
              ? 'Une erreur est survenue lors de la modification du profil. Réessaie.'
              : 'Une erreur est survenue lors de la prise de pseudo. Réessaie.',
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
