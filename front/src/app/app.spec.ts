import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { App } from './app'

describe('App', () => {
  let fixture: ComponentFixture<App>
  let component: App

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(App)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create the app', () => {
    expect(component).toBeTruthy()
  })

  it('should render p-toast outside of main so it does not reserve trailing flex space', () => {
    const main: HTMLElement | null = fixture.nativeElement.querySelector('main')
    const toastInMain = main?.querySelector('p-toast')
    const toastInRoot = fixture.nativeElement.querySelector('p-toast')

    expect(toastInMain).toBeNull()
    expect(toastInRoot).not.toBeNull()
  })

  it('should track window scroll direction and scroll window to top smoothly', () => {
    const scrollToSpy = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    Object.defineProperty(window, 'scrollY', { value: 160, configurable: true })

    window.dispatchEvent(new Event('scroll'))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('header.hide-header-on-scroll')).not.toBeNull()

    Object.defineProperty(window, 'scrollY', { value: 40, configurable: true })
    window.dispatchEvent(new Event('scroll'))
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('header.hide-header-on-scroll')).toBeNull()

    const scrollTopEl: HTMLElement | null = fixture.nativeElement.querySelector('quizz-scroll-top')
    expect(scrollTopEl).not.toBeNull()

    ;(component as unknown as { onScrollTopClick: () => void }).onScrollTopClick()
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })

    scrollToSpy.mockRestore()
  })
})
