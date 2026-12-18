import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { NotFound } from './not-found'

describe('NotFound', () => {
  let component: NotFound
  let fixture: ComponentFixture<NotFound>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(NotFound)
    component = fixture.componentInstance
    fixture.detectChanges()
    await fixture.whenStable()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should display QueZap 404 copy and both navigation CTAs', () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.textContent).toContain('404 — Page introuvable')
    expect(el.textContent).not.toContain('Plante introuvable')
    expect(el.querySelector('a[href="/"]')).toBeTruthy()
    expect(el.querySelector('a[href="/quizz/join"]')).toBeTruthy()
  })
})
