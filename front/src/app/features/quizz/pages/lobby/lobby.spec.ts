import { ComponentFixture, TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'

import { patchState, signalState } from '@ngrx/signals'

import { Config, Environment } from '@quezap/core/services/config/config'

import { ActiveSessionStore } from '../../stores'

import { Lobby } from './lobby'

describe('Lobby', () => {
  let component: Lobby
  let fixture: ComponentFixture<Lobby>
  let sessionStore: InstanceType<typeof ActiveSessionStore>
  let router: Router

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Lobby],
      providers: [ActiveSessionStore],
    }).compileComponents()

    sessionStore = TestBed.inject(ActiveSessionStore)
    router = TestBed.inject(Router)

    fixture = TestBed.createComponent(Lobby)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should wait for nickname before navigating to /quizz when session is already running', () => {
    const navSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true)

    patchState(sessionStore, { _sessionIsRunning: true })
    fixture.detectChanges()

    expect(navSpy).not.toHaveBeenCalled()

    patchState(sessionStore, { _nickname: signalState({ value: 'Alice', remembered: false }) })
    fixture.detectChanges()

    expect(navSpy).toHaveBeenCalledWith('/quizz', { skipLocationChange: true })
  })

  it('should NOT navigate to /quizz on WaitingQuestion when session has not started yet', () => {
    const navSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true)

    patchState(sessionStore, {
      question: { type: 'WaitingQuestion' },
      _nickname: signalState({ value: 'Alice', remembered: false }),
    })
    fixture.detectChanges()

    expect(navSpy).not.toHaveBeenCalled()
  })

  it('should show QR Code button in header when session code is available and open/close fullscreen modal', () => {
    expect(fixture.nativeElement.querySelector('button[aria-label="Afficher le QR Code de la session"]')).toBeNull()

    patchState(sessionStore, {
      _session: {
        id: '018e3a2b-8888-7def-8123-000000000001' as never,
        code: '482915' as never,
        name: 'Session Lobby QR',
        startedAt: null,
        endedAt: null,
      },
    })
    fixture.detectChanges()

    const qrBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Afficher le QR Code de la session"]',
    ) as HTMLButtonElement | null
    expect(qrBtn).toBeTruthy()
    expect(qrBtn?.textContent).toContain('QR Code')

    const header = fixture.nativeElement.querySelector('header') as HTMLElement
    expect(header.textContent).toContain('Salon 482 915')

    qrBtn?.click()
    fixture.detectChanges()

    const modal = fixture.nativeElement.querySelector('div[role="dialog"][aria-modal="true"]') as HTMLElement | null
    expect(modal).toBeTruthy()
    expect(modal?.textContent).toContain('482 915')
    expect(modal?.querySelector('qrcode')).toBeTruthy()

    // Escape closes the modal
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('div[role="dialog"]')).toBeNull()
  })

  it('should hide debug play button unless both debug and useMockData are true', () => {
    const config = TestBed.inject(Config)
    jest.spyOn(config, 'debug').mockReturnValue(true)
    const baseConfig = config.appConfig.value()
    const scrollSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => void 0)

    jest.spyOn(config.appConfig, 'value').mockReturnValue({
      ...baseConfig,
      env: Environment.DEV,
      useMockData: false,
    })

    patchState(sessionStore, { _nickname: signalState({ value: 'Alice', remembered: false }) })
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('p-button[aria-label="Démarrer la session (debug)"]')).toBeNull()
    expect(scrollSpy).toHaveBeenCalledWith(0, 0)

    jest.spyOn(config.appConfig, 'value').mockReturnValue({
      ...baseConfig,
      env: Environment.DEV,
      useMockData: true,
    })
    const mockFixture = TestBed.createComponent(Lobby)
    mockFixture.detectChanges()

    expect(mockFixture.nativeElement.querySelector('p-button[aria-label="Démarrer la session (debug)"]')).toBeTruthy()
    scrollSpy.mockRestore()
  })
})
