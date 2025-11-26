// Serviço de Gestão de Reclamações

import crypto from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import {
  type ActionType,
  type ComplaintType,
  type Priority,
  PrismaClient,
} from '@/generated/prisma'
import { classifyComplaint } from '@/shared/services/ai-service'
import { sendEmail } from '@/shared/services/email-service'
import { uploadFile } from '@/shared/services/file-service'
import { generatePDF } from '@/shared/services/pdf-service'
import {
  type CursorPaginationInput,
  type PaginationResult,
  TenantCursorPagination,
} from '@/shared/utils/pagination'
import {
  type ChatMessageResponse,
  type ChatMessagesListResponse,
  type ComplaintActionRequest,
  type ComplaintData,
  type ComplaintDetailResponse,
  type ComplaintError,
  ComplaintErrorCode,
  type ComplaintFilters,
  type ComplaintListResponse,
  type ComplaintSummary,
  type CreateComplaintRequest,
  type CreateComplaintResponse,
  type CreateFromNPSRequest,
  type TimelineFilters,
  type TimelineResponse,
  type UnreadCountsResponse,
  type UpdateComplaintRequest,
  type UpdateComplaintResponse,
} from './complaint-types'
import { SLAService } from '../sla/sla-service'
import { getWebSocketService } from '@/services/websocket-service'

export class ComplaintService {
  private readonly slaService: SLAService

  constructor(
    private readonly prisma: PrismaClient,
    private readonly app: FastifyInstance
  ) {
    this.slaService = new SLAService(prisma, app)
  }

  // ================================
  // PUBLIC COMPLAINT PORTAL
  // ================================

