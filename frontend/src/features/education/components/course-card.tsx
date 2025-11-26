import {
  BookOpenIcon,
  CheckCircleIcon,
  ClockIcon,
  PlayIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import { motion } from 'framer-motion'
import type React from 'react'
import { Link } from 'react-router-dom'
import type { Course, Enrollment } from '../types'

interface CourseCardProps {
  course: Course
  enrollment?: Enrollment | null
  view?: 'grid' | 'list'
}

const levelColors = {
  beginner: 'bg-green-100 text-green-800',
  intermediate: 'bg-yellow-100 text-yellow-800',
  advanced: 'bg-red-100 text-red-800',
}

const levelLabels = {
  beginner: 'Iniciante',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, enrollment, view = 'grid' }) => {
  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const isEnrolled = !!enrollment
  const progress = enrollment?.progress || 0

  if (view === 'list') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow p-4"
      >
        <div className="flex items-center space-x-4">
          <div className="relative flex-shrink-0">
            <img
              src={course.thumbnail}
              alt={course.title}
              className="w-24 h-16 object-cover rounded-lg"
            />
            {isEnrolled && progress > 0 && (
              <div className="absolute -top-2 -right-2">
                <CheckCircleIcon className="h-6 w-6 text-green-500 bg-white rounded-full" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 truncate">{course.title}</h3>
                <p className="text-sm text-gray-600 mt-1 line-clamp-2">{course.description}</p>
              </div>

              <div className="flex items-center space-x-2 ml-4">
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${levelColors[course.level]}`}
                >
                  {levelLabels[course.level]}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center space-x-4 text-sm text-gray-500">
                <div className="flex items-center">
                  <UserIcon className="h-4 w-4 mr-1" />
                  {course.instructor}
                </div>
                <div className="flex items-center">
                  <ClockIcon className="h-4 w-4 mr-1" />
                  {formatDuration(course.duration)}
                </div>
                <div className="flex items-center">
                  <BookOpenIcon className="h-4 w-4 mr-1" />
                  {course.lessonsCount} aulas
                </div>
              </div>

              <Link
                to={`/education/courses/${course.id}`}
                className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                {isEnrolled ? 'Continuar' : 'Ver Curso'}
                <PlayIcon className="ml-2 h-4 w-4" />
              </Link>
            </div>

            {isEnrolled && progress > 0 && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
                  <span>Progresso</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -2 }}
      className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-lg transition-all duration-200 overflow-hidden"
    >
      <div className="relative">
        <img src={course.thumbnail} alt={course.title} className="w-full h-48 object-cover" />
        {isEnrolled && progress > 0 && (
          <div className="absolute top-3 right-3">
            <CheckCircleIcon className="h-6 w-6 text-green-500 bg-white rounded-full" />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${levelColors[course.level]}`}
          >
            {levelLabels[course.level]}
          </span>
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3">
          <h3 className="text-lg font-semibold text-gray-900 line-clamp-2 mb-2">{course.title}</h3>
          <p className="text-sm text-gray-600 line-clamp-3">{course.description}</p>
        </div>

        <div className="flex items-center space-x-4 text-sm text-gray-500 mb-3">
          <div className="flex items-center">
            <UserIcon className="h-4 w-4 mr-1" />
            {course.instructor}
          </div>
          <div className="flex items-center">
            <ClockIcon className="h-4 w-4 mr-1" />
            {formatDuration(course.duration)}
          </div>
        </div>

        <div className="flex items-center justify-between text-sm text-gray-500 mb-4">
          <div className="flex items-center">
            <BookOpenIcon className="h-4 w-4 mr-1" />
            {course.lessonsCount} aulas
          </div>
          <div className="text-xs">{course.category}</div>
        </div>

        {isEnrolled && progress > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-1">
              <span>Progresso</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <Link
          to={`/education/courses/${course.id}`}
          className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 transition-colors"
        >
          {isEnrolled ? 'Continuar Curso' : 'Ver Detalhes'}
          <PlayIcon className="ml-2 h-4 w-4" />
        </Link>

        {course.tags && course.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {course.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                {tag}
              </span>
            ))}
            {course.tags.length > 3 && (
              <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                +{course.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  )
}
