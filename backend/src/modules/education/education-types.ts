// Types para Módulo Educacional - Treinamentos e Certificações

import type {
  Badge,
  BadgeLevel,
  BadgeType,
  Certificate,
  ContentLevel,
  ContentType,
  ContentUpload,
  ContentVersion,
  Course,
  CourseContent,
  CourseType,
  Enrollment,
  EnrollmentStatus,
  Lesson,
  QuizQuestion,
  QuizResult,
  VideoCategory,
  VideoEducativo,
} from '@/generated/prisma'

// ================================
// REQUEST TYPES
// ================================

export interface CreateCourseRequest {
  name: string
  description?: string
  duration?: number
  type: CourseType
  passingScore?: number
  isPublished?: boolean
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
}

export interface UpdateCourseRequest {
  name?: string
  description?: string
  duration?: number
  type?: CourseType
  passingScore?: number
  isActive?: boolean
  isPublished?: boolean
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
}

export interface CreateLessonRequest {
  title: string
  description?: string
  videoUrl?: string
  videoType?: 'UPLOADED' | 'YOUTUBE' | 'VIMEO'
  content?: string
  duration?: number
  order: number
}

export interface UpdateLessonRequest {
  title?: string
  description?: string
  videoUrl?: string
  videoType?: 'UPLOADED' | 'YOUTUBE' | 'VIMEO'
  content?: string
  duration?: number
  order?: number
  isActive?: boolean
}

export interface EnrollmentRequest {
  courseId: string
}

export interface QuizSubmissionRequest {
  answers: {
    questionId: string
    answer: string
  }[]
}

export interface CreateQuizQuestionRequest {
  question: string
  options: string[]
  correctAnswer: string
  explanation?: string
  order?: number
}

export interface UpdateQuizQuestionRequest {
  question?: string
  options?: string[]
  correctAnswer?: string
  explanation?: string
  order?: number
}

export interface CourseFilters {
  type?: CourseType
  isPublished?: boolean
  isActive?: boolean
  search?: string
}

export interface EnrollmentFilters {
  status?: EnrollmentStatus
  courseId?: string
  userId?: string
  completed?: boolean
}

// ================================
// RESPONSE TYPES
// ================================

export interface CourseResponse extends Course {
  _count?: {
    lessons: number
    enrollments: number
    quizQuestions: number
  }
  userEnrollment?: Enrollment
  averageProgress?: number
  completionRate?: number
  tenantIds?: string[]
  tenants?: Array<{ id: string; name: string }>
}

export interface CourseDetailResponse extends CourseResponse {
  lessons: LessonResponse[]
  quizQuestions?: QuizQuestionResponse[]
  enrollments?: EnrollmentResponse[]
}

export interface LessonResponse extends Lesson {
  isCompleted?: boolean
  userProgress?: number
}

export interface EnrollmentResponse extends Enrollment {
  course: CourseResponse
  user: {
    id: string
    name: string
    email: string
  }
  latestQuizResult?: QuizResult
}

export interface QuizQuestionResponse extends Omit<QuizQuestion, 'correctAnswer'> {
  // Don't expose correct answer in responses
}

export interface QuizResultResponse extends QuizResult {
  questions: QuizQuestionResponse[]
  userAnswers?: {
    questionId: string
    answer: string
    isCorrect: boolean
  }[]
}

export interface CertificateResponse extends Certificate {
  course: {
    id: string
    name: string
  }
  user: {
    id: string
    name: string
  }
  qrCodeUrl?: string
  downloadUrl?: string
}

export interface BadgeResponse extends Badge {
  isEarned?: boolean
  earnedAt?: Date
}

export interface ProgressResponse {
  courseId: string
  courseName: string
  totalLessons: number
  completedLessons: number
  progressPercentage: number
  status: EnrollmentStatus
  quizAttempts: number
  bestScore?: number
  lastActivity?: Date
  estimatedCompletionTime?: number
}

