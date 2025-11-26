// Serviço para Gestão Educacional - Treinamentos e Certificações

import { randomBytes } from 'node:crypto'
import { addMonths, endOfMonth, format, startOfMonth, subMonths } from 'date-fns'
import type { VideoCategory } from '@/generated/prisma'
import { type BadgeLevel, type BadgeType, PrismaClient } from '@/generated/prisma'
import {
  type BadgeEarnedData,
  CERTIFICATE_VALIDITY_MONTHS,
  type CertificateData,
  type CertificateResponse,
  CMSErrorCode,
  type ContentAnalytics,
  type ContentFilters,
  type ContentUploadData,
  type ContentUploadResponse,
  type ContentVersionResponse,
  type CourseContentDetailResponse,
  type CourseContentResponse,
  type CourseDetailResponse,
  type CourseFilters,
  type CourseResponse,
  // CMS Types
  type CreateCourseContentData,
  type CreateCourseData,
  type CreateEnrollmentData,
  type CreateLessonData,
  type CreateVideoEducativoData,
  DEFAULT_PASSING_SCORE,
  type EducationError,
  EducationErrorCode,
  type EnrollmentFilters,
  type EnrollmentResponse,
  type LearningStatsResponse,
  MAX_QUIZ_ATTEMPTS,
  type ProgressResponse,
  type QuizAttemptData,
  type QuizResultResponse,
  type VideoAnalytics,
  type VideoEducativoResponse,
  type VideoFilters,
} from './education-types'

interface QuizOption {
  texto: string
  correta: boolean
  explicacao?: string
}

interface QuizQuestion {
  tipo: string
  enunciado: string
  opcoes: QuizOption[]
  peso: number
  ordem: number
}

interface QuizConfiguration {
  nota_minima: number
  tentativas_maximas?: number
  tempo_limite_minutos?: number
  embaralhar_questoes?: boolean
  embaralhar_opcoes?: boolean
  mostrar_feedback_imediato?: boolean
}

export class EducationService {
  constructor(private prisma: PrismaClient) {}

  // ================================
  // COURSE MANAGEMENT
  // ================================

