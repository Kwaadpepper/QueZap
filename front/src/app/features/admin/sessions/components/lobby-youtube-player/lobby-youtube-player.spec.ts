import { ComponentFixture, TestBed } from '@angular/core/testing'

import {
  LobbyYoutubePlayer,
  YoutubeNamespace,
  YoutubePlayerInstance,
  YoutubePlayerOptions,
} from './lobby-youtube-player'

interface YoutubeTestWindow extends Window {
  YT?: YoutubeNamespace
  onYouTubeIframeAPIReady?: () => void
}

describe('LobbyYoutubePlayer', () => {
  let fixture: ComponentFixture<LobbyYoutubePlayer>
  let mockPlayer: jest.Mocked<YoutubePlayerInstance>
  let capturedOptions: YoutubePlayerOptions | null
  let playerCtorSpy: jest.Mock

  const testWindow = window as YoutubeTestWindow

  beforeEach(async () => {
    jest.useFakeTimers()
    capturedOptions = null

    mockPlayer = {
      playVideo: jest.fn(),
      pauseVideo: jest.fn(),
      stopVideo: jest.fn(),
      mute: jest.fn(),
      unMute: jest.fn(),
      isMuted: jest.fn().mockReturnValue(false),
      setVolume: jest.fn(),
      getVolume: jest.fn().mockReturnValue(60),
      getPlayerState: jest.fn().mockReturnValue(-1),
      destroy: jest.fn(),
    }

    playerCtorSpy = jest.fn((_el: HTMLElement | string, options: YoutubePlayerOptions) => {
      capturedOptions = options
      return mockPlayer
    })

    delete testWindow.YT
    delete testWindow.onYouTubeIframeAPIReady
    document.getElementById('quezap-youtube-iframe-api')?.remove()

    await TestBed.configureTestingModule({ imports: [LobbyYoutubePlayer] }).compileComponents()

    fixture = TestBed.createComponent(LobbyYoutubePlayer)
  })

  afterEach(() => {
    fixture.destroy()
    jest.useRealTimers()
    delete testWindow.YT
    delete testWindow.onYouTubeIframeAPIReady
    document.getElementById('quezap-youtube-iframe-api')?.remove()
  })

  it('does NOT inject YouTube IFrame API script when videoId is null or invalid', async () => {
    fixture.componentRef.setInput('videoId', null)
    fixture.detectChanges()
    await Promise.resolve()

    expect(document.getElementById('quezap-youtube-iframe-api')).toBeNull()
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('')

    fixture.componentRef.setInput('videoId', 'invalid')
    fixture.detectChanges()
    await Promise.resolve()

    expect(document.getElementById('quezap-youtube-iframe-api')).toBeNull()
  })

  it('lazy-loads YouTube IFrame API and mounts nocookie looping player when videoId is valid', async () => {
    fixture.componentRef.setInput('videoId', 'dQw4w9WgXcQ')
    fixture.detectChanges()

    const script = document.getElementById('quezap-youtube-iframe-api') as HTMLScriptElement | null
    expect(script).not.toBeNull()
    expect(script?.src).toBe('https://www.youtube.com/iframe_api')

    // Simulate YouTube API script finishing load
    testWindow.YT = { Player: playerCtorSpy as unknown as YoutubeNamespace['Player'] }
    testWindow.onYouTubeIframeAPIReady?.()
    await Promise.resolve()
    fixture.detectChanges()

    expect(playerCtorSpy).toHaveBeenCalledTimes(1)
    expect(capturedOptions?.host).toBe('https://www.youtube-nocookie.com')
    expect(capturedOptions?.videoId).toBe('dQw4w9WgXcQ')
    expect(capturedOptions?.playerVars?.loop).toBe(1)
    expect(capturedOptions?.playerVars?.playlist).toBe('dQw4w9WgXcQ')
  })

  it('shows autoplay-blocked fallback button when playback does not start and resumes on click', async () => {
    testWindow.YT = { Player: playerCtorSpy as unknown as YoutubeNamespace['Player'] }

    fixture.componentRef.setInput('videoId', 'dQw4w9WgXcQ')
    fixture.detectChanges()
    await Promise.resolve()
    fixture.detectChanges()

    capturedOptions?.events?.onReady?.({ target: mockPlayer })
    fixture.detectChanges()

    // Player stays unstarted (-1) after autoplay check timeout
    jest.advanceTimersByTime(1300)
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    expect(el.textContent).toContain('Lancer la musique du lobby')

    const fallbackBtn = Array.from(el.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Lancer la musique du lobby'),
    )!
    fallbackBtn.click()
    fixture.detectChanges()

    expect(mockPlayer.unMute).toHaveBeenCalled()
    expect(mockPlayer.playVideo).toHaveBeenCalledTimes(2)
  })

  it('supports Play/Pause, Mute, and Volume controls once ready', async () => {
    testWindow.YT = { Player: playerCtorSpy as unknown as YoutubeNamespace['Player'] }

    fixture.componentRef.setInput('videoId', 'dQw4w9WgXcQ')
    fixture.detectChanges()
    await Promise.resolve()

    capturedOptions?.events?.onReady?.({ target: mockPlayer })
    capturedOptions?.events?.onStateChange?.({ data: 1, target: mockPlayer })
    fixture.detectChanges()

    const el = fixture.nativeElement as HTMLElement
    const pauseBtn = Array.from(el.querySelectorAll('button')).find(b =>
      b.textContent?.includes('Pause'),
    )!
    pauseBtn.click()
    fixture.detectChanges()
    expect(mockPlayer.pauseVideo).toHaveBeenCalledTimes(1)

    const muteBtn = el.querySelector<HTMLButtonElement>('button[aria-label*="son YouTube"]')!
    muteBtn.click()
    fixture.detectChanges()
    expect(mockPlayer.mute).toHaveBeenCalledTimes(1)

    const slider = el.querySelector<HTMLInputElement>('input[type="range"]')!
    slider.value = '40'
    slider.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    expect(mockPlayer.unMute).toHaveBeenCalledTimes(1)
    expect(mockPlayer.setVolume).toHaveBeenCalledWith(40)
  })

  it('calls stopVideo() and destroy() immediately on ngOnDestroy', async () => {
    testWindow.YT = { Player: playerCtorSpy as unknown as YoutubeNamespace['Player'] }

    fixture.componentRef.setInput('videoId', 'dQw4w9WgXcQ')
    fixture.detectChanges()
    await Promise.resolve()

    expect(playerCtorSpy).toHaveBeenCalledTimes(1)

    fixture.destroy()

    expect(mockPlayer.stopVideo).toHaveBeenCalledTimes(1)
    expect(mockPlayer.destroy).toHaveBeenCalledTimes(1)
  })
})
