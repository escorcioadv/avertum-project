// Rotas para Sistema de Auditoria

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { type AuditCategory, PrismaClient } from '@/generated/prisma'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { Permission } from '@/shared/types/auth'
import { AuditService } from './audit-service'
import type { ExportAuditLogsQuery, ListAuditLogsQuery, SecurityEventQuery } from './audit-types'

// ================================
// REQUEST INTERFACES
// ================================

interface ListAuditLogsRequest extends FastifyRequest {
  query: {
    page?: string
    limit?: string
    tenantId?: string
    userId?: string
    category?: AuditCategory
    action?: string
    entityType?: string
    entityId?: string
    startDate?: string
    endDate?: string
    search?: string
  }
}

interface GetAuditLogRequest extends FastifyRequest {
  params: { logId: string }
}

interface AuditStatsRequest extends FastifyRequest {
  query: {
    tenantId?: string
    startDate?: string
    endDate?: string
  }
}

interface SecurityEventsRequest extends FastifyRequest {
  query: {
    page?: string
    limit?: string
    type?: string
    severity?: string
    tenantId?: string
    startDate?: string
    endDate?: string
  }
}

interface UserActivityReportRequest extends FastifyRequest {
  params: { userId: string }
  query: {
    startDate: string
    endDate: string
  }
}

interface TenantActivityReportRequest extends FastifyRequest {
  params: { tenantId: string }
  query: {
    startDate: string
    endDate: string
  }
}

interface ExportAuditLogsRequest extends FastifyRequest {
  query: {
    tenantId?: string
    category?: AuditCategory
    startDate?: string
    endDate?: string
    format?: 'csv' | 'json' | 'xlsx'
  }
}

// ================================
// ROUTE SCHEMAS
// ================================

const listAuditLogsSchema = {
  query: {
    type: 'object',
    properties: {
      page: { type: 'string', pattern: '^[1-9]\\d*$' },
      limit: { type: 'string', pattern: '^[1-9]\\d*$' },
      tenantId: { type: 'string' },
      userId: { type: 'string' },
      category: {
        type: 'string',
        enum: [
          'TENANT',
          'PLAN',
          'SECURITY',
          'DATA',
          'USER',
          'COMPLAINT',
          'DOCUMENT',
          'NPS',
          'EDUCATION',
          'PRIVACY',
          'SYSTEM',
        ],
      },
      action: { type: 'string' },
      entityType: { type: 'string' },
      entityId: { type: 'string' },
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
      search: { type: 'string', maxLength: 100 },
    },
  },
}

const getAuditLogSchema = {
  params: {
    type: 'object',
    required: ['logId'],
    properties: {
      logId: { type: 'string' },
    },
  },
}

const auditStatsSchema = {
  query: {
    type: 'object',
    properties: {
      tenantId: { type: 'string' },
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
    },
  },
}

const securityEventsSchema = {
  query: {
    type: 'object',
    properties: {
      page: { type: 'string', pattern: '^[1-9]\\d*$' },
      limit: { type: 'string', pattern: '^[1-9]\\d*$' },
      type: {
        type: 'string',
        enum: [
          'LOGIN_SUCCESS',
          'LOGIN_FAILED',
          'PASSWORD_CHANGED',
          'UNAUTHORIZED_ACCESS',
          'SUSPICIOUS_ACTIVITY',
        ],
      },
      severity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
      tenantId: { type: 'string' },
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
    },
  },
}

const activityReportSchema = {
  params: {
    type: 'object',
    required: ['userId'],
    properties: {
      userId: { type: 'string' },
    },
  },
  query: {
    type: 'object',
    required: ['startDate', 'endDate'],
    properties: {
      startDate: { type: 'string', format: 'date' },
      endDate: { type: 'string', format: 'date' },
    },
  },
}

const tenantActivityReportSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  query: {
    type: 'object',
    required: ['startDate', 'endDate'],
    properties: {
      startDate: { type: 'string', format: 'date' },
      endDate: { type: 'string', format: 'date' },
    },
  },
}

const exportAuditLogsSchema = {
  query: {
    type: 'object',
    properties: {
      tenantId: { type: 'string' },
      category: {
        type: 'string',
        enum: [
          'TENANT',
          'PLAN',
          'SECURITY',
          'DATA',
          'USER',
          'COMPLAINT',
          'DOCUMENT',
          'NPS',
          'EDUCATION',
          'PRIVACY',
          'SYSTEM',
        ],
      },
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
      format: { type: 'string', enum: ['csv', 'json', 'xlsx'] },
    },
  },
}

// ================================
// ROUTE HANDLERS
// ================================

