import { ComponentFixture, TestBed } from '@angular/core/testing'

import { patchState, signalState } from '@ngrx/signals'

import { ActiveSessionStore } from '../../stores'

import { NicknameChooser } from './nickname-chooser'

describe('NicknameChooser', () => {
  let component: NicknameChooser
  let fixture: ComponentFixture<NicknameChooser>

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [NicknameChooser] })
      .compileComponents()

    fixture = TestBed.createComponent(NicknameChooser)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should be valid with a 2-character nickname', () => {
    component['nicknameForm'].nicknameValue().value.set('Jo')
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(true)
  })

  it('should be invalid with a 1-character nickname', () => {
    component['nicknameForm'].nicknameValue().value.set('J')
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(false)
  })

  it('should be valid with a 50-character nickname and invalid with 51 characters', () => {
    const valid50 = 'A'.repeat(50)
    component['nicknameForm'].nicknameValue().value.set(valid50)
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(true)

    const invalid51 = 'A'.repeat(51)
    component['nicknameForm'].nicknameValue().value.set(invalid51)
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(false)
  })

  it('should reject nicknames containing < or > characters', () => {
    component['nicknameForm'].nicknameValue().value.set('<script>')
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(false)

    component['nicknameForm'].nicknameValue().value.set('Alice>')
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(false)

    component['nicknameForm'].nicknameValue().value.set('Léa_01')
    fixture.detectChanges()
    expect(component['nicknameForm']().valid()).toBe(true)
  })

  it('should display conflict error message when conflictError signal is set', () => {
    component['conflictError'].set(
      'Ce pseudo est déjà utilisé dans ce salon. Choisis un autre prénom ou ajoute une initiale.',
    )
    fixture.detectChanges()

    const compiled = fixture.nativeElement as HTMLElement
    const errorEl = compiled.querySelector('#nickname-feedback')
    expect(errorEl).not.toBeNull()
    expect(errorEl?.textContent).toContain('Ce pseudo est déjà utilisé')
  })

  it('should reset conflictError when nickname value changes', () => {
    component['conflictError'].set('Erreur conflit')
    fixture.detectChanges()

    component['nicknameForm'].nicknameValue().value.set('Nouveau')
    fixture.detectChanges()

    expect(component['conflictError']()).toBeNull()
  })

  it('should allow editing nickname in lobby and hide edit button once session starts', () => {
    const store = TestBed.inject(ActiveSessionStore)
    patchState(store, {
      _nickname: signalState({ value: 'Alice', remembered: false }),
      _sessionIsRunning: false,
    })
    fixture.detectChanges()

    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('Modifier mon profil')

    component['startEditingNickname']()
    fixture.detectChanges()
    expect(component['isEditing']()).toBe(true)
    expect(compiled.textContent).toContain('Enregistrer le profil')
    expect(compiled.textContent).toContain('Annuler')

    component['cancelEditingNickname']()
    fixture.detectChanges()
    expect(component['isEditing']()).toBe(false)

    patchState(store, { _sessionIsRunning: true })
    fixture.detectChanges()
    expect(compiled.textContent).not.toContain('Modifier mon profil')
  })

  it('should filter avatars by category and allow selecting an avatar', () => {
    expect(component['filteredAvatars']().length).toBe(32)

    component['selectCategory']('pirates')
    fixture.detectChanges()
    expect(component['filteredAvatars']().length).toBe(2)

    component['selectCategory']('jardin')
    fixture.detectChanges()
    expect(component['filteredAvatars']().length).toBe(7)

    component['selectAvatar']('jardin-secateur')
    fixture.detectChanges()
    expect(component['chosenAvatarId']()).toBe('jardin-secateur')
    expect(component['chosenAvatarLabel']()).toBe('Sécateur')
  })
})
