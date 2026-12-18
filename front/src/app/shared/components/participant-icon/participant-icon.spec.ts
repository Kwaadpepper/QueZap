import { ComponentFixture, TestBed } from '@angular/core/testing'

import { ParticipantIcon } from './participant-icon'

describe('ParticipantIcon', () => {
  let component: ParticipantIcon
  let fixture: ComponentFixture<ParticipantIcon>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ParticipantIcon] })
      .compileComponents()

    fixture = TestBed.createComponent(ParticipantIcon)
    component = fixture.componentInstance
  })

  it('should render leaf svg when legacy color inputs are provided without avatarId', async () => {
    fixture.componentRef.setInput('leafColor', '#ffffff')
    fixture.componentRef.setInput('backgroundColor', '#22c55e')
    await fixture.whenStable()

    expect(component).toBeTruthy()
    expect(fixture.nativeElement.querySelector('svg#profil-logo')).not.toBeNull()
  })

  it('should render rounded avatar image when valid avatarId is provided', async () => {
    fixture.componentRef.setInput('avatarId', 'pirate-homme')
    fixture.componentRef.setInput('nickname', 'Lucas')
    await fixture.whenStable()

    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('src')).toBe('/images/avatars/pirate-homme.jpg')
    expect(img?.className).toContain('rounded-full')
  })

  it('should render initials badge fallback when avatarId is missing or unknown', async () => {
    fixture.componentRef.setInput('avatarId', 'unknown-avatar')
    fixture.componentRef.setInput('nickname', 'Lucas')
    await fixture.whenStable()

    expect(fixture.nativeElement.querySelector('img')).toBeNull()
    expect(fixture.nativeElement.textContent?.trim()).toBe('LU')
  })

  it('should render zap ui-icon when avatarId is missing and nickname is empty', async () => {
    fixture.componentRef.setInput('nickname', '   ')
    await fixture.whenStable()

    expect(fixture.nativeElement.querySelector('quizz-ui-icon')).not.toBeNull()
    expect(fixture.nativeElement.textContent?.trim()).toBe('')
  })
})
