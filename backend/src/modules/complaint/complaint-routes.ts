// Rotas para Gestão de Reclamações

import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { ComplaintType } from '@/generated/prisma'
import { optionalAuth, requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { optionalTenant, requireTenant } from '@/plugins/tenant-plugin'
import { verifyCaptcha } from '@/shared/services/captcha-service'
import { Permission } from '@/shared/types/auth'
import { getTenantIdFromHeaders } from '@/shared/utils/tenant'
import { ComplaintService } from './complaint-service'
import type {
  ComplaintActionRequest,
  ComplaintFilters,
  CreateComplaintRequest,
  ExportRequest,
  TimelineFilters,
} from './complaint-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreatePublicComplaintRequest extends FastifyRequest {
  body: CreateComplaintRequest & { captchaToken: string }
  headers: { 'x-tenant-id': string }
}

interface GetPublicComplaintRequest extends FastifyRequest {
  params: { protocol: string }
}

interface ListComplaintsRequest extends FastifyRequest {
  query: ComplaintFilters & {
    page?: number
    limit?: number
  }
}

interface GetComplaintRequest extends FastifyRequest {
  params: { complaintId: string }
}

interface UpdateComplaintRequest extends FastifyRequest {
  params: { complaintId: string }
  body: UpdateComplaintRequest
}

interface AddActionRequest extends FastifyRequest {
  params: { complaintId: string }
  body: ComplaintActionRequest
}

interface ExportComplaintRequest extends FastifyRequest {
  params: { complaintId: string }
}

interface BulkActionRequest extends FastifyRequest {
  body: BulkActionRequest
}

interface ExportDataRequest extends FastifyRequest {
  body: ExportRequest
}

interface GetTimelineRequest extends FastifyRequest {
  params: { complaintId: string }
  query: TimelineFilters
}

interface GetStatsRequest extends FastifyRequest {
  query: {
    timeframe?: 'week' | 'month' | 'year'
  }
}

// ================================
// ROUTE SCHEMAS
// ================================

const createPublicComplaintSchema = {
  body: {
    type: 'object',
    required: ['patientName', 'description', 'captchaToken'],
    properties: {
      patientName: { type: 'string', minLength: 2, maxLength: 100 },
      patientEmail: { type: 'string', format: 'email', maxLength: 100 },
      patientPhone: { type: 'string', maxLength: 20 },
      type: {
        type: 'string',
        enum: ['ATENDIMENTO', 'FINANCEIRO', 'TRATAMENTO', 'ESTRUTURA', 'GERAL'],
      },
      title: { type: 'string', maxLength: 200 },
      description: { type: 'string', minLength: 10, maxLength: 2000 },
      captchaToken: { type: 'string' },
    },
  },
  headers: {
    type: 'object',
    required: ['x-tenant-id'],
    properties: {
      'x-tenant-id': { type: 'string' },
    },
  },
}

const listComplaintsSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      status: {
        type: 'string',
        enum: ['ABERTA', 'EM_ANALISE', 'RESOLVIDA', 'ENCERRADA'],
      },
      type: {
        type: 'string',
        enum: ['ATENDIMENTO', 'FINANCEIRO', 'TRATAMENTO', 'ESTRUTURA', 'GERAL'],
      },
      priority: {
        type: 'string',
        enum: ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE'],
      },
      assigneeId: { type: 'string' },
      slaViolated: { type: 'boolean' },
      search: { type: 'string', maxLength: 100 },
      dateFrom: { type: 'string', format: 'date' },
      dateTo: { type: 'string', format: 'date' },
    },
  },
}

const updateComplaintSchema = {
  params: {
    type: 'object',
    required: ['complaintId'],
    properties: {
      complaintId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      status: {
        type: 'string',
        enum: ['ABERTA', 'EM_ANALISE', 'RESOLVIDA', 'ENCERRADA'],
      },
      priority: {
        type: 'string',
        enum: ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE'],
      },
      assigneeId: { type: 'string' },
      title: { type: 'string', maxLength: 200 },
    },
  },
}

