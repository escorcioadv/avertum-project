import { PlayIcon, ClockIcon, CheckBadgeIcon, BookOpenIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useMemo, useState } from 'react'
import { useCourses, useMyEnrollments } from '../hooks/use-courses'
import type { CourseFilters as CourseFiltersType } from '../types'
import { getYouTubeThumbnailFromUrl, getYouTubeVideoId } from '../utils/youtube-utils'
import { VideoPlayerModal } from './video-player-modal'
import { useVideoProgress } from '../hooks/use-video-progress'

// Local interface matching REAL backend response (not the global Course interface)
interface CourseFromAPI {
  id: string
  name: string
  description: string | null
  videoUrl: string
  duration: number | null
  type: 'MICROLEARNING' | 'EDUCATIVO'
  passingScore: number | null
  isActive: boolean
  isPublished: boolean
  createdAt: string
  updatedAt: string
  tags: string[]
  objectives: string[]
  tenantIds: string[]
  tenants: Array<{ id: string; name: string }>
  _count: {
    enrollments: number
    lessons: number
  }
}

interface CourseCardProps {
  course: CourseFromAPI
  enrollment?: {
    id: string
    progress: number
    completedAt?: string | null
  }
  onClick: () => void
}

const CourseCard: React.FC<CourseCardProps> = ({ course, enrollment, onClick }) => {
  const { progress: localProgress, isCompleted } = useVideoProgress(course.id)
  const videoId = getYouTubeVideoId(course.videoUrl)
  const thumbnail = videoId ? getYouTubeThumbnailFromUrl(course.videoUrl, 'high') : null

  // Use enrollment progress if available, otherwise use local progress
  const displayProgress = enrollment?.progress || localProgress
  const isVideoCompleted = isCompleted || !!enrollment?.completedAt

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative overflow-hidden rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 bg-white dark:bg-gray-900 text-left w-full"
    >
      {/* Thumbnail with Overlay */}
      <div className="relative aspect-video overflow-hidden bg-gray-200 dark:bg-gray-800">
        {thumbnail ? (
          <>
            <img
              src={thumbnail}
              alt={course.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
            {/* Dark Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/30 to-transparent group-hover:from-black/70 transition-colors" />

            {/* Play Icon */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-white/20 backdrop-blur-sm rounded-full p-4 group-hover:bg-white/30 group-hover:scale-110 transition-all duration-300">
                <PlayIcon className="w-12 h-12 text-white drop-shadow-lg" />
              </div>
            </div>

            {/* Progress Badge */}
            {displayProgress > 0 && (
              <div className="absolute top-3 right-3 px-3 py-1.5 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-xs font-bold rounded-full shadow-lg">
                {displayProgress}%
              </div>
            )}

            {/* Completed Badge */}
            {isVideoCompleted && (
              <div className="absolute top-3 left-3 px-3 py-1.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white text-xs font-bold rounded-full shadow-lg flex items-center gap-1">
                <CheckBadgeIcon className="w-4 h-4" />
                Concluído
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-center h-full bg-gradient-to-br from-blue-500 to-purple-600">
            <BookOpenIcon className="w-16 h-16 text-white/50" />
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 space-y-3">
        {/* Title */}
        <h3 className="font-semibold text-gray-900 dark:text-white text-base line-clamp-2 leading-snug">
          {course.name}
        </h3>

        {/* Metadata */}
        <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400">
          {course.duration && (
            <span className="flex items-center gap-1">
              <ClockIcon className="w-4 h-4" />
              {course.duration} min
            </span>
          )}
          <span className="px-2.5 py-0.5 bg-gradient-to-r from-purple-100 to-indigo-100 dark:from-purple-900/30 dark:to-indigo-900/30 text-purple-700 dark:text-purple-300 rounded-full text-xs font-medium">
            {course.type === 'MICROLEARNING' ? 'Microlearning' : 'Educativo'}
          </span>
        </div>

        {/* Progress Bar */}
        {displayProgress > 0 && (
          <div className="space-y-1">
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-indigo-600 transition-all duration-500 ease-out"
                style={{ width: `${displayProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </button>
  )
}

export const CourseCatalog: React.FC = () => {
  const [filters] = useState<CourseFiltersType>({})
  const [selectedCourse, setSelectedCourse] = useState<CourseFromAPI | null>(null)

  const { data: courses = [], isLoading, error } = useCourses(filters)
  const { data: enrollments = [] } = useMyEnrollments()

  // Type assertion: API returns CourseFromAPI format
  const typedCourses = courses as unknown as CourseFromAPI[]

  // Helper to get enrollment for a course
  const getEnrollmentForCourse = (courseId: string) => {
    return enrollments?.find(e => e.courseId === courseId)
  }

  // Filter only published and active courses
  const visibleCourses = useMemo(() => {
    if (!Array.isArray(typedCourses)) return []
    return typedCourses.filter(course => course.isActive && course.isPublished)
  }, [typedCourses])

  if (error) {
    return (
      <div className="max-w-7xl mx-auto p-8">
        <div className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border border-red-200 dark:border-red-800 rounded-2xl p-12 text-center">
          <div className="mx-auto h-16 w-16 text-red-500 mb-4">
            <BookOpenIcon />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
            Erro ao carregar treinamentos
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Não foi possível carregar a lista de treinamentos. Tente novamente mais tarde.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-8">
        {/* Header */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-blue-500 to-purple-600" />
            <span>Educação / Catálogo de Treinamentos</span>
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-2 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Catálogo de Treinamentos
            </h1>
            <p className="text-base text-gray-600 dark:text-gray-400">
              Assista aos treinamentos em vídeo e acompanhe seu progresso
            </p>
          </div>
        </div>

        {/* Course Grid */}
        <div>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-video bg-gray-200 dark:bg-gray-800 rounded-xl mb-3" />
                  <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-3/4 mb-2" />
                  <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : visibleCourses.length === 0 ? (
            <div className="text-center py-20">
              <div className="mx-auto w-24 h-24 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-full flex items-center justify-center mb-6">
                <BookOpenIcon className="w-12 h-12 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Nenhum treinamento disponível
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Novos treinamentos serão adicionados em breve!
              </p>
            </div>
          ) : (
            <div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
              style={{
                animation: 'fadeIn 0.5s ease-out',
              }}
            >
              {visibleCourses.map((course, index) => (
                <div
                  key={course.id}
                  style={{
                    animation: `fadeInUp 0.5s ease-out ${index * 0.05}s both`,
                  }}
                >
                  <CourseCard
                    course={course}
                    enrollment={getEnrollmentForCourse(course.id)}
                    onClick={() => setSelectedCourse(course)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Video Player Modal */}
      {selectedCourse && (
        <VideoPlayerModal
          isOpen={!!selectedCourse}
          onClose={() => setSelectedCourse(null)}
          course={selectedCourse}
          enrollment={getEnrollmentForCourse(selectedCourse.id)}
        />
      )}

      {/* CSS Animations */}
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  )
}
