// Rotas para Gestão de NPS - Net Promoter Score

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { npsService } from './nps-service'
import type {
  CreateNPSSurveyRequest,
  NPSExportRequest,
  NPSFilters,
  NPSResponseRequest,
} from './nps-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreateSurveyRequest extends FastifyRequest {
  body: CreateNPSSurveyRequest
}

interface GetPublicSurveyRequest extends FastifyRequest {
  params: { token: string }
}

interface SubmitNPSRequest extends FastifyRequest {
  params: { token: string }
  body: NPSResponseRequest
}

interface ListSurveysRequest extends FastifyRequest {
  query: {
    page?: number
    limit?: number
  }
}

interface GetSurveyRequest extends FastifyRequest {
  params: { surveyId: string }
}

interface UpdateSurveyRequest extends FastifyRequest {
  params: { surveyId: string }
  body: Partial<CreateNPSSurveyRequest>
}

interface ListResponsesRequest extends FastifyRequest {
  query: NPSFilters & {
    page?: number
    limit?: number
  }
}

interface GetResultsRequest extends FastifyRequest {
  query: NPSFilters
}

interface ExportNPSRequest extends FastifyRequest {
  body: NPSExportRequest
}

interface ConvertToComplaintRequest extends FastifyRequest {
  params: { responseId: string }
}

// ================================
// ROUTE SCHEMAS
// ================================

const createSurveySchema = {
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', maxLength: 200 },
      description: { type: 'string', maxLength: 500 },
      channel: {
        type: 'string',
        enum: ['email', 'whatsapp', 'sms', 'website', 'manual'],
      },
      expiresAt: { type: 'string', format: 'date-time' },
      isActive: { type: 'boolean' },
      customQuestions: { type: 'array' },
    },
  },
}

const submitNPSSchema = {
  params: {
    type: 'object',
    required: ['token'],
    properties: {
      token: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['score'],
    properties: {
      patientName: { type: 'string', maxLength: 100 },
      patientEmail: { type: 'string', format: 'email', maxLength: 100 },
      score: { type: 'integer', minimum: 0, maximum: 10 },
      comment: { type: 'string', maxLength: 1000 },
    },
  },
}

const listSurveysSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    },
  },
}

const listResponsesSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      surveyId: { type: 'string' },
      category: {
        type: 'string',
        enum: ['PROMOTOR', 'NEUTRO', 'DETRATOR'],
      },
      channel: {
        type: 'string',
        enum: ['email', 'whatsapp', 'sms', 'website', 'manual'],
      },
      dateFrom: { type: 'string', format: 'date-time' },
      dateTo: { type: 'string', format: 'date-time' },
      scoreMin: { type: 'integer', minimum: 0, maximum: 10 },
      scoreMax: { type: 'integer', minimum: 0, maximum: 10 },
      hasComment: { type: 'boolean' },
    },
  },
}

const getResultsSchema = {
  querystring: {
    type: 'object',
    properties: {
      surveyId: { type: 'string' },
      dateFrom: { type: 'string', format: 'date-time' },
      dateTo: { type: 'string', format: 'date-time' },
      channel: {
        type: 'string',
        enum: ['email', 'whatsapp', 'sms', 'website', 'manual'],
      },
    },
  },
}

const exportNPSSchema = {
  body: {
    type: 'object',
    required: ['format'],
    properties: {
      format: { type: 'string', enum: ['csv', 'xlsx'] },
      filters: {
        type: 'object',
        properties: {
          surveyId: { type: 'string' },
          category: { type: 'string', enum: ['PROMOTOR', 'NEUTRO', 'DETRATOR'] },
          channel: { type: 'string' },
          dateFrom: { type: 'string', format: 'date' },
          dateTo: { type: 'string', format: 'date' },
        },
      },
      includeComments: { type: 'boolean', default: true },
    },
  },
}

