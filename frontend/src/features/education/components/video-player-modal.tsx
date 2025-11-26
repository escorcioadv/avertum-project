import { Dialog, Transition } from '@headlessui/react'
import { CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { getYouTubeEmbedUrl, getYouTubeVideoId } from '../utils/youtube-utils'
import { useVideoProgress } from '../hooks/use-video-progress'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { courseService } from '../services/course-service'
import toast from 'react-hot-toast'

interface VideoPlayerModalProps {
  isOpen: boolean
  onClose: () => void
  course: {
    id: string
    name: string
    description: string | null
    videoUrl: string
    duration: number | null
    tags: string[]
    objectives: string[]
  }
  enrollment?: {
    id: string
    progress: number
    completedAt?: string | null
  }
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  isOpen,
  onClose,
  course,
  enrollment,
}) => {
  const queryClient = useQueryClient()
  const { progress, updateProgress, markCompleted, isCompleted } = useVideoProgress(course.id)
  const [localProgress, setLocalProgress] = useState(progress)

  const videoId = getYouTubeVideoId(course.videoUrl)

  // Stabilize iframe URL to prevent reload on every progress update
  // Only recalculate when videoId or initial enrollment progress changes
  const embedUrl = useMemo(() => {
    // Only set start time on initial load, not on every progress update
    const initialStartSeconds = enrollment?.progress
      ? Math.floor((enrollment.progress / 100) * (course.duration || 0) * 60)
      : 0
    return getYouTubeEmbedUrl(videoId, initialStartSeconds)
  }, [videoId, course.duration, enrollment?.progress])

  // Mutation to mark course as completed in backend
  const completeMutation = useMutation({
    mutationFn: () => courseService.markCourseComplete(course.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['course-enrollment', course.id] })
      toast.success('Treinamento concluído com sucesso!')
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message || 'Erro ao marcar treinamento como concluído')
    },
  })

  // Simulate video progress tracking (since we can't use YouTube API easily)
  useEffect(() => {
    if (!isOpen) return

    const interval = setInterval(() => {
      setLocalProgress(prev => {
        const newProgress = Math.min(prev + 1, 100)
        updateProgress(newProgress)
        return newProgress
      })
    }, 3000) // Update every 3 seconds (simulating video progress)

    return () => clearInterval(interval)
  }, [isOpen, updateProgress])

  const handleMarkComplete = useCallback(() => {
    markCompleted()
    setLocalProgress(100)
    completeMutation.mutate()
  }, [markCompleted, completeMutation])

  const currentProgress = enrollment?.progress || localProgress

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95 translate-y-4"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-4"
            >
              <Dialog.Panel className="w-full max-w-6xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-900 shadow-2xl transition-all">
                {/* Close Button */}
                <button
                  type="button"
                  onClick={onClose}
                  className="absolute top-4 right-4 z-10 rounded-full bg-black/50 p-2 text-white hover:bg-black/70 transition-colors"
                  aria-label="Fechar modal"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>

                {/* Video Player */}
                <div className="relative aspect-video bg-black">
                  {videoId ? (
                    <iframe
                      src={embedUrl}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title={course.name}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <p className="text-white text-lg">Vídeo não disponível</p>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                  {/* Title & Description */}
                  <div>
                    <Dialog.Title className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      {course.name}
                    </Dialog.Title>
                    {course.description && (
                      <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                        {course.description}
                      </p>
                    )}
                  </div>

                  {/* Progress Bar */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Seu progresso
                      </span>
                      <span className="text-sm font-bold text-blue-600 dark:text-blue-400">
                        {currentProgress}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 transition-all duration-500 ease-out"
                        style={{ width: `${currentProgress}%` }}
                      />
                    </div>
                  </div>

                  {/* Tags */}
                  {course.tags && course.tags.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Tags
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {course.tags.map(tag => (
                          <span
                            key={tag}
                            className="px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full text-sm font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Learning Objectives */}
                  {course.objectives && course.objectives.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        Objetivos de Aprendizagem
                      </h3>
                      <ul className="space-y-2">
                        {course.objectives.map((objective, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                            <CheckCircleIcon className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                            <span>{objective}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                    {currentProgress >= 90 && !isCompleted && !enrollment?.completedAt && (
                      <button
                        type="button"
                        onClick={handleMarkComplete}
                        disabled={completeMutation.isPending}
                        className="flex-1 px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-green-500/30 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <CheckCircleIcon className="h-5 w-5" />
                        {completeMutation.isPending ? 'Salvando...' : 'Marcar como Concluído'}
                      </button>
                    )}
                    {(isCompleted || enrollment?.completedAt) && (
                      <div className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-semibold flex items-center justify-center gap-2">
                        <CheckCircleIcon className="h-5 w-5" />
                        Treinamento Concluído
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-6 py-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl font-semibold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
