// Rotas para Geração de Relatórios

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { createReportsService } from '@/services/reports-service'
import type { ReportConfig, ReportFilters } from '@/services/reports-service'

// ================================
// REQUEST INTERFACES
// ================================

interface GenerateReportRequest extends FastifyRequest {
  body: {
    config: ReportConfig
    filters: Omit<ReportFilters, 'tenantId'>
  }
}

interface GetReportTypesRequest extends FastifyRequest {
  query: {
    category?: string
  }
}

interface GetReportStatsRequest extends FastifyRequest {
  query: {
    startDate?: string
    endDate?: string
    period?: '7d' | '30d' | '90d' | 'custom'
  }
}

// ================================
// SCHEMAS
// ================================

const generateReportSchema = {
  body: {
    type: 'object',
    required: ['config', 'filters'],
    properties: {
      config: {
        type: 'object',
        required: ['title', 'format', 'type'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 200 },
          subtitle: { type: 'string', maxLength: 500 },
          format: {
            type: 'string',
            enum: ['pdf', 'excel', 'csv']
          },
          type: {
            type: 'string',
            enum: ['complaints', 'documents', 'nps', 'education', 'analytics', 'audit']
          },
          template: {
            type: 'string',
            enum: ['detailed', 'summary', 'executive']
          },
          includeCharts: { type: 'boolean' },
          groupBy: {
            type: 'string',
            enum: ['day', 'week', 'month', 'quarter', 'year', 'status', 'type', 'priority']
          },
          aggregations: {
            type: 'array',
            items: { type: 'string' }
          }
        }
      },
      filters: {
        type: 'object',
        properties: {
          startDate: { type: 'string', format: 'date-time' },
          endDate: { type: 'string', format: 'date-time' },
          userId: { type: 'string' },
          status: {
            type: 'array',
            items: { type: 'string' }
          },
          type: {
            type: 'array',
            items: { type: 'string' }
          },
          priority: {
            type: 'array',
            items: { type: 'string' }
          },
          category: {
            type: 'array',
            items: { type: 'string' }
          }
        }
      }
    }
  }
}

const reportTypesSchema = {
  query: {
    type: 'object',
    properties: {
      category: { type: 'string' }
    }
  }
}

const reportStatsSchema = {
  query: {
    type: 'object',
    properties: {
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
      period: {
        type: 'string',
        enum: ['7d', '30d', '90d', 'custom']
      }
    }
  }
}

