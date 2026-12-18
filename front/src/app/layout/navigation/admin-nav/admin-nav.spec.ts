import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'

import { AdminNav } from './admin-nav'

describe('AdminNav', () => {
  let component: AdminNav
  let fixture: ComponentFixture<AdminNav>
  let router: Router

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminNav],
      providers: [
        provideRouter([
          { path: '', component: AdminNav },
          { path: 'admin/dashboard', component: AdminNav },
          { path: 'admin/sessions', component: AdminNav },
          { path: 'admin/quezaps', component: AdminNav },
          { path: 'admin/themes', component: AdminNav },
        ]),
      ],
    }).compileComponents()

    router = TestBed.inject(Router)
    fixture = TestBed.createComponent(AdminNav)
    component = fixture.componentInstance
    await fixture.whenStable()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should mark active link with aria-current="page" and neutralize default list padding', async () => {
    await router.navigateByUrl('/admin/themes')
    fixture.detectChanges()
    await fixture.whenStable()

    const root = fixture.nativeElement as HTMLElement
    const list = root.querySelector('ul')
    expect(list?.classList.contains('list-none')).toBe(true)
    expect(list?.classList.contains('pl-0')).toBe(true)

    const activeLink = root.querySelector('a[href="/admin/themes"]')
    const homeLink = root.querySelector('a[href="/"]')
    expect(activeLink?.getAttribute('aria-current')).toBe('page')
    expect(homeLink?.getAttribute('aria-current')).toBeNull()
  })
})
