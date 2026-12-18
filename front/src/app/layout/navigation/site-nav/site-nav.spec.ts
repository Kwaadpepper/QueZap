import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'

import { SiteNav } from './site-nav'

describe('SiteNav', () => {
  let component: SiteNav
  let fixture: ComponentFixture<SiteNav>
  let router: Router

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SiteNav],
      providers: [
        provideRouter([
          { path: 'admin', component: SiteNav },
          { path: 'about', component: SiteNav },
        ]),
      ],
    }).compileComponents()

    router = TestBed.inject(Router)
    fixture = TestBed.createComponent(SiteNav)
    component = fixture.componentInstance
    await fixture.whenStable()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should mark active link with aria-current="page" and neutralize default list padding', async () => {
    await router.navigateByUrl('/about')
    fixture.detectChanges()
    await fixture.whenStable()

    const root = fixture.nativeElement as HTMLElement
    const list = root.querySelector('ul')
    expect(list?.classList.contains('list-none')).toBe(true)
    expect(list?.classList.contains('pl-0')).toBe(true)

    const activeLink = root.querySelector('a[href="/about"]')
    const adminLink = root.querySelector('a[href="/admin"]')
    expect(activeLink?.getAttribute('aria-current')).toBe('page')
    expect(adminLink?.getAttribute('aria-current')).toBeNull()
  })
})
