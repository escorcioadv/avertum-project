export interface Course {
  id: string
  title: string
  description: string
  thumbnail: string
  category: string
  level: 'beginner' | 'intermediate' | 'advanced'
  duration: number // in minutes
  lessonsCount: number
  instructor: string
  tags: string[]
  isPublished: boolean
  createdAt: string
  updatedAt: string
}

export interface Lesson {
  id: string
  courseId: string
  title: string
  description: string
  duration: number
  videoUrl?: string
  materials?: LessonResource[]
  resources?: LessonResource[]
  quiz?: Quiz
  isCompleted?: boolean
  order: number
  notes?: string
}

export interface LessonResource {
  id: string
  title: string
  type: 'pdf' | 'link' | 'image' | 'document'
  url: string
}

export interface Quiz {
  id: string
  lessonId: string
  title: string
  description?: string
  questions: QuizQuestion[]
  passingScore: number
  timeLimit?: number
}

export interface QuizQuestion {
  id: string
  question: string
  type: 'multiple-choice' | 'true-false' | 'text' | 'essay'
  options?: string[]
  correctAnswer: string | number
  explanation?: string
}

export interface QuizAttempt {
  id: string
  quizId: string
  userId: string
  answers: QuizAnswer[]
  score: number
  passed: boolean
  isPassed?: boolean
  completedAt: string
  timeSpent?: number
}

export interface QuizAnswer {
  questionId: string
  answer: string | number
  isCorrect: boolean
}

export interface Enrollment {
  id: string
  userId: string
  courseId: string
  enrolledAt: string
  completedAt?: string
  progress: number // 0-100
}

export interface Certificate {
  id: string
  userId: string
  courseId: string
  issuedAt: string
  expiresAt?: string
  isValid: boolean
  certificateUrl: string
  verificationCode?: string
}

export interface Badge {
  id: string
  name: string
  description: string
  icon: string
  criteria: string
  issuedAt: string
}

export interface LearningProgress {
  courseId: string
  lessonId: string
  progress: number // 0-100
  timeSpent: number // in seconds
  lastAccessedAt: string
  completedLessons?: string[]
  currentLesson?: string
  progressPercentage?: number
}

export interface VideoPlayerState {
  currentTime: number
  duration: number
  isPlaying: boolean
  volume: number
  playbackRate: number
  isMuted?: boolean
  isFullscreen?: boolean
}

export interface CourseFilters {
  category?: string
  level?: string
  search?: string
  tags?: string[]
  instructor?: string
  duration?: { min?: number; max?: number } | string
}

export interface CourseCatalogViewMode {
  view: 'grid' | 'list'
  sortBy: 'title' | 'duration' | 'level' | 'createdAt'
  sortOrder: 'asc' | 'desc'
}
