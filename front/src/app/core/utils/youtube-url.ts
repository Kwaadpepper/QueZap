export const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

const YOUTUBE_STANDARD_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
])

const YOUTUBE_SHORT_HOSTS = new Set([
  'youtu.be',
  'www.youtu.be',
])

const YOUTUBE_NOCOOKIE_HOSTS = new Set([
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

export function isValidYoutubeVideoId(id: string | null | undefined): id is string {
  return typeof id === 'string' && YOUTUBE_VIDEO_ID_PATTERN.test(id)
}

export function extractYoutubeVideoId(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') {
    return null
  }

  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return null
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  }
  catch {
    return null
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null
  }

  const hostname = parsed.hostname.toLowerCase()
  const segments = parsed.pathname.split('/').filter(Boolean)

  let candidate: string | null = null

  if (YOUTUBE_SHORT_HOSTS.has(hostname)) {
    candidate = segments.length === 1 ? segments[0] : null
  }
  else if (YOUTUBE_NOCOOKIE_HOSTS.has(hostname)) {
    if (segments.length === 2 && segments[0] === 'embed') {
      candidate = segments[1]
    }
  }
  else if (YOUTUBE_STANDARD_HOSTS.has(hostname)) {
    if (segments.length === 1 && segments[0] === 'watch') {
      candidate = parsed.searchParams.get('v')
    }
    else if (segments.length === 2 && (segments[0] === 'shorts' || segments[0] === 'embed')) {
      candidate = segments[1]
    }
  }

  return isValidYoutubeVideoId(candidate) ? candidate : null
}

export function isValidYoutubeUrl(rawUrl: string | null | undefined): boolean {
  return extractYoutubeVideoId(rawUrl) !== null
}

export function buildYoutubeNoCookieEmbedUrl(videoId: string): string {
  if (!isValidYoutubeVideoId(videoId)) {
    throw new Error(`Invalid YouTube video ID: ${videoId}`)
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}`
}