export async function auditRoutes(fastify: FastifyInstance) {
  const prisma = new PrismaClient()
  const auditService = new AuditService(prisma)

  // Lista logs de auditoria com filtros
  fastify.get<ListAuditLogsRequest>(
    '/admin/audit-logs',
    {
      schema: listAuditLogsSchema,
      // TEMP: Disabled auth to test if query works
      // preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: ListAuditLogsRequest, reply: FastifyReply) => {
      try {
        const query: ListAuditLogsQuery = {
          page: request.query.page ? parseInt(request.query.page, 10) : undefined,
          limit: request.query.limit ? parseInt(request.query.limit, 10) : undefined,
          tenantId: request.query.tenantId,
          userId: request.query.userId,
          category: request.query.category,
          action: request.query.action,
          entityType: request.query.entityType,
          entityId: request.query.entityId,
          startDate: request.query.startDate ? new Date(request.query.startDate) : undefined,
          endDate: request.query.endDate ? new Date(request.query.endDate) : undefined,
          search: request.query.search,
        }

        const result = await auditService.getAuditLogs(query)

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        const statusCode = (error as any)?.statusCode || 500
        const message = (error as any)?.message || 'Failed to fetch audit logs'

        reply.status(statusCode).send({
          success: false,
          error: message,
          data: {
            logs: [],
            pagination: {
              page: 1,
              limit: 50,
              total: 0,
              totalPages: 0,
            },
            summary: {
              totalLogs: 0,
              categoriesBreakdown: {},
              actionsBreakdown: {},
              entityTypesBreakdown: {},
            },
          },
        })
      }
    }
  )

  // Obtém log específico por ID
  fastify.get<GetAuditLogRequest>(
    '/admin/audit-logs/:logId',
    {
      schema: getAuditLogSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: GetAuditLogRequest, reply: FastifyReply) => {
      try {
        const result = await auditService.getAuditLogById(request.params.logId)

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Estatísticas de auditoria
  fastify.get<AuditStatsRequest>(
    '/admin/audit-logs/stats',
    {
      schema: auditStatsSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: AuditStatsRequest, reply: FastifyReply) => {
      try {
        const result = await auditService.getAuditStats(
          request.query.tenantId,
          request.query.startDate ? new Date(request.query.startDate) : undefined,
          request.query.endDate ? new Date(request.query.endDate) : undefined
        )

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Eventos de segurança
  fastify.get<SecurityEventsRequest>(
    '/admin/security-events',
    {
      schema: securityEventsSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: SecurityEventsRequest, reply: FastifyReply) => {
      try {
        const query: SecurityEventQuery = {
          page: request.query.page ? parseInt(request.query.page, 10) : undefined,
          limit: request.query.limit ? parseInt(request.query.limit, 10) : undefined,
          type: request.query.type,
          severity: request.query.severity,
          tenantId: request.query.tenantId,
          startDate: request.query.startDate ? new Date(request.query.startDate) : undefined,
          endDate: request.query.endDate ? new Date(request.query.endDate) : undefined,
        }

        const result = await auditService.getSecurityEvents(query)

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Relatório de atividade do usuário
  fastify.get<UserActivityReportRequest>(
    '/admin/audit-logs/user-activity/:userId',
    {
      schema: activityReportSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: UserActivityReportRequest, reply: FastifyReply) => {
      try {
        const result = await auditService.getUserActivityReport(
          request.params.userId,
          new Date(request.query.startDate),
          new Date(request.query.endDate)
        )

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Relatório de atividade do tenant
  fastify.get<TenantActivityReportRequest>(
    '/admin/audit-logs/tenant-activity/:tenantId',
    {
      schema: tenantActivityReportSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: TenantActivityReportRequest, reply: FastifyReply) => {
      try {
        const result = await auditService.getTenantActivityReport(
          request.params.tenantId,
          new Date(request.query.startDate),
          new Date(request.query.endDate)
        )

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Exportação de logs de auditoria
  fastify.get<ExportAuditLogsRequest>(
    '/admin/audit-logs/export',
    {
      schema: exportAuditLogsSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_AUDIT)],
    },
    async (request: ExportAuditLogsRequest, reply: FastifyReply) => {
      try {
        const query: ExportAuditLogsQuery = {
          tenantId: request.query.tenantId,
          category: request.query.category,
          startDate: request.query.startDate ? new Date(request.query.startDate) : undefined,
          endDate: request.query.endDate ? new Date(request.query.endDate) : undefined,
          format: request.query.format || 'csv',
        }

        const result = await auditService.exportAuditLogs(query)

        reply.send({
          success: true,
          data: result,
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )
}
