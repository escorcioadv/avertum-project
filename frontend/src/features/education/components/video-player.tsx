import {
  BackwardIcon,
  ForwardIcon,
  PauseIcon,
  PlayIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
} from '@heroicons/react/24/solid'
import { motion } from 'framer-motion'
import type React from 'react'
import { useVideoPlayer } from '../hooks/use-video-player'

interface VideoPlayerProps {
  src: string
  title?: string
  onProgress?: (progress: number) => void
  onComplete?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  autoplay?: boolean
  startTime?: number
  className?: string
  showCustomControls?: boolean
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  src,
  title,
  onProgress,
  onComplete,
  onTimeUpdate,
  autoplay = false,
  startTime = 0,
  className = '',
  showCustomControls = false,
}) => {
  const { videoRef, playerState, isReady, controls } = useVideoPlayer({
    src,
    onProgress,
    onComplete,
    onTimeUpdate,
    autoplay,
    startTime,
  })

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  const progressPercentage =
    playerState.duration > 0 ? (playerState.currentTime / playerState.duration) * 100 : 0

  return (
    <div className={`relative bg-black rounded-lg overflow-hidden ${className}`}>
      {title && (
        <div className="absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/70 to-transparent p-4">
          <h3 className="text-white font-medium">{title}</h3>
        </div>
      )}

      <div className="relative aspect-video">
        <video
          ref={videoRef}
          className="video-js vjs-theme-sea w-full h-full"
          controls={!showCustomControls}
          preload="metadata"
          data-setup="{}"
        >
          <track kind="captions" src="" label="Portuguese" srcLang="pt" default />
        </video>

        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
          </div>
        )}

        {showCustomControls && isReady && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4"
          >
            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex items-center justify-between text-white text-sm mb-2">
                <span>{formatTime(playerState.currentTime)}</span>
                <span>{formatTime(playerState.duration)}</span>
              </div>
              <button
                type="button"
                className="relative h-2 bg-white/20 rounded-full cursor-pointer w-full"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  const percent = (e.clientX - rect.left) / rect.width
                  const time = percent * playerState.duration
                  controls.seek(time)
                }}
              >
                <div
                  className="absolute left-0 top-0 h-full bg-blue-500 rounded-full transition-all"
                  style={{ width: `${progressPercentage}%` }}
                />
                <div
                  className="absolute top-1/2 transform -translate-y-1/2 w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg transition-all"
                  style={{ left: `${progressPercentage}%`, marginLeft: '-8px' }}
                />
              </button>
            </div>

            {/* Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {/* Play/Pause */}
                <button
                  type="button"
                  onClick={controls.togglePlay}
                  className="flex items-center justify-center w-12 h-12 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
                >
                  {playerState.isPlaying ? (
                    <PauseIcon className="h-6 w-6 text-white" />
                  ) : (
                    <PlayIcon className="h-6 w-6 text-white ml-1" />
                  )}
                </button>

                {/* Skip Backward */}
                <button
                  type="button"
                  onClick={() => controls.skipBackward(10)}
                  className="flex items-center justify-center w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
                >
                  <BackwardIcon className="h-5 w-5 text-white" />
                </button>

                {/* Skip Forward */}
                <button
                  type="button"
                  onClick={() => controls.skipForward(10)}
                  className="flex items-center justify-center w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full transition-colors"
                >
                  <ForwardIcon className="h-5 w-5 text-white" />
                </button>

                {/* Volume */}
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={controls.toggleMute}
                    className="text-white hover:text-blue-400 transition-colors"
                  >
                    {playerState.isMuted || playerState.volume === 0 ? (
                      <SpeakerXMarkIcon className="h-5 w-5" />
                    ) : (
                      <SpeakerWaveIcon className="h-5 w-5" />
                    )}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={playerState.isMuted ? 0 : playerState.volume}
                    onChange={(e) => {
                      const volume = parseFloat(e.target.value)
                      controls.setVolume(volume)
                    }}
                    className="w-20 h-1 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-4">
                {/* Playback Rate */}
                <select
                  value={playerState.playbackRate}
                  onChange={(e) => controls.setPlaybackRate(parseFloat(e.target.value))}
                  className="bg-white/20 text-white text-sm rounded px-2 py-1 border-none outline-none"
                >
                  <option value={0.5}>0.5x</option>
                  <option value={1}>1x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.5x</option>
                  <option value={2}>2x</option>
                </select>

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={controls.toggleFullscreen}
                  className="text-white hover:text-blue-400 transition-colors"
                >
                  <svg
                    className="h-5 w-5"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                    aria-label="Alternar tela cheia"
                  >
                    <title>Alternar tela cheia</title>
                    {playerState.isFullscreen ? (
                      <path
                        fillRule="evenodd"
                        d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 01-1 1h-1.586l2.293 2.293a1 1 0 01-1.414 1.414L13.586 15H12a1 1 0 010-2h4a1 1 0 011-1v-1z"
                        clipRule="evenodd"
                      />
                    ) : (
                      <path
                        fillRule="evenodd"
                        d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 01-1 1h-1.586l2.293 2.293a1 1 0 01-1.414 1.414L13.586 15H12a1 1 0 010-2h4a1 1 0 011-1v-1z"
                        clipRule="evenodd"
                      />
                    )}
                  </svg>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          height: 12px;
          width: 12px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 0 2px rgba(0,0,0,0.6);
        }

        .slider::-moz-range-thumb {
          height: 12px;
          width: 12px;
          border-radius: 50%;
          background: #3b82f6;
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 0 2px rgba(0,0,0,0.6);
        }
      `}</style>
    </div>
  )
}
