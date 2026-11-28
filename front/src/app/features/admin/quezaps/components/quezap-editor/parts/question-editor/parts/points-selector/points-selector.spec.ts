import { ComponentFixture, TestBed } from '@angular/core/testing'

import { PointsSelector } from './points-selector'

describe('PointsSelector', () => {
  let component: PointsSelector
  let fixture: ComponentFixture<PointsSelector>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PointsSelector] })
      .compileComponents()

    fixture = TestBed.createComponent(PointsSelector)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should expose only 1000, 2000 and 3000 points options without 0', () => {
    const values = component['pointOptions'].map(opt => opt.value)
    expect(values).toEqual([1000, 2000, 3000])
    expect(values).not.toContain(0)
  })

  it('should update selected points when setQuickPoints is called', () => {
    component['setQuickPoints'](3000)
    expect(component['selectedPoints']()).toBe(3000)
  })
})
