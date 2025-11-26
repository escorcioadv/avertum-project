import {
  AcademicCapIcon,
  ArrowLeftIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ClockIcon,
  PlayIcon,
  TrophyIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import { motion } from 'framer-motion'
import type React from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { LessonViewer } from '../features/education/components/lesson-viewer'
import {
  useCourse,
  useCourseEnrollment,
  useCourseLessons,
  useEnrollInCourse,
  useLearningProgress,
} from '../features/education/hooks/use-courses'

const CourseOverview: React.FC<{ courseId: string }> = ({ courseId }) => {
  const { data: course, isLoading: courseLoading } = useCourse(courseId)
  const { data: lessons = [], isLoading: lessonsLoading } = useCourseLessons(courseId)
  const { data: enrollment } = useCourseEnrollment(courseId)
  const { data: progress } = useLearningProgress(courseId)
  const enrollMutation = useEnrollInCourse()
  const navigate = useNavigate()

  const isEnrolled = !!enrollment
  const completedLessons = progress?.completedLessons || []

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  const handleEnroll = () => {
    if (course) {
      enrollMutation.mutate(course.id)
    }
  }

  const _startCourse = () => {
    if (lessons.length > 0) {
      const firstLesson = lessons[0]
      navigate(`/education/courses/${courseId}/lessons/${firstLesson.id}`)
    }
  }

  const continueCourse = () => {
    if (progress?.currentLesson) {
      navigate(`/education/courses/${courseId}/lessons/${progress.currentLesson}`)
    } else if (lessons.length > 0) {
      const nextLesson = lessons.find((lesson) => !completedLessons.includes(lesson.id))
      const lessonToResume = nextLesson || lessons[0]
      navigate(`/education/courses/${courseId}/lessons/${lessonToResume.id}`)
    }
  }

  if (courseLoading || lessonsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900">Curso não encontrado</h3>
          <Link
            to="/education/catalog"
            className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
          >
            Voltar ao Catálogo
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center mb-4">
            <Link
              to="/education/catalog"
              className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-700"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-2" />
              Voltar ao Catálogo
            </Link>
          </div>

          <div className="lg:flex lg:items-start lg:space-x-8">
            <div className="lg:flex-1">
              <h1 className="text-3xl font-bold text-gray-900">{course.title}</h1>
              <p className="mt-2 text-lg text-gray-600">{course.description}</p>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-gray-500">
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
                <div className="flex items-center">
                  <AcademicCapIcon className="h-4 w-4 mr-1" />
                  {course.level === 'beginner'
                    ? 'Iniciante'
                    : course.level === 'intermediate'
                      ? 'Intermediário'
                      : 'Avançado'}
                </div>
              </div>

              {isEnrolled && progress && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
                    <span>Progresso do Curso</span>
                    <span>{Math.round(progress.progressPercentage ?? 0)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${progress.progressPercentage}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 lg:mt-0 lg:flex-shrink-0">
              <div className="bg-gray-50 rounded-lg p-6 max-w-sm">
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="w-full h-48 object-cover rounded-lg mb-4"
                />

                {isEnrolled ? (
                  <button
                    type="button"
                    onClick={continueCourse}
                    className="w-full inline-flex items-center justify-center px-4 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                  >
                    <PlayIcon className="h-5 w-5 mr-2" />
                    {progress?.progressPercentage === 100 ? 'Revisar Curso' : 'Continuar Curso'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnroll}
                    disabled={enrollMutation.isPending}
                    className="w-full inline-flex items-center justify-center px-4 py-3 border border-transparent text-base font-medium rounded-md text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
                  >
                    {enrollMutation.isPending ? 'Inscrevendo...' : 'Inscrever-se Gratuitamente'}
                  </button>
                )}

                {isEnrolled && (
                  <Link
                    to={`/education/quiz/${courseId}`}
                    className="mt-3 w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-base font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                  >
                    <TrophyIcon className="h-5 w-5 mr-2" />
                    Fazer Quiz
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Course Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Conteúdo do Curso</h2>

          <div className="space-y-4">
            {lessons.map((lesson, index) => {
              const isCompleted = completedLessons.includes(lesson.id)
              const isAccessible = isEnrolled

              return (
                <motion.div
                  key={lesson.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={`border rounded-lg p-4 ${
                    isAccessible ? 'hover:bg-gray-50 cursor-pointer' : 'bg-gray-50 opacity-60'
                  } ${isCompleted ? 'border-green-200 bg-green-50' : 'border-gray-200'}`}
                  onClick={() => {
                    if (isAccessible) {
                      navigate(`/education/courses/${courseId}/lessons/${lesson.id}`)
                    }
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div
                        className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                          isCompleted
                            ? 'bg-green-100 text-green-600'
                            : isAccessible
                              ? 'bg-blue-100 text-blue-600'
                              : 'bg-gray-200 text-gray-400'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircleIcon className="h-5 w-5" />
                        ) : (
                          <span className="text-sm font-medium">{index + 1}</span>
                        )}
                      </div>

                      <div>
                        <h3
                          className={`font-medium ${
                            isAccessible ? 'text-gray-900' : 'text-gray-500'
                          }`}
                        >
                          {lesson.title}
                        </h3>
                        <p
                          className={`text-sm ${isAccessible ? 'text-gray-600' : 'text-gray-400'}`}
                        >
                          {lesson.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <div className="flex items-center">
                        <ClockIcon className="h-4 w-4 mr-1" />
                        {Math.ceil(lesson.duration / 60)}min
                      </div>
                      {!isAccessible && (
                        <div className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">
                          Requer Inscrição
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>

          {!isEnrolled && (
            <div className="mt-8 p-6 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="text-center">
                <AcademicCapIcon className="h-12 w-12 text-blue-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-blue-900 mb-2">
                  Inscreva-se para acessar o conteúdo
                </h3>
                <p className="text-blue-700 mb-4">
                  Faça sua inscrição gratuita para ter acesso a todas as aulas, materiais e
                  certificado.
                </p>
                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={enrollMutation.isPending}
                  className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                >
                  {enrollMutation.isPending ? 'Inscrevendo...' : 'Inscrever-se Agora'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const LessonPage: React.FC<{ courseId: string; lessonId: string }> = ({ courseId, lessonId }) => {
  const { data: lessons = [] } = useCourseLessons(courseId)
  const { data: progress } = useLearningProgress(courseId)
  const navigate = useNavigate()

  const currentLessonIndex = lessons.findIndex((lesson) => lesson.id === lessonId)
  const currentLesson = lessons[currentLessonIndex]

  if (!currentLesson) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900">Aula não encontrada</h3>
          <Link
            to={`/education/courses/${courseId}`}
            className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
          >
            Voltar ao Curso
          </Link>
        </div>
      </div>
    )
  }

  const handleNext = () => {
    if (currentLessonIndex < lessons.length - 1) {
      const nextLesson = lessons[currentLessonIndex + 1]
      navigate(`/education/courses/${courseId}/lessons/${nextLesson.id}`)
    }
  }

  const handlePrevious = () => {
    if (currentLessonIndex > 0) {
      const previousLesson = lessons[currentLessonIndex - 1]
      navigate(`/education/courses/${courseId}/lessons/${previousLesson.id}`)
    }
  }

  return (
    <LessonViewer
      lesson={currentLesson}
      courseId={courseId}
      progress={progress}
      onNext={handleNext}
      onPrevious={handlePrevious}
      hasNext={currentLessonIndex < lessons.length - 1}
      hasPrevious={currentLessonIndex > 0}
    />
  )
}

export const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>()

  if (!courseId) {
    return <Navigate to="/education/catalog" replace />
  }

  return (
    <Routes>
      <Route index element={<CourseOverview courseId={courseId} />} />
      <Route path="lessons/:lessonId" element={<LessonPageWrapper courseId={courseId} />} />
    </Routes>
  )
}

const LessonPageWrapper: React.FC<{ courseId: string }> = ({ courseId }) => {
  const { lessonId } = useParams<{ lessonId: string }>()

  if (!lessonId) {
    return <Navigate to={`/education/courses/${courseId}`} replace />
  }

  return <LessonPage courseId={courseId} lessonId={lessonId} />
}
