import {
  buildYoutubeNoCookieEmbedUrl,
  extractYoutubeVideoId,
  isValidYoutubeUrl,
  isValidYoutubeVideoId,
} from './youtube-url'

describe('youtube-url utils', () => {
  const validId = 'dQw4w9WgXcQ'

  describe('extractYoutubeVideoId', () => {
    it('extracts ID from youtube.com/watch?v= URLs', () => {
      expect(extractYoutubeVideoId(`https://www.youtube.com/watch?v=${validId}`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://youtube.com/watch?v=${validId}&t=42s`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://m.youtube.com/watch?list=PL123&v=${validId}`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://music.youtube.com/watch?v=${validId}`)).toBe(validId)
    })

    it('extracts ID from youtu.be/ short URLs', () => {
      expect(extractYoutubeVideoId(`https://youtu.be/${validId}`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://youtu.be/${validId}?si=abc123`)).toBe(validId)
      expect(extractYoutubeVideoId(`http://www.youtu.be/${validId}`)).toBe(validId)
    })

    it('extracts ID from youtube.com/shorts/ URLs', () => {
      expect(extractYoutubeVideoId(`https://www.youtube.com/shorts/${validId}`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://youtube.com/shorts/${validId}?feature=share`)).toBe(validId)
    })

    it('extracts ID from youtube-nocookie.com/embed/ and youtube.com/embed/ URLs', () => {
      expect(extractYoutubeVideoId(`https://www.youtube-nocookie.com/embed/${validId}`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://youtube-nocookie.com/embed/${validId}?autoplay=1`)).toBe(validId)
      expect(extractYoutubeVideoId(`https://www.youtube.com/embed/${validId}`)).toBe(validId)
    })

    it('trims surrounding whitespace', () => {
      expect(extractYoutubeVideoId(`  https://youtu.be/${validId}  `)).toBe(validId)
    })

    it('supports underscores and hyphens in 11-char IDs', () => {
      const idWithSymbols = 'aB3_4-5cD6E'
      expect(extractYoutubeVideoId(`https://youtu.be/${idWithSymbols}`)).toBe(idWithSymbols)
    })

    it('rejects null, undefined, empty, and non-URL strings', () => {
      expect(extractYoutubeVideoId(null)).toBeNull()
      expect(extractYoutubeVideoId(undefined)).toBeNull()
      expect(extractYoutubeVideoId('')).toBeNull()
      expect(extractYoutubeVideoId('   ')).toBeNull()
      expect(extractYoutubeVideoId('not-a-url')).toBeNull()
      expect(extractYoutubeVideoId(validId)).toBeNull()
    })

    it('rejects non-YouTube domains and spoofed hostnames', () => {
      expect(extractYoutubeVideoId(`https://vimeo.com/${validId}`)).toBeNull()
      expect(extractYoutubeVideoId(`https://notyoutube.com/watch?v=${validId}`)).toBeNull()
      expect(extractYoutubeVideoId(`https://youtube.com.evil.com/watch?v=${validId}`)).toBeNull()
      expect(extractYoutubeVideoId(`javascript:alert('${validId}')`)).toBeNull()
    })

    it('rejects invalid ID lengths and unsupported paths', () => {
      expect(extractYoutubeVideoId('https://youtu.be/tooShort')).toBeNull()
      expect(extractYoutubeVideoId('https://youtu.be/wayTooLongVideoId123')).toBeNull()
      expect(extractYoutubeVideoId(`https://youtube.com/watch?v=${validId}!`)).toBeNull()
      expect(extractYoutubeVideoId(`https://www.youtube-nocookie.com/watch?v=${validId}`)).toBeNull()
      expect(extractYoutubeVideoId(`https://youtu.be/${validId}/extra`)).toBeNull()
      expect(extractYoutubeVideoId(`https://www.youtube.com/channel/${validId}`)).toBeNull()
    })
  })

  describe('isValidYoutubeVideoId & isValidYoutubeUrl & buildYoutubeNoCookieEmbedUrl', () => {
    it('validates 11-char video IDs', () => {
      expect(isValidYoutubeVideoId(validId)).toBe(true)
      expect(isValidYoutubeVideoId('short')).toBe(false)
      expect(isValidYoutubeVideoId(null)).toBe(false)
    })

    it('validates YouTube URLs', () => {
      expect(isValidYoutubeUrl(`https://youtu.be/${validId}`)).toBe(true)
      expect(isValidYoutubeUrl('https://example.com')).toBe(false)
    })

    it('builds youtube-nocookie embed URL', () => {
      expect(buildYoutubeNoCookieEmbedUrl(validId)).toBe(
        `https://www.youtube-nocookie.com/embed/${validId}`,
      )
      expect(() => buildYoutubeNoCookieEmbedUrl('invalid')).toThrow()
    })
  })
})
