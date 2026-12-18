import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'

import { Licence } from './licence'

describe('Licence', () => {
  let component: Licence
  let fixture: ComponentFixture<Licence>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Licence],
      providers: [provideRouter([])],
    }).compileComponents()

    fixture = TestBed.createComponent(Licence)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should display MIT License text with 2026 copyright', () => {
    const el = fixture.nativeElement as HTMLElement
    expect(el.textContent).toContain('Licence MIT')
    expect(el.textContent).toContain('Copyright © 2026 Munsch Jeremy')
    expect(el.textContent).toContain('Permission is hereby granted, free of charge')
    expect(el.querySelector('a[href="/"]')).toBeTruthy()
  })
})
