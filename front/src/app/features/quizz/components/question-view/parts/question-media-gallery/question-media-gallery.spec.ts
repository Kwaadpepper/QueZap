import { ComponentFixture, TestBed } from '@angular/core/testing'

import { QuestionMediaGallery } from './question-media-gallery'

describe('QuestionMediaGallery', () => {
  let fixture: ComponentFixture<QuestionMediaGallery>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [QuestionMediaGallery] }).compileComponents()

    fixture = TestBed.createComponent(QuestionMediaGallery)
  })

  it('should render nothing when no image URL is provided', () => {
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelectorAll('img')).toHaveLength(0)
  })

  it('should render a single image inside a container-type: size wrapper', () => {
    fixture.componentRef.setInput('primaryUrl', '/quezap-public-images/img-1.webp')
    fixture.detectChanges()

    const imgs = fixture.nativeElement.querySelectorAll('img') as NodeListOf<HTMLImageElement>
    expect(imgs).toHaveLength(1)
    expect(imgs[0].getAttribute('src')).toBe('/quezap-public-images/img-1.webp')
    expect(imgs[0].classList.contains('object-contain')).toBe(true)

    const sizeContainer = fixture.nativeElement.querySelector('div[style*="container-type: size"]')
    expect(sizeContainer).toBeTruthy()
  })

  it('should render two images side-by-side in an adaptive flex layout', () => {
    fixture.componentRef.setInput('primaryUrl', '/quezap-public-images/img-1.webp')
    fixture.componentRef.setInput('secondaryUrl', '/quezap-public-images/img-2.webp')
    fixture.detectChanges()

    const imgs = fixture.nativeElement.querySelectorAll('img') as NodeListOf<HTMLImageElement>
    expect(imgs).toHaveLength(2)
    expect(imgs[0].getAttribute('src')).toBe('/quezap-public-images/img-1.webp')
    expect(imgs[1].getAttribute('src')).toBe('/quezap-public-images/img-2.webp')

    const flexItems = fixture.nativeElement.querySelectorAll('div.flex-1.min-w-0')
    expect(flexItems).toHaveLength(2)
  })

  it('should open fullscreen dark overlay on 1 tap and close on second tap or Escape', () => {
    fixture.componentRef.setInput('primaryUrl', '/quezap-public-images/img-1.webp')
    fixture.componentRef.setInput('secondaryUrl', '/quezap-public-images/img-2.webp')
    fixture.detectChanges()

    const triggerButtons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    expect(triggerButtons).toHaveLength(2)

    // 1st tap on second image opens overlay
    triggerButtons[1].click()
    fixture.detectChanges()

    const overlay = fixture.nativeElement.querySelector('div[role="dialog"]') as HTMLElement | null
    expect(overlay).toBeTruthy()
    expect(overlay?.classList.contains('fixed')).toBe(true)
    expect(overlay?.classList.contains('bg-slate-950/95')).toBe(true)
    const zoomedImg = overlay?.querySelector('img') as HTMLImageElement | null
    expect(zoomedImg?.getAttribute('src')).toBe('/quezap-public-images/img-2.webp')

    // 2nd tap on the zoomed image itself closes overlay immediately
    zoomedImg?.click()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('div[role="dialog"]')).toBeNull()

    // Reopen and close with Escape
    triggerButtons[0].click()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('div[role="dialog"]')).toBeTruthy()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('div[role="dialog"]')).toBeNull()
  })

  it('should disable zoom triggers when interactiveZoom is false', () => {
    fixture.componentRef.setInput('primaryUrl', '/quezap-public-images/img-1.webp')
    fixture.componentRef.setInput('interactiveZoom', false)
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelectorAll('button')).toHaveLength(0)
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement | null
    expect(img).toBeTruthy()
    img?.click()
    fixture.detectChanges()
    expect(fixture.nativeElement.querySelector('div[role="dialog"]')).toBeNull()
  })
})
