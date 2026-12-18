import { signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { Config } from '@quezap/core/services/config/config'
import { LayoutSettings } from '@quezap/core/services/layout/layout-settings'

import { Debugbar } from './debugbar'

describe('Debugbar', () => {
  let component: Debugbar
  let fixture: ComponentFixture<Debugbar>
  const debugSignal = signal(false)
  const asWebsiteSignal = signal(true)

  beforeEach(async () => {
    debugSignal.set(false)
    asWebsiteSignal.set(true)

    await TestBed.configureTestingModule({
      imports: [Debugbar],
      providers: [
        provideRouter([]),
        { provide: Config, useValue: { debug: debugSignal } },
        { provide: LayoutSettings, useValue: { asWebsite: asWebsiteSignal } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(Debugbar)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should stay collapsed by default and toggle actions when clicked in debug mode', async () => {
    debugSignal.set(true)
    fixture.detectChanges()
    await fixture.whenStable()

    const root: HTMLElement = fixture.nativeElement
    const toggleBtn = root.querySelector('button') as HTMLButtonElement

    expect(toggleBtn).toBeTruthy()
    expect(root.querySelector('a[href="/template"]')).toBeNull()

    toggleBtn.click()
    fixture.detectChanges()
    await fixture.whenStable()

    expect(root.querySelector('a[href="/template"]')).toBeTruthy()
  })

  it('should hide debugbar when not in website mode', async () => {
    debugSignal.set(true)
    asWebsiteSignal.set(false)
    fixture.detectChanges()
    await fixture.whenStable()

    const root: HTMLElement = fixture.nativeElement
    expect(root.querySelector('button')).toBeNull()
  })
})
