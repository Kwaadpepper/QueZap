import { ComponentFixture, TestBed } from '@angular/core/testing'

import { PodiumBadge, PodiumBadgeSize, PodiumBadgeVariant } from './podium-badge'

const ALL_VARIANTS: PodiumBadgeVariant[] = [
  'crown',
  'gold',
  'silver',
  'bronze',
  'trophy-crest',
  'celebration',
  'look-board',
  'pause-stage',
]

describe('PodiumBadge', () => {
  let fixture: ComponentFixture<PodiumBadge>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PodiumBadge] })
      .compileComponents()

    fixture = TestBed.createComponent(PodiumBadge)
  })

  it.each(ALL_VARIANTS)('should render inline SVG for variant "%s"', async (variant) => {
    fixture.componentRef.setInput('variant', variant)
    await fixture.whenStable()

    const svg: SVGElement | null = fixture.nativeElement.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.getAttribute('focusable')).toBe('false')
    expect(svg?.querySelectorAll('linearGradient, radialGradient').length).toBeGreaterThan(0)
  })

  it('should generate unique gradient IDs across instances', async () => {
    const secondFixture = TestBed.createComponent(PodiumBadge)
    fixture.componentRef.setInput('variant', 'gold')
    secondFixture.componentRef.setInput('variant', 'gold')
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

  it.each<[PodiumBadgeSize, string]>([
    ['sm', 'size-10'],
    ['md', 'size-16'],
    ['lg', 'size-24'],
    ['xl', 'size-32'],
  ])('should apply size class "%s" -> "%s"', async (size, expectedClass) => {
    fixture.componentRef.setInput('variant', 'crown')
    fixture.componentRef.setInput('size', size)
    await fixture.whenStable()

    const svg: SVGElement | null = fixture.nativeElement.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain(expectedClass)
  })
})