const addActionSchema = {
  params: {
    type: 'object',
    required: ['complaintId'],
    properties: {
      complaintId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['type'],
    properties: {
      type: {
        type: 'string',
        enum: [
          'STATUS_CHANGE',
          'COMMENT',
          'ASSIGNMENT',
          'ATTACHMENT',
          'EMAIL_SENT',
          'SYSTEM_ACTION',
        ],
      },
      message: { type: 'string', maxLength: 1000 },
      details: { type: 'object' },
    },
  },
}

const bulkActionSchema = {
  body: {
    type: 'object',
    required: ['complaintIds', 'action', 'value'],
    properties: {
      complaintIds: {
        type: 'array',
        items: { type: 'string' },
        minItems: 1,
        maxItems: 100,
      },
      action: {
        type: 'string',
        enum: ['assign', 'status', 'priority'],
      },
      value: { type: 'string' },
    },
  },
}

const timelineSchema = {
  params: {
    type: 'object',
    required: ['complaintId'],
    properties: {
      complaintId: { type: 'string' },
    },
  },
  querystring: {
    type: 'object',
    properties: {
      eventTypes: {
        type: 'array',
        items: {
          type: 'string',
          enum: [
            'STATUS_CHANGE',
            'COMMENT',
            'ASSIGNMENT',
            'ATTACHMENT',
            'EMAIL_SENT',
            'SYSTEM_ACTION',
          ],
        },
      },
      dateFrom: { type: 'string', format: 'date-time' },
      dateTo: { type: 'string', format: 'date-time' },
      authorId: { type: 'string' },
      search: { type: 'string', maxLength: 100 },
    },
  },
}

const statsSchema = {
  querystring: {
    type: 'object',
    properties: {
      timeframe: {
        type: 'string',
        enum: ['week', 'month', 'year'],
        default: 'month',
      },
    },
  },
}

export default async function complaintRoutes(fastify: FastifyInstance) {
  // Initialize Complaint service with Fastify instance
  const complaintService = new ComplaintService(fastify.prisma, fastify)

  // ================================
  // PUBLIC COMPLAINT PORTAL
  // ================================

  // Create new complaint (public form)
  fastify.post<CreatePublicComplaintRequest>(
    '/public/complaints',
    {
      schema: createPublicComplaintSchema,
      config: {
        rateLimit: {
          max: 5, // 5 complaints per 15 minutes (as per TASK 26)
          timeWindow: '15 minutes',
          skipSuccessfulRequests: false,
          keyGenerator: (request) => {
            // Rate limit by IP address
            return request.ip
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.headers['x-tenant-id']
      const body = request.body

      try {
        // Verify captcha
        const captchaValid = await verifyCaptcha(body.captchaToken, request.ip)
        if (!captchaValid) {
          await reply.status(400).send({
            error: 'Verificação de captcha inválida',
          })
          return
        }

        // Verify tenant exists and is active
        const tenant = await fastify.prisma.tenant.findUnique({
          where: { id: tenantId },
        })

        if (!tenant || tenant.status !== 'ACTIVE') {
          await reply.status(400).send({
            error: 'Organização não encontrada ou inativa',
          })
          return
        }

        // Handle file uploads
        let attachments: Express.Multer.File[] = []
        if (request.isMultipart()) {
          const files = await request.saveRequestFiles()
          attachments = files as unknown
        }

        const result = await complaintService.createPublicComplaint({
          ...body,
          tenantId,
          attachments: attachments.length > 0 ? attachments : undefined,
        })

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Create public complaint error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get complaint by protocol (public tracking)
  fastify.get<GetPublicComplaintRequest>(
    '/public/complaints/:protocol',
    {
      schema: {
        params: {
          type: 'object',
          required: ['protocol'],
          properties: {
            protocol: { type: 'string', pattern: '^R-\\d{4}-\\d{6}$' },
          },
        },
      },
      config: {
        rateLimit: {
          max: 10, // 10 checks per 5 minutes
          timeWindow: '5 minutes',
          skipSuccessfulRequests: false,
          keyGenerator: (request) => {
            // Rate limit by IP address
            return request.ip
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await complaintService.getPublicComplaint(request.params.protocol)
        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Protocolo não encontrado',
          })
        } else {
          fastify.log.error('Get public complaint error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // INTERNAL COMPLAINT MANAGEMENT
  // ================================

  // List complaints (internal dashboard)
  fastify.get<ListComplaintsRequest>(
    '/api/complaints',
    {
      schema: listComplaintsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      const { page = 1, limit = 20, ...filters } = request.query

      try {
        const result = await complaintService.listComplaints(
          request.user?.tenantId,
          filters,
          page,
          limit
        )

        // DEBUG: Log response to verify SLA fields
        if (result.complaints.length > 0) {
          fastify.log.info('[listComplaints API] Response sample:', {
            protocol: result.complaints[0].protocol,
            slaDeadline: result.complaints[0].slaDeadline,
            slaViolated: result.complaints[0].slaViolated,
            priority: result.complaints[0].priority,
          })
        }

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List complaints error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get complaint details (internal)
  fastify.get<GetComplaintRequest>(
    '/api/complaints/:complaintId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await complaintService.getComplaint(
          request.params.complaintId,
          request.user?.tenantId
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Get complaint error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Update complaint
  fastify.patch<UpdateComplaintRequest>(
    '/api/complaints/:complaintId',
    {
      schema: updateComplaintSchema,
      preHandler: [optionalAuth(), optionalTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId || getTenantIdFromHeaders(request)

        if (!tenantId) {
          await reply.status(401).send({
            error: 'Tenant não identificado. Informe o header x-tenant-id ou autentique-se.',
          })
          return
        }

        const result = await complaintService.updateComplaint(
          request.params.complaintId,
          tenantId,
          request.body,
          request.user?.id
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Update complaint error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Add action to complaint (comment, status change, etc.)
  fastify.post<AddActionRequest>(
    '/api/complaints/:complaintId/actions',
    {
      schema: addActionSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        await complaintService.addComplaintAction(
          request.params.complaintId,
          request.user?.tenantId,
          request.body,
          request.user?.id
        )

        await reply.status(201).send({
          message: 'Ação adicionada com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Add complaint action error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get complaint timeline (actions history) with filters
  fastify.get<GetTimelineRequest>(
    '/api/complaints/:complaintId/timeline',
    {
      schema: timelineSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const filters: TimelineFilters = {
          eventTypes: request.query.eventTypes,
          dateFrom: request.query.dateFrom ? new Date(request.query.dateFrom) : undefined,
          dateTo: request.query.dateTo ? new Date(request.query.dateTo) : undefined,
          authorId: request.query.authorId,
          search: request.query.search,
        }

        const result = await complaintService.getComplaintTimeline(
          request.params.complaintId,
          request.user?.tenantId,
          filters
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Get complaint timeline error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // CHAT MESSAGES (CLINIC)
  // ================================

  // Enviar mensagem (clínica → paciente)
  fastify.post(
    '/api/complaints/:complaintId/messages',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['message'],
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 2000 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const { message } = request.body as { message: string }
        const tenantId = request.user?.tenantId
        const userId = request.user?.id

        if (!tenantId || !userId) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const result = await complaintService.sendChatMessage(
          complaintId,
          tenantId,
          userId,
          message
        )

        await reply.code(201).send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Send chat message error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Listar mensagens (clínica)
  fastify.get(
    '/api/complaints/:complaintId/messages',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 1000 },
            offset: { type: 'integer', minimum: 0 },
            includeUnreadCount: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const query = request.query as {
          limit?: number
          offset?: number
          includeUnreadCount?: boolean
        }
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const result = await complaintService.listChatMessages(
          complaintId,
          tenantId,
          query
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('List chat messages error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Marcar mensagens como lidas (clínica)
  fastify.patch(
    '/api/complaints/:complaintId/messages/mark-read',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['messageIds'],
          properties: {
            messageIds: {
              oneOf: [
                { type: 'array', items: { type: 'string' } },
                { type: 'string', enum: ['all'] },
              ],
            },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const { messageIds } = request.body as { messageIds: string[] | 'all' }
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const result = await complaintService.markMessagesAsRead(
          complaintId,
          tenantId,
          messageIds
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Mark messages as read error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Obter contadores de mensagens não lidas (clínica)
  fastify.get(
    '/api/complaints/unread-counts',
    {
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const result = await complaintService.getUnreadCounts(tenantId)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Get unread counts error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // MY COMPLAINTS (PATIENT PORTAL)
  // ================================

  // List my complaints (for logged-in patients)
  fastify.get(
    '/api/my/complaints',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: {
              type: 'string',
              enum: ['ABERTA', 'EM_ANALISE', 'RESOLVIDA', 'ENCERRADA'],
            },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, status } = request.query as {
          page?: number
          limit?: number
          status?: string
        }

        const userEmail = request.user?.email

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        // Build where clause
        const where: Record<string, unknown> = {
          patientEmail: userEmail,
        }

        if (status) {
          where.status = status
        }

        // Count total
        const total = await fastify.prisma.complaint.count({ where })

        // Get complaints
        const complaints = await fastify.prisma.complaint.findMany({
          where,
          select: {
            id: true,
            protocol: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
            patientPhone: true,
            updatedAt: true,
            type: true,
            slaDeadline: true,    // ✅ Add SLA fields
            slaViolated: true,    // ✅ Add SLA fields
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        })

        await reply.send({
          complaints,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        })
      } catch (error) {
        fastify.log.error('List my complaints error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get my complaint details (for logged-in patients)
  fastify.get(
    '/api/my/complaints/:complaintId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const userEmail = request.user?.email

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const complaint = await fastify.prisma.complaint.findFirst({
          where: {
            id: (request.params as { complaintId: string }).complaintId,
            patientEmail: userEmail,
          },
          include: {
            actions: {
              orderBy: { createdAt: 'desc' },
              take: 50,
            },
          },
        })

        if (!complaint) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
          return
        }

        await reply.send({ complaint })
      } catch (error) {
        fastify.log.error('Get my complaint error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Create complaint (for logged-in patients)
  fastify.post(
    '/api/my/complaints',
    {
      schema: {
        body: {
          type: 'object',
          required: ['description'],
          properties: {
            title: { type: 'string', maxLength: 200 },
            description: { type: 'string', minLength: 10, maxLength: 2000 },
            type: {
              type: 'string',
              enum: ['ATENDIMENTO', 'FINANCEIRO', 'TRATAMENTO', 'ESTRUTURA', 'GERAL'],
            },
            contactPhone: { type: 'string', maxLength: 20 },
          },
        },
      },
      preHandler: [requireAuth()],
      config: {
        rateLimit: {
          max: 10, // 10 complaints per hour for authenticated users
          timeWindow: '1 hour',
          skipSuccessfulRequests: false,
          keyGenerator: (request) => {
            return request.user?.id || request.ip
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const user = request.user

        if (!user || !user.id || !user.name || !user.email) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        if (!user.tenantId) {
          await reply.status(400).send({
            error: 'Usuário não associado a nenhuma clínica',
          })
          return
        }

        const body = request.body as {
          title?: string
          description: string
          type?: string
          contactPhone?: string
        }

        // Call service to create authenticated complaint
        const result = await complaintService.createAuthenticatedComplaint({
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          tenantId: user.tenantId,
          title: body.title,
          description: body.description,
          type: body.type as ComplaintType | undefined,
          contactPhone: body.contactPhone,
        })

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Create authenticated complaint error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // CHAT MESSAGES (PATIENT)
  // ================================

  // Enviar mensagem (paciente → clínica)
  fastify.post(
    '/api/my/complaints/:complaintId/messages',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['message'],
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 2000 },
          },
        },
      },
      preHandler: [requireAuth()],
      config: {
        rateLimit: {
          max: 30,
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const { message } = request.body as { message: string }
        const patientEmail = request.user?.email

        if (!patientEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const result = await complaintService.sendPatientChatMessage(
          complaintId,
          patientEmail,
          message
        )

        await reply.code(201).send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Send patient chat message error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Listar mensagens (paciente)
  fastify.get(
    '/api/my/complaints/:complaintId/messages',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100 },
            offset: { type: 'integer', minimum: 0 },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const query = request.query as {
          limit?: number
          offset?: number
        }
        const patientEmail = request.user?.email

        if (!patientEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        // Validar que complaint pertence ao paciente
        const complaint = await fastify.prisma.complaint.findFirst({
          where: { id: complaintId, patientEmail }
        })

        if (!complaint) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
          return
        }

        const result = await complaintService.listChatMessages(
          complaintId,
          complaint.tenantId,
          query
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('List patient chat messages error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Marcar mensagens como lidas (paciente)
  fastify.patch(
    '/api/my/complaints/:complaintId/messages/mark-read',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['messageIds'],
          properties: {
            messageIds: {
              oneOf: [
                { type: 'array', items: { type: 'string' } },
                { type: 'string', enum: ['all'] },
              ],
            },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const { complaintId } = request.params as { complaintId: string }
        const { messageIds } = request.body as { messageIds: string[] | 'all' }
        const patientEmail = request.user?.email

        if (!patientEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        // Validar que complaint pertence ao paciente
        const complaint = await fastify.prisma.complaint.findFirst({
          where: { id: complaintId, patientEmail }
        })

        if (!complaint) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
          return
        }

        const result = await complaintService.markMessagesAsRead(
          complaintId,
          complaint.tenantId,
          messageIds
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Mark patient messages as read error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // BULK OPERATIONS
  // ================================

  // Bulk actions (assign, change status, priority)
  fastify.post<BulkActionRequest>(
    '/api/complaints/bulk-action',
    {
      schema: bulkActionSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      const { complaintIds, action, value } = request.body

      try {
        const results = []

        for (const complaintId of complaintIds) {
          try {
            const updateData: Record<string, unknown> = {}

            switch (action) {
              case 'assign':
                updateData.assigneeId = value === 'unassign' ? null : value
                break
              case 'status':
                updateData.status = value
                break
              case 'priority':
                updateData.priority = value
                break
            }

            const result = await complaintService.updateComplaint(
              complaintId,
              request.user?.tenantId,
              updateData,
              request.user?.id
            )

            results.push({
              complaintId,
              success: true,
              result,
            })
          } catch (error) {
            results.push({
              complaintId,
              success: false,
              error: error.message,
            })
          }
        }

        const successful = results.filter((r) => r.success).length
        const failed = results.filter((r) => !r.success).length

        await reply.send({
          message: `Ação em lote concluída: ${successful} sucessos, ${failed} falhas`,
          results,
        })
      } catch (error) {
        fastify.log.error('Bulk action error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // EXPORT & REPORTING
  // ================================

  // Export complaint dossier (PDF)
  fastify.post<ExportComplaintRequest>(
    '/api/complaints/:complaintId/export',
    {
      schema: {
        params: {
          type: 'object',
          required: ['complaintId'],
          properties: {
            complaintId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const pdfUrl = await complaintService.exportComplaintDossier(
          request.params.complaintId,
          request.user?.tenantId
        )

        await reply.send({
          downloadUrl: pdfUrl,
          message: 'Dossiê exportado com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Reclamação não encontrada',
          })
        } else {
          fastify.log.error('Export complaint error:', error)
          await reply.status(500).send({
            error: 'Erro ao exportar dossiê',
          })
        }
      }
    }
  )

  // Export complaints data (CSV/Excel)
  fastify.post<ExportDataRequest>(
    '/api/complaints/export',
    {
      schema: {
        body: {
          type: 'object',
          required: ['format'],
          properties: {
            format: { type: 'string', enum: ['csv', 'xlsx'] },
            filters: { type: 'object' },
            includeActions: { type: 'boolean', default: false },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        // Get complaints with filters
        await complaintService.listComplaints(
          request.user?.tenantId,
          request.body.filters || {},
          1,
          10000 // Large limit for export
        )

        // TODO: Implement CSV/Excel export
        const exportUrl = `/exports/complaints-${Date.now()}.${request.body.format}`

        await reply.send({
          downloadUrl: exportUrl,
          message: 'Dados exportados com sucesso',
        })
      } catch (error) {
        fastify.log.error('Export data error:', error)
        await reply.status(500).send({
          error: 'Erro ao exportar dados',
        })
      }
    }
  )

  // ================================
  // ANALYTICS & STATS
  // ================================

  // Get complaint statistics
  fastify.get<GetStatsRequest>(
    '/api/complaints/stats',
    {
      schema: statsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can view stats without tenantId
        const tenantId = request.user?.tenantId || request.tenant?.id
        const timeframe = request.query.timeframe || 'month'

        // Helper: Calculate date range based on timeframe
        function getTimeframeDates(tf: 'week' | 'month' | 'year') {
          const now = new Date()
          let startDate: Date

          switch (tf) {
            case 'week':
              startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
              break
            case 'month':
              startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) // Últimos 30 dias
              break
            case 'year':
              startDate = new Date(now.getFullYear(), 0, 1)
              break
          }

          return { startDate, endDate: now }
        }

        // Helper: Calculate percent change
        function calculatePercentChange(oldValue: number, newValue: number): number {
          if (oldValue === 0) return newValue > 0 ? 100 : 0
          return Number((((newValue - oldValue) / oldValue) * 100).toFixed(1))
        }

        const { startDate, endDate } = getTimeframeDates(timeframe)

        // Calculate previous period dates for comparison
        const periodLength = endDate.getTime() - startDate.getTime()
        const prevStartDate = new Date(startDate.getTime() - periodLength)
        const prevEndDate = new Date(startDate)

        // If no tenantId (SUPER_ADMIN), return empty stats
        if (!tenantId) {
          await reply.send({
            period: {
              start: startDate.toISOString(),
              end: endDate.toISOString(),
              type: timeframe,
            },
            stats: {
              totalComplaints: 0,
              openComplaints: 0,
              resolvedComplaints: 0,
              closedComplaints: 0,
              slaViolations: 0,
              averageResponseTime: 0,
              averageResolutionTime: 0,
              resolutionRate: 0,
              slaComplianceRate: 0,
            },
            comparison: {
              totalComplaints: { value: 0, percentChange: 0 },
              resolutionRate: { value: 0, percentChange: 0 },
              averageResponseTime: { value: 0, percentChange: 0 },
              slaComplianceRate: { value: 0, percentChange: 0 },
            },
            byType: [],
            byStatus: [],
            byPriority: [],
            monthlyTrend: [],
          })
          return
        }

        // Build where clauses for current and previous periods
        const currentWhere = {
          tenantId,
          createdAt: { gte: startDate, lte: endDate },
        }

        const prevWhere = {
          tenantId,
          createdAt: { gte: prevStartDate, lte: prevEndDate },
        }

        // Get current period stats
        const [
          totalComplaints,
          openComplaints,
          resolvedComplaints,
          closedComplaints,
          slaViolations,
        ] = await Promise.all([
          fastify.prisma.complaint.count({ where: currentWhere }),
          fastify.prisma.complaint.count({
            where: { ...currentWhere, status: { in: ['ABERTA', 'EM_ANALISE'] } },
          }),
          fastify.prisma.complaint.count({
            where: { ...currentWhere, status: 'RESOLVIDA' },
          }),
          fastify.prisma.complaint.count({
            where: { ...currentWhere, status: 'ENCERRADA' },
          }),
          fastify.prisma.complaint.count({
            where: { ...currentWhere, slaViolated: true },
          }),
        ])

        // Get previous period stats for comparison
        const [prevTotalComplaints, prevResolvedComplaints, prevSlaViolations] =
          await Promise.all([
            fastify.prisma.complaint.count({ where: prevWhere }),
            fastify.prisma.complaint.count({
              where: { ...prevWhere, status: 'RESOLVIDA' },
            }),
            fastify.prisma.complaint.count({
              where: { ...prevWhere, slaViolated: true },
            }),
          ])

        // Calculate average response time (time to first action)
        const avgResponseTimeResult: Array<{ avg_hours: number | null }> = await fastify.prisma.$queryRaw`
          SELECT AVG(
            EXTRACT(EPOCH FROM (a."createdAt" - c."createdAt")) / 3600
          )::numeric as avg_hours
          FROM complaints c
          INNER JOIN (
            SELECT "complaintId", MIN("createdAt") as "createdAt"
            FROM complaint_actions
            WHERE type IN ('COMMENT', 'STATUS_CHANGE')
            GROUP BY "complaintId"
          ) a ON a."complaintId" = c.id
          WHERE c."tenantId" = ${tenantId}
            AND c."createdAt" >= ${startDate}
            AND c."createdAt" <= ${endDate}
        `

        const averageResponseTime = avgResponseTimeResult[0]?.avg_hours
          ? Number(avgResponseTimeResult[0].avg_hours)
          : 0

        // Calculate previous period average response time
        const prevAvgResponseTimeResult: Array<{ avg_hours: number | null }> = await fastify.prisma.$queryRaw`
          SELECT AVG(
            EXTRACT(EPOCH FROM (a."createdAt" - c."createdAt")) / 3600
          )::numeric as avg_hours
          FROM complaints c
          INNER JOIN (
            SELECT "complaintId", MIN("createdAt") as "createdAt"
            FROM complaint_actions
            WHERE type IN ('COMMENT', 'STATUS_CHANGE')
            GROUP BY "complaintId"
          ) a ON a."complaintId" = c.id
          WHERE c."tenantId" = ${tenantId}
            AND c."createdAt" >= ${prevStartDate}
            AND c."createdAt" <= ${prevEndDate}
        `

        const prevAverageResponseTime = prevAvgResponseTimeResult[0]?.avg_hours
          ? Number(prevAvgResponseTimeResult[0].avg_hours)
          : 0

        // Calculate average resolution time
        const avgResolutionTimeResult: Array<{ avg_hours: number | null }> = await fastify.prisma.$queryRaw`
          SELECT AVG(
            EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600
          )::numeric as avg_hours
          FROM complaints
          WHERE "tenantId" = ${tenantId}
            AND status = 'RESOLVIDA'
            AND "resolvedAt" IS NOT NULL
            AND "createdAt" >= ${startDate}
            AND "createdAt" <= ${endDate}
        `

        const averageResolutionTime = avgResolutionTimeResult[0]?.avg_hours
          ? Number(avgResolutionTimeResult[0].avg_hours)
          : 0

        // Calculate rates
        const resolutionRate =
          totalComplaints > 0 ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1)) : 0

        const prevResolutionRate =
          prevTotalComplaints > 0
            ? Number(((prevResolvedComplaints / prevTotalComplaints) * 100).toFixed(1))
            : 0

        const slaComplianceRate =
          totalComplaints > 0
            ? Number((((totalComplaints - slaViolations) / totalComplaints) * 100).toFixed(1))
            : 0

        const prevSlaComplianceRate =
          prevTotalComplaints > 0
            ? Number((((prevTotalComplaints - prevSlaViolations) / prevTotalComplaints) * 100).toFixed(1))
            : 0

        // Get distributions
        const byType = await fastify.prisma.complaint.groupBy({
          by: ['type'],
          where: currentWhere,
          _count: { type: true },
        })

        const byStatus = await fastify.prisma.complaint.groupBy({
          by: ['status'],
          where: currentWhere,
          _count: { status: true },
        })

        const byPriority = await fastify.prisma.complaint.groupBy({
          by: ['priority'],
          where: currentWhere,
          _count: { priority: true },
        })

        // Get monthly trend (last 12 months)
        const monthlyTrendRaw: Array<{
          month: string
          total: bigint
          resolved: bigint
          sla_violated: bigint
        }> = await fastify.prisma.$queryRaw`
          SELECT
            TO_CHAR("createdAt", 'YYYY-MM') as month,
            COUNT(*)::bigint as total,
            SUM(CASE WHEN status = 'RESOLVIDA' THEN 1 ELSE 0 END)::bigint as resolved,
            SUM(CASE WHEN "slaViolated" = true THEN 1 ELSE 0 END)::bigint as sla_violated
          FROM complaints
          WHERE "tenantId" = ${tenantId}
            AND "createdAt" >= NOW() - INTERVAL '12 months'
          GROUP BY TO_CHAR("createdAt", 'YYYY-MM')
          ORDER BY month
        `

        // Convert BigInts to numbers for JSON serialization
        const monthlyTrend = monthlyTrendRaw.map((item) => ({
          month: item.month,
          total: Number(item.total),
          resolved: Number(item.resolved),
          slaViolated: Number(item.sla_violated),
        }))

        // Build response
        await reply.send({
          period: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
            type: timeframe,
          },
          stats: {
            totalComplaints,
            openComplaints,
            resolvedComplaints,
            closedComplaints,
            slaViolations,
            averageResponseTime: Number(averageResponseTime.toFixed(1)),
            averageResolutionTime: Number(averageResolutionTime.toFixed(1)),
            resolutionRate,
            slaComplianceRate,
          },
          comparison: {
            totalComplaints: {
              value: prevTotalComplaints,
              percentChange: calculatePercentChange(prevTotalComplaints, totalComplaints),
            },
            resolutionRate: {
              value: prevResolutionRate,
              percentChange: calculatePercentChange(prevResolutionRate, resolutionRate),
            },
            averageResponseTime: {
              value: Number(prevAverageResponseTime.toFixed(1)),
              percentChange: calculatePercentChange(prevAverageResponseTime, averageResponseTime),
            },
            slaComplianceRate: {
              value: prevSlaComplianceRate,
              percentChange: calculatePercentChange(prevSlaComplianceRate, slaComplianceRate),
            },
          },
          byType: byType.map((item) => ({
            name: item.type,
            value: item._count.type,
          })),
          byStatus: byStatus.map((item) => ({
            name: item.status,
            value: item._count.status,
          })),
          byPriority: byPriority.map((item) => ({
            name: item.priority,
            value: item._count.priority,
          })),
          monthlyTrend,
        })
      } catch (error) {
        fastify.log.error('Get stats error:', error)
        await reply.status(500).send({
          error: 'Erro ao obter estatísticas',
        })
      }
    }
  )
}
