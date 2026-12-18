import { ComponentFixture, TestBed } from '@angular/core/testing'

import { MessageService } from '@openng/optimus-ui/api'

import { SessionCard } from './session-card'

describe('SessionCard', () => {
  let component: SessionCard
  let fixture: ComponentFixture<SessionCard>
  const mockMessageService = { add: jest.fn() }

  beforeEach(async () => {
    jest.clearAllMocks()
    await TestBed.configureTestingModule({
      imports: [SessionCard],
      providers: [{ provide: MessageService, useValue: mockMessageService }],
    })
      .compileComponents()

    fixture = TestBed.createComponent(SessionCard)
    component = fixture.componentInstance
    fixture.componentRef.setInput('session', {
      id: '1',
      name: 'Test Session',
      code: '123456',
      status: 'LOBBY',
      startedAt: null,
      endedAt: null,
    })
    fixture.detectChanges()
  })

  it('should create, format session code, and not render dead-end edit button', () => {
    expect(component).toBeTruthy()
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.querySelector('[title="Modifier la session"]')).toBeNull()
    expect(compiled.textContent).toContain('123 456')
    expect(compiled.textContent).toContain('Projeter')
  })

  it('should show Bilan and Podium actions for ended sessions', () => {
    fixture.componentRef.setInput('session', {
      id: '2',
      name: 'Ended Session',
      code: '654321',
      status: 'ENDED',
      startedAt: new Date('2026-05-01T10:00:00Z'),
      endedAt: new Date('2026-05-01T10:20:00Z'),
    })
    fixture.detectChanges()
    const compiled = fixture.nativeElement as HTMLElement
    expect(compiled.textContent).toContain('Bilan')
    expect(compiled.textContent).toContain('Podium')
    expect(compiled.textContent).not.toContain('Projeter')
  })

  it('should copy formatted PIN code and show feedback', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    await component['copyCode']()
    fixture.detectChanges()

    expect(writeText).toHaveBeenCalledWith('123 456')
    expect(component['copied']()).toBe(true)
    expect(mockMessageService.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    )
    fixture.destroy()
  })

  it('should open projector route in new tab when onSessionPresent is called', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => null)
    component['onSessionPresent']()
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('/projector/1'), '_blank')
    openSpy.mockRestore()
  })
})
