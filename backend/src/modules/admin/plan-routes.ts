// Rotas para Gestão de Planos

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { PrismaClient } from '@/generated/prisma'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { Permission } from '@/shared/types/auth'
import { PlanService } from './plan-service'
import type {
  CreatePlanRequest,
  DowngradeTenantRequest,
  UpdatePlanRequest,
  UpgradeTenantRequest,
} from './plan-types'

// ================================
// REQUEST INTERFACES
// ================================

interface ListPlansRequest extends FastifyRequest {
  query: {
    activeOnly?: string
  }
}

interface GetPlanRequest extends FastifyRequest {
  params: { planId: string }
}

interface GetPlanByNameRequest extends FastifyRequest {
  params: { planName: string }
}

interface CreatePlanRequestInterface extends FastifyRequest {
  body: CreatePlanRequest
}

interface UpdatePlanRequestInterface extends FastifyRequest {
  params: { planId: string }
  body: UpdatePlanRequest
}

interface DeletePlanRequest extends FastifyRequest {
  params: { planId: string }
}

interface UpgradeTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
  body: UpgradeTenantRequest
}

interface DowngradeTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
  body: DowngradeTenantRequest
}

interface UpgradeAnalysisRequest extends FastifyRequest {
  params: { tenantId: string }
  query: { targetPlan: string }
}

interface PlanAnalyticsRequest extends FastifyRequest {
  query: { planName?: string }
}

// ================================
// ROUTE SCHEMAS
// ================================

const listPlansSchema = {
  query: {
    type: 'object',
    properties: {
      activeOnly: { type: 'string', enum: ['true', 'false'] },
    },
  },
}

const getPlanSchema = {
  params: {
    type: 'object',
    required: ['planId'],
    properties: {
      planId: { type: 'string' },
    },
  },
}

const getPlanByNameSchema = {
  params: {
    type: 'object',
    required: ['planName'],
    properties: {
      planName: { type: 'string' },
    },
  },
}

const createPlanSchema = {
  body: {
    type: 'object',
    required: [
      'name',
      'displayName',
      'price',
      'billingCycle',
      'maxUsers',
      'maxComplaints',
      'maxDocuments',
      'maxNpsSurveys',
      'maxStorageGB',
      'maxWhatsappSends',
      'maxActiveCourses',
      'features',
    ],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 50, pattern: '^[a-z_]+$' },
      displayName: { type: 'string', minLength: 2, maxLength: 100 },
      description: { type: 'string', maxLength: 500 },
      price: { type: 'number', minimum: 0 },
      billingCycle: { type: 'string', enum: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'] },
      currency: { type: 'string', enum: ['BRL', 'USD', 'EUR'] },
      maxUsers: { type: 'integer', minimum: 1 },
      maxComplaints: { type: 'integer', minimum: 0 },
      maxDocuments: { type: 'integer', minimum: 0 },
      maxNpsSurveys: { type: 'integer', minimum: 0 },
      maxStorageGB: { type: 'integer', minimum: 1 },
      maxWhatsappSends: { type: 'integer', minimum: 0 },
      maxActiveCourses: { type: 'integer', minimum: 0 },
      features: { type: 'array', items: { type: 'string' } },
      trialDays: { type: 'integer', minimum: 0, maximum: 365 },
      popular: { type: 'boolean' },
      enterprise: { type: 'boolean' },
      active: { type: 'boolean' },
    },
  },
}

const updatePlanSchema = {
  params: {
    type: 'object',
    required: ['planId'],
    properties: {
      planId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      displayName: { type: 'string', minLength: 2, maxLength: 100 },
      description: { type: 'string', maxLength: 500 },
      price: { type: 'number', minimum: 0 },
      billingCycle: { type: 'string', enum: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'] },
      currency: { type: 'string', enum: ['BRL', 'USD', 'EUR'] },
      maxUsers: { type: 'integer', minimum: 1 },
      maxComplaints: { type: 'integer', minimum: 0 },
      maxDocuments: { type: 'integer', minimum: 0 },
      maxNpsSurveys: { type: 'integer', minimum: 0 },
      maxStorageGB: { type: 'integer', minimum: 1 },
      maxWhatsappSends: { type: 'integer', minimum: 0 },
      maxActiveCourses: { type: 'integer', minimum: 0 },
      features: { type: 'array', items: { type: 'string' } },
      trialDays: { type: 'integer', minimum: 0, maximum: 365 },
      popular: { type: 'boolean' },
      enterprise: { type: 'boolean' },
      active: { type: 'boolean' },
    },
  },
}

const upgradeTenantSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['newPlan'],
    properties: {
      newPlan: { type: 'string' },
      billingCycle: { type: 'string', enum: ['monthly', 'yearly'] },
      effectiveDate: { type: 'string', format: 'date-time' },
      prorated: { type: 'boolean' },
    },
  },
}

const downgradeTenantSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['newPlan'],
    properties: {
      newPlan: { type: 'string' },
      reason: { type: 'string', maxLength: 500 },
      effectiveDate: { type: 'string', format: 'date-time' },
    },
  },
}

const upgradeAnalysisSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  query: {
    type: 'object',
    required: ['targetPlan'],
    properties: {
      targetPlan: { type: 'string' },
    },
  },
}

const planAnalyticsSchema = {
  query: {
    type: 'object',
    properties: {
      planName: { type: 'string' },
    },
  },
}

// ================================
// ROUTE HANDLERS
// ================================

export async function planRoutes(fastify: FastifyInstance) {
  const prisma = new PrismaClient()
  const planService = new PlanService(prisma)

  // Lista todos os planos (ROTA PÚBLICA)
  fastify.get<ListPlansRequest>(
    '/admin/plans',
    {
      schema: listPlansSchema,
    },
    async (request: ListPlansRequest, reply: FastifyReply) => {
      try {
        const activeOnly = request.query.activeOnly === 'true'
        const result = await planService.getAllPlans(activeOnly)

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

  // Obtém plano específico por ID (ROTA PÚBLICA)
  fastify.get<GetPlanRequest>(
    '/admin/plans/:planId',
    {
      schema: getPlanSchema,
    },
    async (request: GetPlanRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getPlanById(request.params.planId)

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

  // Obtém plano por nome
  fastify.get<GetPlanByNameRequest>(
    '/admin/plans/name/:planName',
    {
      schema: getPlanByNameSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_PLANS)],
    },
    async (request: GetPlanByNameRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getPlanByName(request.params.planName)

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

  // Cria novo plano (ROTA PÚBLICA)
  fastify.post<CreatePlanRequestInterface>(
    '/admin/plans',
    {
      schema: createPlanSchema,
    },
    async (request: CreatePlanRequestInterface, reply: FastifyReply) => {
      try {
        const adminUserId = 'system' // ID do sistema para logs
        const result = await planService.createPlan(request.body, adminUserId)

        reply.status(201).send({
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

  // Atualiza plano (ROTA PÚBLICA)
  fastify.patch<UpdatePlanRequestInterface>(
    '/admin/plans/:planId',
    {
      schema: updatePlanSchema,
    },
    async (request: UpdatePlanRequestInterface, reply: FastifyReply) => {
      try {
        const adminUserId = 'system' // ID do sistema para logs
        const result = await planService.updatePlan(
          request.params.planId,
          request.body,
          adminUserId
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

  // Deleta plano (ROTA PÚBLICA)
  fastify.delete<DeletePlanRequest>(
    '/admin/plans/:planId',
    {
      schema: getPlanSchema,
    },
    async (request: DeletePlanRequest, reply: FastifyReply) => {
      try {
        const adminUserId = 'system' // ID do sistema para logs
        await planService.deletePlan(request.params.planId, adminUserId)

        reply.send({
          success: true,
          message: 'Plan deleted successfully',
        })
      } catch (error: unknown) {
        reply.status(error.statusCode || 500).send({
          success: false,
          error: error.message,
        })
      }
    }
  )

  // Upgrade de tenant
  fastify.post<UpgradeTenantRequestInterface>(
    '/admin/tenants/:tenantId/upgrade',
    {
      schema: upgradeTenantSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: UpgradeTenantRequestInterface, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const result = await planService.upgradeTenant(
          request.params.tenantId,
          request.body,
          adminUserId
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

  // Downgrade de tenant
  fastify.post<DowngradeTenantRequestInterface>(
    '/admin/tenants/:tenantId/downgrade',
    {
      schema: downgradeTenantSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: DowngradeTenantRequestInterface, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const result = await planService.downgradeTenant(
          request.params.tenantId,
          request.body,
          adminUserId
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

  // Análise de upgrade
  fastify.get<UpgradeAnalysisRequest>(
    '/admin/tenants/:tenantId/upgrade-analysis',
    {
      schema: upgradeAnalysisSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: UpgradeAnalysisRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getUpgradeAnalysis(
          request.params.tenantId,
          request.query.targetPlan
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

  // Analytics de planos
  fastify.get<PlanAnalyticsRequest>(
    '/admin/plans/analytics',
    {
      schema: planAnalyticsSchema,
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_PLANS)],
    },
    async (request: PlanAnalyticsRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getPlanAnalytics(request.query.planName)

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

  // Comparação de planos
  fastify.get(
    '/admin/plans/comparison',
    {
      preHandler: [requireAuth, requirePermission(Permission.ADMIN_PLANS)],
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getPlanComparison()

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

  // ================================
  // PUBLIC ROUTES (para landing page)
  // ================================

  // Lista planos públicos para landing page
  fastify.get(
    '/plans/public',
    {
      schema: {
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    displayName: { type: 'string' },
                    description: { type: 'string' },
                    price: { type: 'number' },
                    billingCycle: { type: 'string' },
                    currency: { type: 'string' },
                    features: { type: 'array', items: { type: 'string' } },
                    popular: { type: 'boolean' },
                    enterprise: { type: 'boolean' },
                    trialDays: { type: 'number' },
                    limits: {
                      type: 'object',
                      properties: {
                        users: { type: 'number' },
                        storage: { type: 'string' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      try {
        const result = await planService.getPublicPlans()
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