export default async function npsRoutes(fastify: FastifyInstance) {
  // ================================
  // PUBLIC NPS FORMS
  // ================================

  // Get public NPS form
  fastify.get<GetPublicSurveyRequest>(
    '/api/public/nps/:token',
    {
      schema: {
        params: {
          type: 'object',
          required: ['token'],
          properties: {
            token: { type: 'string' },
          },
        },
      },
      config: {
        rateLimit: {
          max: 20, // 20 requests per minute
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        const survey = await npsService.getSurveyByToken(request.params.token)

        await reply.send({
          id: survey.id,
          name: survey.name,
          description: survey.description,
          customQuestions: survey.customQuestions,
          tenant: {
            id: survey.tenant.id,
            name: survey.tenant.name,
            logo: survey.tenant.logo,
          },
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Link de pesquisa não encontrado',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Get public NPS form error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Submit NPS response
  fastify.post<SubmitNPSRequest>(
    '/api/public/nps/:token',
    {
      schema: submitNPSSchema,
      config: {
        rateLimit: {
          max: 3, // 3 submissions per minute per IP
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        const survey = await npsService.getSurveyByToken(request.params.token)

        const response = await npsService.submitResponse({
          tenantId: survey.tenantId,
          surveyId: survey.id,
          patientName: request.body.patientName,
          patientEmail: request.body.patientEmail,
          score: request.body.score,
          comment: request.body.comment,
        })

        await reply.status(201).send({
          message: 'Obrigado pela sua avaliação!',
          responseId: response.id,
          category: response.category,
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Link de pesquisa não encontrado',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Submit NPS response error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // INTERNAL NPS MANAGEMENT
  // ================================

  // Create new NPS survey
  fastify.post<CreateSurveyRequest>(
    '/api/nps/surveys',
    {
      schema: createSurveySchema,
      preHandler: [requireAuth(), requirePermission(Permission.NPS_CREATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const survey = await npsService.createSurvey({
          tenantId: request.user?.tenantId,
          name: request.body.name,
          description: request.body.description,
          channel: request.body.channel,
          expiresAt: request.body.expiresAt ? new Date(request.body.expiresAt) : undefined,
          isActive: request.body.isActive,
          customQuestions: request.body.customQuestions,
        })

        await reply.status(201).send(survey)
      } catch (error) {
        fastify.log.error('Create NPS survey error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // List NPS surveys
  fastify.get<ListSurveysRequest>(
    '/api/nps/surveys',
    {
      schema: listSurveysSchema,
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20 } = request.query

        const result = await npsService.listSurveys(request.user?.tenantId, page, limit)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List NPS surveys error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get specific survey
  fastify.get<GetSurveyRequest>(
    '/api/nps/surveys/:surveyId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['surveyId'],
          properties: {
            surveyId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const survey = await npsService.getSurvey(request.params.surveyId, request.user?.tenantId)

        await reply.send(survey)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Pesquisa não encontrada',
          })
        } else {
          fastify.log.error('Get NPS survey error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Update survey
  fastify.patch<UpdateSurveyRequest>(
    '/api/nps/surveys/:surveyId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['surveyId'],
          properties: {
            surveyId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          properties: {
            name: { type: 'string', maxLength: 200 },
            description: { type: 'string', maxLength: 500 },
            channel: { type: 'string', enum: ['email', 'whatsapp', 'sms', 'website', 'manual'] },
            expiresAt: { type: 'string', format: 'date-time' },
            isActive: { type: 'boolean' },
            customQuestions: { type: 'array' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const survey = await npsService.updateSurvey(
          request.params.surveyId,
          request.user?.tenantId,
          {
            ...request.body,
            expiresAt: request.body.expiresAt ? new Date(request.body.expiresAt) : undefined,
          }
        )

        await reply.send(survey)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Pesquisa não encontrada',
          })
        } else {
          fastify.log.error('Update NPS survey error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Activate survey
  fastify.patch<GetSurveyRequest>(
    '/api/nps/surveys/:surveyId/activate',
    {
      schema: {
        params: {
          type: 'object',
          required: ['surveyId'],
          properties: {
            surveyId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const survey = await npsService.activateSurvey(request.params.surveyId, request.user?.tenantId)

        await reply.send(survey)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Pesquisa não encontrada',
          })
        } else {
          fastify.log.error('Activate NPS survey error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Deactivate survey
  fastify.patch<GetSurveyRequest>(
    '/api/nps/surveys/:surveyId/deactivate',
    {
      schema: {
        params: {
          type: 'object',
          required: ['surveyId'],
          properties: {
            surveyId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const survey = await npsService.deactivateSurvey(
          request.params.surveyId,
          request.user?.tenantId
        )

        await reply.send(survey)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Pesquisa não encontrada',
          })
        } else {
          fastify.log.error('Deactivate NPS survey error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Delete survey
  fastify.delete<GetSurveyRequest>(
    '/api/nps/surveys/:surveyId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['surveyId'],
          properties: {
            surveyId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_DELETE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await npsService.deleteSurvey(
          request.params.surveyId,
          request.user?.tenantId
        )

        await reply.send(result)
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Pesquisa não encontrada',
          })
        } else {
          fastify.log.error('Delete NPS survey error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Delete all surveys
  fastify.delete(
    '/api/nps/surveys',
    {
      preHandler: [requireAuth(), requirePermission(Permission.NPS_DELETE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await npsService.deleteAllSurveys(request.user?.tenantId)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Delete all NPS surveys error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // List NPS responses
  fastify.get<ListResponsesRequest>(
    '/api/nps/responses',
    {
      schema: listResponsesSchema,
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, ...filters } = request.query

        const result = await npsService.listResponses(request.user?.tenantId, filters, page, limit)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List NPS responses error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // NPS ANALYTICS & DASHBOARD
  // ================================

  // Get NPS results and analytics
  fastify.get<GetResultsRequest>(
    '/api/nps/results',
    {
      schema: getResultsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const results = await npsService.getResults(request.user?.tenantId, request.query)

        await reply.send(results)
      } catch (error) {
        fastify.log.error('Get NPS results error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get NPS statistics
  fastify.get(
    '/api/nps/stats',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            surveyId: { type: 'string' },
            dateFrom: { type: 'string', format: 'date-time' },
            dateTo: { type: 'string', format: 'date-time' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        fastify.log.info('Getting NPS stats for tenant:', request.user?.tenantId)
        const stats = await npsService.getStats(request.user?.tenantId)
        fastify.log.info('Stats retrieved successfully:', stats)

        await reply.send(stats)
      } catch (error) {
        fastify.log.error('Get NPS stats error - Full error:', error)
        fastify.log.error('Error message:', error instanceof Error ? error.message : String(error))
        fastify.log.error('Error stack:', error instanceof Error ? error.stack : 'No stack')
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Export NPS data
  fastify.post<ExportNPSRequest>(
    '/api/nps/export',
    {
      schema: exportNPSSchema,
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const exportResult = await npsService.exportResponses(
          request.user?.tenantId,
          request.body.filters || {},
          request.body.format
        )

        await reply.send({
          downloadUrl: `/exports/${exportResult.filename}`,
          filename: exportResult.filename,
          totalRecords: exportResult.totalRecords,
          message: 'Dados exportados com sucesso',
        })
      } catch (error) {
        fastify.log.error('Export NPS data error:', error)
        await reply.status(500).send({
          error: 'Erro ao exportar dados',
        })
      }
    }
  )

  // ================================
  // DETRACTOR ALERTS
  // ================================

  // Get detractor alerts
  fastify.get(
    '/api/nps/detractor-alerts',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const limit = (request.query as unknown)?.limit || 50
        const alerts = await npsService.getDetractorAlerts(request.user?.tenantId, limit)

        await reply.send({
          alerts,
          total: alerts.length,
        })
      } catch (error) {
        fastify.log.error('Get detractor alerts error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // SETTINGS MANAGEMENT
  // ================================

  // Get NPS settings
  fastify.get(
    '/api/nps/settings',
    {
      preHandler: [requireAuth(), requirePermission(Permission.NPS_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const settings = await npsService.getSettings(request.user?.tenantId)

        await reply.send(settings)
      } catch (error) {
        fastify.log.error('Get NPS settings error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Update NPS settings
  fastify.put(
    '/api/nps/settings',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            detractorAlertEnabled: { type: 'boolean' },
            detractorAlertEmail: { type: 'string', format: 'email' },
            detractorAlertThreshold: { type: 'integer', minimum: 0, maximum: 10 },
            detractorAlertChannels: {
              type: 'object',
              properties: {
                email: { type: 'boolean' },
                whatsapp: { type: 'boolean' },
              },
            },
            autoConvertToComplaint: { type: 'boolean' },
            autoConvertThreshold: { type: 'integer', minimum: 0, maximum: 10 },
            defaultChannel: { type: 'string', enum: ['email', 'whatsapp', 'manual'] },
            defaultLinkExpiration: { type: 'integer', minimum: 1, maximum: 365 },
            defaultExportFormat: { type: 'string', enum: ['csv', 'xlsx'] },
            defaultIncludeComments: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.NPS_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const settings = await npsService.updateSettings(request.user?.tenantId, request.body)

        await reply.send(settings)
      } catch (error) {
        fastify.log.error('Update NPS settings error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // MY FEEDBACK (PATIENT PORTAL)
  // ================================

  // List my NPS responses (for logged-in patients)
  fastify.get(
    '/api/my/feedback',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20 } = request.query as {
          page?: number
          limit?: number
        }

        const userEmail = request.user?.email

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        // Build where clause
        const where = {
          patientEmail: userEmail,
        }

        // Count total
        const total = await fastify.prisma.nPSResponse.count({ where })

        // Get feedback
        const responses = await fastify.prisma.nPSResponse.findMany({
          where,
          select: {
            id: true,
            score: true,
            category: true,
            comment: true,
            createdAt: true,
            patientName: true,
            survey: {
              select: {
                id: true,
                name: true,
                channel: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        })

        // Transform to match frontend format
        const feedback = responses.map((response) => {
          let commentText = response.comment || ''

          // Check for anonymity marker [ANON] at the start of comment
          const isAnonymous = commentText.startsWith('[ANON] ') || !response.patientName

          // Remove anonymity marker from comment for parsing
          if (commentText.startsWith('[ANON] ')) {
            commentText = commentText.substring(7) // Remove "[ANON] " prefix
          }

          // Parse comment format: [category] subject\n\nmessage
          let category = 'Geral'
          let subject = 'Sem assunto'
          let message = commentText

          if (commentText) {
            const match = commentText.match(/^\[([^\]]+)\]\s*(.+?)\n\n(.+)$/s)
            if (match) {
              category = match[1]
              subject = match[2]
              message = match[3]
            }
          }

          // Convert score (0-10) to rating (1-5)
          const rating = Math.max(1, Math.ceil(response.score / 2))

          return {
            id: response.id,
            rating,
            category,
            subject,
            message,
            anonymous: isAnonymous,
            patientName: isAnonymous ? null : response.patientName,
            createdAt: response.createdAt.toISOString(),
          }
        })

        await reply.send({
          feedback,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        })
      } catch (error) {
        fastify.log.error('List my feedback error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get my feedback details (for logged-in patients)
  fastify.get(
    '/api/my/feedback/:feedbackId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['feedbackId'],
          properties: {
            feedbackId: { type: 'string' },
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

        const response = await fastify.prisma.nPSResponse.findFirst({
          where: {
            id: (request.params as { feedbackId: string }).feedbackId,
            patientEmail: userEmail,
          },
          include: {
            survey: {
              select: {
                id: true,
                name: true,
                channel: true,
              },
            },
          },
        })

        if (!response) {
          await reply.status(404).send({
            error: 'Avaliação não encontrada',
          })
          return
        }

        await reply.send({
          feedback: {
            id: response.id,
            rating: response.score,
            category: response.survey?.name || 'Avaliação',
            subject: response.comment?.substring(0, 50) || 'Sem comentário',
            date: response.createdAt.toISOString().split('T')[0],
            fullComment: response.comment,
            surveyName: response.survey?.name,
            channel: response.survey?.channel,
          },
        })
      } catch (error) {
        fastify.log.error('Get my feedback error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Submit feedback from patient portal (authenticated)
  fastify.post(
    '/api/my/feedback',
    {
      schema: {
        body: {
          type: 'object',
          required: ['rating', 'category', 'subject', 'message'],
          properties: {
            rating: { type: 'integer', minimum: 1, maximum: 5 },
            category: { type: 'string', maxLength: 100 },
            subject: { type: 'string', maxLength: 100 },
            message: { type: 'string', maxLength: 1000 },
            anonymous: { type: 'boolean', default: false },
          },
        },
      },
      preHandler: [requireAuth()],
      config: {
        rateLimit: {
          max: 5, // 5 submissions per hour
          timeWindow: '1 hour',
        },
      },
    },
    async (request, reply) => {
      try {
        const user = request.user

        if (!user?.id || !user?.name || !user?.email || !user?.tenantId) {
          await reply.status(401).send({
            error: 'Usuário não autenticado ou dados incompletos',
          })
          return
        }

        const { rating, category, subject, message, anonymous } = request.body as {
          rating: number
          category: string
          subject: string
          message: string
          anonymous: boolean
        }

        const response = await npsService.submitAuthenticatedFeedback({
          tenantId: user.tenantId,
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          rating,
          category,
          subject,
          message,
          anonymous,
        })

        await reply.status(201).send({
          success: true,
          feedbackId: response.id,
          message: response.message,
          npsCategory: response.category,
        })
      } catch (error) {
        fastify.log.error('Submit authenticated feedback error:', error)
        await reply.status(500).send({
          error: 'Erro ao enviar feedback',
        })
      }
    }
  )

  // ================================
  // NPS TO COMPLAINT CONVERSION
  // ================================

  // Convert NPS response to complaint
  fastify.post<ConvertToComplaintRequest>(
    '/api/nps/responses/:responseId/convert-to-complaint',
    {
      schema: {
        params: {
          type: 'object',
          required: ['responseId'],
          properties: {
            responseId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_CREATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const complaintId = await npsService.createComplaintFromNPS(request.params.responseId)

        await reply.status(201).send({
          message: 'Reclamação criada com sucesso a partir do NPS',
          complaintId,
          redirectUrl: `/dashboard/reclamacoes/${complaintId}`,
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Resposta NPS não encontrada',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Convert NPS to complaint error:', error)
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )
}
