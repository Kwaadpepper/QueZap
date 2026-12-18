import {
  ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { Router } from '@angular/router'

import { Message } from '@openng/optimus-ui/message'

import {
  catchError, filter, finalize, of, switchMap, tap,
} from 'rxjs'

import { ExpiredError, NotFoundError } from '@quezap/core/errors'
import { isValidSessionCode, SessionCode, sessionHasStarted } from '@quezap/domain/models'
import { BrandLogo } from '@quezap/shared/components/brand-logo/brand-logo'
import { IconFacade } from '@quezap/shared/components/icon/icon-facade'
import { Spinner } from '@quezap/shared/components/spinner/spinner'

import { JoinForm } from '../../components/join-form/join-form'
import { ActiveSessionStore } from '../../stores'

@Component({
  selector: 'quizz-join',
  imports: [
    Message,
    JoinForm,
    Spinner,
    IconFacade,
    BrandLogo,
  ],
  templateUrl: './join.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Join {
  readonly #lobbyUrl = '/quizz/lobby'
  readonly #quizzUrl = '/quizz'
  readonly #expiredUrl = '/quizz/expired'
  private readonly router = inject(Router)
  private readonly sessionStore = inject(ActiveSessionStore)
  private readonly destroyToken = inject(DestroyRef)

  readonly failure = input<boolean>()
  readonly sessionCode = input<SessionCode | undefined>(undefined)
  readonly code = input<SessionCode | undefined>(undefined)

  protected readonly sessionNotFound = signal(false)
  protected readonly errorOccured = signal(false)
  protected readonly isLoading = signal(false)

  constructor() {
    effect(() => {
      const codeToJoin = this.sessionCode() || this.code()
      if (codeToJoin) {
        this.handleSessionCode(codeToJoin).pipe(
          takeUntilDestroyed(this.destroyToken),
          catchError(() => {
            this.isLoading.set(false)
            this.errorOccured.set(true)
            return []
          }),
        ).subscribe()
        return
      }

      if (this.sessionStore.restorationComplete()) {
        const restoredSession = this.sessionStore.session()
        const restoredNickname = this.sessionStore.nickname()?.value()
        if (
          restoredSession
          && restoredSession.endedAt == null
          && restoredSession.status !== 'ENDED'
          && restoredNickname
        ) {
          const targetUrl = (sessionHasStarted(restoredSession) || this.sessionStore.sessionHasStarted())
            ? this.#quizzUrl
            : this.#lobbyUrl
          this.router.navigate([targetUrl], { skipLocationChange: true })
        }
      }
    })
  }

  private handleSessionCode(code: SessionCode | undefined) {
    return of(code).pipe(
      tap(() => {
        this.sessionNotFound.set(false)
        this.errorOccured.set(false)
      }),
      filter((code): code is SessionCode => {
        if (code === undefined) {
          return false
        }
        const sessionCodeIsValid = isValidSessionCode(code)
        if (!sessionCodeIsValid) {
          this.sessionNotFound.set(true)
        }

        if (this.failure()) {
          this.errorOccured.set(true)
          return false
        }
        return sessionCodeIsValid
      }),
      switchMap(code => this.loadSession(code)),
    )
  }

  private loadSession(code: SessionCode) {
    this.isLoading.set(true)
    return this.sessionStore.joinSession(code).pipe(
      tap((result) => {
        this.isLoading.set(false)

        if (result instanceof NotFoundError) {
          this.sessionNotFound.set(true)
          return
        }

        if (result instanceof ExpiredError) {
          setTimeout(() => {
            this.router.navigate([this.#expiredUrl], { skipLocationChange: true })
          }, 0)
          return
        }

        setTimeout(() => {
          this.router.navigate([this.#lobbyUrl], { skipLocationChange: true })
        }, 0)
      }),
      catchError(() => {
        this.isLoading.set(false)
        this.errorOccured.set(true)
        return []
      }),
      finalize(() => this.isLoading.set(false)),
    )
  }
}
