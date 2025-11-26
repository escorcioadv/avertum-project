// Rotas para Gestão Educacional - Treinamentos e Certificações

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { educationService } from './education-service'
import type {
  ContentFilters,
  CourseFilters,
  // CMS Types
  CreateCourseContentRequest,
  CreateCourseRequest,
  CreateLessonRequest,
  CreateQuizQuestionRequest,
  CreateVideoEducativoRequest,
  EnrollmentFilters,
  EnrollmentRequest,
  QuizSubmissionRequest,
  UpdateCourseContentRequest,
  UpdateCourseRequest,
  UpdateVideoEducativoRequest,
  VideoFilters,
} from './education-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreateCourseRouteRequest extends FastifyRequest {
  body: CreateCourseRequest
}

interface UpdateCourseRouteRequest extends FastifyRequest {
  params: { courseId: string }
  body: UpdateCourseRequest
}

interface GetCourseRequest extends FastifyRequest {
  params: { courseId: string }
  query: { includeDetails?: boolean }
}

interface ListCoursesRequest extends FastifyRequest {
  query: CourseFilters & {
    page?: number
    limit?: number
  }
}

interface CreateLessonRouteRequest extends FastifyRequest {
  params: { courseId: string }
  body: CreateLessonRequest
}

interface GetLessonsRequest extends FastifyRequest {
  params: { courseId: string }
}

interface EnrollmentRouteRequest extends FastifyRequest {
  params: { courseId: string }
  body: EnrollmentRequest
}

interface GetEnrollmentRequest extends FastifyRequest {
  params: { enrollmentId: string }
}

interface ListEnrollmentsRequest extends FastifyRequest {
  query: EnrollmentFilters & {
    page?: number
    limit?: number
  }
}

interface UpdateProgressRequest extends FastifyRequest {
  params: { enrollmentId: string }
  body: { progress: number }
}

interface GetQuizRequest extends FastifyRequest {
  params: { courseId: string }
}

interface SubmitQuizRequest extends FastifyRequest {
  params: { enrollmentId: string }
  body: QuizSubmissionRequest
}

interface CreateQuizQuestionRouteRequest extends FastifyRequest {
  params: { courseId: string }
  body: CreateQuizQuestionRequest
}

interface GetCertificateRequest extends FastifyRequest {
  params: { certificateId: string }
}

interface VerifyCertificateRequest extends FastifyRequest {
  params: { verificationCode: string }
}

interface RenewCertificateRequest extends FastifyRequest {
  params: { certificateId: string }
}

interface GetUserProgressRequest extends FastifyRequest {
  query: { userId?: string }
}

interface FileUploadRequest extends FastifyRequest {
  file(): Promise<
    | {
        mimetype: string
        filename: string
        fields?: { [key: string]: { value: string } }
        toBuffer(): Promise<Buffer>
      }
    | undefined
  >
}

// ================================
// ROUTE SCHEMAS
// ================================

const createCourseSchema = {
  body: {
    type: 'object',
    required: ['name', 'type'],
    properties: {
      name: { type: 'string', minLength: 3, maxLength: 200 },
      description: { type: 'string', maxLength: 1000 },
      duration: { type: 'integer', minimum: 1 },
      type: { type: 'string', enum: ['MICROLEARNING', 'EDUCATIVO'] },
      passingScore: { type: 'integer', minimum: 1, maximum: 100 },
      isPublished: { type: 'boolean' },
      videoUrl: { type: 'string' },
      tags: {
        type: 'array',
        items: { type: 'string' }
      },
      objectives: {
        type: 'array',
        items: { type: 'string' }
      },
      tenantIds: {
        type: 'array',
        items: { type: 'string' }
      },
    },
  },
}

const updateCourseSchema = {
  params: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 3, maxLength: 200 },
      description: { type: 'string', maxLength: 1000 },
      duration: { type: 'integer', minimum: 1 },
      type: { type: 'string', enum: ['MICROLEARNING', 'EDUCATIVO'] },
      passingScore: { type: 'integer', minimum: 1, maximum: 100 },
      isActive: { type: 'boolean' },
      isPublished: { type: 'boolean' },
      videoUrl: { type: 'string' },
      tags: {
        type: 'array',
        items: { type: 'string' }
      },
      objectives: {
        type: 'array',
        items: { type: 'string' }
      },
      tenantIds: {
        type: 'array',
        items: { type: 'string' }
      },
    },
  },
}

const listCoursesSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      type: { type: 'string', enum: ['MICROLEARNING', 'EDUCATIVO'] },
      isPublished: { type: 'boolean' },
      isActive: { type: 'boolean' },
      search: { type: 'string', maxLength: 100 },
    },
  },
}

const createLessonSchema = {
  params: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['title', 'order'],
    properties: {
      title: { type: 'string', minLength: 3, maxLength: 200 },
      description: { type: 'string', maxLength: 1000 },
      videoUrl: { type: 'string', format: 'uri' },
      content: { type: 'string', maxLength: 10000 },
      duration: { type: 'integer', minimum: 1 },
      order: { type: 'integer', minimum: 1 },
    },
  },
}

