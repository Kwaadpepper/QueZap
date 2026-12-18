import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { Footer } from './footer'

describe('Footer', () => {
  let component: Footer
  let fixture: ComponentFixture<Footer>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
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
})
