import { CheckCircleIcon, ClockIcon, DocumentTextIcon, LinkIcon } from '@heroicons/react/24/outline'
import { motion } from 'framer-motion'
import type React from 'react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useMarkLessonComplete, useUpdateLessonProgress } from '../hooks/use-courses'
import type { LearningProgress, Lesson } from '../types'
import { VideoPlayer } from './video-player'

interface LessonViewerProps {
  lesson: Lesson
  courseId: string
  progress?: LearningProgress
  onLessonComplete?: () => void
  onNext?: () => void
  onPrevious?: () => void
  hasNext?: boolean
  hasPrevious?: boolean
}

export const LessonViewer: React.FC<LessonViewerProps> = ({
  lesson,
  courseId,
  progress,
  onLessonComplete,
  onNext,
  onPrevious,
  hasNext,
  hasPrevious,
}) => {
  const [watchTime, setWatchTime] = useState(0)
  const [hasWatchedThreshold, setHasWatchedThreshold] = useState(false)
  const [notes, setNotes] = useState(lesson.notes || '')

  const markLessonCompleteMutation = useMarkLessonComplete()
  const updateProgressMutation = useUpdateLessonProgress()

  const isCompleted = progress?.completedLessons?.includes(lesson.id) || false
  const COMPLETION_THRESHOLD = 0.8 // 80% of video watched

  useEffect(() => {
    // Reset watch time when lesson changes
    setWatchTime(0)
    setHasWatchedThreshold(false)
    setNotes(lesson.notes || '')
  }, [lesson.id, lesson.notes])

  const handleProgress = (progressPercent: number) => {
    // Update progress every 10 seconds or at completion
    const currentTime = (progressPercent / 100) * lesson.duration

    if (currentTime - watchTime >= 10 || progressPercent >= 100) {
      setWatchTime(currentTime)

      updateProgressMutation.mutate({
        courseId,
        lessonId: lesson.id,
        progress: progressPercent,
      })
    }

    // Check if user has watched enough to mark as complete
    if (progressPercent >= COMPLETION_THRESHOLD * 100 && !hasWatchedThreshold) {
      setHasWatchedThreshold(true)
    }
  }

  const handleVideoComplete = () => {
    if (!isCompleted) {
      markLessonCompleteMutation.mutate({
        courseId,
        lessonId: lesson.id,
      })
      onLessonComplete?.()
    }
  }

  const handleMarkComplete = () => {
    if (!isCompleted && hasWatchedThreshold) {
      markLessonCompleteMutation.mutate({
        courseId,
        lessonId: lesson.id,
      })
      onLessonComplete?.()
    } else if (!hasWatchedThreshold) {
      toast.error('Assista pelo menos 80% da aula para marcá-la como concluída')
    }
  }

  const formatDuration = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  const openResource = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Lesson Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{lesson.title}</h1>
            <p className="text-gray-600 mb-4">{lesson.description}</p>

            <div className="flex items-center space-x-4 text-sm text-gray-500">
              <div className="flex items-center">
                <ClockIcon className="h-4 w-4 mr-1" />
                {formatDuration(lesson.duration)}
              </div>
              {isCompleted && (
                <div className="flex items-center text-green-600">
                  <CheckCircleIcon className="h-4 w-4 mr-1" />
                  Concluída
                </div>
              )}
            </div>
          </div>

          {!isCompleted && (
            <button
              type="button"
              onClick={handleMarkComplete}
              disabled={!hasWatchedThreshold || markLessonCompleteMutation.isPending}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                hasWatchedThreshold
                  ? 'bg-green-600 hover:bg-green-700 text-white'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              {markLessonCompleteMutation.isPending ? 'Marcando...' : 'Marcar como Concluída'}
            </button>
          )}
        </div>
      </div>

      {/* Video Player */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <VideoPlayer
          src={lesson.videoUrl || ''}
          title={lesson.title}
          onProgress={handleProgress}
          onComplete={handleVideoComplete}
          className="w-full"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Navigation */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Navegação</h3>

            <div className="space-y-3">
              {hasPrevious && (
                <button
                  type="button"
                  onClick={onPrevious}
                  className="w-full text-left px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="text-sm text-gray-500">Anterior</div>
                  <div className="font-medium text-gray-900">Aula Anterior</div>
                </button>
              )}

              {hasNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="w-full text-left px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <div className="text-sm text-blue-100">Próxima</div>
                  <div className="font-medium">Próxima Aula</div>
                </button>
              )}
            </div>
          </div>

          {/* Resources */}
          {lesson.resources && lesson.resources.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recursos</h3>

              <div className="space-y-3">
                {lesson.resources.map((resource) => (
                  <motion.button
                    key={resource.id}
                    type="button"
                    onClick={() => openResource(resource.url)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full text-left p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center">
                      {resource.type === 'pdf' ? (
                        <DocumentTextIcon className="h-5 w-5 text-red-500 mr-3" />
                      ) : (
                        <LinkIcon className="h-5 w-5 text-blue-500 mr-3" />
                      )}
                      <div>
                        <div className="font-medium text-gray-900">{resource.title}</div>
                        <div className="text-sm text-gray-500 capitalize">{resource.type}</div>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Notes */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Minhas Anotações</h3>

            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Adicione suas anotações sobre esta aula..."
              className="w-full h-64 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            />

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  // Here you would save notes to the backend
                  toast.success('Anotações salvas!')
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Salvar Anotações
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