  async createPublicComplaint(data: CreateComplaintRequest): Promise<CreateComplaintResponse> {
    try {
      // Upload attachments if provided
      let attachments: string[] = []
      if (data.attachments && data.attachments.length > 0) {
        attachments = await Promise.all(
          data.attachments.map((file) => uploadFile(file, 'complaints'))
        )
      }

      // Calculate priority first
      const complaintType = data.type || 'GERAL'
      const priority = await this.calculatePriority(complaintType, data.title || '', data.description, data.tenantId)

      // Get SLA deadline based on complaint type, priority, and tenant config
      const slaDeadline = await this.calculateSLADeadline(data.tenantId, complaintType, priority)

      // Try to fetch phone from user registration if email is provided and phone is not
      let patientPhone = data.patientPhone?.trim()

      if (!patientPhone && data.patientEmail) {
        this.app.log.info('[createPublicComplaint] Tentando buscar telefone do cadastro', {
          email: data.patientEmail,
          tenantId: data.tenantId
        })

        const existingUser = await this.prisma.user.findFirst({
          where: {
            email: data.patientEmail.toLowerCase().trim(),
            tenantId: data.tenantId
          },
          select: { phone: true }
        })

        if (existingUser?.phone) {
          patientPhone = existingUser.phone
          this.app.log.info('[createPublicComplaint] Telefone encontrado no cadastro', {
            phone: patientPhone,
            source: 'user-profile'
          })
        } else {
          this.app.log.info('[createPublicComplaint] Telefone não encontrado no cadastro')
        }
      } else if (patientPhone) {
        this.app.log.info('[createPublicComplaint] Usando telefone do formulário', {
          phone: patientPhone,
          source: 'form-input'
        })
      }

      // Retry logic para gerar protocolo único e criar reclamação
      let complaint
      let attempt = 0
      const maxAttempts = 5

      while (attempt < maxAttempts) {
        try {
          const protocol = await this.generateProtocol(data.tenantId, attempt)

          complaint = await this.prisma.complaint.create({
            data: {
              tenantId: data.tenantId,
              protocol,
              patientName: data.patientName.trim(),
              patientEmail: data.patientEmail?.toLowerCase().trim(),
              patientPhone,
              type: complaintType,
              title: data.title?.trim(),
              description: data.description.trim(),
              priority,
              status: 'ABERTA',
              slaDeadline,
              attachments: attachments.length > 0 ? attachments : null,
            },
          })

          break // Sucesso, sair do loop

        } catch (error: any) {
          if (error.code === 'P2002' && error.meta?.target?.includes('protocol')) {
            // Erro de protocolo duplicado, tentar novamente
            attempt++
            this.app.log.warn(`[createPublicComplaint] Protocolo duplicado, tentativa ${attempt}/${maxAttempts}`)

            if (attempt >= maxAttempts) {
              throw new Error('Não foi possível gerar protocolo único após múltiplas tentativas')
            }

            // Aguardar com backoff exponencial antes de retry
            await new Promise(resolve => setTimeout(resolve, 100 * attempt))
            continue
          }

          // Outro erro, propagar
          throw error
        }
      }

      if (!complaint) {
        throw new Error('Falha ao criar reclamação')
      }

      // Create initial action log
      await this.createAction({
        complaintId: complaint.id,
        tenantId: data.tenantId,
        type: 'SYSTEM_ACTION',
        message: 'Reclamação criada pelo portal público',
      })

      // Get tenant info for notifications
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: data.tenantId },
      })

      if (tenant) {
        // Send confirmation email to patient
        if (complaint.patientEmail) {
          await this.sendPatientConfirmationEmail(complaint, tenant)
        }

        // Send notification email to clinic
        await this.sendClinicNotificationEmail(complaint, tenant)
      }

      // Try AI classification (non-blocking)
      this.classifyComplaintAsync(complaint.id).catch(console.error)

      // Emitir evento WebSocket para atualização em tempo real
      try {
        const websocketService = getWebSocketService()
        if (websocketService) {
          await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
            id: complaint.id,
            protocol: complaint.protocol,
            patientName: complaint.patientName,
            patientEmail: complaint.patientEmail,
            type: complaint.type,
            priority: complaint.priority,
            status: complaint.status,
            createdAt: complaint.createdAt,
            slaDeadline: complaint.slaDeadline,
            description: complaint.description
          })
        }
      } catch (wsError) {
        // Não falhar a criação da reclamação se WebSocket falhar
        this.app.log.warn('[createPublicComplaint] Failed to send WebSocket event:', wsError)
      }

      return {
        complaint: {
          id: complaint.id,
          protocol: complaint.protocol,
          patientName: complaint.patientName,
          type: complaint.type,
          priority: complaint.priority,
          status: complaint.status,
          createdAt: complaint.createdAt,
          slaDeadline: complaint.slaDeadline,
        },
        message: 'Reclamação registrada com sucesso',
      }
    } catch (error) {
      console.error('Create public complaint error:', error)
      throw this.createComplaintError(
        ComplaintErrorCode.CREATE_FAILED,
        'Falha ao registrar reclamação',
        500
      )
    }
  }

  async getPublicComplaint(protocol: string): Promise<ComplaintDetailResponse> {
    const complaint = await this.prisma.complaint.findUnique({
      where: { protocol },
      include: {
        actions: {
          where: {
            type: {
              in: ['STATUS_CHANGE', 'COMMENT'], // Only show relevant actions to public
            },
          },
          select: {
            type: true,
            message: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Protocolo não encontrado',
        404
      )
    }

    return {
      complaint: {
        id: complaint.id,
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        type: complaint.type,
        title: complaint.title,
        description: complaint.description,
        priority: complaint.priority,
        status: complaint.status,
        createdAt: complaint.createdAt,
        updatedAt: complaint.updatedAt,
        slaDeadline: complaint.slaDeadline,
        slaViolated: complaint.slaViolated,
        attachments: (complaint.attachments as string[]) || [],
      },
      actions: complaint.actions.map((action) => ({
        type: action.type,
        message: action.message,
        createdAt: action.createdAt,
      })),
    }
  }

  // ================================
  // AUTHENTICATED PATIENT COMPLAINT
  // ================================

  /**
   * Create complaint for authenticated patient
   * Similar to public complaint but uses authenticated user data
   */
  async createAuthenticatedComplaint(data: {
    userId: string
    userName: string
    userEmail: string
    tenantId: string
    title?: string
    description: string
    type?: ComplaintType
    contactPhone?: string
    attachments?: string[]
  }): Promise<CreateComplaintResponse> {
    try {
      // Calculate priority first
      const complaintType = data.type || 'GERAL'
      const priority = await this.calculatePriority(complaintType, data.title || '', data.description, data.tenantId)

      // Get SLA deadline based on complaint type, priority, and tenant config
      const slaDeadline = await this.calculateSLADeadline(data.tenantId, complaintType, priority)

      // Fetch phone from user profile (authenticated users)
      this.app.log.info('[createAuthenticatedComplaint] Buscando telefone do perfil do usuário', {
        userId: data.userId,
        tenantId: data.tenantId
      })

      const user = await this.prisma.user.findUnique({
        where: { id: data.userId },
        select: { phone: true }
      })

      const patientPhone = user?.phone || data.contactPhone?.trim()

      if (user?.phone) {
        this.app.log.info('[createAuthenticatedComplaint] Telefone encontrado no cadastro', {
          phone: patientPhone,
          source: 'user-profile'
        })
      } else if (data.contactPhone) {
        this.app.log.info('[createAuthenticatedComplaint] Usando telefone fornecido no request', {
          phone: patientPhone,
          source: 'request-input'
        })
      } else {
        this.app.log.warn('[createAuthenticatedComplaint] Telefone não disponível')
      }

      // Retry logic para gerar protocolo único e criar reclamação
      let complaint
      let attempt = 0
      const maxAttempts = 5

      while (attempt < maxAttempts) {
        try {
          const protocol = await this.generateProtocol(data.tenantId, attempt)

          complaint = await this.prisma.complaint.create({
            data: {
              tenantId: data.tenantId,
              protocol,
              patientName: data.userName.trim(),
              patientEmail: data.userEmail.toLowerCase().trim(),
              patientPhone,
              type: complaintType,
              title: data.title?.trim(),
              description: data.description.trim(),
              priority,
              status: 'ABERTA',
              slaDeadline,
              attachments: data.attachments && data.attachments.length > 0 ? data.attachments : null,
            },
          })

          break // Sucesso, sair do loop

        } catch (error: any) {
          if (error.code === 'P2002' && error.meta?.target?.includes('protocol')) {
            // Erro de protocolo duplicado, tentar novamente
            attempt++
            this.app.log.warn(`[createAuthenticatedComplaint] Protocolo duplicado, tentativa ${attempt}/${maxAttempts}`)

            if (attempt >= maxAttempts) {
              throw new Error('Não foi possível gerar protocolo único após múltiplas tentativas')
            }

            // Aguardar com backoff exponencial antes de retry
            await new Promise(resolve => setTimeout(resolve, 100 * attempt))
            continue
          }

          // Outro erro, propagar
          throw error
        }
      }

      if (!complaint) {
        throw new Error('Falha ao criar reclamação')
      }

      // Create initial action log
      await this.createAction({
        complaintId: complaint.id,
        tenantId: data.tenantId,
        userId: data.userId,
        type: 'SYSTEM_ACTION',
        message: 'Reclamação criada pelo paciente autenticado',
      })

      // Get tenant info for notifications
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: data.tenantId },
      })

      if (tenant) {
        // Send confirmation email to patient
        await this.sendPatientConfirmationEmail(complaint, tenant)

        // Send notification email to clinic
        await this.sendClinicNotificationEmail(complaint, tenant)
      }

      // Try AI classification (non-blocking)
      this.classifyComplaintAsync(complaint.id).catch(console.error)

      // Emitir evento WebSocket para atualização em tempo real
      try {
        const websocketService = getWebSocketService()
        if (websocketService) {
          await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
            id: complaint.id,
            protocol: complaint.protocol,
            patientName: complaint.patientName,
            patientEmail: complaint.patientEmail,
            type: complaint.type,
            priority: complaint.priority,
            status: complaint.status,
            createdAt: complaint.createdAt,
            slaDeadline: complaint.slaDeadline,
            description: complaint.description
          })
        }
      } catch (wsError) {
        this.app.log.warn('[createAuthenticatedComplaint] Failed to send WebSocket event:', wsError)
      }

      return {
        complaint: {
          id: complaint.id,
          protocol: complaint.protocol,
          patientName: complaint.patientName,
          type: complaint.type,
          priority: complaint.priority,
          status: complaint.status,
          createdAt: complaint.createdAt,
          slaDeadline: complaint.slaDeadline,
        },
        message: 'Reclamação registrada com sucesso',
      }
    } catch (error) {
      console.error('Create authenticated complaint error:', error)
      throw this.createComplaintError(
        ComplaintErrorCode.CREATE_FAILED,
        'Falha ao registrar reclamação',
        500
      )
    }
  }

  // ================================
  // NPS INTEGRATION
  // ================================

  async createFromNPS(data: CreateFromNPSRequest): Promise<ComplaintData> {
    try {
      // Determine complaint type based on NPS feedback
      const type = this.determineComplaintTypeFromNPS(data.comment, data.score)

      // Create description from NPS data
      const description = this.buildDescriptionFromNPS(data)

      // Calculate priority based on NPS score (lower score = higher priority)
      const priority = this.calculatePriorityFromNPS(data.score)

      // Get SLA deadline based on complaint type, priority, and tenant config
      const slaDeadline = await this.calculateSLADeadline(data.tenantId, type, priority)

      // Retry logic para gerar protocolo único e criar reclamação
      let complaint
      let attempt = 0
      const maxAttempts = 5

      while (attempt < maxAttempts) {
        try {
          const protocol = await this.generateProtocol(data.tenantId, attempt)

          complaint = await this.prisma.complaint.create({
            data: {
              tenantId: data.tenantId,
              protocol,
              patientName: data.patientName.trim(),
              patientEmail: data.patientEmail?.toLowerCase().trim(),
              type,
              title: `Feedback NPS - Nota ${data.score}/10`,
              description,
              priority,
              status: 'ABERTA',
              slaDeadline,
              // Store NPS reference in metadata
              metadata: {
                source: 'NPS',
                npsResponseId: data.npsResponseId,
                npsScore: data.score,
                surveyName: data.surveyName,
                channel: data.channel,
              },
            },
          })

          break // Sucesso, sair do loop

        } catch (error: any) {
          if (error.code === 'P2002' && error.meta?.target?.includes('protocol')) {
            // Erro de protocolo duplicado, tentar novamente
            attempt++
            this.app.log.warn(`[createFromNPS] Protocolo duplicado, tentativa ${attempt}/${maxAttempts}`)

            if (attempt >= maxAttempts) {
              throw new Error('Não foi possível gerar protocolo único após múltiplas tentativas')
            }

            // Aguardar com backoff exponencial antes de retry
            await new Promise(resolve => setTimeout(resolve, 100 * attempt))
            continue
          }

          // Outro erro, propagar
          throw error
        }
      }

      if (!complaint) {
        throw new Error('Falha ao criar reclamação')
      }

      // Create initial action log
      await this.createAction({
        complaintId: complaint.id,
        tenantId: data.tenantId,
        type: 'SYSTEM_ACTION',
        message: `Reclamação criada automaticamente a partir de feedback NPS (nota ${data.score}/10)`,
        details: {
          source: 'NPS',
          npsResponseId: data.npsResponseId,
          originalScore: data.score,
        },
      })

      // Get tenant info for notifications
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: data.tenantId },
      })

      if (tenant) {
        // Send notification email to clinic about NPS-generated complaint
        await this.sendNPSComplaintNotificationEmail(complaint, tenant, data)
      }

      // Emitir evento WebSocket para atualização em tempo real
      try {
        const websocketService = getWebSocketService()
        if (websocketService) {
          await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
            id: complaint.id,
            protocol: complaint.protocol,
            patientName: complaint.patientName,
            patientEmail: complaint.patientEmail,
            type: complaint.type,
            priority: complaint.priority,
            status: complaint.status,
            createdAt: complaint.createdAt,
            slaDeadline: complaint.slaDeadline,
            description: complaint.description
          })
        }
      } catch (wsError) {
        this.app.log.warn('[createFromNPS] Failed to send WebSocket event:', wsError)
      }

      // Return complaint data
      return {
        id: complaint.id,
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail,
        patientPhone: complaint.patientPhone,
        type: complaint.type,
        title: complaint.title,
        description: complaint.description,
        priority: complaint.priority,
        status: complaint.status,
        createdAt: complaint.createdAt,
        updatedAt: complaint.updatedAt,
        slaDeadline: complaint.slaDeadline,
        slaViolated: complaint.slaViolated,
        attachments: (complaint.attachments as string[]) || [],
        isAiClassified: false,
      }
    } catch (error) {
      console.error('Create complaint from NPS error:', error)
      throw this.createComplaintError(
        ComplaintErrorCode.CREATE_FAILED,
        'Falha ao criar reclamação a partir do NPS',
        500
      )
    }
  }

  // ================================
  // INTERNAL COMPLAINT MANAGEMENT
  // ================================

  async listComplaints(
    tenantId: string,
    filters: ComplaintFilters,
    page: number = 1,
    limit: number = 20
  ): Promise<ComplaintListResponse> {
    const offset = (page - 1) * limit

    // Build where clause
    const where: Record<string, unknown> = { tenantId }

    if (filters.status) where.status = filters.status
    if (filters.type) where.type = filters.type
    if (filters.priority) where.priority = filters.priority
    if (filters.assigneeId) where.assigneeId = filters.assigneeId
    if (filters.slaViolated !== undefined) where.slaViolated = filters.slaViolated

    if (filters.search) {
      where.OR = [
        { protocol: { contains: filters.search, mode: 'insensitive' } },
        { patientName: { contains: filters.search, mode: 'insensitive' } },
        { patientEmail: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ]
    }

    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {}
      if (filters.dateFrom) where.createdAt.gte = filters.dateFrom
      if (filters.dateTo) where.createdAt.lte = filters.dateTo
    }

    const [complaints, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          protocol: true,
          patientName: true,
          patientEmail: true,
          patientPhone: true,
          type: true,
          title: true,
          priority: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          slaDeadline: true,     // ✅ CRITICAL: SLA deadline field
          slaViolated: true,     // ✅ CRITICAL: SLA violation status
          aiCategory: true,
          aiConfidence: true,
          assignee: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { actions: true },
          },
        },
      }),
      this.prisma.complaint.count({ where }),
    ])

    // Check for SLA violations
    await this.checkSLAViolations(tenantId)

    // DEBUG: Log detailed complaint data for debugging date/priority issues
    if (complaints.length > 0) {
      const sample = complaints[0]
      const now = new Date()
      const created = new Date(sample.createdAt)
      const deadline = sample.slaDeadline ? new Date(sample.slaDeadline) : null

      this.app.log.info('[listComplaints] Sample complaint data:', {
        id: sample.id,
        protocol: sample.protocol,
        type: sample.type,
        priority: sample.priority,
        createdAt: sample.createdAt, // ISO string
        slaDeadline: sample.slaDeadline, // ISO string
        hoursFromCreation: ((now.getTime() - created.getTime()) / (1000 * 60 * 60)).toFixed(2),
        slaDurationHours: deadline ? ((deadline.getTime() - created.getTime()) / (1000 * 60 * 60)).toFixed(2) : null,
        nowUTC: now.toISOString(),
        createdUTC: created.toISOString(),
        deadlineUTC: deadline ? deadline.toISOString() : null
      })
    }

    return {
      complaints: complaints.map((complaint) => ({
        id: complaint.id,
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail,
        patientPhone: complaint.patientPhone,
        type: complaint.type,
        title: complaint.title,
        priority: complaint.priority,
        status: complaint.status,
        assignee: complaint.assignee,
        actionCount: complaint._count.actions,
        createdAt: complaint.createdAt,
        updatedAt: complaint.updatedAt,
        slaDeadline: complaint.slaDeadline,
        slaViolated: complaint.slaViolated,
        aiCategory: complaint.aiCategory,
        aiConfidence: complaint.aiConfidence,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Optimized list complaints with cursor-based pagination
   */
  async listComplaintsOptimized(
    tenantId: string,
    filters: ComplaintFilters,
    paginationOptions: CursorPaginationInput
  ): Promise<PaginationResult<ComplaintSummary>> {
    // Build where clause (same logic as original method)
    const where: Record<string, unknown> = { tenantId }

    if (filters.status) where.status = filters.status
    if (filters.type) where.type = filters.type
    if (filters.priority) where.priority = filters.priority
    if (filters.assigneeId) where.assigneeId = filters.assigneeId
    if (filters.slaViolated !== undefined) where.slaViolated = filters.slaViolated

    if (filters.search) {
      where.OR = [
        { protocol: { contains: filters.search, mode: 'insensitive' } },
        { patientName: { contains: filters.search, mode: 'insensitive' } },
        { patientEmail: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ]
    }

    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {}
      if (filters.dateFrom) where.createdAt.gte = filters.dateFrom
      if (filters.dateTo) where.createdAt.lte = filters.dateTo
    }

    // Use cursor pagination with optimized includes
    const result = await TenantCursorPagination.paginateByTenant(
      this.prisma.complaint,
      tenantId,
      {
        ...paginationOptions,
        orderBy: paginationOptions.orderBy || 'createdAt',
        orderDirection: paginationOptions.orderDirection || 'desc',
      },
      where, // Additional where conditions
      {
        include: {
          assignee: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { actions: true },
          },
        },
      }
    )

    // Check for SLA violations (optimized - only for current results)
    if (result.data.length > 0) {
      await this.checkSLAViolations(tenantId)
    }

    // Transform data to match expected format
    const transformedData = result.data.map((complaint) => ({
      id: complaint.id,
      protocol: complaint.protocol,
      patientName: complaint.patientName,
      patientEmail: complaint.patientEmail,
      patientPhone: complaint.patientPhone,
      type: complaint.type,
      title: complaint.title,
      priority: complaint.priority,
      status: complaint.status,
      assignee: complaint.assignee,
      actionCount: complaint._count.actions,
      createdAt: complaint.createdAt,
      updatedAt: complaint.updatedAt,
      slaDeadline: complaint.slaDeadline,
      slaViolated: complaint.slaViolated,
      aiCategory: complaint.aiCategory,
      aiConfidence: complaint.aiConfidence,
    }))

    return {
      ...result,
      data: transformedData,
    }
  }

  async getComplaint(complaintId: string, tenantId: string): Promise<ComplaintDetailResponse> {
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id: complaintId,
        tenantId,
      },
      include: {
        assignee: {
          select: { id: true, name: true, email: true },
        },
        actions: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    return {
      complaint: {
        id: complaint.id,
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail,
        patientPhone: complaint.patientPhone,
        type: complaint.type,
        title: complaint.title,
        description: complaint.description,
        priority: complaint.priority,
        status: complaint.status,
        assignee: complaint.assignee,
        createdAt: complaint.createdAt,
        updatedAt: complaint.updatedAt,
        resolvedAt: complaint.resolvedAt,
        closedAt: complaint.closedAt,
        slaDeadline: complaint.slaDeadline,
        slaViolated: complaint.slaViolated,
        attachments: (complaint.attachments as string[]) || [],
        aiCategory: complaint.aiCategory,
        aiConfidence: complaint.aiConfidence,
        isAiClassified: complaint.isAiClassified,
      },
      actions: complaint.actions.map((action) => ({
        id: action.id,
        type: action.type,
        message: action.message,
        details: action.details,
        user: action.user,
        createdAt: action.createdAt,
      })),
    }
  }

  async getComplaintTimeline(
    complaintId: string,
    tenantId: string,
    filters: TimelineFilters = {}
  ): Promise<TimelineResponse> {
    // Verify complaint exists and belongs to tenant
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId },
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    // Build where clause for filtering actions
    const where: Record<string, unknown> = {
      complaintId,
    }

    // Filter by event types
    if (filters.eventTypes && filters.eventTypes.length > 0) {
      where.type = { in: filters.eventTypes }
    }

    // Filter by date range
    if (filters.dateFrom || filters.dateTo) {
      where.createdAt = {}
      if (filters.dateFrom) {
        where.createdAt.gte = filters.dateFrom
      }
      if (filters.dateTo) {
        where.createdAt.lte = filters.dateTo
      }
    }

    // Filter by author
    if (filters.authorId) {
      where.userId = filters.authorId
    }

    // Filter by search text in message
    if (filters.search) {
      where.message = {
        contains: filters.search,
        mode: 'insensitive',
      }
    }

    // Get total count (unfiltered)
    const totalCount = await this.prisma.complaintAction.count({
      where: { complaintId },
    })

    // Get filtered actions
    const actions = await this.prisma.complaintAction.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return {
      complaintId,
      actions: actions.map((action) => ({
        id: action.id,
        type: action.type,
        message: action.message,
        details: action.details,
        user: action.user,
        createdAt: action.createdAt,
      })),
      totalCount,
      filteredCount: actions.length,
    }
  }

  async updateComplaint(
    complaintId: string,
    tenantId: string,
    data: UpdateComplaintRequest,
    userId?: string
  ): Promise<UpdateComplaintResponse> {
    const existingComplaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId },
    })

    if (!existingComplaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    // Validate assignee belongs to same tenant
    if (data.assigneeId) {
      const assignee = await this.prisma.user.findFirst({
        where: { id: data.assigneeId, tenantId },
      })

      if (!assignee) {
        throw this.createComplaintError(
          ComplaintErrorCode.INVALID_ASSIGNEE,
          'Usuário para atribuição não encontrado',
          400
        )
      }
    }

    try {
      const updateData: Record<string, unknown> = {}
      const actions = []

      // Track changes for actions
      if (data.status && data.status !== existingComplaint.status) {
        updateData.status = data.status
        actions.push({
          type: 'STATUS_CHANGE' as ActionType,
          message: `Status alterado de ${existingComplaint.status} para ${data.status}`,
        })

        // Set resolution/closure timestamps
        if (data.status === 'RESOLVIDA' && !existingComplaint.resolvedAt) {
          updateData.resolvedAt = new Date()
        }
        if (data.status === 'ENCERRADA' && !existingComplaint.closedAt) {
          updateData.closedAt = new Date()
        }
      }

      if (data.priority && data.priority !== existingComplaint.priority) {
        updateData.priority = data.priority
        actions.push({
          type: 'SYSTEM_ACTION' as ActionType,
          message: `Prioridade alterada para ${data.priority}`,
        })
      }

      if (data.assigneeId !== existingComplaint.assigneeId) {
        updateData.assigneeId = data.assigneeId

        if (data.assigneeId) {
          const assignee = await this.prisma.user.findUnique({
            where: { id: data.assigneeId },
          })
          actions.push({
            type: 'ASSIGNMENT' as ActionType,
            message: `Atribuído para ${assignee?.name}`,
          })
        } else {
          actions.push({
            type: 'ASSIGNMENT' as ActionType,
            message: 'Atribuição removida',
          })
        }
      }

      // Update complaint
      const complaint = await this.prisma.complaint.update({
        where: { id: complaintId },
        data: updateData,
      })

      // Create action logs
      for (const action of actions) {
        await this.createAction({
          complaintId,
          tenantId,
          userId,
          ...action,
        })
      }

      return {
        complaint: {
          id: complaint.id,
          protocol: complaint.protocol,
          status: complaint.status,
          priority: complaint.priority,
          assigneeId: complaint.assigneeId,
          updatedAt: complaint.updatedAt,
        },
        message: 'Reclamação atualizada com sucesso',
      }
    } catch (error) {
      console.error('Update complaint error:', error)
      throw this.createComplaintError(
        ComplaintErrorCode.UPDATE_FAILED,
        'Falha ao atualizar reclamação',
        500
      )
    }
  }

  async addComplaintAction(
    complaintId: string,
    tenantId: string,
    data: ComplaintActionRequest,
    userId?: string
  ): Promise<void> {
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId },
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    await this.createAction({
      complaintId,
      tenantId,
      userId,
      type: data.type,
      message: data.message,
      details: data.details,
    })

    // Send notification email if it's a comment
    if (data.type === 'COMMENT' && complaint.patientEmail) {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
      })

      if (tenant) {
        await this.sendPatientUpdateEmail(complaint, tenant, data.message)
      }
    }
  }

  // ================================
  // SLA MANAGEMENT
  // ================================

  async calculateSLADeadline(
    tenantId: string,
    complaintType: ComplaintType,
    priority: Priority
  ): Promise<Date> {
    // Use SLA service to calculate deadline based on tenant rules
    return this.slaService.calculateSLADeadline(tenantId, complaintType, priority)
  }

  async checkSLAViolations(tenantId: string): Promise<void> {
    const now = new Date()

    // Find complaints with violated SLA
    const violatedComplaints = await this.prisma.complaint.findMany({
      where: {
        tenantId,
        status: { in: ['ABERTA', 'EM_ANALISE'] },
        slaDeadline: { lt: now },
        slaViolated: false,
      },
    })

    // Mark as violated and send alerts
    for (const complaint of violatedComplaints) {
      await this.prisma.complaint.update({
        where: { id: complaint.id },
        data: { slaViolated: true },
      })

      await this.createAction({
        complaintId: complaint.id,
        tenantId,
        type: 'SYSTEM_ACTION',
        message: 'SLA violado - prazo de resposta excedido',
      })

      // Send SLA violation notification
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
      })

      if (tenant) {
        await this.sendSLAViolationEmail(complaint, tenant)
      }
    }
  }

  // ================================
  // PDF EXPORT
  // ================================

  async exportComplaintDossier(complaintId: string, tenantId: string): Promise<string> {
    const complaint = await this.getComplaint(complaintId, tenantId)

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    try {
      // Generate PDF with complaint details and timeline (first pass without hash)
      const tempPdfBuffer = await generatePDF({
        template: 'complaint-dossier',
        data: {
          complaint: complaint.complaint,
          actions: complaint.actions,
          generatedAt: new Date(),
          generatedBy: 'Sistema Jurídico Preventivo',
          hash: 'CALCULATING...', // Placeholder during generation
        },
      })

      // Calculate SHA-256 hash
      const hash = crypto.createHash('sha256').update(tempPdfBuffer).digest('hex')

      // Generate final PDF with actual hash
      const pdfBuffer = await generatePDF({
        template: 'complaint-dossier',
        data: {
          complaint: complaint.complaint,
          actions: complaint.actions,
          generatedAt: new Date(),
          generatedBy: 'Sistema Jurídico Preventivo',
          hash: hash, // Include actual hash in PDF
        },
      })

      // Upload PDF to storage
      const pdfUrl = await uploadFile(
        {
          buffer: pdfBuffer,
          originalname: `dossier-${complaint.complaint.protocol}.pdf`,
          mimetype: 'application/pdf',
        },
        'dossiers'
      )

      // Log the export action
      await this.createAction({
        complaintId,
        tenantId,
        type: 'SYSTEM_ACTION',
        message: 'Dossiê PDF exportado',
        details: { pdfUrl, hash, timestamp: new Date() },
      })

      return {
        downloadUrl: pdfUrl,
        hash: hash,
        message: 'Dossiê PDF gerado com sucesso'
      }
    } catch (error) {
      console.error('Export dossier error:', error)
      throw this.createComplaintError(
        ComplaintErrorCode.EXPORT_FAILED,
        'Falha ao exportar dossiê',
        500
      )
    }
  }

  // ================================
  // AI CLASSIFICATION
  // ================================

  private async classifyComplaintAsync(complaintId: string): Promise<void> {
    try {
      const complaint = await this.prisma.complaint.findUnique({
        where: { id: complaintId },
      })

      if (!complaint) return

      const classification = await classifyComplaint({
        description: complaint.description,
        title: complaint.title,
      })

      // Update complaint with AI classification AND suggested priority
      await this.prisma.complaint.update({
        where: { id: complaintId },
        data: {
          aiCategory: classification.category,
          aiConfidence: classification.confidence,
          isAiClassified: true,
          priority: classification.suggestedPriority, // Use AI's suggested priority
        },
      })

      // Log both category and priority update
      await this.createAction({
        complaintId,
        tenantId: complaint.tenantId,
        type: 'SYSTEM_ACTION',
        message: `IA classificou como: ${classification.category} (${Math.round(classification.confidence * 100)}% confiança) e ajustou prioridade para ${classification.suggestedPriority}`,
        details: classification,
      })
    } catch (error) {
      console.error('AI classification error:', error)
      // Non-blocking - don't throw error
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private async generateProtocol(tenantId: string, attempt: number = 0): Promise<string> {
    const year = new Date().getFullYear()

    // Buscar último protocolo do ano para calcular sequência
    const lastComplaint = await this.prisma.complaint.findFirst({
      where: {
        tenantId,
        protocol: { startsWith: `R-${year}-` }
      },
      orderBy: { protocol: 'desc' },
      select: { protocol: true }
    })

    let sequence = 1
    if (lastComplaint?.protocol) {
      // Extrair número do protocolo (R-2025-000005 → 5)
      const match = lastComplaint.protocol.match(/R-\d{4}-(\d{6})/)
      if (match) {
        sequence = parseInt(match[1], 10) + 1
      }
    }

    // Adicionar tentativa ao número se houver retry (evita colisão)
    sequence += attempt

    const sequenceStr = sequence.toString().padStart(6, '0')
    return `R-${year}-${sequenceStr}`
  }

  private async calculatePriority(
    type: ComplaintType,
    title: string,
    description: string,
    tenantId?: string
  ): Promise<Priority> {
    this.app.log.info('\n' + '='.repeat(80))
    this.app.log.info('🤖 [AI CLASSIFICATION] Iniciando classificação de prioridade')
    this.app.log.info('='.repeat(80))
    this.app.log.info(`📝 Título: ${title}`)
    this.app.log.info(`📄 Descrição: ${description.substring(0, 200)}...`)
    this.app.log.info(`🏢 TenantId: ${tenantId || 'N/A'}`)
    this.app.log.info('='.repeat(80) + '\n')

    try {
      // Carregar configuração OpenAI
      const { ConfigService } = await import('@/services/config-service')
      const configService = new ConfigService(this.prisma)
      const openaiConfig = await configService.getOpenAIConfig()

      this.app.log.info('⚙️  [AI CONFIG] Configuração OpenAI carregada:')
      this.app.log.info(`   - API Key: ${openaiConfig.apiKey ? '✅ Configurada (sk-...' + openaiConfig.apiKey.slice(-4) + ')' : '❌ Não configurada'}`)
      this.app.log.info(`   - Model: ${openaiConfig.model}`)
      this.app.log.info(`   - Enabled: ${openaiConfig.enabled ? '✅ Ativo' : '❌ Desativado'}`)

      if (openaiConfig.apiKey && openaiConfig.enabled) {
        this.app.log.info('\n🚀 [AI] Iniciando classificação com IA...\n')

        const { classifyComplaint } = await import('@/shared/services/ai-service')
        const aiResult = await classifyComplaint({
          title,
          description,
          provider: 'openai',
          apiKey: openaiConfig.apiKey,
          model: openaiConfig.model,
        })

        this.app.log.info('\n' + '✅'.repeat(40))
        this.app.log.info('🎯 [AI SUCCESS] Classificação bem-sucedida!')
        this.app.log.info('='.repeat(80))
        this.app.log.info(`📊 Prioridade Sugerida: ${aiResult.suggestedPriority}`)
        this.app.log.info(`💯 Confidence: ${(aiResult.confidence * 100).toFixed(1)}%`)
        this.app.log.info(`🏷️  Categoria: ${aiResult.category}`)
        this.app.log.info(`😊 Sentimento: ${aiResult.sentiment}`)
        this.app.log.info(`💭 Raciocínio: ${aiResult.reasoning}`)
        this.app.log.info('='.repeat(80) + '\n')

        return aiResult.suggestedPriority as Priority
      } else {
        const reason = !openaiConfig.apiKey ? 'API key não configurada' : 'IA desativada'
        this.app.log.warn('\n⚠️  [AI FALLBACK] IA não disponível')
        this.app.log.warn(`   Motivo: ${reason}`)
        this.app.log.warn('   Usando classificação por keywords...\n')
      }
    } catch (error: any) {
      this.app.log.error('\n❌ [AI ERROR] Falha na classificação com IA')
      this.app.log.error(`   Erro: ${error.message}`)
      this.app.log.error(`   Stack: ${error.stack}`)
      this.app.log.error('   Usando fallback de keywords...\n')
    }

    // FALLBACK: Keyword matching
    this.app.log.info('🔤 [KEYWORDS] Usando classificação por palavras-chave\n')

    // 🔴 URGENT: Imminent risk of public exposure (Reclame Aqui, lawsuits, PROCON)
    const urgentKeywords = [
      // Direct exposure threats
      'reclame aqui', 'reclameaqui', 'reclame-aqui',
      'vou processar', 'entrar com processo', 'entrar na justiça', 'entrar com ação',
      'vou ao procon', 'procon', 'ir ao procon', 'vou no procon',
      'advogado', 'meu advogado', 'já falei com advogado', 'contato com advogado',
      'processo judicial', 'processo contra', 'abrir processo',
      'boletim de ocorrência', 'polícia', 'policia', 'delegacia',
      'mídia', 'midia', 'imprensa', 'jornal', 'redes sociais',
      'publicar', 'expor', 'expor nas redes', 'vou expor',
      'denunciar', 'denúncia', 'denuncia', 'vou denunciar',

      // Extreme dissatisfaction with threat tone
      'indignado', 'totalmente indignado', 'extremamente indignado',
      'revoltado', 'absurdo', 'absurda', 'inadmissível', 'inadmissivel',
      'inaceitável', 'inaceitavel', 'escândalo', 'escandalo',
      'vergonha', 'vergonhoso', 'vergonhosa',
      'cansei', 'já cansei', 'estou cansado',

      // Urgency + Threat indicators
      'urgente', 'ainda hoje', 'hoje mesmo', 'imediatamente',
      'se não resolver', 'se não tiver retorno', 'se continuar assim',

      // Customer abandonment/loss risk
      'cancelar agora', 'nunca mais volto', 'pior experiência', 'pior experiencia',
      'vou cancelar', 'vou sair'
    ]

    // 🟠 HIGH: Severe dissatisfaction - requires urgent action
    const highKeywords = [
      // Severe dissatisfaction
      'péssimo', 'pessimo', 'horrível', 'horrivel', 'terrível', 'terrivel',
      'muito insatisfeito', 'extremamente insatisfeito', 'decepcionado', 'decepção', 'decepcao',

      // Serious service problems
      'mal atendido', 'grosseiro', 'grosseria', 'falta de respeito', 'desrespeito',
      'deboche', 'maltratado', 'humilhação', 'humilhacao',

      // Serious financial issues
      'cobrança indevida', 'cobranca indevida', 'enganado', 'enganação', 'enganacao',
      'cobrar a mais', 'valor errado', 'não cobrado', 'nao cobrado', 'preço diferente', 'preco diferente',

      // Serious technical problems
      'quebrou', 'caiu', 'machucou', 'piorou', 'complicou', 'infectou', 'infeccionou',
      'tratamento errado', 'procedimento errado',

      // Ignored resolution attempts
      'não resolveram', 'nao resolveram', 'ignoram', 'não respondem', 'nao respondem',
      'sem solução', 'sem solucao', 'não ligam', 'nao ligam'
    ]

    // 🟡 MEDIUM: Moderate dissatisfaction - requires attention
    const mediumKeywords = [
      // General dissatisfaction
      'insatisfeito', 'insatisfação', 'insatisfacao', 'reclamação', 'reclamacao',
      'problema', 'questão', 'questao', 'desconforto', 'incomodo', 'incômodo',

      // Service problems
      'demora', 'demorado', 'espera', 'atraso', 'atrasado', 'esperando',
      'não atende', 'nao atende', 'difícil contato', 'dificil contato',

      // Improvement requests
      'melhorar', 'melhoria', 'precisa melhorar', 'poderia ser melhor',
      'esperava mais', 'não gostei', 'nao gostei',

      // Minor issues
      'confuso', 'confusão', 'confusao', 'não entendi', 'nao entendi',
      'não explicaram', 'nao explicaram', 'falta informação', 'falta informacao'
    ]

    // 🟢 LOW: Questions, suggestions, positive feedback
    const lowKeywords = [
      // Questions/information requests
      'dúvida', 'duvida', 'pergunta', 'questionar', 'informação', 'informacao',
      'gostaria de saber', 'como funciona', 'qual o procedimento',

      // Constructive suggestions
      'sugestão', 'sugestao', 'sugiro', 'seria bom', 'poderiam',
      'recomendo', 'recomendação', 'recomendacao',

      // Positive feedback
      'elogio', 'parabéns', 'parabens', 'obrigado', 'obrigada', 'agradecer',
      'agradecimento', 'excelente', 'ótimo', 'otimo', 'bom atendimento',
      'satisfeito', 'gostei', 'adorei'
    ]

    const lowerTitle = title.toLowerCase()
    const lowerDescription = description.toLowerCase()
    const combinedText = `${lowerTitle} ${lowerDescription}`

    // Check for urgent indicators (public exposure risk)
    const matchedUrgentKeywords = urgentKeywords.filter(k => combinedText.includes(k))
    if (matchedUrgentKeywords.length > 0) {
      this.app.log.info('🔴 [KEYWORDS] URGENTE - Keywords encontradas:', matchedUrgentKeywords)
      return 'URGENTE'
    }

    // Check for high priority indicators (severe dissatisfaction)
    const matchedHighKeywords = highKeywords.filter(k => combinedText.includes(k))
    if (matchedHighKeywords.length > 0) {
      this.app.log.info('🟠 [KEYWORDS] ALTA - Keywords encontradas:', matchedHighKeywords)
      return 'ALTA'
    }

    // Check for low priority indicators (questions, suggestions, praise)
    const matchedLowKeywords = lowKeywords.filter(k => combinedText.includes(k))
    if (matchedLowKeywords.length > 0) {
      this.app.log.info('🟢 [KEYWORDS] BAIXA - Keywords encontradas:', matchedLowKeywords)
      return 'BAIXA'
    }

    // Check for medium priority indicators
    const matchedMediumKeywords = mediumKeywords.filter(k => combinedText.includes(k))
    if (matchedMediumKeywords.length > 0) {
      this.app.log.info('🟡 [KEYWORDS] MÉDIA - Keywords encontradas:', matchedMediumKeywords)
      return 'MEDIA'
    }

    // Default to MEDIA (generic complaint)
    this.app.log.info('⚪ [KEYWORDS] Nenhuma keyword encontrada - Default: MÉDIA')
    return 'MEDIA'
  }

  private calculatePriorityFromNPS(score: number): Priority {
    // Lower NPS scores get higher priority
    if (score <= 3) {
      return 'URGENTE' // Very unsatisfied customers
    } else if (score <= 6) {
      return 'ALTA' // Detractors
    } else {
      return 'MEDIA' // Should not happen as we only convert detractors
    }
  }

  private determineComplaintTypeFromNPS(comment?: string, score?: number): ComplaintType {
    if (!comment) {
      return 'GERAL'
    }

    const lowerComment = comment.toLowerCase()

    // Keywords for different complaint types
    const treatmentKeywords = ['tratamento', 'procedimento', 'dor', 'resultado', 'técnica']
    const serviceKeywords = ['atendimento', 'funcionário', 'equipe', 'demora', 'espera', 'recepção']
    const financialKeywords = ['preço', 'pagamento', 'cobrança', 'valor', 'financeiro', 'caro']
    const structureKeywords = ['instalação', 'limpeza', 'equipamento', 'estrutura', 'ambiente']

    if (treatmentKeywords.some((keyword) => lowerComment.includes(keyword))) {
      return 'TRATAMENTO'
    } else if (serviceKeywords.some((keyword) => lowerComment.includes(keyword))) {
      return 'ATENDIMENTO'
    } else if (financialKeywords.some((keyword) => lowerComment.includes(keyword))) {
      return 'FINANCEIRO'
    } else if (structureKeywords.some((keyword) => lowerComment.includes(keyword))) {
      return 'ESTRUTURA'
    }

    return 'GERAL'
  }

  private buildDescriptionFromNPS(data: CreateFromNPSRequest): string {
    let description = `RECLAMAÇÃO ORIGINADA DE FEEDBACK NPS\n\n`
    description += `📊 Nota atribuída: ${data.score}/10\n`
    description += `📋 Pesquisa: ${data.surveyName || 'Não informado'}\n`
    description += `📢 Canal: ${data.channel || 'Não informado'}\n\n`

    if (data.comment && data.comment.trim()) {
      description += `💬 Comentário do cliente:\n"${data.comment.trim()}"\n\n`
    } else {
      description += `💬 Cliente não deixou comentário adicional.\n\n`
    }

    description += `⚠️ Esta reclamação foi gerada automaticamente com base em uma avaliação NPS baixa (≤ 6).`
    description += ` Recomenda-se entrar em contato com o cliente para entender melhor os motivos da insatisfação.`

    return description
  }

  private async createAction(data: {
    complaintId: string
    tenantId: string
    userId?: string
    type: ActionType
    message?: string
    details?: Record<string, unknown>
  }): Promise<void> {
    await this.prisma.complaintAction.create({
      data: {
        tenantId: data.tenantId,
        complaintId: data.complaintId,
        userId: data.userId,
        type: data.type,
        message: data.message,
        details: data.details,
      },
    })
  }

  // ================================
  // EMAIL NOTIFICATIONS
  // ================================

  private async sendPatientConfirmationEmail(
    complaint: ComplaintData,
    tenant: { id: string; name: string; email: string }
  ): Promise<void> {
    if (!complaint.patientEmail) return

    await sendEmail({
      to: complaint.patientEmail,
      subject: `Reclamação registrada - Protocolo ${complaint.protocol}`,
      template: 'complaint-confirmation',
      data: {
        patientName: complaint.patientName,
        protocol: complaint.protocol,
        clinicName: tenant.name,
        trackingUrl: `${process.env.FRONTEND_URL}/consultar/${complaint.protocol}`,
      },
    })
  }

  private async sendClinicNotificationEmail(
    complaint: ComplaintData,
    tenant: { id: string; name: string; email: string; emailAdmin?: string | null }
  ): Promise<void> {
    const destinationEmail = tenant.emailAdmin || tenant.email

    if (!destinationEmail) {
      return
    }

    await sendEmail({
      to: destinationEmail,
      subject: `Nova reclamação - Protocolo ${complaint.protocol}`,
      template: 'complaint-notification',
      data: {
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        type: complaint.type,
        description: complaint.description,
        clinicName: tenant.name,
        dashboardUrl: `${process.env.FRONTEND_URL}/dashboard/reclamacoes/${complaint.id}`,
      },
    })
  }

  private async sendPatientUpdateEmail(
    complaint: ComplaintData,
    tenant: { id: string; name: string; email: string },
    message: string
  ): Promise<void> {
    if (!complaint.patientEmail) return

    await sendEmail({
      to: complaint.patientEmail,
      subject: `Atualização da reclamação - Protocolo ${complaint.protocol}`,
      template: 'complaint-update',
      data: {
        patientName: complaint.patientName,
        protocol: complaint.protocol,
        message,
        clinicName: tenant.name,
        trackingUrl: `${process.env.FRONTEND_URL}/consultar/${complaint.protocol}`,
      },
    })
  }

  private async sendSLAViolationEmail(
    complaint: ComplaintData,
    tenant: { id: string; name: string; email: string; emailAdmin?: string | null }
  ): Promise<void> {
    const destinationEmail = tenant.emailAdmin || tenant.email

    if (!destinationEmail) {
      return
    }

    await sendEmail({
      to: destinationEmail,
      subject: `ALERTA: SLA violado - Protocolo ${complaint.protocol}`,
      template: 'sla-violation',
      data: {
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        slaDeadline: complaint.slaDeadline,
        clinicName: tenant.name,
        dashboardUrl: `${process.env.FRONTEND_URL}/dashboard/reclamacoes/${complaint.id}`,
      },
    })
  }

  private async sendNPSComplaintNotificationEmail(
    complaint: ComplaintData,
    tenant: { id: string; name: string; email: string; emailAdmin?: string | null },
    npsData: CreateFromNPSRequest
  ): Promise<void> {
    const destinationEmail = tenant.emailAdmin || tenant.email

    if (!destinationEmail) {
      return
    }

    await sendEmail({
      to: destinationEmail,
      subject: `🚨 Reclamação gerada por NPS baixo - Protocolo ${complaint.protocol}`,
      template: 'nps-complaint-notification',
      data: {
        protocol: complaint.protocol,
        patientName: complaint.patientName,
        patientEmail: complaint.patientEmail,
        npsScore: npsData.score,
        npsComment: npsData.comment || 'Nenhum comentário adicional',
        surveyName: npsData.surveyName || 'Não informado',
        channel: npsData.channel || 'Não informado',
        priority: complaint.priority,
        clinicName: tenant.name,
        dashboardUrl: `${process.env.FRONTEND_URL}/dashboard/reclamacoes/${complaint.id}`,
        recommendedActions: [
          'Entre em contato com o cliente imediatamente',
          'Investigue os motivos da insatisfação',
          'Ofereça soluções proativas',
          'Acompanhe o caso até a resolução',
        ],
      },
    })
  }

  /**
   * Envia notificação por e-mail quando há nova mensagem no chat
   * Funciona em ambas direções: Clínica → Paciente e Paciente → Clínica
   *
   * @param complaint - Dados da reclamação
   * @param tenant - Dados do tenant (clínica)
   * @param message - Conteúdo da mensagem
   * @param senderName - Nome de quem enviou a mensagem
   * @param isFromPatient - true se paciente enviou, false se clínica enviou
   */
  private async sendChatMessageEmail(
    complaint: {
      id: string
      protocol: string
      title?: string | null
      patientName: string
      patientEmail?: string | null
    },
    tenant: {
      id: string
      name: string
      email: string
      operationalEmail?: string | null
      emailAdmin?: string | null
    },
    message: string,
    senderName: string,
    isFromPatient: boolean
  ): Promise<void> {
    try {
      // Determinar destinatários baseado na direção da mensagem
      const recipients: string[] = []

      if (isFromPatient) {
        // Paciente enviou → notificar clínica
        // Prioridade: operationalEmail > emailAdmin > email (fallback)
        const clinicEmail = tenant.operationalEmail || tenant.emailAdmin || tenant.email
        recipients.push(clinicEmail)

        this.app.log.info('[sendChatMessageEmail] Mensagem do paciente - enviando para clínica', {
          complaintId: complaint.id,
          clinicEmail
        })
      } else {
        // Clínica enviou → notificar paciente
        if (complaint.patientEmail) {
          recipients.push(complaint.patientEmail)

          this.app.log.info('[sendChatMessageEmail] Mensagem da clínica - enviando para paciente', {
            complaintId: complaint.id,
            patientEmail: complaint.patientEmail
          })
        } else {
          this.app.log.warn('[sendChatMessageEmail] Paciente sem e-mail cadastrado', {
            complaintId: complaint.id,
            protocol: complaint.protocol
          })
        }
      }

      // Se não há destinatários, não envia
      if (recipients.length === 0) {
        this.app.log.warn('[sendChatMessageEmail] Nenhum destinatário disponível', {
          complaintId: complaint.id,
          isFromPatient
        })
        return
      }

      // Preparar URLs de acesso ao chat
      const chatUrl = isFromPatient
        ? `${process.env.FRONTEND_URL}/dashboard/reclamacoes/${complaint.id}` // Clínica acessa pelo dashboard
        : `${process.env.FRONTEND_URL}/consultar/${complaint.protocol}` // Paciente acessa pela consulta pública

      // Nome do destinatário para personalização
      const recipientName = isFromPatient ? 'Equipe' : complaint.patientName

      // Formatar timestamp em português brasileiro
      const timestamp = new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })

      // Dados do template
      const emailData = {
        senderName,
        message,
        protocol: complaint.protocol,
        complaintTitle: complaint.title || 'Sem título',
        chatUrl,
        timestamp,
        recipientName,
        clinicName: tenant.name
      }

      // Enviar e-mail para cada destinatário
      for (const to of recipients) {
        await sendEmail({
          to,
          subject: `Nova mensagem de ${senderName} - ${complaint.protocol}`,
          template: 'chat-message',
          data: emailData
        })

        this.app.log.info('[sendChatMessageEmail] E-mail enviado com sucesso', {
          to: to.replace(/(.{3}).*(@.*)/, '$1***$2'), // Ofuscar e-mail nos logs (ex: joa***@example.com)
          complaintId: complaint.id,
          protocol: complaint.protocol,
          isFromPatient
        })
      }
    } catch (error: any) {
      // IMPORTANTE: Não deve bloquear o envio da mensagem se o e-mail falhar
      this.app.log.error('[sendChatMessageEmail] Erro ao enviar e-mail de notificação', {
        error: error.message,
        stack: error.stack,
        complaintId: complaint.id,
        protocol: complaint.protocol,
        isFromPatient
      })

      // Não lança erro para não bloquear a mensagem
      // O envio da mensagem no chat é mais importante que o e-mail
    }
  }

  private createComplaintError(
    code: ComplaintErrorCode,
    message: string,
    statusCode: number
  ): ComplaintError {
    const error = new Error(message) as ComplaintError
    error.code = code
    error.statusCode = statusCode
    return error
  }

  // ================================
  // CHAT MESSAGE METHODS
  // ================================

  /**
   * Enviar mensagem de chat (clínica → paciente)
   */
  async sendChatMessage(
    complaintId: string,
    tenantId: string,
    userId: string,
    message: string
  ): Promise<ChatMessageResponse> {
    // Validar que mensagem não está vazia
    if (!message || message.trim().length === 0) {
      throw this.createComplaintError(
        ComplaintErrorCode.INVALID_STATUS_TRANSITION,
        'Mensagem não pode estar vazia',
        400
      )
    }

    // Validar tamanho da mensagem
    if (message.length > 2000) {
      throw this.createComplaintError(
        ComplaintErrorCode.INVALID_STATUS_TRANSITION,
        'Mensagem muito longa (máximo 2000 caracteres)',
        400
      )
    }

    // 1. Validar complaint existe e pertence ao tenant
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId }
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    // 2. Criar mensagem
    const action = await this.prisma.complaintAction.create({
      data: {
        tenantId,
        complaintId,
        userId,
        type: 'CHAT_MESSAGE',
        message: message.trim(),
        details: {
          isRead: false,
          readAt: null,
          readBy: null,
          isFromPatient: false
        }
      },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        }
      }
    })

    // 3. Atualizar updatedAt do complaint
    await this.prisma.complaint.update({
      where: { id: complaintId },
      data: { updatedAt: new Date() }
    })

    // 4. Mapear resposta da mensagem
    const messageResponse = this.mapToMessageResponse(action)

    // 4.5. NOVO: Enviar e-mail de notificação para o paciente
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true }
      })

      if (user) {
        await this.sendChatMessageEmail(
          {
            id: complaint.id,
            protocol: complaint.protocol,
            title: complaint.title,
            patientName: complaint.patientName,
            patientEmail: complaint.patientEmail
          },
          {
            id: tenant.id,
            name: tenant.name,
            email: tenant.email,
            operationalEmail: tenant.operationalEmail,
            emailAdmin: tenant.emailAdmin
          },
          message.trim(),
          user.name,
          false // isFromPatient = false (clínica enviou)
        )
      }
    } catch (emailError: any) {
      // Log mas não bloqueia
      this.app.log.error('[sendChatMessage] Erro ao processar envio de e-mail', {
        error: emailError.message,
        complaintId
      })
    }

    // 5. Emitir evento WebSocket para atualização em tempo real
    if (this.app.websocket) {
      const io = (this.app.websocket as any).io
      if (io) {
        io.to(`complaint:${complaintId}`).emit('complaint_message', {
          complaintId,
          tenantId,
          message: messageResponse
        })
      }
    }

    this.app.log.info('[sendChatMessage] Mensagem criada e evento WebSocket emitido', {
      complaintId,
      tenantId,
      userId,
      actionId: action.id,
      hasWebSocket: !!this.app.websocket
    })

    return messageResponse
  }

  /**
   * Enviar mensagem de chat (paciente → clínica)
   */
  async sendPatientChatMessage(
    complaintId: string,
    patientEmail: string,
    message: string
  ): Promise<ChatMessageResponse> {
    // Validar que mensagem não está vazia
    if (!message || message.trim().length === 0) {
      throw this.createComplaintError(
        ComplaintErrorCode.INVALID_STATUS_TRANSITION,
        'Mensagem não pode estar vazia',
        400
      )
    }

    // Validar tamanho da mensagem
    if (message.length > 2000) {
      throw this.createComplaintError(
        ComplaintErrorCode.INVALID_STATUS_TRANSITION,
        'Mensagem muito longa (máximo 2000 caracteres)',
        400
      )
    }

    // 1. Validar complaint existe e pertence ao paciente
    const complaint = await this.prisma.complaint.findFirst({
      where: {
        id: complaintId,
        patientEmail
      }
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    // 2. Criar mensagem (userId = null para paciente)
    const action = await this.prisma.complaintAction.create({
      data: {
        tenantId: complaint.tenantId,
        complaintId,
        userId: null, // Paciente não tem userId
        type: 'CHAT_MESSAGE',
        message: message.trim(),
        details: {
          isRead: false,
          readAt: null,
          readBy: null,
          isFromPatient: true
        }
      }
    })

    // 3. Atualizar updatedAt do complaint
    await this.prisma.complaint.update({
      where: { id: complaintId },
      data: { updatedAt: new Date() }
    })

    // 4. Mapear resposta da mensagem
    const messageResponse = this.mapToMessageResponse(action)

    // 4.5. NOVO: Enviar e-mail de notificação para a clínica
    try {
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: complaint.tenantId },
        select: {
          id: true,
          name: true,
          email: true,
          operationalEmail: true,
          emailAdmin: true
        }
      })

      if (tenant) {
        await this.sendChatMessageEmail(
          {
            id: complaint.id,
            protocol: complaint.protocol,
            title: complaint.title,
            patientName: complaint.patientName,
            patientEmail: complaint.patientEmail
          },
          tenant,
          message.trim(),
          complaint.patientName, // Nome do paciente como remetente
          true // isFromPatient = true (paciente enviou)
        )
      }
    } catch (emailError: any) {
      // Log mas não bloqueia
      this.app.log.error('[sendPatientChatMessage] Erro ao processar envio de e-mail', {
        error: emailError.message,
        complaintId: complaint.id
      })
    }

    // 5. Emitir evento WebSocket para atualização em tempo real
    if (this.app.websocket) {
      const io = (this.app.websocket as any).io
      if (io) {
        io.to(`complaint:${complaintId}`).emit('complaint_message', {
          complaintId,
          tenantId: complaint.tenantId,
          message: messageResponse
        })
      }
    }

    this.app.log.info('[sendPatientChatMessage] Mensagem criada e evento WebSocket emitido', {
      complaintId,
      tenantId: complaint.tenantId,
      actionId: action.id,
      hasWebSocket: !!this.app.websocket
    })

    return messageResponse
  }

  /**
   * Listar mensagens de chat
   */
  async listChatMessages(
    complaintId: string,
    tenantId: string,
    options: {
      limit?: number
      offset?: number
      includeUnreadCount?: boolean
    } = {}
  ): Promise<ChatMessagesListResponse> {
    const limit = Math.min(options.limit || 50, 100)
    const offset = options.offset || 0

    // 1. Validar complaint existe
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId }
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    // 2. Buscar mensagens
    const [messages, total] = await Promise.all([
      this.prisma.complaintAction.findMany({
        where: {
          complaintId,
          tenantId,
          type: 'CHAT_MESSAGE'
        },
        orderBy: { createdAt: 'asc' },
        skip: offset,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, email: true }
          }
        }
      }),
      this.prisma.complaintAction.count({
        where: {
          complaintId,
          tenantId,
          type: 'CHAT_MESSAGE'
        }
      })
    ])

    // 3. Contar não lidas (se solicitado) - apenas mensagens do paciente
    let unreadCount: number | undefined
    if (options.includeUnreadCount) {
      unreadCount = await this.prisma.complaintAction.count({
        where: {
          complaintId,
          tenantId,
          type: 'CHAT_MESSAGE',
          userId: null, // Mensagens do paciente (sem userId)
          details: {
            path: ['isRead'],
            equals: false
          }
        }
      })
    }

    return {
      messages: messages.map(msg => this.mapToMessageResponse(msg)),
      total,
      unreadCount
    }
  }

  /**
   * Marcar mensagens como lidas
   */
  async markMessagesAsRead(
    complaintId: string,
    tenantId: string,
    messageIds: string[] | 'all'
  ): Promise<{ success: boolean; markedCount: number }> {
    // Validar complaint existe
    const complaint = await this.prisma.complaint.findFirst({
      where: { id: complaintId, tenantId }
    })

    if (!complaint) {
      throw this.createComplaintError(
        ComplaintErrorCode.COMPLAINT_NOT_FOUND,
        'Reclamação não encontrada',
        404
      )
    }

    const whereClause: any = {
      complaintId,
      tenantId,
      type: 'CHAT_MESSAGE',
      details: {
        path: ['isRead'],
        equals: false
      }
    }

    if (messageIds !== 'all') {
      whereClause.id = { in: messageIds }
    }

    // Buscar mensagens para atualizar
    const messages = await this.prisma.complaintAction.findMany({
      where: whereClause
    })

    // Atualizar cada mensagem com details atualizado
    let markedCount = 0
    for (const message of messages) {
      await this.prisma.complaintAction.update({
        where: { id: message.id },
        data: {
          details: {
            ...(message.details as object || {}),
            isRead: true,
            readAt: new Date().toISOString()
          }
        }
      })
      markedCount++
    }

    this.app.log.info('[markMessagesAsRead] Mensagens marcadas como lidas', {
      complaintId,
      tenantId,
      markedCount
    })

    return {
      success: true,
      markedCount
    }
  }

  /**
   * Obter contadores de mensagens não lidas (para badge)
   */
  async getUnreadCounts(tenantId: string): Promise<UnreadCountsResponse> {
    const unreadMessages = await this.prisma.complaintAction.groupBy({
      by: ['complaintId'],
      where: {
        tenantId,
        type: 'CHAT_MESSAGE',
        userId: null, // Mensagens do paciente
        details: {
          path: ['isRead'],
          equals: false
        }
      },
      _count: true
    })

    return unreadMessages.reduce((acc, item) => {
      acc[item.complaintId] = item._count
      return acc
    }, {} as UnreadCountsResponse)
  }

  /**
   * Helper: Mapear ComplaintAction para ChatMessageResponse
   */
  private mapToMessageResponse(action: any): ChatMessageResponse {
    const details = action.details as any || {}
    return {
      id: action.id,
      message: action.message || '',
      createdAt: action.createdAt,
      user: action.user || null,
      isFromPatient: !action.userId, // Se não tem userId, é do paciente
      isRead: details.isRead || false
    }
  }
}