const enrollmentSchema = {
  params: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: { type: 'string' },
    },
  },
}

const updateProgressSchema = {
  params: {
    type: 'object',
    required: ['enrollmentId'],
    properties: {
      enrollmentId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['progress'],
    properties: {
      progress: { type: 'integer', minimum: 0, maximum: 100 },
    },
  },
}

const submitQuizSchema = {
  params: {
    type: 'object',
    required: ['enrollmentId'],
    properties: {
      enrollmentId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['answers'],
    properties: {
      answers: {
        type: 'array',
        items: {
          type: 'object',
          required: ['questionId', 'answer'],
          properties: {
            questionId: { type: 'string' },
            answer: { type: 'string' },
          },
        },
        minItems: 1,
      },
    },
  },
}

const createQuizQuestionSchema = {
  params: {
    type: 'object',
    required: ['courseId'],
    properties: {
      courseId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['question', 'options', 'correctAnswer'],
    properties: {
      question: { type: 'string', minLength: 10, maxLength: 500 },
      options: {
        type: 'array',
        items: { type: 'string' },
        minItems: 2,
        maxItems: 5,
      },
      correctAnswer: { type: 'string' },
      explanation: { type: 'string', maxLength: 1000 },
      order: { type: 'integer', minimum: 1 },
    },
  },
}

export default async function educationRoutes(fastify: FastifyInstance) {
  // ================================
  // PUBLIC COURSE CATALOG
  // ================================

  // List public courses (global only)
  fastify.get<ListCoursesRequest>(
    '/api/public/courses',
    {
      schema: listCoursesSchema,
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, ...filters } = request.query

        const result = await educationService.listCourses(
          undefined, // No tenant - global courses only
          { ...filters, isPublished: true },
          page,
          limit
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List public courses error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get public course details
  fastify.get<GetCourseRequest>(
    '/api/public/courses/:courseId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['courseId'],
          properties: {
            courseId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const course = await educationService.getCourse(
          request.params.courseId,
          undefined, // No tenant - global courses only
          true // Include details
        )

        // Only return published courses
        if (!course.isPublished) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
          return
        }

        await reply.send(course)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
        } else {
          fastify.log.error('Get public course error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // COURSE MANAGEMENT (ADMIN)
  // ================================

  // Create course
  fastify.post<CreateCourseRouteRequest>(
    '/api/courses',
    {
      schema: createCourseSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_CREATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const course = await educationService.createCourse({
          tenantId: request.user?.tenantId,
          name: request.body.name,
          description: request.body.description,
          duration: request.body.duration,
          type: request.body.type,
          passingScore: request.body.passingScore,
          isPublished: request.body.isPublished,
          videoUrl: request.body.videoUrl,
          tags: request.body.tags,
          objectives: request.body.objectives,
          tenantIds: request.body.tenantIds,
        })

        await reply.status(201).send(course)
      } catch (error) {
        fastify.log.error('Create course error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // List courses (internal)
  fastify.get<ListCoursesRequest>(
    '/api/courses',
    {
      schema: listCoursesSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, ...filters } = request.query

        const result = await educationService.listCourses(
          request.user?.tenantId,
          filters,
          page,
          limit
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List courses error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get course details (internal)
  fastify.get<GetCourseRequest>(
    '/api/courses/:courseId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['courseId'],
          properties: {
            courseId: { type: 'string' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            includeDetails: { type: 'boolean', default: false },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const course = await educationService.getCourse(
          request.params.courseId,
          request.user?.tenantId,
          request.query.includeDetails || false
        )

        await reply.send(course)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
        } else {
          fastify.log.error('Get course error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Update course
  fastify.patch<UpdateCourseRouteRequest>(
    '/api/courses/:courseId',
    {
      schema: updateCourseSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const course = await educationService.updateCourse(
          request.params.courseId,
          request.user?.tenantId,
          request.body
        )

        await reply.send(course)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
        } else {
          // Log detalhado para diagnóstico
          fastify.log.error({
            err: error,
            message: error?.message || 'Unknown error',
            stack: error?.stack,
            courseId: request.params.courseId,
            body: request.body,
            userTenantId: request.user?.tenantId,
            userRole: request.user?.role,
            errorName: error?.name,
            errorConstructor: error?.constructor?.name,
            timestamp: new Date().toISOString()
          }, 'Update course error - Full details')

          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // LESSON MANAGEMENT
  // ================================

  // Create lesson
  fastify.post<CreateLessonRouteRequest>(
    '/api/courses/:courseId/lessons',
    {
      schema: createLessonSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const lesson = await educationService.createLesson({
          courseId: request.params.courseId,
          title: request.body.title,
          description: request.body.description,
          videoUrl: request.body.videoUrl,
          content: request.body.content,
          duration: request.body.duration,
          order: request.body.order,
        })

        await reply.status(201).send(lesson)
      } catch (error) {
        fastify.log.error('Create lesson error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get course lessons
  fastify.get<GetLessonsRequest>(
    '/api/courses/:courseId/lessons',
    {
      schema: {
        params: {
          type: 'object',
          required: ['courseId'],
          properties: {
            courseId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const lessons = await educationService.getLessons(
          request.params.courseId,
          request.user?.tenantId
        )

        await reply.send({ lessons })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
        } else {
          fastify.log.error('Get lessons error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // ENROLLMENT MANAGEMENT
  // ================================

  // Enroll in course
  fastify.post<EnrollmentRouteRequest>(
    '/api/courses/:courseId/enroll',
    {
      schema: enrollmentSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_ENROLL), requireTenant()],
    },
    async (request, reply) => {
      try {
        const enrollment = await educationService.enrollUser({
          tenantId: request.user?.tenantId,
          userId: request.user?.id,
          courseId: request.params.courseId,
        })

        await reply.status(201).send(enrollment)
      } catch (error) {
        if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Curso não encontrado',
          })
        } else {
          fastify.log.error('Enroll in course error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List enrollments
  fastify.get<ListEnrollmentsRequest>(
    '/api/enrollments',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: {
              type: 'string',
              enum: ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
            },
            courseId: { type: 'string' },
            userId: { type: 'string' },
            completed: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, ...filters } = request.query

        const result = await educationService.listEnrollments(
          request.user?.tenantId,
          filters,
          page,
          limit
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List enrollments error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get enrollment details
  fastify.get<GetEnrollmentRequest>(
    '/api/enrollments/:enrollmentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['enrollmentId'],
          properties: {
            enrollmentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const enrollment = await educationService.getEnrollment(
          request.params.enrollmentId,
          request.user?.tenantId
        )

        await reply.send(enrollment)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Inscrição não encontrada',
          })
        } else {
          fastify.log.error('Get enrollment error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Update enrollment progress
  fastify.patch<UpdateProgressRequest>(
    '/api/enrollments/:enrollmentId/progress',
    {
      schema: updateProgressSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const enrollment = await educationService.updateEnrollmentProgress(
          request.params.enrollmentId,
          request.user?.tenantId,
          request.body.progress
        )

        await reply.send(enrollment)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Inscrição não encontrada',
          })
        } else {
          fastify.log.error('Update progress error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // QUIZ MANAGEMENT
  // ================================

  // Get course quiz
  fastify.get<GetQuizRequest>(
    '/api/courses/:courseId/quiz',
    {
      schema: {
        params: {
          type: 'object',
          required: ['courseId'],
          properties: {
            courseId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const quiz = await educationService.getQuiz(request.params.courseId, request.user?.tenantId)

        await reply.send(quiz)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Get quiz error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Submit quiz
  fastify.post<SubmitQuizRequest>(
    '/api/enrollments/:enrollmentId/quiz/submit',
    {
      schema: submitQuizSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await educationService.submitQuiz(
          request.params.enrollmentId,
          request.user?.tenantId,
          {
            enrollmentId: request.params.enrollmentId,
            answers: request.body.answers,
          }
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 400 || error.statusCode === 404) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Submit quiz error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Create quiz question (admin)
  fastify.post<CreateQuizQuestionRouteRequest>(
    '/api/courses/:courseId/quiz/questions',
    {
      schema: createQuizQuestionSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_UPDATE), requireTenant()],
    },
    async (_request, reply) => {
      try {
        // TODO: Implement createQuizQuestion in service
        await reply.status(501).send({
          error: 'Funcionalidade não implementada',
        })
      } catch (error) {
        fastify.log.error('Create quiz question error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // CERTIFICATE MANAGEMENT
  // ================================

  // Get certificate
  fastify.get<GetCertificateRequest>(
    '/api/certificates/:certificateId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['certificateId'],
          properties: {
            certificateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const certificate = await educationService.getCertificate(
          request.params.certificateId,
          request.user?.tenantId
        )

        await reply.send(certificate)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Certificado não encontrado',
          })
        } else {
          fastify.log.error('Get certificate error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Verify certificate (public)
  fastify.get<VerifyCertificateRequest>(
    '/api/public/certificate/verify/:verificationCode',
    {
      schema: {
        params: {
          type: 'object',
          required: ['verificationCode'],
          properties: {
            verificationCode: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await educationService.verifyCertificate(request.params.verificationCode)

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Certificado não encontrado',
          })
        } else {
          fastify.log.error('Verify certificate error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Renew certificate
  fastify.post<RenewCertificateRequest>(
    '/api/certificates/:certificateId/renew',
    {
      schema: {
        params: {
          type: 'object',
          required: ['certificateId'],
          properties: {
            certificateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const renewedCertificate = await educationService.renewCertificate(
          request.params.certificateId,
          request.user?.tenantId
        )

        await reply.status(201).send({
          message: 'Certificado renovado com sucesso',
          certificate: renewedCertificate,
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Certificado não encontrado',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Renew certificate error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // PROGRESS & ANALYTICS
  // ================================

  // Get user progress
  fastify.get<GetUserProgressRequest>(
    '/api/progress',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const userId = request.query.userId || request.user?.id

        const progress = await educationService.getUserProgress(request.user?.tenantId, userId)

        await reply.send({ progress })
      } catch (error) {
        fastify.log.error('Get user progress error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get learning statistics
  fastify.get(
    '/api/learning/stats',
    {
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const stats = await educationService.getLearningStats(request.user?.tenantId)

        await reply.send(stats)
      } catch (error) {
        fastify.log.error('Get learning stats error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get user badges
  fastify.get(
    '/api/badges',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const userId = (request.query as unknown)?.userId || request.user?.id

        const badges = await educationService.getUserBadges(request.user?.tenantId, userId)

        await reply.send({ badges })
      } catch (error) {
        fastify.log.error('Get user badges error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // CMS CONTENT ROUTES
  // ================================

  // Create course content
  fastify.post(
    '/api/admin/content',
    {
      schema: {
        body: {
          type: 'object',
          required: ['tipo', 'titulo', 'conteudo', 'tags', 'nivel'],
          properties: {
            tipo: { type: 'string', enum: ['VIDEO_QUIZ', 'VIDEO_INFO', 'DOCUMENTO', 'PODCAST'] },
            titulo: { type: 'string' },
            descricao: { type: 'string' },
            conteudo: { type: 'object' },
            quiz: { type: 'object' },
            tags: { type: 'array', items: { type: 'string' } },
            nivel: { type: 'string', enum: ['BASICO', 'INTERMEDIARIO', 'AVANCADO'] },
            ordem: { type: 'number' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Body: CreateCourseContentRequest }>, reply) => {
      try {
        const content = await educationService.createCourseContent({
          tenantId: request.user?.tenantId,
          tipo: request.body.tipo,
          titulo: request.body.titulo,
          descricao: request.body.descricao,
          conteudo: request.body.conteudo,
          quiz: request.body.quiz,
          tags: request.body.tags,
          nivel: request.body.nivel,
          ordem: request.body.ordem || 0,
        })

        await reply.status(201).send(content)
      } catch (error) {
        fastify.log.error('Create course content error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Update course content
  fastify.patch(
    '/api/admin/content/:contentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          properties: {
            titulo: { type: 'string' },
            descricao: { type: 'string' },
            conteudo: { type: 'object' },
            quiz: { type: 'object' },
            tags: { type: 'array', items: { type: 'string' } },
            nivel: { type: 'string', enum: ['BASICO', 'INTERMEDIARIO', 'AVANCADO'] },
            ordem: { type: 'number' },
            ativo: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { contentId: string }
        Body: UpdateCourseContentRequest
      }>,
      reply
    ) => {
      try {
        const content = await educationService.updateCourseContent(
          request.params.contentId,
          request.user?.tenantId,
          request.body
        )

        await reply.send(content)
      } catch (error) {
        fastify.log.error('Update course content error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get course content
  fastify.get(
    '/api/admin/content/:contentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const content = await educationService.getCourseContent(
          request.params.contentId,
          request.user?.tenantId
        )

        await reply.send(content)
      } catch (error) {
        fastify.log.error('Get course content error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List course content
  fastify.get(
    '/api/admin/content',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            tipo: { type: 'string', enum: ['VIDEO_QUIZ', 'VIDEO_INFO', 'DOCUMENTO', 'PODCAST'] },
            nivel: { type: 'string', enum: ['BASICO', 'INTERMEDIARIO', 'AVANCADO'] },
            ativo: { type: 'boolean' },
            publicado: { type: 'boolean' },
            search: { type: 'string' },
            tags: { type: 'string' }, // comma-separated
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Querystring: ContentFilters }>, reply) => {
      try {
        const filters: ContentFilters = {
          ...request.query,
          tags: request.query.tags ? request.query.tags.split(',') : undefined,
        }

        const contents = await educationService.listCourseContent(request.user?.tenantId, filters)

        await reply.send({ contents })
      } catch (error) {
        fastify.log.error('List course content error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Publish content
  fastify.post(
    '/api/admin/content/:contentId/publish',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const content = await educationService.publishCourseContent(
          request.params.contentId,
          request.user?.tenantId
        )

        await reply.send(content)
      } catch (error) {
        fastify.log.error('Publish course content error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Unpublish content
  fastify.post(
    '/api/admin/content/:contentId/unpublish',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const content = await educationService.unpublishCourseContent(
          request.params.contentId,
          request.user?.tenantId
        )

        await reply.send(content)
      } catch (error) {
        fastify.log.error('Unpublish course content error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Delete content
  fastify.delete(
    '/api/admin/content/:contentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        await educationService.deleteCourseContent(request.params.contentId, request.user?.tenantId)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Delete course content error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // VIDEO EDUCATIVO ROUTES
  // ================================

  // Create video educativo
  fastify.post(
    '/api/admin/videos',
    {
      schema: {
        body: {
          type: 'object',
          required: ['titulo', 'categoria', 'videoUrl', 'duracao'],
          properties: {
            titulo: { type: 'string' },
            descricao: { type: 'string' },
            categoria: {
              type: 'string',
              enum: ['DICA', 'ATUALIZACAO', 'CASO_PRATICO', 'LEGISLACAO'],
            },
            videoUrl: { type: 'string' },
            duracao: { type: 'number' },
            recursosAdicionais: { type: 'array' },
            relacionados: { type: 'array', items: { type: 'string' } },
            comentariosHabilitados: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Body: CreateVideoEducativoRequest }>, reply) => {
      try {
        const video = await educationService.createVideoEducativo({
          tenantId: request.user?.tenantId,
          titulo: request.body.titulo,
          descricao: request.body.descricao,
          categoria: request.body.categoria,
          videoUrl: request.body.videoUrl,
          duracao: request.body.duracao,
          recursosAdicionais: request.body.recursosAdicionais,
          relacionados: request.body.relacionados,
          comentariosHabilitados: request.body.comentariosHabilitados ?? true,
        })

        await reply.status(201).send(video)
      } catch (error) {
        fastify.log.error('Create video educativo error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Update video educativo
  fastify.patch(
    '/api/admin/videos/:videoId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          properties: {
            titulo: { type: 'string' },
            descricao: { type: 'string' },
            categoria: {
              type: 'string',
              enum: ['DICA', 'ATUALIZACAO', 'CASO_PRATICO', 'LEGISLACAO'],
            },
            videoUrl: { type: 'string' },
            duracao: { type: 'number' },
            recursosAdicionais: { type: 'array' },
            relacionados: { type: 'array', items: { type: 'string' } },
            comentariosHabilitados: { type: 'boolean' },
            ativo: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { videoId: string }
        Body: UpdateVideoEducativoRequest
      }>,
      reply
    ) => {
      try {
        const video = await educationService.updateVideoEducativo(
          request.params.videoId,
          request.user?.tenantId,
          request.body
        )

        await reply.send(video)
      } catch (error) {
        fastify.log.error('Update video educativo error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get video educativo
  fastify.get(
    '/api/admin/videos/:videoId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { videoId: string } }>, reply) => {
      try {
        const video = await educationService.getVideoEducativo(
          request.params.videoId,
          request.user?.tenantId
        )

        await reply.send(video)
      } catch (error) {
        fastify.log.error('Get video educativo error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List videos educativos
  fastify.get(
    '/api/admin/videos',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            categoria: {
              type: 'string',
              enum: ['DICA', 'ATUALIZACAO', 'CASO_PRATICO', 'LEGISLACAO'],
            },
            ativo: { type: 'boolean' },
            search: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Querystring: VideoFilters }>, reply) => {
      try {
        const videos = await educationService.listVideosEducativos(
          request.user?.tenantId,
          request.query
        )

        await reply.send({ videos })
      } catch (error) {
        fastify.log.error('List videos educativos error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Delete video educativo
  fastify.delete(
    '/api/admin/videos/:videoId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { videoId: string } }>, reply) => {
      try {
        await educationService.deleteVideoEducativo(request.params.videoId, request.user?.tenantId)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Delete video educativo error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // VIDEO ENGAGEMENT ROUTES
  // ================================

  // Track video view
  fastify.post(
    '/api/content/:videoId/view',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { videoId: string } }>, reply) => {
      try {
        await educationService.trackVideoView(request.params.videoId, request.user?.id)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Track video view error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Like video
  fastify.post(
    '/api/content/:videoId/like',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { videoId: string } }>, reply) => {
      try {
        await educationService.likeVideo(request.params.videoId, request.user?.id)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Like video error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get content analytics
  fastify.get(
    '/api/content/:contentId/analytics',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const analytics = await educationService.getContentAnalytics(request.params.contentId)

        await reply.send(analytics)
      } catch (error) {
        fastify.log.error('Get content analytics error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // QUIZ EDITOR ROUTES
  // ================================

  // Create/Update quiz for course content
  fastify.post(
    '/api/admin/quiz',
    {
      schema: {
        body: {
          type: 'object',
          required: ['contentId', 'questoes', 'configuracao'],
          properties: {
            contentId: { type: 'string' },
            questoes: {
              type: 'array',
              items: {
                type: 'object',
                required: ['tipo', 'enunciado', 'opcoes', 'peso', 'ordem'],
                properties: {
                  tipo: {
                    type: 'string',
                    enum: ['multipla_escolha', 'verdadeiro_falso', 'multipla_resposta'],
                  },
                  enunciado: { type: 'string' },
                  opcoes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['texto', 'correta'],
                      properties: {
                        texto: { type: 'string' },
                        correta: { type: 'boolean' },
                        explicacao: { type: 'string' },
                      },
                    },
                  },
                  peso: { type: 'number' },
                  ordem: { type: 'number' },
                },
              },
            },
            configuracao: {
              type: 'object',
              required: ['nota_minima'],
              properties: {
                nota_minima: { type: 'number' },
                tentativas_maximas: { type: 'number' },
                tempo_limite_minutos: { type: 'number' },
                embaralhar_questoes: { type: 'boolean' },
                embaralhar_opcoes: { type: 'boolean' },
                mostrar_feedback_imediato: { type: 'boolean' },
              },
            },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Body: {
          contentId: string
          questoes: QuizContentRequest['questoes']
          configuracao: QuizContentRequest['configuracao']
        }
      }>,
      reply
    ) => {
      try {
        const quizData = {
          questoes: request.body.questoes,
          configuracao: request.body.configuracao,
        }

        const content = await educationService.updateCourseContent(
          request.body.contentId,
          request.user?.tenantId,
          { quiz: quizData }
        )

        await reply.send(content)
      } catch (error) {
        fastify.log.error('Create/Update quiz error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get quiz for course content
  fastify.get(
    '/api/admin/quiz/:contentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const content = await educationService.getCourseContent(
          request.params.contentId,
          request.user?.tenantId
        )

        if (!content.quiz) {
          await reply.status(404).send({
            error: 'Quiz não encontrado para este conteúdo',
          })
          return
        }

        await reply.send({
          contentId: content.id,
          quiz: content.quiz,
        })
      } catch (error) {
        fastify.log.error('Get quiz error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Preview quiz (validate structure without saving)
  fastify.post(
    '/api/admin/quiz/:contentId/preview',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['questoes', 'configuracao'],
          properties: {
            questoes: { type: 'array' },
            configuracao: { type: 'object' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { contentId: string }
        Body: {
          questoes: QuizContentRequest['questoes']
          configuracao: QuizContentRequest['configuracao']
        }
      }>,
      reply
    ) => {
      try {
        // Validate quiz structure
        const validation = await educationService.validateQuizStructure(
          request.body.questoes,
          request.body.configuracao
        )

        await reply.send({
          valid: validation.valid,
          errors: validation.errors,
          warnings: validation.warnings,
          statistics: validation.statistics,
        })
      } catch (error) {
        fastify.log.error('Preview quiz error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Validate quiz structure
  fastify.post(
    '/api/admin/quiz/:contentId/validate',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['questoes'],
          properties: {
            questoes: { type: 'array' },
            configuracao: { type: 'object' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { contentId: string }
        Body: {
          questoes: QuizContentRequest['questoes']
          configuracao?: QuizContentRequest['configuracao']
        }
      }>,
      reply
    ) => {
      try {
        // Detailed validation
        const validation = await educationService.validateQuizStructure(
          request.body.questoes,
          request.body.configuracao
        )

        await reply.send(validation)
      } catch (error) {
        fastify.log.error('Validate quiz error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Duplicate quiz from another content
  fastify.post(
    '/api/admin/quiz/:sourceContentId/duplicate/:targetContentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['sourceContentId', 'targetContentId'],
          properties: {
            sourceContentId: { type: 'string' },
            targetContentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { sourceContentId: string; targetContentId: string }
      }>,
      reply
    ) => {
      try {
        const sourceContent = await educationService.getCourseContent(
          request.params.sourceContentId,
          request.user?.tenantId
        )

        if (!sourceContent.quiz) {
          await reply.status(404).send({
            error: 'Quiz não encontrado no conteúdo origem',
          })
          return
        }

        const targetContent = await educationService.updateCourseContent(
          request.params.targetContentId,
          request.user?.tenantId,
          { quiz: sourceContent.quiz }
        )

        await reply.send(targetContent)
      } catch (error) {
        fastify.log.error('Duplicate quiz error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get quiz statistics for admin
  fastify.get(
    '/api/admin/quiz/:contentId/statistics',
    {
      schema: {
        params: {
          type: 'object',
          required: ['contentId'],
          properties: {
            contentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { contentId: string } }>, reply) => {
      try {
        const statistics = await educationService.getQuizStatistics(
          request.params.contentId,
          request.user?.tenantId
        )

        await reply.send(statistics)
      } catch (error) {
        fastify.log.error('Get quiz statistics error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // VIDEO UPLOAD & MANAGEMENT ROUTES
  // ================================

  // Upload video file
  fastify.post(
    '/api/admin/content/upload/video',
    {
      schema: {
        consumes: ['multipart/form-data'],
        body: {
          type: 'object',
          properties: {
            file: { type: 'object' },
            title: { type: 'string' },
            description: { type: 'string' },
          },
          required: ['file'],
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest, reply) => {
      try {
        const data = await request.file()

        if (!data) {
          await reply.status(400).send({
            error: 'Nenhum arquivo fornecido',
          })
          return
        }

        // Validate file type
        const allowedTypes = ['video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv']
        if (!allowedTypes.includes(data.mimetype)) {
          await reply.status(400).send({
            error: 'Tipo de arquivo não suportado. Use: MP4, AVI, MOV, WMV, FLV',
          })
          return
        }

        // Validate file size (max 500MB)
        const maxSize = 500 * 1024 * 1024 // 500MB
        const buffer = await data.toBuffer()

        if (buffer.length > maxSize) {
          await reply.status(400).send({
            error: 'Arquivo muito grande. Tamanho máximo: 500MB',
          })
          return
        }

        const upload = await educationService.processVideoUpload({
          tenantId: request.user?.tenantId,
          originalName: data.filename,
          mimeType: data.mimetype,
          size: buffer.length,
          buffer,
          title: data.fields?.title?.value,
          description: data.fields?.description?.value,
        })

        await reply.status(201).send(upload)
      } catch (error) {
        fastify.log.error('Upload video error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Upload thumbnail
  fastify.post(
    '/api/admin/content/upload/thumbnail',
    {
      schema: {
        consumes: ['multipart/form-data'],
        body: {
          type: 'object',
          properties: {
            file: { type: 'object' },
            videoId: { type: 'string' },
          },
          required: ['file', 'videoId'],
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FileUploadRequest, reply) => {
      try {
        const data = await request.file()

        if (!data) {
          await reply.status(400).send({
            error: 'Nenhum arquivo fornecido',
          })
          return
        }

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
        if (!allowedTypes.includes(data.mimetype)) {
          await reply.status(400).send({
            error: 'Tipo de arquivo não suportado. Use: JPEG, PNG, WebP',
          })
          return
        }

        const buffer = await data.toBuffer()
        const videoId = data.fields?.videoId?.value

        const upload = await educationService.processThumbnailUpload({
          tenantId: request.user?.tenantId,
          videoId,
          originalName: data.filename,
          mimeType: data.mimetype,
          size: buffer.length,
          buffer,
        })

        await reply.status(201).send(upload)
      } catch (error) {
        fastify.log.error('Upload thumbnail error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Import video from YouTube
  fastify.post(
    '/api/admin/content/import/youtube',
    {
      schema: {
        body: {
          type: 'object',
          required: ['url'],
          properties: {
            url: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Body: {
          url: string
          title?: string
          description?: string
        }
      }>,
      reply
    ) => {
      try {
        const upload = await educationService.importVideoFromYouTube({
          tenantId: request.user?.tenantId,
          url: request.body.url,
          title: request.body.title,
          description: request.body.description,
        })

        await reply.status(201).send(upload)
      } catch (error) {
        fastify.log.error('Import YouTube video error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Import video from Vimeo
  fastify.post(
    '/api/admin/content/import/vimeo',
    {
      schema: {
        body: {
          type: 'object',
          required: ['url'],
          properties: {
            url: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Body: {
          url: string
          title?: string
          description?: string
        }
      }>,
      reply
    ) => {
      try {
        const upload = await educationService.importVideoFromVimeo({
          tenantId: request.user?.tenantId,
          url: request.body.url,
          title: request.body.title,
          description: request.body.description,
        })

        await reply.status(201).send(upload)
      } catch (error) {
        fastify.log.error('Import Vimeo video error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get upload status
  fastify.get(
    '/api/admin/content/upload/:uploadId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['uploadId'],
          properties: {
            uploadId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { uploadId: string } }>, reply) => {
      try {
        const upload = await educationService.getContentUpload(
          request.params.uploadId,
          request.user?.tenantId
        )

        await reply.send(upload)
      } catch (error) {
        fastify.log.error('Get upload status error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List uploads
  fastify.get(
    '/api/admin/content/uploads',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            processed: { type: 'boolean' },
            limit: { type: 'number', minimum: 1, maximum: 100 },
            offset: { type: 'number', minimum: 0 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Querystring: {
          processed?: boolean
          limit?: number
          offset?: number
        }
      }>,
      reply
    ) => {
      try {
        const uploads = await educationService.listContentUploads(request.user?.tenantId, {
          processed: request.query.processed,
          limit: request.query.limit || 50,
          offset: request.query.offset || 0,
        })

        await reply.send({ uploads })
      } catch (error) {
        fastify.log.error('List uploads error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Delete upload
  fastify.delete(
    '/api/admin/content/upload/:uploadId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['uploadId'],
          properties: {
            uploadId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { uploadId: string } }>, reply) => {
      try {
        await educationService.deleteContentUpload(request.params.uploadId, request.user?.tenantId)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Delete upload error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Reprocess video (generate thumbnails, extract metadata, etc.)
  fastify.post(
    '/api/admin/content/upload/:uploadId/reprocess',
    {
      schema: {
        params: {
          type: 'object',
          required: ['uploadId'],
          properties: {
            uploadId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { uploadId: string } }>, reply) => {
      try {
        const upload = await educationService.reprocessVideo(
          request.params.uploadId,
          request.user?.tenantId
        )

        await reply.send(upload)
      } catch (error) {
        fastify.log.error('Reprocess video error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get video processing progress
  fastify.get(
    '/api/admin/content/upload/:uploadId/progress',
    {
      schema: {
        params: {
          type: 'object',
          required: ['uploadId'],
          properties: {
            uploadId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.ADMIN_FULL), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { uploadId: string } }>, reply) => {
      try {
        const progress = await educationService.getVideoProcessingProgress(
          request.params.uploadId,
          request.user?.tenantId
        )

        await reply.send(progress)
      } catch (error) {
        fastify.log.error('Get video processing progress error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // PUBLIC EDUCATIONAL VIDEOS (Etapa 25.5)
  // ================================

  // List public educational videos (for users)
  fastify.get(
    '/api/content/videos',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            categoria: {
              type: 'string',
              enum: ['DICA', 'ATUALIZACAO', 'CASO_PRATICO', 'LEGISLACAO'],
            },
            search: { type: 'string' },
            limit: { type: 'number', minimum: 1, maximum: 50 },
            offset: { type: 'number', minimum: 0 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Querystring: {
          categoria?: VideoCategory
          search?: string
          limit?: number
          offset?: number
        }
      }>,
      reply
    ) => {
      try {
        const videos = await educationService.getPublicEducationalVideos(request.user?.tenantId, {
          categoria: request.query.categoria,
          search: request.query.search,
          limit: request.query.limit || 20,
          offset: request.query.offset || 0,
        })

        await reply.send({ videos })
      } catch (error) {
        fastify.log.error('List public educational videos error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get single educational video (for users)
  fastify.get(
    '/api/content/videos/:videoId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (request: FastifyRequest<{ Params: { videoId: string } }>, reply) => {
      try {
        const video = await educationService.getPublicEducationalVideo(
          request.params.videoId,
          request.user?.tenantId,
          request.user?.id
        )

        await reply.send(video)
      } catch (error) {
        fastify.log.error('Get public educational video error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Add comment to video
  fastify.post(
    '/api/content/videos/:videoId/comment',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['comment'],
          properties: {
            comment: { type: 'string', minLength: 1, maxLength: 500 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { videoId: string }
        Body: { comment: string }
      }>,
      reply
    ) => {
      try {
        const result = await educationService.addVideoComment(
          request.params.videoId,
          request.user?.id,
          request.body.comment
        )

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Add video comment error:', error)
        if ((error as unknown).statusCode) {
          await reply.status((error as unknown).statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get video comments
  fastify.get(
    '/api/content/videos/:videoId/comments',
    {
      schema: {
        params: {
          type: 'object',
          required: ['videoId'],
          properties: {
            videoId: { type: 'string' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'number', minimum: 1, maximum: 100 },
            offset: { type: 'number', minimum: 0 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Params: { videoId: string }
        Querystring: { limit?: number; offset?: number }
      }>,
      reply
    ) => {
      try {
        const comments = await educationService.getVideoComments(request.params.videoId, {
          limit: request.query.limit || 50,
          offset: request.query.offset || 0,
        })

        await reply.send({ comments })
      } catch (error) {
        fastify.log.error('Get video comments error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get recommended videos based on viewing history
  fastify.get(
    '/api/content/videos/recommendations',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'number', minimum: 1, maximum: 20 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COURSE_READ), requireTenant()],
    },
    async (
      request: FastifyRequest<{
        Querystring: { limit?: number }
      }>,
      reply
    ) => {
      try {
        const recommendations = await educationService.getVideoRecommendations(
          request.user?.id,
          request.user?.tenantId,
          request.query.limit || 10
        )

        await reply.send({ recommendations })
      } catch (error) {
        fastify.log.error('Get video recommendations error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // COURSE METADATA ROUTES (Categories & Instructors)
  // ================================

  // Get course categories (public endpoint for frontend)
  fastify.get(
    '/api/course-categories',
    async (request, reply) => {
      try {
        // Mock data for now - can be replaced with database call
        const categories = [
          'Direito Civil',
          'Direito Penal',
          'Direito Trabalhista',
          'Direito Tributário',
          'Direito Empresarial',
          'Direito Constitucional',
          'Direito Administrativo',
          'Direito Internacional',
          'Compliance',
          'LGPD'
        ]

        await reply.send(categories)
      } catch (error) {
        fastify.log.error('Get course categories error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get course instructors (public endpoint for frontend)
  fastify.get(
    '/api/course-instructors',
    async (request, reply) => {
      try {
        // Mock data for now - can be replaced with database call
        const instructors = [
          'Dr. Ana Silva',
          'Prof. Carlos Santos',
          'Dra. Maria Oliveira',
          'Prof. João Ferreira',
          'Dra. Patricia Costa',
          'Prof. Roberto Lima',
          'Dra. Fernanda Rocha',
          'Prof. Eduardo Alves'
        ]

        await reply.send(instructors)
      } catch (error) {
        fastify.log.error('Get course instructors error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )
}
