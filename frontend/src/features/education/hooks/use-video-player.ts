import { useCallback, useEffect, useRef, useState } from 'react'
import videojs from 'video.js'
import 'video.js/dist/video-js.css'
import '@videojs/themes/dist/sea/index.css'
import type { VideoPlayerState } from '../types'

interface UseVideoPlayerProps {
  src: string
  onProgress?: (progress: number) => void
  onComplete?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  autoplay?: boolean
  startTime?: number
}

export const useVideoPlayer = ({
  src,
  onProgress,
  onComplete,
  onTimeUpdate,
  autoplay = false,
  startTime = 0,
}: UseVideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const playerRef = useRef<any>(null)

  const [playerState, setPlayerState] = useState<VideoPlayerState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 1,
    isMuted: false,
    playbackRate: 1,
    isFullscreen: false,
  })

  const [isReady, setIsReady] = useState(false)

  // Initialize Video.js player
  useEffect(() => {
    if (!videoRef.current) return

    const player = videojs(videoRef.current, {
      controls: true,
      responsive: true,
      fluid: true,
      playbackRates: [0.5, 1, 1.25, 1.5, 2],
      plugins: {
        hotkeys: {
          volumeStep: 0.1,
          seekStep: 5,
          enableModifiersForNumbers: false,
        },
      },
      sources: [
        {
          src,
          type: 'video/mp4',
        },
      ],
    })

    playerRef.current = player

    // Player ready event
    player.ready(() => {
      setIsReady(true)
      if (startTime > 0) {
        player.currentTime(startTime)
      }
    })

    // Load metadata
    player.on('loadedmetadata', () => {
      setPlayerState((prev) => ({
        ...prev,
        duration: player.duration() || 0,
      }))
    })

    // Play/pause events
    player.on('play', () => {
      setPlayerState((prev) => ({ ...prev, isPlaying: true }))
    })

    player.on('pause', () => {
      setPlayerState((prev) => ({ ...prev, isPlaying: false }))
    })

    // Time update
    player.on('timeupdate', () => {
      const currentTime = player.currentTime() || 0
      const duration = player.duration() || 0

      setPlayerState((prev) => ({
        ...prev,
        currentTime,
        duration,
      }))

      // Calculate progress percentage
      if (duration > 0) {
        const progress = (currentTime / duration) * 100
        onProgress?.(progress)
      }

      onTimeUpdate?.(currentTime, duration)
    })

    // Video ended
    player.on('ended', () => {
      setPlayerState((prev) => ({ ...prev, isPlaying: false }))
      onComplete?.()
    })

    // Volume change
    player.on('volumechange', () => {
      setPlayerState((prev) => ({
        ...prev,
        volume: player.volume() || 0,
        isMuted: player.muted() || false,
      }))
    })

    // Rate change
    player.on('ratechange', () => {
      setPlayerState((prev) => ({
        ...prev,
        playbackRate: player.playbackRate() || 1,
      }))
    })

    // Fullscreen change
    player.on('fullscreenchange', () => {
      setPlayerState((prev) => ({
        ...prev,
        isFullscreen: player.isFullscreen() || false,
      }))
    })

    // Auto play if enabled
    if (autoplay) {
      player.ready(() => {
        player.play()
      })
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose()
        playerRef.current = null
      }
    }
  }, [src, autoplay, startTime])

  // Player control methods
  const play = useCallback(() => {
    playerRef.current?.play()
  }, [])

  const pause = useCallback(() => {
    playerRef.current?.pause()
  }, [])

  const togglePlay = useCallback(() => {
    if (playerState.isPlaying) {
      pause()
    } else {
      play()
    }
  }, [playerState.isPlaying, play, pause])

  const seek = useCallback((time: number) => {
    playerRef.current?.currentTime(time)
  }, [])

  const setVolume = useCallback((volume: number) => {
    playerRef.current?.volume(Math.max(0, Math.min(1, volume)))
  }, [])

  const toggleMute = useCallback(() => {
    playerRef.current?.muted(!playerState.isMuted)
  }, [playerState.isMuted])

  const setPlaybackRate = useCallback((rate: number) => {
    playerRef.current?.playbackRate(rate)
  }, [])

  const toggleFullscreen = useCallback(() => {
    if (playerState.isFullscreen) {
      playerRef.current?.exitFullscreen()
    } else {
      playerRef.current?.requestFullscreen()
    }
  }, [playerState.isFullscreen])

  const skipForward = useCallback(
    (seconds: number = 10) => {
      const newTime = Math.min(playerState.currentTime + seconds, playerState.duration)
      seek(newTime)
    },
    [playerState.currentTime, playerState.duration, seek]
  )

  const skipBackward = useCallback(
    (seconds: number = 10) => {
      const newTime = Math.max(playerState.currentTime - seconds, 0)
      seek(newTime)
    },
    [playerState.currentTime, seek]
  )

  return {
    videoRef,
    playerRef,
    playerState,
    isReady,
    controls: {
      play,
      pause,
      togglePlay,
      seek,
      setVolume,
      toggleMute,
      setPlaybackRate,
      toggleFullscreen,
      skipForward,
      skipBackward,
    },
  }
}
