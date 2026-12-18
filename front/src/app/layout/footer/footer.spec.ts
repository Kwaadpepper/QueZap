import { signal } from '@angular/core'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { Config } from '@quezap/core/services/config/config'

import { Footer } from './footer'

describe('Footer', () => {
  let component: Footer
  let fixture: ComponentFixture<Footer>
  const appConfigSignal = signal({
    appName: 'QueZap',
    authorName: 'Author User',
    authorEmail: 'contact@example.com',
  })

  beforeEach(async () => {
    appConfigSignal.set({
      appName: 'QueZap',
      authorName: 'Author User',
      authorEmail: 'contact@example.com',
    })

    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [
        provideRouter([]),
        { provide: Config, useValue: { appConfig: { value: appConfigSignal } } },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(Footer)
    component = fixture.componentInstance
    fixture.detectChanges()
    await fixture.whenStable()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render links to join, about, and licence pages', () => {
    const root = fixture.nativeElement as HTMLElement
    expect(root.querySelector('a[href="/quizz/join"]')).toBeTruthy()
    expect(root.querySelector('a[href="/about"]')).toBeTruthy()
    expect(root.querySelector('a[href="/licence"]')).toBeTruthy()
  })

  it('should hide generic Author User placeholder and show real author name when configured', async () => {
    const root = fixture.nativeElement as HTMLElement
    const mailLink = root.querySelector('a[href^="mailto:"]')
    expect(mailLink?.textContent?.trim()).toBe('Contact')

    appConfigSignal.set({
      appName: 'QueZap',
      authorName: 'Munsch Jeremy',
      authorEmail: 'jeremy@example.com',
    })
    fixture.detectChanges()
    await fixture.whenStable()

    expect(mailLink?.textContent?.trim()).toBe('Contact (Munsch Jeremy)')
  })
})