export interface LearningStatsResponse {
  totalCourses: number
  activeCourses: number
  completedCourses: number
  totalEnrollments: number
  activeEnrollments: number
  completedEnrollments: number
  averageCompletionRate: number
  averageQuizScore: number
  certificatesIssued: number
  badgesEarned: number
  monthlyProgress: {
    month: string
    enrollments: number
    completions: number
    averageScore: number
  }[]
}

// ================================
// SERVICE TYPES
// ================================

export interface CreateCourseData {
  tenantId?: string // null for global courses
  name: string
  description?: string
  duration?: number
  type: CourseType
  passingScore?: number
  isPublished?: boolean
  isActive?: boolean
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
}

export interface CreateLessonData {
  courseId: string
  title: string
  description?: string
  videoUrl?: string
  videoType?: 'UPLOADED' | 'YOUTUBE' | 'VIMEO'
  content?: string
  duration?: number
  order: number
}

export interface CreateEnrollmentData {
  tenantId: string
  userId: string
  courseId: string
}

export interface QuizAttemptData {
  enrollmentId: string
  answers: {
    questionId: string
    answer: string
  }[]
}

export interface CertificateData {
  tenantId: string
  enrollmentId: string
  participantName: string
  clinicName: string
  courseName: string
}

export interface BadgeEarnedData {
  tenantId: string
  type: BadgeType
  level: BadgeLevel
  userId: string
  courseId?: string
  reason: string
}

// ================================
// UTILITY TYPES
// ================================

export interface LessonProgress {
  lessonId: string
  isCompleted: boolean
  completedAt?: Date
  timeSpent?: number
}

export interface QuizAnalytics {
  totalQuestions: number
  correctAnswers: number
  wrongAnswers: number
  score: number
  passed: boolean
  timeSpent?: number
  attempt: number
}

export interface CourseAnalytics {
  courseId: string
  totalEnrollments: number
  activeEnrollments: number
  completedEnrollments: number
  dropoutRate: number
  averageCompletionTime: number
  averageQuizScore: number
  mostCommonMistakes: {
    questionId: string
    question: string
    wrongAnswerRate: number
  }[]
}

export interface LearningPath {
  id: string
  name: string
  description: string
  courses: {
    courseId: string
    order: number
    isRequired: boolean
    prerequisites?: string[]
  }[]
  estimatedDuration: number
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
}

// ================================
// CONSTANTS
// ================================

export const COURSE_TYPES = ['MICROLEARNING', 'EDUCATIVO'] as const

export const ENROLLMENT_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const

export const BADGE_TYPES = [
  'PRONTUARIO_SEGURO',
  'ATENDIMENTO_EXCELENTE',
  'COMPLIANCE_LGPD',
  'GESTAO_RISCOS',
] as const

export const BADGE_LEVELS = ['BASICO', 'INTERMEDIARIO', 'AVANCADO'] as const

export const DEFAULT_PASSING_SCORE = 80 // 80%

export const MAX_QUIZ_ATTEMPTS = 3

export const CERTIFICATE_VALIDITY_MONTHS = 12

// ================================
// ERROR TYPES
// ================================

export enum EducationErrorCode {
  COURSE_NOT_FOUND = 'COURSE_NOT_FOUND',
  LESSON_NOT_FOUND = 'LESSON_NOT_FOUND',
  ENROLLMENT_NOT_FOUND = 'ENROLLMENT_NOT_FOUND',
  QUIZ_NOT_FOUND = 'QUIZ_NOT_FOUND',
  CERTIFICATE_NOT_FOUND = 'CERTIFICATE_NOT_FOUND',
  ALREADY_ENROLLED = 'ALREADY_ENROLLED',
  MAX_ATTEMPTS_REACHED = 'MAX_ATTEMPTS_REACHED',
  QUIZ_NOT_PASSED = 'QUIZ_NOT_PASSED',
  COURSE_NOT_PUBLISHED = 'COURSE_NOT_PUBLISHED',
  ENROLLMENT_NOT_ACTIVE = 'ENROLLMENT_NOT_ACTIVE',
  INVALID_QUIZ_ANSWERS = 'INVALID_QUIZ_ANSWERS',
  CERTIFICATE_ALREADY_ISSUED = 'CERTIFICATE_ALREADY_ISSUED',
  INSUFFICIENT_PROGRESS = 'INSUFFICIENT_PROGRESS',
}

