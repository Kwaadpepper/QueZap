import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { About } from './about'

describe('About', () => {
  let component: About
  let fixture: ComponentFixture<About>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [About],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(About)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should display native QueZap product guide sections and CTAs', () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.textContent).toContain('Comment fonctionne QueZap ?')
    expect(el.textContent).toContain('Parcours Enseignant')
    expect(el.textContent).toContain('Parcours Élève (sans compte)')
    expect(el.textContent).toContain('Confidentialité & RGPD')
    expect(el.querySelector('a[href="/quizz/join"]')).toBeTruthy()
    expect(el.querySelector('a[href="/admin"]')).toBeTruthy()
  })
})
