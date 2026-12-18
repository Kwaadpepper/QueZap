import { ComponentFixture, TestBed } from '@angular/core/testing'

import { UiIcon, UiIconName, UiIconSize } from './ui-icon'

const ALL_ICON_NAMES: UiIconName[] = [
  'zap',
  'graduation-cap',
  'hand-wave',
  'clipboard-list',
  'gamepad',
  'rocket',
  'palette',
  'trophy',
  'timer',
  'hourglass',
  'pause-circle',
  'pencil-spark',
  'sparkles',
  'flame',
  'bar-chart',
  'users',
  'dice',
  'lock',
  'check-circle',
  'x-circle',
  'x-mark',
  'alert-triangle',
  'info-circle',
  'ban',
  'eye',
  'star',
  'fast-forward',
  'party',
  'drum',
  'handshake',
  'award',
  'layers',
]

describe('UiIcon', () => {
  let fixture: ComponentFixture<UiIcon>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [UiIcon] })
      .compileComponents()

    fixture = TestBed.createComponent(UiIcon)
  })

  it.each(ALL_ICON_NAMES)('should render inline accessible SVG for "%s"', async (name) => {
    fixture.componentRef.setInput('name', name)
    await fixture.whenStable()

    const svg: SVGElement | null = fixture.nativeElement.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    expect(svg?.getAttribute('focusable')).toBe('false')
    expect(svg?.children.length).toBeGreaterThan(0)
  })

  it.each<[UiIconSize, string]>([
    ['xs', 'size-3.5'],
    ['sm', 'size-4'],
    ['md', 'size-5'],
    ['lg', 'size-6'],
    ['xl', 'size-8'],
    ['2xl', 'size-10'],
    ['3xl', 'size-14'],
  ])('should apply size class "%s" -> "%s"', async (size, expectedClass) => {
    fixture.componentRef.setInput('name', 'zap')
    fixture.componentRef.setInput('size', size)
    await fixture.whenStable()

    const svg: SVGElement | null = fixture.nativeElement.querySelector('svg')
    expect(svg?.getAttribute('class')).toContain(expectedClass)
  })
})
