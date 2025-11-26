import { useCallback, useEffect, useState } from 'react'

interface VideoProgressData {
  progress: number // 0-100
  lastWatchedAt: number // timestamp
  completed: boolean
}

const STORAGE_KEY_PREFIX = 'training_progress_'

/**
 * Hook to manage video progress in localStorage
 * Tracks progress, last watched timestamp, and completion status
 */
export const useVideoProgress = (courseId: string) => {
  const storageKey = `${STORAGE_KEY_PREFIX}${courseId}`

  // Initialize state from localStorage
  const [progressData, setProgressData] = useState<VideoProgressData>(() => {
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        return JSON.parse(stored) as VideoProgressData
      }
    } catch (error) {
      console.error('Error loading video progress from localStorage:', error)
    }

    return {
      progress: 0,
      lastWatchedAt: Date.now(),
      completed: false,
    }
  })

  // Persist to localStorage whenever progressData changes
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(progressData))
    } catch (error) {
      console.error('Error saving video progress to localStorage:', error)
    }
  }, [progressData, storageKey])

  // Update progress
  const updateProgress = useCallback((newProgress: number) => {
    setProgressData(prev => ({
      ...prev,
      progress: Math.min(Math.max(newProgress, 0), 100),
      lastWatchedAt: Date.now(),
    }))
  }, [])

  // Mark as completed
  const markCompleted = useCallback(() => {
    setProgressData(prev => ({
      ...prev,
      progress: 100,
      completed: true,
      lastWatchedAt: Date.now(),
    }))
  }, [])

  // Reset progress
  const resetProgress = useCallback(() => {
    setProgressData({
      progress: 0,
      lastWatchedAt: Date.now(),
      completed: false,
    })
  }, [])

  // Clear from localStorage (useful for debugging)
  const clearProgress = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
      setProgressData({
        progress: 0,
        lastWatchedAt: Date.now(),
        completed: false,
      })
    } catch (error) {
      console.error('Error clearing video progress from localStorage:', error)
    }
  }, [storageKey])

  return {
    progress: progressData.progress,
    lastWatchedAt: progressData.lastWatchedAt,
    isCompleted: progressData.completed,
    updateProgress,
    markCompleted,
    resetProgress,
    clearProgress,
  }
}

/**
 * Utility to get all training progress data (for debugging/analytics)
 */
export const getAllTrainingProgress = (): Record<string, VideoProgressData> => {
  const allProgress: Record<string, VideoProgressData> = {}

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(STORAGE_KEY_PREFIX)) {
        const courseId = key.replace(STORAGE_KEY_PREFIX, '')
        const value = localStorage.getItem(key)
        if (value) {
          allProgress[courseId] = JSON.parse(value) as VideoProgressData
        }
      }
    }
  } catch (error) {
    console.error('Error reading all training progress:', error)
  }

  return allProgress
}

/**
 * Utility to clear all training progress (for debugging)
 */
export const clearAllTrainingProgress = (): void => {
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(STORAGE_KEY_PREFIX)) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach(key => localStorage.removeItem(key))
  } catch (error) {
    console.error('Error clearing all training progress:', error)
  }
}