export default async function reportsRoutes(fastify: FastifyInstance) {
  const reportsService = createReportsService(fastify, fastify.prisma)

  // ================================
  // REPORT GENERATION
  // ================================

  // Generate report
  fastify.post<GenerateReportRequest>(
    '/api/reports/generate',
    {
      schema: generateReportSchema,
      config: {
        rateLimit: {
          max: 10, // 10 reports per 15 minutes
          timeWindow: '15 minutes',
          skipSuccessfulRequests: false,
          keyGenerator: (request) => {
            return request.user?.id || request.ip
          },
        },
      },
      preHandler: [requireAuth(), requireTenant()]
    },
    async (request, reply) => {
      try {
        const { config, filters } = request.body
        const tenantId = request.user.tenantId
        const userId = request.user.id

        // Add tenant ID to filters
        const fullFilters: ReportFilters = {
          ...filters,
          tenantId,
          userId
        }

        // Generate report
        const { buffer: reportBuffer, isEmpty } = await reportsService.generateReport(config, fullFilters, userId)

        // Set response headers based on format
        let contentType: string
        let fileExtension: string

        switch (config.format) {
          case 'pdf':
            contentType = 'application/pdf'
            fileExtension = 'pdf'
            break
          case 'excel':
            contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            fileExtension = 'xlsx'
            break
          case 'csv':
            contentType = 'text/csv'
            fileExtension = 'csv'
            break
          default:
            contentType = 'application/octet-stream'
            fileExtension = 'bin'
        }

        const fileName = `${config.title.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.${fileExtension}`

        reply.header('Content-Type', contentType)
        reply.header('Content-Disposition', `attachment; filename="${fileName}"`)
        reply.header('Content-Length', reportBuffer.length)

        // Add header to indicate empty report
        if (isEmpty) {
          reply.header('X-Report-Empty', 'true')
        }

        await reply.send(reportBuffer)
      } catch (error: any) {
        fastify.log.error('Generate report error:', error)
        fastify.log.error('Error message:', error?.message)
        fastify.log.error('Error stack:', error?.stack)

        if (error?.message?.includes('permissions')) {
          await reply.status(403).send({
            error: 'Sem permissão para gerar este tipo de relatório'
          })
          return
        }

        if (error?.message?.includes('not found')) {
          await reply.status(404).send({
            error: 'Dados não encontrados para o relatório'
          })
          return
        }

        await reply.status(500).send({
          error: error?.message || 'Erro interno do servidor ao gerar relatório'
        })
      }
    }
  )

  // ================================
  // REPORT CONFIGURATION
  // ================================

  // Get available report types
  fastify.get<GetReportTypesRequest>(
    '/api/reports/types',
    {
      schema: reportTypesSchema,
      preHandler: [requireAuth(), requireTenant()]
    },
    async (request, reply) => {
      try {
        const { category } = request.query
        const userRole = request.user.role

        // Define available report types based on user role and permissions
        const reportTypes = [
          {
            type: 'complaints',
            title: 'Relatório de Reclamações',
            description: 'Análise completa das reclamações recebidas',
            icon: 'ExclamationTriangleIcon',
            color: 'text-red-500',
            permissions: [Permission.COMPLAINT_READ, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel', 'csv'],
            templates: ['detailed', 'summary', 'executive'],
            category: 'operational'
          },
          {
            type: 'documents',
            title: 'Relatório de Documentos',
            description: 'Status e métricas dos documentos jurídicos',
            icon: 'DocumentChartBarIcon',
            color: 'text-purple-500',
            permissions: [Permission.DOCUMENT_READ, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel', 'csv'],
            templates: ['detailed', 'summary'],
            category: 'operational'
          },
          {
            type: 'nps',
            title: 'Relatório de Satisfação',
            description: 'Análise das pesquisas NPS e feedback',
            icon: 'CheckCircleIcon',
            color: 'text-green-500',
            permissions: [Permission.NPS_READ, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel', 'csv'],
            templates: ['detailed', 'summary'],
            category: 'customer'
          },
          {
            type: 'education',
            title: 'Relatório de Treinamentos',
            description: 'Progresso e certificações da equipe',
            icon: 'AcademicCapIcon',
            color: 'text-blue-500',
            permissions: [Permission.COURSE_READ, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel', 'csv'],
            templates: ['detailed', 'summary'],
            category: 'education'
          },
          {
            type: 'analytics',
            title: 'Relatório de Performance',
            description: 'Métricas de tempo de resposta e resolução',
            icon: 'ChartBarIcon',
            color: 'text-blue-500',
            permissions: [Permission.REPORTS_VIEW_ANALYTICS, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel'],
            templates: ['summary', 'executive'],
            category: 'analytics'
          },
          {
            type: 'audit',
            title: 'Relatório de Auditoria',
            description: 'Log de ações e compliance do sistema',
            icon: 'ShieldCheckIcon',
            color: 'text-gray-500',
            permissions: [Permission.REPORTS_VIEW_AUDIT, Permission.REPORTS_GENERATE],
            formats: ['pdf', 'excel', 'csv'],
            templates: ['detailed'],
            category: 'compliance'
          }
        ]

        // Filter by category if provided
        let filteredTypes = reportTypes
        if (category) {
          filteredTypes = reportTypes.filter(type => type.category === category)
        }

        // Filter by user permissions (simplified)
        const availableTypes = filteredTypes.filter(type => {
          if (userRole === 'SUPER_ADMIN') return true
          if (userRole === 'ADMIN') return type.type !== 'audit' // Admins can't access audit reports

          // EQUIPE role gets access to basic reports
          return ['complaints', 'documents', 'nps'].includes(type.type)
        })

        await reply.send({
          reportTypes: availableTypes,
          categories: [
            { id: 'operational', name: 'Operacional', description: 'Relatórios do dia a dia' },
            { id: 'customer', name: 'Cliente', description: 'Análises de satisfação' },
            { id: 'education', name: 'Educação', description: 'Treinamentos e certificações' },
            { id: 'analytics', name: 'Analytics', description: 'Métricas e performance' },
            { id: 'compliance', name: 'Compliance', description: 'Auditoria e conformidade' }
          ]
        })
      } catch (error) {
        fastify.log.error('Get report types error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor'
        })
      }
    }
  )

  // ================================
  // REPORT STATS (DASHBOARD)
  // ================================

  // Get report statistics for dashboard
  fastify.get<GetReportStatsRequest>(
    '/api/reports/stats',
    {
      schema: reportStatsSchema,
      preHandler: [requireAuth(), requireTenant()]
    },
    async (request, reply) => {
      try {
        fastify.log.info('[reports-routes] Handler called for /api/reports/stats')
        fastify.log.info(`[reports-routes] User: ${request.user.id}, Tenant: ${request.user.tenantId}`)

        const tenantId = request.user.tenantId

        if (!tenantId) {
          fastify.log.error('[reports-routes] tenantId is null - SUPER_ADMIN without tenant')
          await reply.status(400).send({
            error: 'SUPER_ADMIN deve especificar um tenant'
          })
          return
        }

        const { startDate, endDate, period } = request.query
        fastify.log.info(`[reports-routes] Query params - period: ${period}, startDate: ${startDate}, endDate: ${endDate}`)

        // Calculate date range based on period
        let dateRange: { startDate?: Date; endDate?: Date } = {}

        if (period) {
          const now = new Date()
          switch (period) {
            case '7d':
              dateRange.startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
              dateRange.endDate = now
              break
            case '30d':
              dateRange.startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
              dateRange.endDate = now
              break
            case '90d':
              dateRange.startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)
              dateRange.endDate = now
              break
            case 'custom':
              if (startDate) dateRange.startDate = new Date(startDate)
              if (endDate) dateRange.endDate = new Date(endDate)
              break
          }
        } else if (startDate && endDate) {
          dateRange.startDate = new Date(startDate)
          dateRange.endDate = new Date(endDate)
        }

        const stats = await reportsService.getDashboardStats(tenantId, dateRange)

        await reply.send(stats)
      } catch (error) {
        fastify.log.error('Get report stats error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor ao buscar estatísticas'
        })
      }
    }
  )

  // ================================
  // REPORT HISTORY (FUTURE FEATURE)
  // ================================
  // Note: ReportHistory model needs to be added to Prisma schema
  // For now, this endpoint returns a placeholder response
}