export interface EducationError extends Error {
  code: EducationErrorCode
  statusCode: number
}

// ================================
// CMS CONTENT TYPES
// ================================

// REQUEST TYPES
export interface CreateCourseContentRequest {
  tipo: ContentType
  titulo: string
  descricao?: string
  conteudo: {
    video_url?: string
    video_provider?: 'youtube' | 'vimeo' | 'upload'
    documento_url?: string
    duracao_minutos?: number
    thumbnail?: string
  }
  quiz?: QuizContentRequest
  tags: string[]
  nivel: ContentLevel
  ordem: number
}

export interface UpdateCourseContentRequest {
  titulo?: string
  descricao?: string
  conteudo?: {
    video_url?: string
    video_provider?: 'youtube' | 'vimeo' | 'upload'
    documento_url?: string
    duracao_minutos?: number
    thumbnail?: string
  }
  quiz?: QuizContentRequest
  tags?: string[]
  nivel?: ContentLevel
  ordem?: number
  ativo?: boolean
}

export interface QuizContentRequest {
  questoes: {
    tipo: 'multipla_escolha' | 'verdadeiro_falso' | 'multipla_resposta'
    enunciado: string
    opcoes: {
      texto: string
      correta: boolean
      explicacao?: string
    }[]
    peso: number
    ordem: number
  }[]
  configuracao: {
    nota_minima: number
    tentativas_maximas?: number
    tempo_limite_minutos?: number
    embaralhar_questoes: boolean
    embaralhar_opcoes: boolean
    mostrar_feedback_imediato: boolean
  }
}

export interface CreateVideoEducativoRequest {
  titulo: string
  descricao?: string
  categoria: VideoCategory
  videoUrl: string
  duracao: number
  recursosAdicionais?: {
    tipo: 'pdf' | 'link' | 'artigo'
    titulo: string
    url: string
  }[]
  relacionados?: string[]
  comentariosHabilitados?: boolean
}

export interface UpdateVideoEducativoRequest {
  titulo?: string
  descricao?: string
  categoria?: VideoCategory
  videoUrl?: string
  duracao?: number
  recursosAdicionais?: {
    tipo: 'pdf' | 'link' | 'artigo'
    titulo: string
    url: string
  }[]
  relacionados?: string[]
  comentariosHabilitados?: boolean
  ativo?: boolean
}

export interface ContentFilters {
  tipo?: ContentType
  nivel?: ContentLevel
  ativo?: boolean
  publicado?: boolean
  search?: string
  tags?: string[]
}

export interface VideoFilters {
  categoria?: VideoCategory
  ativo?: boolean
  search?: string
}

export interface ExportContentRequest {
  format: 'csv' | 'xlsx' | 'pdf'
  filters?: ContentFilters
  includeAnalytics?: boolean
  dateRange?: {
    start: Date
    end: Date
  }
}

// RESPONSE TYPES
export interface CourseContentResponse extends CourseContent {
  tenant?: {
    id: string
    name: string
  }
  visualizacoes?: number
  curtidas?: number
  ultimaVisualizacao?: Date
}

export interface CourseContentDetailResponse extends CourseContentResponse {
  versions?: ContentVersionResponse[]
  analytics?: ContentAnalytics
}

export interface VideoEducativoResponse extends VideoEducativo {
  tenant?: {
    id: string
    name: string
  }
  analytics?: VideoAnalytics
}

export interface ContentUploadResponse extends ContentUpload {
  tenant?: {
    id: string
    name: string
  }
}

