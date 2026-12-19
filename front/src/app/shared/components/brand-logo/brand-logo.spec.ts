import { ComponentFixture, TestBed } from '@angular/core/testing'

import { BrandLogo, BrandLogoSize } from './brand-logo'

describe('BrandLogo', () => {
  let fixture: ComponentFixture<BrandLogo>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BrandLogo] })
      .compileComponents()

    fixture = TestBed.createComponent(BrandLogo)
  })

  it('should render horizontal lockup with botanical mark and QUEZAP wordmark by default', async () => {
    await fixture.whenStable()

    const svgs = fixture.nativeElement.querySelectorAll('svg')
    expect(svgs.length).toBe(2)
    expect(fixture.nativeElement.textContent?.trim()).toBe('QUEZAP')
  })

  it('should hide wordmark when variant is "mark"', async () => {
    fixture.componentRef.setInput('variant', 'mark')
    await fixture.whenStable()

    const svgs = fixture.nativeElement.querySelectorAll('svg')
    expect(svgs.length).toBe(1)
    expect(fixture.nativeElement.textContent?.trim()).toBe('')
  })

  it('should stack vertically when variant is "hero"', async () => {
    fixture.componentRef.setInput('variant', 'hero')
    await fixture.whenStable()

    const wrapper: HTMLSpanElement | null = fixture.nativeElement.querySelector('span')
    expect(wrapper?.className).toContain('flex-col')
    expect(fixture.nativeElement.querySelectorAll('svg').length).toBe(2)
    expect(fixture.nativeElement.textContent?.trim()).toBe('QUEZAP')
  })

  it('should brighten golden-amber wordmark gradient when inverted for dark projector headers', async () => {
    fixture.componentRef.setInput('inverted', true)
    await fixture.whenStable()

    const html: string = fixture.nativeElement.innerHTML
    expect(html).toContain('#FDE68A')
    expect(html).toContain('drop-shadow-sm')
  })

  it('should generate unique gradient IDs across instances', async () => {
    const secondFixture = TestBed.createComponent(BrandLogo)
    await Promise.all([fixture.whenStable(), secondFixture.whenStable()])

    const firstIds = Array.from(
      fixture.nativeElement.querySelectorAll('defs [id]') as NodeListOf<Element>,
    ).map(el => el.id)
    const secondIds = Array.from(
      secondFixture.nativeElement.querySelectorAll('defs [id]') as NodeListOf<Element>,
    ).map(el => el.id)

    expect(firstIds.length).toBeGreaterThan(0)
    expect(firstIds.some(id => secondIds.includes(id))).toBe(false)
    secondFixture.destroy()
  })

  it.each<[BrandLogoSize, string]>([
    ['sm', 'size-7'],
    ['md', 'size-9'],
    ['lg', 'size-12'],
    ['xl', 'size-20'],
  ])('should apply mark size class for "%s"', async (size, expectedClass) => {
    fixture.componentRef.setInput('size', size)
    await fixture.whenStable()

    const svg: SVGElement | null = fixture.nativeElement.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain(expectedClass)
  })
})
