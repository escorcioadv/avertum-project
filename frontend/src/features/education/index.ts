// Components

export { AchievementsPage } from './components/achievements-page'
export { BadgeCollection } from './components/badge-collection'
export { CertificateViewer } from './components/certificate-viewer'
export { CourseCard } from './components/course-card'
export { CourseCatalog } from './components/course-catalog'
export { CourseFilters } from './components/course-filters'
export { LessonViewer } from './components/lesson-viewer'
export { QuizPlayer } from './components/quiz-player'
export { QuizResults } from './components/quiz-results'
export { VideoPlayer } from './components/video-player'

// Hooks
export {
  useCourse,
  useCourseCategories,
  useCourseEnrollment,
  useCourseInstructors,
  useCourseLessons,
  useCourses,
  useEnrollInCourse,
  useLearningProgress,
  useMarkLessonComplete,
  useMyEnrollments,
  useUpdateLearningProgress,
  useUpdateLessonProgress,
} from './hooks/use-courses'
export { useQuiz } from './hooks/use-quiz'
export { useVideoPlayer } from './hooks/use-video-player'

// Services
export { courseService } from './services/course-service'

// Types
export type {
  Badge,
  Certificate,
  Course,
  CourseCatalogViewMode,
  CourseFilters as CourseFiltersType,
  Enrollment,
  LearningProgress,
  Lesson,
  LessonResource,
  Quiz,
  QuizAnswer,
  QuizAttempt,
  QuizQuestion,
  VideoPlayerState,
} from './types'
