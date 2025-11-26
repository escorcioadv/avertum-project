/**
 * Extracts YouTube video ID from various URL formats
 * Supports:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 */
export const getYouTubeVideoId = (url: string): string | null => {
  if (!url) return null

  try {
    const urlObj = new URL(url)

    // Standard YouTube URL
    if (urlObj.hostname.includes('youtube.com')) {
      const videoId = urlObj.searchParams.get('v')
      if (videoId) return videoId

      // Embed URL format
      const pathMatch = urlObj.pathname.match(/\/embed\/([^/?]+)/)
      if (pathMatch) return pathMatch[1]
    }

    // Short URL format (youtu.be)
    if (urlObj.hostname === 'youtu.be') {
      const pathMatch = urlObj.pathname.match(/\/([^/?]+)/)
      if (pathMatch) return pathMatch[1]
    }
  } catch {
    // Fallback: try regex on the string
    const regexMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&/?]+)/)
    if (regexMatch) return regexMatch[1]
  }

  return null
}

/**
 * Gets YouTube thumbnail URL for a video ID
 * @param videoId - YouTube video ID
 * @param quality - Thumbnail quality: 'max' (1920x1080), 'high' (480x360), 'medium' (320x180), 'default' (120x90)
 */
export const getYouTubeThumbnail = (
  videoId: string,
  quality: 'max' | 'high' | 'medium' | 'default' = 'max'
): string => {
  const qualityMap = {
    max: 'maxresdefault',
    high: 'hqdefault',
    medium: 'mqdefault',
    default: 'default',
  }

  return `https://img.youtube.com/vi/${videoId}/${qualityMap[quality]}.jpg`
}

/**
 * Gets YouTube thumbnail URL from a video URL
 */
export const getYouTubeThumbnailFromUrl = (
  url: string,
  quality: 'max' | 'high' | 'medium' | 'default' = 'max'
): string | null => {
  const videoId = getYouTubeVideoId(url)
  if (!videoId) return null

  return getYouTubeThumbnail(videoId, quality)
}

/**
 * Creates YouTube embed URL with optional start time
 * @param videoId - YouTube video ID
 * @param startSeconds - Start time in seconds (optional)
 * @param autoplay - Enable autoplay (default: true for backward compatibility)
 */
export const getYouTubeEmbedUrl = (
  videoId: string,
  startSeconds?: number,
  autoplay: boolean = true
): string => {
  const baseUrl = `https://www.youtube.com/embed/${videoId}`
  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    rel: '0', // Don't show related videos from other channels
    modestbranding: '1', // Minimal YouTube branding
  })

  if (startSeconds && startSeconds > 0) {
    params.set('start', Math.floor(startSeconds).toString())
  }

  return `${baseUrl}?${params.toString()}`
}

/**
 * Validates if a URL is a valid YouTube URL
 */
export const isValidYouTubeUrl = (url: string): boolean => {
  return getYouTubeVideoId(url) !== null
}
