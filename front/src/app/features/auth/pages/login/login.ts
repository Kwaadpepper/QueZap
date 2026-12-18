import {
  ChangeDetectionStrategy, Component, computed, DestroyRef, ErrorHandler, inject, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { form, FormField, submit, validateStandardSchema } from '@angular/forms/signals'
import { Router, RouterModule } from '@angular/router'

import { MessageService } from '@openng/optimus-ui/api'
import { Button, ButtonIcon } from '@openng/optimus-ui/button'
import { InputText } from '@openng/optimus-ui/inputtext'
import { Message } from '@openng/optimus-ui/message'

import { catchError, firstValueFrom, of, tap } from 'rxjs'
import * as zod from 'zod/v4'

import { HandledFrontError, UnauthorizedError, ValidationError } from '@quezap/core/errors'
import { Config } from '@quezap/core/services/config/config'
import { RegisterModal } from '@quezap/features/admin/account/components/register-modal/register-modal'
import { BrandLogo } from '@quezap/shared/components/brand-logo/brand-logo'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { FieldError } from '@quezap/shared/directives/field-error'
import { AuthenticatedUserStore } from '@quezap/shared/stores/authenticated-user'

@Component({
  selector: 'quizz-login',
  imports: [
    RouterModule,
    Button,
    InputText,
    Message,
    ButtonIcon,
    IconFacade,
    FormField,
    FieldError,
    RegisterModal,
    BrandLogo,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly config = inject(Config)
  private readonly authenticatedUserStore = inject(AuthenticatedUserStore)
  private readonly message = inject(MessageService)
  private readonly router = inject(Router)
  private readonly errorHandler = inject(ErrorHandler)
  private readonly destroyRef = inject(DestroyRef)

  private readonly redirectUrl = '/admin'

  readonly #mockedCredentials = {
    email: 'user@example.net',
    password: 'password',
  }

  private readonly loginInfo = signal({
    email: '',
    password: '',
  })

  protected readonly isDebug = computed(() => this.config.debug())
  protected readonly loginError = signal(false)
  protected readonly invalidCredentials = signal(false)
  protected readonly showPassword = signal(false)
  protected readonly registerModalVisible = signal(false)

  protected readonly loginForm = form(this.loginInfo, (path) => {
    validateStandardSchema(path, zod.object({
      email: zod.email('Email invalide'),
      password: zod.string().nonempty('Mot de passe requis'),
    }))
  })

  protected onLogin() {
    if (this.loginForm().invalid()) {
      this.loginForm().markAsTouched()
      return
    }

    this.loginError.set(false)
    this.invalidCredentials.set(false)

    submit(this.loginForm, form =>
      firstValueFrom(
        this.authenticatedUserStore.login(
          form.email().value(),
          form.password().value(),
        ).pipe(
          takeUntilDestroyed(this.destroyRef),
          tap(() => {
            this.invalidCredentials.set(false)
            this.resetCredentials()
            this.message.add({
              severity: 'success',
              summary: 'Connexion réussie',
              closable: false,
              life: 2000,
            })
            this.router.navigateByUrl(this.redirectUrl)
          }),
          catchError((err) => {
            if (err instanceof ValidationError) {
              this.invalidCredentials.set(true)
              return of(err.getErrorsForForm(form))
            }

            if (err instanceof UnauthorizedError) {
              this.invalidCredentials.set(true)
              return of(void 0)
            }

            this.resetPassword()
            this.loginError.set(true)

            this.errorHandler.handleError(
              HandledFrontError.from(err),
            )

            return of(void 0)
          }),
        ),
        { defaultValue: undefined },
      ),
    )
  }

  protected togglePasswordVisibility() {
    this.showPassword.update(visible => !visible)
  }

  protected onFillMockedCredentials() {
    this.loginInfo.set({ ...this.#mockedCredentials })
    this.loginForm().markAsDirty()
  }

  private resetPassword() {
    this.loginInfo.set({
      ...this.loginInfo(),
      password: '',
    })
    this.loginForm().markAsDirty()
  }

  private resetCredentials() {
    this.loginInfo.set({
      email: '',
      password: '',
    })
    this.loginForm().markAsDirty()
  }
}