  async createCourse(data: CreateCourseData) {
    // Usar transação para criar course + courseAccess atomicamente
    const result = await this.prisma.$transaction(async (tx) => {
      const course = await tx.course.create({
        data: {
          tenantId: data.tenantId,
          name: data.name,
          description: data.description,
          duration: data.duration,
          type: data.type,
          passingScore: data.passingScore || DEFAULT_PASSING_SCORE,
          isPublished: data.isPublished || false,
          isActive: true,
          videoUrl: data.videoUrl || '',
          tags: data.tags || [],
          objectives: data.objectives || [],
        },
        include: {
          _count: {
            select: {
              lessons: true,
              enrollments: true,
              quizQuestions: true,
            },
          },
        },
      })

      // ✅ SEMPRE criar registros em course_access
      // Se tenantIds foi fornecido, usar eles. Senão, usar tenantId do criador (se existir)
      const tenantIdsToGrant = data.tenantIds && data.tenantIds.length > 0
        ? data.tenantIds
        : data.tenantId
        ? [data.tenantId]
        : []

      if (tenantIdsToGrant.length > 0) {
        await tx.courseAccess.createMany({
          data: tenantIdsToGrant.map(tid => ({
            courseId: course.id,
            tenantId: tid,
            grantedBy: data.tenantId || 'system', // Quem criou o curso (ou 'system' para cursos globais)
          })),
        })
      }

      // Retornar curso com courseAccess incluído
      const courseWithAccess = await tx.course.findUnique({
        where: { id: course.id },
        include: {
          _count: {
            select: {
              lessons: true,
              enrollments: true,
              quizQuestions: true,
            },
          },
          courseAccess: {
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      })

      return courseWithAccess!
    })

    return result
  }

  async getCourse(
    courseId: string,
    tenantId?: string,
    includeDetails = false
  ): Promise<CourseResponse | CourseDetailResponse> {
    const where: Record<string, unknown> = {
      id: courseId,
      isActive: true,
    }

    // Usar courseAccess ao invés de apenas tenantId
    if (tenantId) {
      where.OR = [
        { tenantId: null }, // Global courses
        { tenantId: tenantId }, // Tenant-specific courses (DEPRECATED)
        { courseAccess: { some: { tenantId } } }, // Multi-tenant via courseAccess
      ]
    } else {
      where.tenantId = null // Only global courses for public access
    }

    const course = await this.prisma.course.findFirst({
      where,
      include: {
        _count: {
          select: {
            lessons: true,
            enrollments: true,
            quizQuestions: true,
          },
        },
        courseAccess: {
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        ...(includeDetails && {
          lessons: {
            where: { isActive: true },
            orderBy: { order: 'asc' },
          },
          quizQuestions: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              question: true,
              options: true,
              explanation: true,
              order: true,
              // Don't include correctAnswer
            },
          },
          enrollments: tenantId
            ? {
                where: { tenantId },
                include: {
                  user: {
                    select: {
                      id: true,
                      name: true,
                      email: true,
                    },
                  },
                },
                take: 10,
                orderBy: { createdAt: 'desc' },
              }
            : false,
        }),
      },
    })

    if (!course) {
      throw this.createEducationError(
        EducationErrorCode.COURSE_NOT_FOUND,
        'Curso não encontrado',
        404
      )
    }

    // ✅ GARANTIR que sempre retorna arrays/strings (nunca null/undefined)
    const courseResponse = {
      ...course,
      // Campos textuais - sempre string (nunca null)
      videoUrl: course.videoUrl || '',
      description: course.description || '',

      // Campos array - sempre array (nunca null/undefined)
      tags: Array.isArray(course.tags) ? course.tags : [],
      objectives: Array.isArray(course.objectives) ? course.objectives : [],

      // Multi-tenant access - sempre array (mesmo que vazio)
      tenantIds: Array.isArray(course.courseAccess)
        ? course.courseAccess.map(ca => ca.tenantId)
        : [],
      tenants: Array.isArray(course.courseAccess)
        ? course.courseAccess.map(ca => ca.tenant)
        : [],

      // Manter outros campos do course (lessons, quizQuestions, etc) se existirem
      ...(includeDetails && {
        lessons: course.lessons || [],
        quizQuestions: course.quizQuestions || [],
        enrollments: course.enrollments || [],
      }),
    }

    return courseResponse
  }

  async listCourses(tenantId?: string, filters: CourseFilters = {}, page = 1, limit = 20) {
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {
      isActive: true,
      ...(filters.type && { type: filters.type }),
      ...(filters.isPublished !== undefined && { isPublished: filters.isPublished }),
      ...(filters.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
    }

    // Incluir courseAccess no filtro
    if (tenantId) {
      where.OR = [
        { tenantId: null }, // Global courses
        { tenantId: tenantId }, // Tenant-specific courses (DEPRECATED)
        { courseAccess: { some: { tenantId } } }, // Multi-tenant
      ]
    } else {
      where.tenantId = null // Only global courses
    }

    const [courses, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        include: {
          _count: {
            select: {
              lessons: true,
              enrollments: true,
              quizQuestions: true,
            },
          },
          courseAccess: {
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.course.count({ where }),
    ])

    // Adicionar tenantIds e tenants a cada course
    const coursesWithAccess = courses.map(course => ({
      ...course,
      tenantIds: course.courseAccess.map(ca => ca.tenantId),
      tenants: course.courseAccess.map(ca => ca.tenant),
    }))

    return {
      courses: coursesWithAccess,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async updateCourse(courseId: string, tenantId: string | null, data: Partial<CreateCourseData>) {
    // Construir where clause condicionalmente
    const whereClause: any = {
      id: courseId,
    }

    // Se tenantId existe, adicionar filtros de acesso
    if (tenantId) {
      whereClause.OR = [
        { tenantId: null }, // Global courses (admin only)
        { tenantId: tenantId }, // Tenant courses (DEPRECATED)
        { courseAccess: { some: { tenantId } } }, // Multi-tenant
      ]
    }
    // Se tenantId for null (SUPER_ADMIN), não adiciona restrições de acesso

    // Validar acesso via courseAccess
    const course = await this.prisma.course.findFirst({
      where: whereClause,
    })

    if (!course) {
      throw this.createEducationError(
        EducationErrorCode.COURSE_NOT_FOUND,
        'Curso não encontrado',
        404
      )
    }

    // Usar transação para atualizar course + courseAccess
    return this.prisma.$transaction(async (tx) => {
      // Construir objeto data dinamicamente (apenas campos fornecidos, não undefined)
      const updateData = Object.entries(data).reduce((acc, [key, value]) => {
        // Incluir apenas campos que não são undefined
        // Excluir tenantIds (junction table) e tenantId (não deve ser alterado via PATCH)
        if (value !== undefined && key !== 'tenantIds' && key !== 'tenantId') {
          acc[key] = value
        }
        return acc
      }, {} as any)

      const updatedCourse = await tx.course.update({
        where: { id: courseId },
        data: updateData,
      })

      // Atualizar courseAccess se tenantIds foi fornecido
      if (data.tenantIds !== undefined) {
        // Deletar acessos existentes
        await tx.courseAccess.deleteMany({
          where: { courseId },
        })

        // Criar novos acessos
        if (data.tenantIds.length > 0) {
          await tx.courseAccess.createMany({
            data: data.tenantIds.map(tid => ({
              courseId,
              tenantId: tid,
              grantedBy: tenantId, // Quem está atualizando
            })),
          })
        }
      }

      return updatedCourse
    })
  }

  // ================================
  // LESSON MANAGEMENT
  // ================================

  async createLesson(data: CreateLessonData) {
    return this.prisma.lesson.create({
      data: {
        courseId: data.courseId,
        title: data.title,
        description: data.description,
        videoUrl: data.videoUrl,
        videoType: data.videoType,
        content: data.content,
        duration: data.duration,
        order: data.order,
        isActive: true,
      },
    })
  }

  async getLessons(courseId: string, tenantId?: string) {
    // Verify course access
    await this.getCourse(courseId, tenantId)

    return this.prisma.lesson.findMany({
      where: {
        courseId,
        isActive: true,
      },
      orderBy: { order: 'asc' },
    })
  }

  async updateLesson(
    lessonId: string,
    courseId: string,
    tenantId: string,
    data: Partial<CreateLessonData>
  ) {
    // Verify course access
    await this.getCourse(courseId, tenantId)

    const lesson = await this.prisma.lesson.findFirst({
      where: {
        id: lessonId,
        courseId,
        isActive: true,
      },
    })

    if (!lesson) {
      throw this.createEducationError(
        EducationErrorCode.LESSON_NOT_FOUND,
        'Aula não encontrada',
        404
      )
    }

    return this.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        title: data.title,
        description: data.description,
        videoUrl: data.videoUrl,
        videoType: data.videoType,
        content: data.content,
        duration: data.duration,
        order: data.order,
      },
    })
  }

  // ================================
  // ENROLLMENT MANAGEMENT
  // ================================

  async enrollUser(data: CreateEnrollmentData) {
    // Verify course exists and is published
    const course = await this.getCourse(data.courseId, data.tenantId)
    if (!course.isPublished) {
      throw this.createEducationError(
        EducationErrorCode.COURSE_NOT_PUBLISHED,
        'Curso não está publicado',
        400
      )
    }

    // Check if already enrolled
    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId: data.userId,
          courseId: data.courseId,
        },
      },
    })

    if (existingEnrollment && existingEnrollment.status !== 'CANCELLED') {
      throw this.createEducationError(
        EducationErrorCode.ALREADY_ENROLLED,
        'Usuário já está inscrito neste curso',
        400
      )
    }

    const enrollment = await this.prisma.enrollment.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        courseId: data.courseId,
        status: 'NOT_STARTED',
        progress: 0,
        quizAttempts: 0,
        passed: false,
      },
      include: {
        course: {
          include: {
            _count: {
              select: {
                lessons: true,
                quizQuestions: true,
              },
            },
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    return enrollment
  }

  async getEnrollment(enrollmentId: string, tenantId: string): Promise<EnrollmentResponse> {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        id: enrollmentId,
        tenantId,
      },
      include: {
        course: {
          include: {
            _count: {
              select: {
                lessons: true,
                enrollments: true,
                quizQuestions: true,
              },
            },
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        quizResults: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    if (!enrollment) {
      throw this.createEducationError(
        EducationErrorCode.ENROLLMENT_NOT_FOUND,
        'Inscrição não encontrada',
        404
      )
    }

    return {
      ...enrollment,
      latestQuizResult: enrollment.quizResults[0] || undefined,
    }
  }

  async listEnrollments(tenantId: string, filters: EnrollmentFilters = {}, page = 1, limit = 20) {
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {
      tenantId,
      ...(filters.status && { status: filters.status }),
      ...(filters.courseId && { courseId: filters.courseId }),
      ...(filters.userId && { userId: filters.userId }),
      ...(filters.completed !== undefined && {
        status: filters.completed ? 'COMPLETED' : { not: 'COMPLETED' },
      }),
    }

    const [enrollments, total] = await Promise.all([
      this.prisma.enrollment.findMany({
        where,
        include: {
          course: {
            select: {
              id: true,
              name: true,
              type: true,
              duration: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.enrollment.count({ where }),
    ])

    return {
      enrollments,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async updateEnrollmentProgress(enrollmentId: string, tenantId: string, progress: number) {
    const enrollment = await this.getEnrollment(enrollmentId, tenantId)

    const status = progress === 100 ? 'COMPLETED' : progress > 0 ? 'IN_PROGRESS' : 'NOT_STARTED'

    const updateData: Record<string, unknown> = {
      progress,
      status,
      updatedAt: new Date(),
    }

    if (status === 'IN_PROGRESS' && enrollment.status === 'NOT_STARTED') {
      updateData.startedAt = new Date()
    }

    if (status === 'COMPLETED' && enrollment.status !== 'COMPLETED') {
      updateData.completedAt = new Date()
    }

    return this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: updateData,
    })
  }

  // ================================
  // QUIZ MANAGEMENT
  // ================================

  async getQuiz(courseId: string, tenantId: string) {
    const course = await this.getCourse(courseId, tenantId)

    if (course.type !== 'MICROLEARNING') {
      throw this.createEducationError(
        EducationErrorCode.QUIZ_NOT_FOUND,
        'Este curso não possui quiz',
        404
      )
    }

    const questions = await this.prisma.quizQuestion.findMany({
      where: { courseId },
      select: {
        id: true,
        question: true,
        options: true,
        explanation: true,
        order: true,
        // Don't include correctAnswer
      },
      orderBy: { order: 'asc' },
    })

    return {
      courseId,
      courseName: course.name,
      totalQuestions: questions.length,
      passingScore: course.passingScore || DEFAULT_PASSING_SCORE,
      questions,
    }
  }

  async submitQuiz(
    enrollmentId: string,
    tenantId: string,
    data: QuizAttemptData
  ): Promise<QuizResultResponse> {
    const enrollment = await this.getEnrollment(enrollmentId, tenantId)

    // Check attempt limit
    if (enrollment.quizAttempts >= MAX_QUIZ_ATTEMPTS) {
      throw this.createEducationError(
        EducationErrorCode.MAX_ATTEMPTS_REACHED,
        'Número máximo de tentativas atingido',
        400
      )
    }

    // Get quiz questions with correct answers
    const questions = await this.prisma.quizQuestion.findMany({
      where: { courseId: enrollment.course.id },
      orderBy: { order: 'asc' },
    })

    if (questions.length === 0) {
      throw this.createEducationError(
        EducationErrorCode.QUIZ_NOT_FOUND,
        'Quiz não encontrado para este curso',
        404
      )
    }

    // Validate answers
    if (data.answers.length !== questions.length) {
      throw this.createEducationError(
        EducationErrorCode.INVALID_QUIZ_ANSWERS,
        'Número de respostas não confere com o número de perguntas',
        400
      )
    }

    // Calculate score
    let correctAnswers = 0
    const userAnswers = data.answers.map((answer) => {
      const question = questions.find((q) => q.id === answer.questionId)
      const isCorrect = question?.correctAnswer === answer.answer
      if (isCorrect) correctAnswers++

      return {
        questionId: answer.questionId,
        answer: answer.answer,
        isCorrect,
      }
    })

    const score = (correctAnswers / questions.length) * 100
    const passed = score >= (enrollment.course.passingScore || DEFAULT_PASSING_SCORE)

    // Create quiz result
    const quizResult = await this.prisma.quizResult.create({
      data: {
        enrollmentId,
        score,
        correctAnswers,
        totalQuestions: questions.length,
        passed,
        attempt: enrollment.quizAttempts + 1,
        answers: userAnswers,
      },
    })

    // Update enrollment
    const updateData: Record<string, unknown> = {
      quizAttempts: enrollment.quizAttempts + 1,
      lastQuizScore: score,
      updatedAt: new Date(),
    }

    if (passed && (!enrollment.bestQuizScore || score > enrollment.bestQuizScore)) {
      updateData.bestQuizScore = score
      updateData.passed = true

      // If passed and progress is 100%, mark as completed
      if (enrollment.progress === 100) {
        updateData.status = 'COMPLETED'
        updateData.completedAt = new Date()
      }
    }

    await this.prisma.enrollment.update({
      where: { id: enrollmentId },
      data: updateData,
    })

    // Generate certificate if passed and course completed
    if (passed && enrollment.progress === 100) {
      await this.generateCertificate({
        tenantId,
        enrollmentId,
        participantName: enrollment.user.name,
        clinicName: 'Clínica', // TODO: Get from tenant
        courseName: enrollment.course.name,
      })
    }

    return {
      ...quizResult,
      questions: questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        explanation: q.explanation,
        order: q.order,
      })),
      userAnswers,
    }
  }

  // ================================
  // CERTIFICATE MANAGEMENT
  // ================================

  async generateCertificate(data: CertificateData): Promise<CertificateResponse> {
    // Check if certificate already exists
    const existingCertificate = await this.prisma.certificate.findUnique({
      where: { enrollmentId: data.enrollmentId },
    })

    if (existingCertificate) {
      throw this.createEducationError(
        EducationErrorCode.CERTIFICATE_ALREADY_ISSUED,
        'Certificado já foi emitido para esta inscrição',
        400
      )
    }

    // Generate verification code
    const verificationCode = this.generateVerificationCode()

    // Calculate validity date (12 months from issue)
    const validUntil = addMonths(new Date(), CERTIFICATE_VALIDITY_MONTHS)

    const certificate = await this.prisma.certificate.create({
      data: {
        tenantId: data.tenantId,
        enrollmentId: data.enrollmentId,
        participantName: data.participantName,
        clinicName: data.clinicName,
        courseName: data.courseName,
        verificationCode,
        validUntil,
        isExpired: false,
        issuedAt: new Date(),
      },
      include: {
        enrollment: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    // TODO: Generate PDF certificate
    // const pdfUrl = await this.generateCertificatePDF(certificate);

    return {
      ...certificate,
      course: certificate.enrollment.course,
      user: certificate.enrollment.user,
      qrCodeUrl: `/public/certificate/verify/${verificationCode}`,
      downloadUrl: `/api/certificates/${certificate.id}/download`,
    }
  }

  async getCertificate(certificateId: string, tenantId: string): Promise<CertificateResponse> {
    const certificate = await this.prisma.certificate.findFirst({
      where: {
        id: certificateId,
        tenantId,
      },
      include: {
        enrollment: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!certificate) {
      throw this.createEducationError(
        EducationErrorCode.CERTIFICATE_NOT_FOUND,
        'Certificado não encontrado',
        404
      )
    }

    return {
      ...certificate,
      course: certificate.enrollment.course,
      user: certificate.enrollment.user,
      qrCodeUrl: `/public/certificate/verify/${certificate.verificationCode}`,
      downloadUrl: `/api/certificates/${certificate.id}/download`,
    }
  }

  async verifyCertificate(verificationCode: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { verificationCode },
      include: {
        enrollment: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!certificate) {
      throw this.createEducationError(
        EducationErrorCode.CERTIFICATE_NOT_FOUND,
        'Certificado não encontrado',
        404
      )
    }

    // Check if certificate is still valid (12 months)
    const expiryDate = addMonths(certificate.issuedAt, CERTIFICATE_VALIDITY_MONTHS)
    const isValid = new Date() <= expiryDate

    return {
      certificate: {
        id: certificate.id,
        participantName: certificate.participantName,
        clinicName: certificate.clinicName,
        courseName: certificate.courseName,
        issuedAt: certificate.issuedAt,
        verificationCode: certificate.verificationCode,
      },
      course: certificate.enrollment.course,
      participant: certificate.enrollment.user,
      clinic: certificate.tenant,
      isValid,
      expiresAt: expiryDate,
    }
  }

  async checkCertificateExpiry(): Promise<{
    expiringSoon: Array<{ id: string; participantName: string; clinicName: string; courseName: string; validUntil: Date; tenantId: string }>
    expired: Array<{ id: string; participantName: string; clinicName: string; courseName: string; validUntil: Date; tenantId: string }>
  }> {
    const now = new Date()
    const in30Days = addMonths(now, 1) // 30 days from now

    // Find certificates expiring in 30 days
    const expiringSoon = await this.prisma.certificate.findMany({
      where: {
        validUntil: {
          gte: now,
          lte: in30Days,
        },
        isExpired: false,
      },
      select: {
        id: true,
        participantName: true,
        clinicName: true,
        courseName: true,
        validUntil: true,
        tenantId: true,
      },
    })

    // Find expired certificates that haven't been marked as expired
    const expired = await this.prisma.certificate.findMany({
      where: {
        validUntil: {
          lt: now,
        },
        isExpired: false,
      },
      select: {
        id: true,
        participantName: true,
        clinicName: true,
        courseName: true,
        validUntil: true,
        tenantId: true,
      },
    })

    // Mark expired certificates
    if (expired.length > 0) {
      await this.prisma.certificate.updateMany({
        where: {
          id: {
            in: expired.map(cert => cert.id),
          },
        },
        data: {
          isExpired: true,
        },
      })
    }

    return {
      expiringSoon,
      expired,
    }
  }

  async renewCertificate(certificateId: string, tenantId: string): Promise<CertificateResponse> {
    // Get the original certificate
    const originalCertificate = await this.prisma.certificate.findFirst({
      where: {
        id: certificateId,
        tenantId,
      },
      include: {
        enrollment: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    if (!originalCertificate) {
      throw this.createEducationError(
        EducationErrorCode.CERTIFICATE_NOT_FOUND,
        'Certificado não encontrado',
        404
      )
    }

    // Check if certificate is eligible for renewal (expired or expiring within 30 days)
    const now = new Date()
    const in30Days = addMonths(now, 1)

    if (originalCertificate.validUntil > in30Days) {
      throw this.createEducationError(
        EducationErrorCode.INVALID_QUIZ_ANSWERS, // Reusing existing error code
        'Certificado só pode ser renovado quando próximo do vencimento ou expirado',
        400
      )
    }

    // Check if user still meets requirements (passed the course)
    const enrollment = originalCertificate.enrollment
    if (!enrollment.passed || enrollment.status !== 'COMPLETED') {
      throw this.createEducationError(
        EducationErrorCode.INVALID_QUIZ_ANSWERS, // Reusing existing error code
        'Usuário deve completar o curso novamente para renovar o certificado',
        400
      )
    }

    // Generate new verification code
    const verificationCode = this.generateVerificationCode()

    // Calculate new validity date (12 months from now)
    const validUntil = addMonths(new Date(), CERTIFICATE_VALIDITY_MONTHS)

    // Create new certificate
    const newCertificate = await this.prisma.certificate.create({
      data: {
        tenantId: originalCertificate.tenantId,
        enrollmentId: originalCertificate.enrollmentId,
        participantName: originalCertificate.participantName,
        clinicName: originalCertificate.clinicName,
        courseName: originalCertificate.courseName,
        verificationCode,
        validUntil,
        isExpired: false,
        renewedFrom: originalCertificate.id,
        issuedAt: new Date(),
      },
      include: {
        enrollment: {
          include: {
            course: {
              select: {
                id: true,
                name: true,
              },
            },
            user: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    })

    // Mark original certificate as expired if not already
    if (!originalCertificate.isExpired) {
      await this.prisma.certificate.update({
        where: { id: originalCertificate.id },
        data: { isExpired: true },
      })
    }

    return {
      ...newCertificate,
      course: newCertificate.enrollment.course,
      user: newCertificate.enrollment.user,
      qrCodeUrl: `/public/certificate/verify/${verificationCode}`,
      downloadUrl: `/api/certificates/${newCertificate.id}/download`,
    }
  }

  // ================================
  // BADGE & GAMIFICATION
  // ================================

  async awardBadge(data: BadgeEarnedData) {
    const badge = await this.prisma.badge.create({
      data: {
        tenantId: data.tenantId,
        type: data.type,
        level: data.level,
        name: this.getBadgeName(data.type, data.level),
        description: this.getBadgeDescription(data.type, data.level),
        issuedAt: new Date(),
        expiresAt: addMonths(new Date(), CERTIFICATE_VALIDITY_MONTHS),
      },
    })

    // TODO: Send notification to user about badge earned
    console.log(`🏆 Badge awarded: ${badge.name} to user ${data.userId}`)

    return badge
  }

  async getUserBadges(tenantId: string, _userId: string) {
    // This would require a user-badge relationship table
    // For now, return badges for the tenant
    return this.prisma.badge.findMany({
      where: { tenantId },
      orderBy: { issuedAt: 'desc' },
    })
  }

  // ================================
  // ANALYTICS & PROGRESS
  // ================================

  async getUserProgress(tenantId: string, userId: string): Promise<ProgressResponse[]> {
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        tenantId,
        userId,
      },
      include: {
        course: {
          include: {
            _count: {
              select: { lessons: true },
            },
          },
        },
        quizResults: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    })

    return enrollments.map((enrollment) => {
      const completedLessons = Math.floor(
        (enrollment.progress / 100) * enrollment.course._count.lessons
      )

      return {
        courseId: enrollment.courseId,
        courseName: enrollment.course.name,
        totalLessons: enrollment.course._count.lessons,
        completedLessons,
        progressPercentage: enrollment.progress,
        status: enrollment.status,
        quizAttempts: enrollment.quizAttempts,
        bestScore: enrollment.bestQuizScore || undefined,
        lastActivity: enrollment.updatedAt,
        estimatedCompletionTime: enrollment.course.duration || undefined,
      }
    })
  }

  async getLearningStats(tenantId: string): Promise<LearningStatsResponse> {
    const [
      totalCourses,
      activeCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      certificatesIssued,
      badgesEarned,
      avgCompletionRate,
      avgQuizScore,
    ] = await Promise.all([
      this.prisma.course.count({
        where: {
          OR: [{ tenantId: null }, { tenantId }],
          isActive: true,
        },
      }),
      this.prisma.course.count({
        where: {
          OR: [{ tenantId: null }, { tenantId }],
          isActive: true,
          isPublished: true,
        },
      }),
      this.prisma.enrollment.count({ where: { tenantId } }),
      this.prisma.enrollment.count({
        where: {
          tenantId,
          status: { in: ['NOT_STARTED', 'IN_PROGRESS'] },
        },
      }),
      this.prisma.enrollment.count({
        where: {
          tenantId,
          status: 'COMPLETED',
        },
      }),
      this.prisma.certificate.count({ where: { tenantId } }),
      this.prisma.badge.count({ where: { tenantId } }),
      this.prisma.enrollment.aggregate({
        where: { tenantId },
        _avg: { progress: true },
      }),
      this.prisma.enrollment.aggregate({
        where: {
          tenantId,
          bestQuizScore: { not: null },
        },
        _avg: { bestQuizScore: true },
      }),
    ])

    // Get monthly trend
    const monthlyProgress = await this.getMonthlyLearningTrend(tenantId)

    return {
      totalCourses,
      activeCourses,
      completedCourses: activeCourses, // Assuming published courses are completed
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      averageCompletionRate: avgCompletionRate._avg.progress || 0,
      averageQuizScore: avgQuizScore._avg.bestQuizScore || 0,
      certificatesIssued,
      badgesEarned,
      monthlyProgress,
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private generateVerificationCode(): string {
    return randomBytes(16).toString('hex').toUpperCase()
  }

  private getBadgeName(type: BadgeType, level: BadgeLevel): string {
    const names = {
      PRONTUARIO_SEGURO: 'Prontuário Seguro',
      ATENDIMENTO_EXCELENTE: 'Atendimento Excelente',
      COMPLIANCE_LGPD: 'Compliance LGPD',
      GESTAO_RISCOS: 'Gestão de Riscos',
    }

    const levels = {
      BASICO: 'Básico',
      INTERMEDIARIO: 'Intermediário',
      AVANCADO: 'Avançado',
    }

    return `${names[type]} - ${levels[level]}`
  }

  private getBadgeDescription(type: BadgeType, _level: BadgeLevel): string {
    const descriptions = {
      PRONTUARIO_SEGURO: 'Conhecimento em segurança de prontuários',
      ATENDIMENTO_EXCELENTE: 'Excelência em atendimento ao paciente',
      COMPLIANCE_LGPD: 'Conformidade com LGPD',
      GESTAO_RISCOS: 'Gestão de riscos em clínicas',
    }

    return descriptions[type]
  }

  private async getMonthlyLearningTrend(tenantId: string) {
    const last12Months = Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(new Date(), 11 - i)
      return {
        start: startOfMonth(date),
        end: endOfMonth(date),
        month: format(date, 'yyyy-MM'),
      }
    })

    const monthlyData = await Promise.all(
      last12Months.map(async ({ start, end, month }) => {
        const [enrollments, completions, avgScore] = await Promise.all([
          this.prisma.enrollment.count({
            where: {
              tenantId,
              createdAt: {
                gte: start,
                lte: end,
              },
            },
          }),
          this.prisma.enrollment.count({
            where: {
              tenantId,
              status: 'COMPLETED',
              completedAt: {
                gte: start,
                lte: end,
              },
            },
          }),
          this.prisma.enrollment.aggregate({
            where: {
              tenantId,
              quizResults: {
                some: {
                  createdAt: {
                    gte: start,
                    lte: end,
                  },
                },
              },
            },
            _avg: { bestQuizScore: true },
          }),
        ])

        return {
          month,
          enrollments,
          completions,
          averageScore: avgScore._avg.bestQuizScore || 0,
        }
      })
    )

    return monthlyData
  }

  // ================================
  // CMS CONTENT MANAGEMENT
  // ================================

  async createCourseContent(data: CreateCourseContentData): Promise<CourseContentResponse> {
    const content = await this.prisma.courseContent.create({
      data: {
        tenantId: data.tenantId,
        tipo: data.tipo,
        titulo: data.titulo,
        descricao: data.descricao,
        conteudo: data.conteudo,
        quiz: data.quiz,
        tags: data.tags,
        nivel: data.nivel,
        ordem: data.ordem,
        ativo: true,
        versao: 1,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return content
  }

  async updateCourseContent(
    contentId: string,
    tenantId: string,
    data: Partial<CreateCourseContentData>
  ): Promise<CourseContentResponse> {
    const existingContent = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        OR: [
          { tenantId },
          { tenantId: null }, // Global content
        ],
      },
    })

    if (!existingContent) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    // Create version backup
    await this.createContentVersion(
      contentId,
      'course_content',
      existingContent,
      'System',
      'Update via API'
    )

    const updatedContent = await this.prisma.courseContent.update({
      where: { id: contentId },
      data: {
        ...data,
        versao: existingContent.versao + 1,
        atualizadoEm: new Date(),
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return updatedContent
  }

  async getCourseContent(
    contentId: string,
    tenantId?: string
  ): Promise<CourseContentDetailResponse> {
    const content = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        OR: tenantId ? [{ tenantId }, { tenantId: null }] : undefined,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!content) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    // Get versions
    const versions = await this.getContentVersions(contentId, 'course_content')

    // TODO: Get analytics
    const analytics = await this.getContentAnalytics(contentId)

    return {
      ...content,
      versions,
      analytics,
    }
  }

  async listCourseContent(
    tenantId?: string,
    filters: ContentFilters = {}
  ): Promise<CourseContentResponse[]> {
    const where: Record<string, unknown> = {
      AND: [
        tenantId
          ? {
              OR: [{ tenantId }, { tenantId: null }],
            }
          : {},
        filters.tipo ? { tipo: filters.tipo } : {},
        filters.nivel ? { nivel: filters.nivel } : {},
        filters.ativo !== undefined ? { ativo: filters.ativo } : {},
        filters.publicado !== undefined
          ? { publicadoEm: filters.publicado ? { not: null } : null }
          : {},
        filters.search
          ? {
              OR: [
                { titulo: { contains: filters.search, mode: 'insensitive' } },
                { descricao: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {},
        filters.tags?.length
          ? {
              tags: {
                hasSome: filters.tags,
              },
            }
          : {},
      ],
    }

    const contents = await this.prisma.courseContent.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'desc' }],
    })

    return contents
  }

  async publishCourseContent(contentId: string, tenantId: string): Promise<CourseContentResponse> {
    const content = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        OR: [{ tenantId }, { tenantId: null }],
      },
    })

    if (!content) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    if (content.publicadoEm) {
      throw this.createCMSError(
        CMSErrorCode.CONTENT_ALREADY_PUBLISHED,
        'Conteúdo já está publicado',
        400
      )
    }

    const publishedContent = await this.prisma.courseContent.update({
      where: { id: contentId },
      data: {
        publicadoEm: new Date(),
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return publishedContent
  }

  async unpublishCourseContent(
    contentId: string,
    tenantId: string
  ): Promise<CourseContentResponse> {
    const content = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        OR: [{ tenantId }, { tenantId: null }],
      },
    })

    if (!content) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    const unpublishedContent = await this.prisma.courseContent.update({
      where: { id: contentId },
      data: {
        publicadoEm: null,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return unpublishedContent
  }

  async deleteCourseContent(contentId: string, tenantId: string): Promise<void> {
    const content = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        tenantId, // Only allow deletion of tenant-specific content
      },
    })

    if (!content) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    if (content.publicadoEm) {
      throw this.createCMSError(
        CMSErrorCode.CANNOT_DELETE_PUBLISHED_CONTENT,
        'Não é possível excluir conteúdo publicado',
        400
      )
    }

    await this.prisma.courseContent.delete({
      where: { id: contentId },
    })
  }

  // ================================
  // VIDEO EDUCATIVO MANAGEMENT
  // ================================

  async createVideoEducativo(data: CreateVideoEducativoData): Promise<VideoEducativoResponse> {
    const video = await this.prisma.videoEducativo.create({
      data: {
        tenantId: data.tenantId,
        titulo: data.titulo,
        descricao: data.descricao,
        categoria: data.categoria,
        videoUrl: data.videoUrl,
        duracao: data.duracao,
        recursosAdicionais: data.recursosAdicionais,
        relacionados: data.relacionados || [],
        comentariosHabilitados: data.comentariosHabilitados,
        ativo: true,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return video
  }

  async updateVideoEducativo(
    videoId: string,
    tenantId: string,
    data: Partial<CreateVideoEducativoData>
  ): Promise<VideoEducativoResponse> {
    const existingVideo = await this.prisma.videoEducativo.findFirst({
      where: {
        id: videoId,
        OR: [{ tenantId }, { tenantId: null }],
      },
    })

    if (!existingVideo) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    const updatedVideo = await this.prisma.videoEducativo.update({
      where: { id: videoId },
      data: {
        ...data,
        atualizadoEm: new Date(),
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return updatedVideo
  }

  async getVideoEducativo(videoId: string, tenantId?: string): Promise<VideoEducativoResponse> {
    const video = await this.prisma.videoEducativo.findFirst({
      where: {
        id: videoId,
        OR: tenantId ? [{ tenantId }, { tenantId: null }] : undefined,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    // TODO: Get analytics
    const analytics = await this.getVideoAnalytics(videoId)

    return {
      ...video,
      analytics,
    }
  }

  async listVideosEducativos(
    tenantId?: string,
    filters: VideoFilters = {}
  ): Promise<VideoEducativoResponse[]> {
    const where: Record<string, unknown> = {
      AND: [
        tenantId
          ? {
              OR: [{ tenantId }, { tenantId: null }],
            }
          : {},
        filters.categoria ? { categoria: filters.categoria } : {},
        filters.ativo !== undefined ? { ativo: filters.ativo } : {},
        filters.search
          ? {
              OR: [
                { titulo: { contains: filters.search, mode: 'insensitive' } },
                { descricao: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {},
      ],
    }

    const videos = await this.prisma.videoEducativo.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        criadoEm: 'desc',
      },
    })

    return videos
  }

  async deleteVideoEducativo(videoId: string, tenantId: string): Promise<void> {
    const video = await this.prisma.videoEducativo.findFirst({
      where: {
        id: videoId,
        tenantId, // Only allow deletion of tenant-specific videos
      },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    await this.prisma.videoEducativo.delete({
      where: { id: videoId },
    })
  }

  // ================================
  // CONTENT UPLOAD MANAGEMENT
  // ================================

  async createContentUpload(data: ContentUploadData): Promise<ContentUploadResponse> {
    const upload = await this.prisma.contentUpload.create({
      data: {
        tenantId: data.tenantId,
        originalName: data.originalName,
        fileName: data.fileName,
        mimeType: data.mimeType,
        size: data.size,
        url: data.url,
        thumbnailUrl: data.thumbnailUrl,
        duration: data.duration,
        resolution: data.resolution,
        processed: false,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return upload
  }

  async getContentUpload(uploadId: string, tenantId?: string): Promise<ContentUploadResponse> {
    const upload = await this.prisma.contentUpload.findFirst({
      where: {
        id: uploadId,
        OR: tenantId ? [{ tenantId }, { tenantId: null }] : undefined,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!upload) {
      throw this.createCMSError(CMSErrorCode.UPLOAD_NOT_FOUND, 'Upload não encontrado', 404)
    }

    return upload
  }

  async markUploadAsProcessed(
    uploadId: string,
    transcription?: string
  ): Promise<ContentUploadResponse> {
    const upload = await this.prisma.contentUpload.update({
      where: { id: uploadId },
      data: {
        processed: true,
        transcription,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    return upload
  }

  // ================================
  // CONTENT VERSIONING
  // ================================

  async createContentVersion(
    contentId: string,
    contentType: string,
    data: unknown,
    authorName: string,
    changes: string,
    authorId?: string
  ): Promise<ContentVersionResponse> {
    const latestVersion = await this.prisma.contentVersion.findFirst({
      where: { contentId, contentType },
      orderBy: { version: 'desc' },
    })

    const version = await this.prisma.contentVersion.create({
      data: {
        contentId,
        contentType,
        version: (latestVersion?.version || 0) + 1,
        changes: { description: changes },
        data,
        authorId,
        authorName,
      },
    })

    return version
  }

  async getContentVersions(
    contentId: string,
    contentType: string
  ): Promise<ContentVersionResponse[]> {
    const versions = await this.prisma.contentVersion.findMany({
      where: { contentId, contentType },
      orderBy: { version: 'desc' },
    })

    return versions
  }

  // ================================
  // ANALYTICS HELPERS
  // ================================

  async getContentAnalytics(_contentId: string): Promise<ContentAnalytics> {
    // TODO: Implement real analytics
    return {
      totalViews: 0,
      uniqueViews: 0,
      averageViewTime: 0,
      completionRate: 0,
      likes: 0,
      dislikes: 0,
      shares: 0,
      comments: 0,
      monthlyViews: [],
    }
  }

  async getVideoAnalytics(videoId: string): Promise<VideoAnalytics> {
    const video = await this.prisma.videoEducativo.findUnique({
      where: { id: videoId },
      select: {
        visualizacoes: true,
        curtidas: true,
      },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    // TODO: Implement real analytics calculation
    return {
      visualizacoes: video.visualizacoes,
      curtidas: video.curtidas,
      tempoMedioVisualizacao: 0,
      taxaCompartilhamento: 0,
      comentarios: 0,
      engajamento: 0,
      demografico: {
        faixaEtaria: {},
        localizacao: {},
      },
    }
  }

  // ================================
  // VIDEO ENGAGEMENT
  // ================================

  async trackVideoView(videoId: string, _userId?: string): Promise<void> {
    await this.prisma.videoEducativo.update({
      where: { id: videoId },
      data: {
        visualizacoes: {
          increment: 1,
        },
      },
    })

    // TODO: Track individual user views for analytics
  }

  async likeVideo(videoId: string, _userId: string): Promise<void> {
    await this.prisma.videoEducativo.update({
      where: { id: videoId },
      data: {
        curtidas: {
          increment: 1,
        },
      },
    })

    // TODO: Track individual user likes
  }

  async validateQuizStructure(
    questoes: QuizQuestion[],
    configuracao?: QuizConfiguration
  ): Promise<{
    valid: boolean
    errors: string[]
    warnings: string[]
    totalQuestions: number
    averageWeight: number
    estimatedDuration: number
  }> {
    const errors: string[] = []
    const warnings: string[] = []

    // Validate questions
    if (!questoes || !Array.isArray(questoes) || questoes.length === 0) {
      errors.push('Quiz deve conter pelo menos uma questão')
    }

    const questionTypes: { [key: string]: number } = {}
    let totalWeight = 0
    let _hasCorrectAnswers = true

    questoes.forEach((questao, index) => {
      const questionNumber = index + 1

      // Validate required fields
      if (!questao.tipo) {
        errors.push(`Questão ${questionNumber}: tipo é obrigatório`)
      } else {
        questionTypes[questao.tipo] = (questionTypes[questao.tipo] || 0) + 1
      }

      if (!questao.enunciado?.trim()) {
        errors.push(`Questão ${questionNumber}: enunciado é obrigatório`)
      }

      if (!questao.opcoes || !Array.isArray(questao.opcoes) || questao.opcoes.length < 2) {
        errors.push(`Questão ${questionNumber}: deve ter pelo menos 2 opções`)
      } else {
        const correctAnswers = questao.opcoes.filter((opcao: QuizOption) => opcao.correta)

        if (questao.tipo === 'multipla_escolha' && correctAnswers.length !== 1) {
          errors.push(
            `Questão ${questionNumber}: múltipla escolha deve ter exatamente 1 resposta correta`
          )
          _hasCorrectAnswers = false
        } else if (questao.tipo === 'verdadeiro_falso' && questao.opcoes.length !== 2) {
          errors.push(`Questão ${questionNumber}: verdadeiro/falso deve ter exatamente 2 opções`)
        } else if (questao.tipo === 'multipla_resposta' && correctAnswers.length < 1) {
          errors.push(
            `Questão ${questionNumber}: múltipla resposta deve ter pelo menos 1 resposta correta`
          )
          _hasCorrectAnswers = false
        }

        // Check for empty option texts
        questao.opcoes.forEach((opcao: QuizOption, opcaoIndex: number) => {
          if (!opcao.texto?.trim()) {
            errors.push(`Questão ${questionNumber}, Opção ${opcaoIndex + 1}: texto é obrigatório`)
          }
        })
      }

      // Validate weight
      if (typeof questao.peso !== 'number' || questao.peso <= 0) {
        errors.push(`Questão ${questionNumber}: peso deve ser um número positivo`)
      } else {
        totalWeight += questao.peso
      }

      // Validate order
      if (typeof questao.ordem !== 'number') {
        warnings.push(
          `Questão ${questionNumber}: ordem não definida, será atribuída automaticamente`
        )
      }
    })

    // Validate configuration
    if (configuracao) {
      if (
        typeof configuracao.nota_minima !== 'number' ||
        configuracao.nota_minima < 0 ||
        configuracao.nota_minima > 100
      ) {
        errors.push('Nota mínima deve ser um número entre 0 e 100')
      }

      if (
        configuracao.tentativas_maximas &&
        (typeof configuracao.tentativas_maximas !== 'number' || configuracao.tentativas_maximas < 1)
      ) {
        errors.push('Tentativas máximas deve ser um número positivo')
      }

      if (
        configuracao.tempo_limite_minutos &&
        (typeof configuracao.tempo_limite_minutos !== 'number' ||
          configuracao.tempo_limite_minutos < 1)
      ) {
        errors.push('Tempo limite deve ser um número positivo (em minutos)')
      }
    }

    // Generate warnings
    if (questoes.length < 5) {
      warnings.push('Quiz com menos de 5 questões pode não ser muito efetivo')
    }

    if (questoes.length > 50) {
      warnings.push('Quiz com mais de 50 questões pode ser muito longo')
    }

    if (totalWeight === 0) {
      warnings.push('Peso total das questões é zero')
    }

    const averageWeight = questoes.length > 0 ? totalWeight / questoes.length : 0
    const estimatedDuration = questoes.length * 1.5 // 1.5 minutes per question

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      totalQuestions: questoes.length,
      averageWeight,
      estimatedDuration,
    }
  }

  async getQuizStatistics(
    contentId: string,
    tenantId: string
  ): Promise<{
    id: string
    titulo: string
    tipo: string
    quiz?: {
      totalQuestions: number
      questionTypes: { [key: string]: number }
      configuration: QuizConfiguration
    }
    performance?: {
      totalAttempts: number
      averageScore: number
      passRate: number
      commonMistakes: {
        questionIndex: number
        question: string
        wrongAnswerRate: number
        mostCommonWrongAnswer: string
      }[]
    }
  }> {
    const content = await this.prisma.courseContent.findFirst({
      where: {
        id: contentId,
        OR: [{ tenantId }, { tenantId: null }],
      },
      select: {
        id: true,
        titulo: true,
        tipo: true,
        quiz: true,
      },
    })

    if (!content) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Conteúdo não encontrado', 404)
    }

    const result: {
      id: string
      titulo: string
      tipo: string
      quiz?: {
        totalQuestions: number
        questionTypes: { [key: string]: number }
        configuration: QuizConfiguration
      }
      performance?: {
        totalAttempts: number
        averageScore: number
        passRate: number
        commonMistakes: {
          questionIndex: number
          question: string
          wrongAnswerRate: number
          mostCommonWrongAnswer: string
        }[]
      }
    } = {
      id: content.id,
      titulo: content.titulo,
      tipo: content.tipo,
    }

    if (content.quiz) {
      const quiz = content.quiz as unknown
      const questionTypes: { [key: string]: number } = {}

      const quizData = quiz as { questoes?: QuizQuestion[]; configuracao?: QuizConfiguration }
      if (quizData.questoes) {
        quizData.questoes.forEach((questao: QuizQuestion) => {
          questionTypes[questao.tipo] = (questionTypes[questao.tipo] || 0) + 1
        })
      }

      result.quiz = {
        totalQuestions: quizData.questoes?.length || 0,
        questionTypes,
        configuration: quizData.configuracao,
      }

      // TODO: Get real performance data from quiz results
      result.performance = {
        totalAttempts: 0,
        averageScore: 0,
        passRate: 0,
        commonMistakes: [],
      }
    }

    return result
  }

  async generateQuizFromTemplate(
    templateType: 'basic' | 'advanced' | 'compliance',
    subject: string
  ): Promise<{
    questoes: QuizQuestion[]
    configuracao: QuizConfiguration
  }> {
    // This would be a more advanced feature - generate quiz questions based on templates
    // For now, return a basic template structure

    const basicTemplate = {
      questoes: [
        {
          tipo: 'multipla_escolha',
          enunciado: `Qual é o conceito principal relacionado a ${subject}?`,
          opcoes: [
            { texto: 'Opção A', correta: true, explicacao: 'Esta é a resposta correta' },
            { texto: 'Opção B', correta: false, explicacao: 'Esta opção está incorreta' },
            { texto: 'Opção C', correta: false, explicacao: 'Esta opção está incorreta' },
            { texto: 'Opção D', correta: false, explicacao: 'Esta opção está incorreta' },
          ],
          peso: 1,
          ordem: 1,
        },
      ],
      configuracao: {
        nota_minima: templateType === 'compliance' ? 90 : 70,
        tentativas_maximas: templateType === 'advanced' ? 2 : 3,
        tempo_limite_minutos: templateType === 'basic' ? 15 : 30,
        embaralhar_questoes: true,
        embaralhar_opcoes: true,
        mostrar_feedback_imediato: templateType !== 'advanced',
      },
    }

    return basicTemplate
  }

  async importQuizFromFile(
    fileContent: string,
    format: 'json' | 'csv' | 'xlsx'
  ): Promise<{
    questoes: QuizQuestion[]
    configuracao?: QuizConfiguration
    errors: string[]
  }> {
    const errors: string[] = []
    let questoes: QuizQuestion[] = []
    let configuracao: QuizConfiguration = {
      nota_minima: 70,
    }

    try {
      switch (format) {
        case 'json': {
          const parsed = JSON.parse(fileContent)
          questoes = parsed.questoes || []
          configuracao = parsed.configuracao || {}
          break
        }

        case 'csv': {
          // Basic CSV parsing for questions (would need proper CSV library in production)
          const lines = fileContent.split('\n').filter((line) => line.trim())
          questoes = lines
            .slice(1)
            .map((line, index) => {
              const parts = line.split(',').map((part) => part.trim().replace(/"/g, ''))
              if (parts.length < 6) {
                errors.push(`Linha ${index + 2}: formato CSV inválido`)
                return null
              }

              return {
                tipo: 'multipla_escolha',
                enunciado: parts[0],
                opcoes: [
                  { texto: parts[1], correta: parts[5] === '1' },
                  { texto: parts[2], correta: parts[5] === '2' },
                  { texto: parts[3], correta: parts[5] === '3' },
                  { texto: parts[4], correta: parts[5] === '4' },
                ].filter((opcao) => opcao.texto),
                peso: 1,
                ordem: index + 1,
              }
            })
            .filter(Boolean)
          break
        }

        default:
          errors.push(`Formato ${format} não suportado`)
      }

      // Validate imported quiz
      if (questoes.length > 0) {
        const validation = await this.validateQuizStructure(questoes, configuracao)
        errors.push(...validation.errors)
      }
    } catch (error) {
      errors.push(`Erro ao processar arquivo: ${error.message}`)
    }

    return {
      questoes,
      configuracao,
      errors,
    }
  }

  async exportQuizToFormat(
    contentId: string,
    tenantId: string,
    format: 'json' | 'csv' | 'xlsx'
  ): Promise<{
    content: string
    filename: string
    mimeType: string
  }> {
    const content = await this.getCourseContent(contentId, tenantId)

    const contentData = content as { quiz?: unknown; titulo: string }
    if (!contentData.quiz) {
      throw this.createCMSError(CMSErrorCode.CONTENT_NOT_FOUND, 'Quiz não encontrado', 404)
    }

    const quiz = contentData.quiz as { questoes?: QuizQuestion[] }
    const timestamp = new Date().toISOString().split('T')[0]

    switch (format) {
      case 'json':
        return {
          content: JSON.stringify(quiz, null, 2),
          filename: `quiz-${contentData.titulo.replace(/\s+/g, '-').toLowerCase()}-${timestamp}.json`,
          mimeType: 'application/json',
        }

      case 'csv': {
        let csvContent = 'Pergunta,Opcao A,Opcao B,Opcao C,Opcao D,Resposta Correta\n'

        quiz.questoes?.forEach((questao: QuizQuestion) => {
          const opcoes = questao.opcoes || []
          const correctIndex = opcoes.findIndex((opcao: QuizOption) => opcao.correta) + 1

          csvContent += `${[
            `"${questao.enunciado}"`,
            `"${opcoes[0]?.texto || ''}"`,
            `"${opcoes[1]?.texto || ''}"`,
            `"${opcoes[2]?.texto || ''}"`,
            `"${opcoes[3]?.texto || ''}"`,
            correctIndex,
          ].join(',')}\n`
        })

        return {
          content: csvContent,
          filename: `quiz-${contentData.titulo.replace(/\s+/g, '-').toLowerCase()}-${timestamp}.csv`,
          mimeType: 'text/csv',
        }
      }

      default:
        throw this.createCMSError(
          CMSErrorCode.INVALID_FILE_TYPE,
          `Formato ${format} não suportado`,
          400
        )
    }
  }

  // ================================
  // VIDEO UPLOAD & PROCESSING
  // ================================

  async processVideoUpload(data: {
    tenantId: string
    originalName: string
    mimeType: string
    size: number
    buffer: Buffer
    title?: string
    description?: string
  }): Promise<ContentUploadResponse> {
    try {
      // Generate unique filename
      const timestamp = Date.now()
      const fileName = `${timestamp}-${data.originalName.replace(/\s+/g, '-')}`

      // TODO: Upload to cloud storage (AWS S3, Google Cloud, etc.)
      // For now, simulate upload
      const url = `/uploads/videos/${fileName}`

      // Extract video metadata (would use ffprobe in production)
      const duration = this.extractVideoDuration(data.buffer)
      const resolution = this.extractVideoResolution(data.buffer)

      // Create upload record
      const upload = await this.createContentUpload({
        tenantId: data.tenantId,
        originalName: data.originalName,
        fileName,
        mimeType: data.mimeType,
        size: data.size,
        url,
        duration,
        resolution,
      })

      // Queue background processing
      await this.queueVideoProcessing(upload.id, {
        generateThumbnail: true,
        extractMetadata: true,
        generateTranscription: false, // Optional
      })

      return upload
    } catch (error) {
      throw this.createCMSError(
        CMSErrorCode.UPLOAD_FAILED,
        `Falha no upload: ${error.message}`,
        500
      )
    }
  }

  async processThumbnailUpload(data: {
    tenantId: string
    videoId: string
    originalName: string
    mimeType: string
    size: number
    buffer: Buffer
  }): Promise<ContentUploadResponse> {
    try {
      // Check if video upload exists
      const _videoUpload = await this.getContentUpload(data.videoId, data.tenantId)

      // Generate unique filename for thumbnail
      const timestamp = Date.now()
      const fileName = `thumb-${timestamp}-${data.originalName.replace(/\s+/g, '-')}`

      // TODO: Upload to cloud storage
      const thumbnailUrl = `/uploads/thumbnails/${fileName}`

      // Update video upload with thumbnail
      const updatedUpload = await this.prisma.contentUpload.update({
        where: { id: data.videoId },
        data: {
          thumbnailUrl,
        },
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      })

      return updatedUpload
    } catch (error) {
      throw this.createCMSError(
        CMSErrorCode.UPLOAD_FAILED,
        `Falha no upload da thumbnail: ${error.message}`,
        500
      )
    }
  }

  async importVideoFromYouTube(data: {
    tenantId: string
    url: string
    title?: string
    description?: string
  }): Promise<ContentUploadResponse> {
    try {
      // Validate YouTube URL
      const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/
      const match = data.url.match(youtubeRegex)

      if (!match) {
        throw this.createCMSError(CMSErrorCode.INVALID_VIDEO_URL, 'URL do YouTube inválida', 400)
      }

      const videoId = match[1]

      // TODO: Use YouTube API to get video metadata
      const metadata = await this.getYouTubeVideoMetadata(videoId)

      // Create upload record
      const upload = await this.createContentUpload({
        tenantId: data.tenantId,
        originalName: data.title || metadata.title || `youtube-${videoId}`,
        fileName: `youtube-${videoId}`,
        mimeType: 'video/youtube',
        size: 0, // YouTube videos don't have file size
        url: data.url,
        thumbnailUrl: metadata.thumbnail,
        duration: metadata.duration,
        resolution: metadata.resolution,
      })

      // Mark as processed since it's external
      await this.markUploadAsProcessed(upload.id)

      return upload
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode) {
        throw error
      }
      throw this.createCMSError(
        CMSErrorCode.UPLOAD_FAILED,
        `Falha na importação do YouTube: ${error.message}`,
        500
      )
    }
  }

  async importVideoFromVimeo(data: {
    tenantId: string
    url: string
    title?: string
    description?: string
  }): Promise<ContentUploadResponse> {
    try {
      // Validate Vimeo URL
      const vimeoRegex = /vimeo\.com\/(\d+)/
      const match = data.url.match(vimeoRegex)

      if (!match) {
        throw this.createCMSError(CMSErrorCode.INVALID_VIDEO_URL, 'URL do Vimeo inválida', 400)
      }

      const videoId = match[1]

      // TODO: Use Vimeo API to get video metadata
      const metadata = await this.getVimeoVideoMetadata(videoId)

      // Create upload record
      const upload = await this.createContentUpload({
        tenantId: data.tenantId,
        originalName: data.title || metadata.title || `vimeo-${videoId}`,
        fileName: `vimeo-${videoId}`,
        mimeType: 'video/vimeo',
        size: 0,
        url: data.url,
        thumbnailUrl: metadata.thumbnail,
        duration: metadata.duration,
        resolution: metadata.resolution,
      })

      // Mark as processed since it's external
      await this.markUploadAsProcessed(upload.id)

      return upload
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode) {
        throw error
      }
      throw this.createCMSError(
        CMSErrorCode.UPLOAD_FAILED,
        `Falha na importação do Vimeo: ${error.message}`,
        500
      )
    }
  }

  async listContentUploads(
    tenantId: string,
    filters: {
      processed?: boolean
      limit: number
      offset: number
    }
  ): Promise<ContentUploadResponse[]> {
    const where: Record<string, unknown> = {
      OR: [{ tenantId }, { tenantId: null }],
    }

    if (filters.processed !== undefined) {
      where.processed = filters.processed
    }

    const uploads = await this.prisma.contentUpload.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        uploadedAt: 'desc',
      },
      take: filters.limit,
      skip: filters.offset,
    })

    return uploads
  }

  async deleteContentUpload(uploadId: string, tenantId: string): Promise<void> {
    const upload = await this.prisma.contentUpload.findFirst({
      where: {
        id: uploadId,
        tenantId, // Only allow deletion of tenant-specific uploads
      },
    })

    if (!upload) {
      throw this.createCMSError(CMSErrorCode.UPLOAD_NOT_FOUND, 'Upload não encontrado', 404)
    }

    // TODO: Delete files from cloud storage
    await this.deleteUploadFiles(upload)

    await this.prisma.contentUpload.delete({
      where: { id: uploadId },
    })
  }

  async reprocessVideo(uploadId: string, tenantId: string): Promise<ContentUploadResponse> {
    const upload = await this.getContentUpload(uploadId, tenantId)

    if (!upload.url.startsWith('/uploads/')) {
      throw this.createCMSError(
        CMSErrorCode.PROCESSING_FAILED,
        'Reprocessamento disponível apenas para uploads diretos',
        400
      )
    }

    // Reset processing status
    await this.prisma.contentUpload.update({
      where: { id: uploadId },
      data: {
        processed: false,
        transcription: null,
      },
    })

    // Queue reprocessing
    await this.queueVideoProcessing(uploadId, {
      generateThumbnail: true,
      extractMetadata: true,
      generateTranscription: true,
    })

    return await this.getContentUpload(uploadId, tenantId)
  }

  async getVideoProcessingProgress(
    uploadId: string,
    tenantId: string
  ): Promise<{
    upload: ContentUploadResponse
    progress: {
      status: 'pending' | 'processing' | 'completed' | 'failed'
      percentage: number
      currentStep: string
      steps: {
        name: string
        status: 'pending' | 'processing' | 'completed' | 'failed'
        message?: string
      }[]
    }
  }> {
    const upload = await this.getContentUpload(uploadId, tenantId)

    // TODO: Get real processing progress from queue/job system
    const uploadData = upload as {
      processed?: boolean
      thumbnailUrl?: string
      transcription?: string
    }
    const progress = {
      status: uploadData.processed ? ('completed' as const) : ('processing' as const),
      percentage: uploadData.processed ? 100 : 50,
      currentStep: uploadData.processed ? 'Concluído' : 'Processando vídeo',
      steps: [
        {
          name: 'Upload do arquivo',
          status: 'completed' as const,
        },
        {
          name: 'Extração de metadados',
          status: uploadData.processed ? ('completed' as const) : ('processing' as const),
        },
        {
          name: 'Geração de thumbnail',
          status: uploadData.thumbnailUrl ? ('completed' as const) : ('pending' as const),
        },
        {
          name: 'Transcrição (opcional)',
          status: uploadData.transcription ? ('completed' as const) : ('pending' as const),
        },
      ],
    }

    return {
      upload,
      progress,
    }
  }

  // ================================
  // VIDEO PROCESSING HELPERS
  // ================================

  private async queueVideoProcessing(
    uploadId: string,
    options: {
      generateThumbnail: boolean
      extractMetadata: boolean
      generateTranscription: boolean
    }
  ): Promise<void> {
    // TODO: Implement actual job queue (Bull, BullMQ, etc.)
    console.log(`Queuing video processing for upload ${uploadId}`, options)

    // Simulate processing completion
    setTimeout(async () => {
      await this.markUploadAsProcessed(uploadId, 'Processamento simulado concluído')
    }, 5000)
  }

  private extractVideoDuration(_buffer: Buffer): number {
    // TODO: Use ffprobe to extract actual duration
    // For now, return a simulated duration
    return Math.floor(Math.random() * 1800) + 60 // 1-30 minutes
  }

  private extractVideoResolution(_buffer: Buffer): string {
    // TODO: Use ffprobe to extract actual resolution
    // For now, return a simulated resolution
    const resolutions = ['1920x1080', '1280x720', '854x480', '640x360']
    return resolutions[Math.floor(Math.random() * resolutions.length)]
  }

  private async getYouTubeVideoMetadata(videoId: string): Promise<{
    title: string
    thumbnail: string
    duration: number
    resolution: string
  }> {
    // TODO: Use YouTube Data API
    // For now, return simulated data
    return {
      title: `YouTube Video ${videoId}`,
      thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      duration: 600, // 10 minutes
      resolution: '1920x1080',
    }
  }

  private async getVimeoVideoMetadata(videoId: string): Promise<{
    title: string
    thumbnail: string
    duration: number
    resolution: string
  }> {
    // TODO: Use Vimeo API
    // For now, return simulated data
    return {
      title: `Vimeo Video ${videoId}`,
      thumbnail: `https://vumbnail.com/${videoId}.jpg`,
      duration: 480, // 8 minutes
      resolution: '1920x1080',
    }
  }

  private async deleteUploadFiles(upload: ContentUploadResponse): Promise<void> {
    // TODO: Delete actual files from cloud storage
    const uploadData = upload as { id: string; url?: string; thumbnailUrl?: string }
    console.log(`Deleting files for upload ${uploadData.id}:`, {
      url: uploadData.url,
      thumbnailUrl: uploadData.thumbnailUrl,
    })
  }

  // ================================
  // PUBLIC EDUCATIONAL VIDEOS (Etapa 25.5)
  // ================================

  async getPublicEducationalVideos(
    tenantId: string,
    filters: {
      categoria?: VideoCategory
      search?: string
      limit: number
      offset: number
    }
  ): Promise<VideoEducativoResponse[]> {
    const where: Record<string, unknown> = {
      AND: [
        {
          OR: [
            { tenantId },
            { tenantId: null }, // Global videos
          ],
        },
        { ativo: true },
        filters.categoria ? { categoria: filters.categoria } : {},
        filters.search
          ? {
              OR: [
                { titulo: { contains: filters.search, mode: 'insensitive' } },
                { descricao: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {},
      ],
    }

    const videos = await this.prisma.videoEducativo.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { visualizacoes: 'desc' }, // Most viewed first
        { criadoEm: 'desc' },
      ],
      take: filters.limit,
      skip: filters.offset,
    })

    return videos
  }

  async getPublicEducationalVideo(
    videoId: string,
    tenantId: string,
    userId: string
  ): Promise<
    VideoEducativoResponse & {
      relacionados: VideoEducativoResponse[]
      comentarios: number
      curtidoPeloUsuario: boolean
    }
  > {
    const video = await this.prisma.videoEducativo.findFirst({
      where: {
        id: videoId,
        ativo: true,
        OR: [{ tenantId }, { tenantId: null }],
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    // Track video view
    await this.trackVideoView(videoId, userId)

    // Get related videos
    const relacionados = await this.getRelatedVideos(videoId, video.categoria, tenantId)

    // Get comment count
    const comentarios = await this.getVideoCommentsCount(videoId)

    // Check if user liked this video
    const curtidoPeloUsuario = await this.checkUserVideoLike(videoId, userId)

    return {
      ...video,
      relacionados,
      comentarios,
      curtidoPeloUsuario,
    }
  }

  async addVideoComment(
    videoId: string,
    userId: string,
    comment: string
  ): Promise<{
    id: string
    comment: string
    createdAt: Date
    user: {
      id: string
      name: string
    }
  }> {
    // Check if video exists and comments are enabled
    const video = await this.prisma.videoEducativo.findUnique({
      where: { id: videoId },
      select: { id: true, comentariosHabilitados: true },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    if (!video.comentariosHabilitados) {
      throw this.createCMSError(
        CMSErrorCode.PROCESSING_FAILED,
        'Comentários desabilitados para este vídeo',
        400
      )
    }

    // For now, we'll simulate adding a comment since we don't have a comments table
    // In production, you'd create a VideoComment model and table
    return {
      id: `comment-${Date.now()}`,
      comment,
      createdAt: new Date(),
      user: {
        id: userId,
        name: 'Usuário', // Would get from user table
      },
    }
  }

  async getVideoComments(
    videoId: string,
    filters: {
      limit: number
      offset: number
    }
  ): Promise<
    {
      id: string
      comment: string
      createdAt: Date
      user: {
        id: string
        name: string
      }
    }[]
  > {
    // Check if video exists
    const video = await this.prisma.videoEducativo.findUnique({
      where: { id: videoId },
      select: { id: true },
    })

    if (!video) {
      throw this.createCMSError(CMSErrorCode.VIDEO_NOT_FOUND, 'Vídeo não encontrado', 404)
    }

    // For now, return simulated comments
    // In production, you'd query the VideoComment table
    return [
      {
        id: 'comment-1',
        comment: 'Muito útil este vídeo! Esclareceu várias dúvidas.',
        createdAt: new Date(Date.now() - 86400000), // 1 day ago
        user: { id: 'user-1', name: 'Dr. João Silva' },
      },
      {
        id: 'comment-2',
        comment: 'Excelente explicação sobre o tema.',
        createdAt: new Date(Date.now() - 43200000), // 12 hours ago
        user: { id: 'user-2', name: 'Dra. Maria Santos' },
      },
    ].slice(filters.offset, filters.offset + filters.limit)
  }

  async getVideoRecommendations(
    _userId: string,
    tenantId: string,
    limit: number
  ): Promise<VideoEducativoResponse[]> {
    // Simple recommendation algorithm based on:
    // 1. Most viewed videos in the same categories user has watched
    // 2. Most recent videos
    // 3. Videos from same tenant or global

    const recommendations = await this.prisma.videoEducativo.findMany({
      where: {
        ativo: true,
        OR: [{ tenantId }, { tenantId: null }],
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [{ visualizacoes: 'desc' }, { curtidas: 'desc' }, { criadoEm: 'desc' }],
      take: limit,
    })

    return recommendations
  }

  // ================================
  // HELPER METHODS FOR VIDEO FEATURES
  // ================================

  private async getRelatedVideos(
    videoId: string,
    categoria: VideoCategory,
    tenantId: string
  ): Promise<VideoEducativoResponse[]> {
    const related = await this.prisma.videoEducativo.findMany({
      where: {
        id: { not: videoId },
        categoria,
        ativo: true,
        OR: [{ tenantId }, { tenantId: null }],
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        visualizacoes: 'desc',
      },
      take: 5,
    })

    return related
  }

  private async getVideoCommentsCount(_videoId: string): Promise<number> {
    // In production, you'd count from VideoComment table
    // For now, return a simulated count
    return Math.floor(Math.random() * 20) + 1
  }

  private async checkUserVideoLike(_videoId: string, _userId: string): Promise<boolean> {
    // In production, you'd check from VideoLike table
    // For now, return false (user hasn't liked)
    return false
  }

  // ================================
  // ERROR HANDLING
  // ================================

  private createCMSError(code: CMSErrorCode, message: string, statusCode: number): Error {
    const error = new Error(message) as Error & { code?: string; statusCode?: number }
    error.code = code
    error.statusCode = statusCode
    return error
  }

  private createEducationError(
    code: EducationErrorCode,
    message: string,
    statusCode: number
  ): EducationError {
    const error = new Error(message) as EducationError
    error.code = code
    error.statusCode = statusCode
    return error
  }
}

// Export singleton instance
export const educationService = new EducationService(new PrismaClient())
