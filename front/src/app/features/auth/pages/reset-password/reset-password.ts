import { Location } from '@angular/common'
import {
  Component, computed, DestroyRef, ErrorHandler, inject, OnInit, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'

import { MessageModule } from '@openng/optimus-ui/message'
import { ProgressSpinner } from '@openng/optimus-ui/progressspinner'

import {
  catchError, finalize, firstValueFrom, of, retry, tap,
} from 'rxjs'
import * as zod from 'zod/v4'

import { ForbidenError, HandledFrontError } from '@quezap/core/errors'
import { isSuccess } from '@quezap/core/types'

import { ResetPasswordForm } from '../../components/reset-password-form/reset-password-form'
import { AUTHENTICATION_SERVICE } from '../../services'

@Component({
  selector: 'quizz-reset-password',
  imports: [
    RouterLink,
    ResetPasswordForm,
    MessageModule,
    ProgressSpinner,
  ],
  templateUrl: './reset-password.html',
})
export class ResetPassword implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly location = inject(Location)
  private readonly destroyRef = inject(DestroyRef)
  private readonly authenticationService = inject(AUTHENTICATION_SERVICE)
  private readonly errorHandler = inject(ErrorHandler)

  private readonly validTokenSchema = zod.string().trim().min(1)
  protected readonly resetToken = signal('')

  protected readonly verifyingToken = signal(true)
  protected readonly anErrorOccured = signal(false)
  private readonly tokenIsInvalid = signal(false)

  protected readonly displayForm = computed(() =>
    !this.anErrorOccured() && !this.tokenIsInvalid(),
  )

  ngOnInit() {
    const queryResetToken = this.route.snapshot.queryParamMap.get('token')?.trim() ?? ''
    this.location.replaceState(this.location.path(false).split('?')[0])
    const resetToken = this.validTokenSchema.safeParse(queryResetToken).success ? queryResetToken : null

    if (resetToken === null) {
      this.tokenIsInvalid.set(true)
      this.verifyingToken.set(false)
      return
    }

    this.verifyToken(resetToken)
  }

  private verifyToken(token: string) {
    firstValueFrom(
      this.authenticationService.verifyResetToken(token).pipe(
        retry(1),
        takeUntilDestroyed(this.destroyRef),
        tap((result) => {
          if (isSuccess(result)) {
            this.resetToken.set(token)
            return
          }

          const isForbiddenError = result.error instanceof ForbidenError
          this.tokenIsInvalid.set(isForbiddenError)
          this.anErrorOccured.set(!isForbiddenError)
        }),
        catchError((err) => {
          this.anErrorOccured.set(true)
          this.errorHandler.handleError(
            HandledFrontError.from(err),
          )

          return of(void 0)
        }),
        finalize(() => {
          this.verifyingToken.set(false)
        }),
      ),
    )
  }
}