export interface ContentVersionResponse extends ContentVersion {
  author?: {
    id: string
    name: string
  }
}

// SERVICE TYPES
export interface CreateCourseContentData {
  tenantId?: string
  tipo: ContentType
  titulo: string
  descricao?: string
  conteudo: object
  quiz?: object
  tags: string[]
  nivel: ContentLevel
  ordem: number
}

export interface CreateVideoEducativoData {
  tenantId?: string
  titulo: string
  descricao?: string
  categoria: VideoCategory
  videoUrl: string
  duracao: number
  recursosAdicionais?: object
  relacionados?: string[]
  comentariosHabilitados: boolean
}

export interface ContentUploadData {
  tenantId?: string
  originalName: string
  fileName: string
  mimeType: string
  size: number
  url: string
  thumbnailUrl?: string
  duration?: number
  resolution?: string
}

// ANALYTICS TYPES
export interface ContentAnalytics {
  totalViews: number
  uniqueViews: number
  averageViewTime: number
  completionRate: number
  likes: number
  dislikes: number
  shares: number
  comments: number
  monthlyViews: {
    month: string
    views: number
    uniqueViews: number
  }[]
}

export interface VideoAnalytics {
  visualizacoes: number
  curtidas: number
  tempoMedioVisualizacao: number
  taxaCompartilhamento: number
  comentarios: number
  engajamento: number
  demografico: {
    faixaEtaria: { [key: string]: number }
    localizacao: { [key: string]: number }
  }
}

// UTILITY TYPES
export interface ContentEngagement {
  contentId: string
  userId: string
  action: 'view' | 'like' | 'dislike' | 'share' | 'comment'
  timestamp: Date
  metadata?: object
}

export interface QuizStatistics {
  totalAttempts: number
  averageScore: number
  passRate: number
  commonMistakes: {
    questionIndex: number
    wrongAnswers: number
    mostCommonWrongAnswer: string
  }[]
}

// CONSTANTS
export const CONTENT_TYPES = ['VIDEO_QUIZ', 'VIDEO_INFO', 'DOCUMENTO', 'PODCAST'] as const

export const CONTENT_LEVELS = ['BASICO', 'INTERMEDIARIO', 'AVANCADO'] as const

export const VIDEO_CATEGORIES = ['DICA', 'ATUALIZACAO', 'CASO_PRATICO', 'LEGISLACAO'] as const

export const VIDEO_PROVIDERS = ['youtube', 'vimeo', 'upload'] as const

export const VIDEO_TYPES = ['UPLOADED', 'YOUTUBE', 'VIMEO'] as const

export const QUIZ_QUESTION_TYPES = [
  'multipla_escolha',
  'verdadeiro_falso',
  'multipla_resposta',
] as const

export const RESOURCE_TYPES = ['pdf', 'link', 'artigo'] as const

// ERROR CODES
export enum CMSErrorCode {
  CONTENT_NOT_FOUND = 'CONTENT_NOT_FOUND',
  VIDEO_NOT_FOUND = 'VIDEO_NOT_FOUND',
  UPLOAD_NOT_FOUND = 'UPLOAD_NOT_FOUND',
  INVALID_FILE_TYPE = 'INVALID_FILE_TYPE',
  FILE_TOO_LARGE = 'FILE_TOO_LARGE',
  UPLOAD_FAILED = 'UPLOAD_FAILED',
  PROCESSING_FAILED = 'PROCESSING_FAILED',
  INVALID_QUIZ_STRUCTURE = 'INVALID_QUIZ_STRUCTURE',
  CONTENT_ALREADY_PUBLISHED = 'CONTENT_ALREADY_PUBLISHED',
  CANNOT_DELETE_PUBLISHED_CONTENT = 'CANNOT_DELETE_PUBLISHED_CONTENT',
  INVALID_VIDEO_URL = 'INVALID_VIDEO_URL',
  PROVIDER_NOT_SUPPORTED = 'PROVIDER_NOT_SUPPORTED',
}
