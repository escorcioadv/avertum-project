// SLA Settings Routes

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { SLAService } from './sla-service'
import type {
  CreateSLARuleRequest,
  UpdateSLARuleRequest,
  UpdateSLASettingsRequest,
} from './sla-types'

// ================================
// REQUEST INTERFACES
// ================================

interface GetSLASettingsRequest extends FastifyRequest {
  // No params needed - uses tenantId from auth
}

interface UpdateSLASettingsRequest extends FastifyRequest {
  body: UpdateSLASettingsRequest
}

interface CreateSLARuleRequest extends FastifyRequest {
  body: CreateSLARuleRequest
}

interface UpdateSLARuleRequest extends FastifyRequest {
  params: { ruleId: string }
  body: UpdateSLARuleRequest
}

interface DeleteSLARuleRequest extends FastifyRequest {
  params: { ruleId: string }
}

interface BulkUpdateRulesRequest extends FastifyRequest {
  body: {
    rules: CreateSLARuleRequest[]
  }
}

// ================================
// ROUTE SCHEMAS
// ================================

const updateSLASettingsSchema = {
  body: {
    type: 'object',
    properties: {
      escalationEnabled: { type: 'boolean' },
      escalationHours: { type: 'integer', minimum: 1 },
      notifyOnViolation: { type: 'boolean' },
      notifyBeforeViolation: { type: 'boolean' },
      warningHoursBeforeViolation: { type: 'integer', minimum: 1 },
      notificationEmails: {
        type: 'array',
        items: { type: 'string', format: 'email' },
      },
    },
  },
}

const createSLARuleSchema = {
  body: {
    type: 'object',
    required: ['type', 'priority', 'deadlineHours'],
    properties: {
      type: { type: 'string' },
      priority: { type: 'string' },
      deadlineHours: { type: 'integer', minimum: 1 },
      warningHours: { type: 'integer', minimum: 1 },
      description: { type: 'string', maxLength: 500 },
      order: { type: 'integer', minimum: 0 },
    },
  },
}

const updateSLARuleSchema = {
  params: {
    type: 'object',
    required: ['ruleId'],
    properties: {
      ruleId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      type: { type: 'string' },
      priority: { type: 'string' },
      deadlineHours: { type: 'integer', minimum: 1 },
      warningHours: { type: 'integer', minimum: 1 },
      description: { type: 'string', maxLength: 500 },
      order: { type: 'integer', minimum: 0 },
    },
  },
}

const deleteSLARuleSchema = {
  params: {
    type: 'object',
    required: ['ruleId'],
    properties: {
      ruleId: { type: 'string' },
    },
  },
}

const bulkUpdateRulesSchema = {
  body: {
    type: 'object',
    required: ['rules'],
    properties: {
      rules: {
        type: 'array',
        items: {
          type: 'object',
          required: ['type', 'priority', 'deadlineHours'],
          properties: {
            type: { type: 'string' },
            priority: { type: 'string' },
            deadlineHours: { type: 'integer', minimum: 1 },
            warningHours: { type: 'integer', minimum: 1 },
            description: { type: 'string', maxLength: 500 },
            order: { type: 'integer', minimum: 0 },
          },
        },
      },
    },
  },
}

export default async function slaRoutes(fastify: FastifyInstance) {
  // Initialize SLA service with Fastify instance
  const slaService = new SLAService(fastify.prisma, fastify)

  // ================================
  // SLA SETTINGS ROUTES
  // ================================

  /**
   * Get SLA settings for current tenant
   * If settings don't exist, creates them with default rules
   */
  fastify.get<GetSLASettingsRequest>(
    '/api/sla/settings',
    {
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        // Get or create settings with default rules
        const settings = await slaService.getOrCreateSLASettings(tenantId)

        await reply.send(settings)
      } catch (error) {
        fastify.log.error('Get SLA settings error:', error)
        await reply.status(500).send({
          error: 'Erro ao obter configurações de SLA',
        })
      }
    }
  )

  /**
   * Update SLA settings for current tenant
   */
  fastify.put<UpdateSLASettingsRequest>(
    '/api/sla/settings',
    {
      schema: updateSLASettingsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        const settings = await slaService.updateSLASettings(tenantId, request.body)

        await reply.send({
          settings,
          message: 'Configurações de SLA atualizadas com sucesso',
        })
      } catch (error) {
        fastify.log.error('Update SLA settings error:', error)
        await reply.status(500).send({
          error: 'Erro ao atualizar configurações de SLA',
        })
      }
    }
  )

  // ================================
  // SLA RULES ROUTES
  // ================================

  /**
   * Create a new SLA rule
   */
  fastify.post<CreateSLARuleRequest>(
    '/api/sla/rules',
    {
      schema: createSLARuleSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        const rule = await slaService.createSLARule(tenantId, request.body)

        await reply.status(201).send({
          rule,
          message: 'Regra de SLA criada com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Create SLA rule error:', error)
          await reply.status(500).send({
            error: 'Erro ao criar regra de SLA',
          })
        }
      }
    }
  )

  /**
   * Update an SLA rule
   */
  fastify.put<UpdateSLARuleRequest>(
    '/api/sla/rules/:ruleId',
    {
      schema: updateSLARuleSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        const rule = await slaService.updateSLARule(request.params.ruleId, tenantId, request.body)

        await reply.send({
          rule,
          message: 'Regra de SLA atualizada com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Regra de SLA não encontrada',
          })
        } else if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Update SLA rule error:', error)
          await reply.status(500).send({
            error: 'Erro ao atualizar regra de SLA',
          })
        }
      }
    }
  )

  /**
   * Delete an SLA rule
   */
  fastify.delete<DeleteSLARuleRequest>(
    '/api/sla/rules/:ruleId',
    {
      schema: deleteSLARuleSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        await slaService.deleteSLARule(request.params.ruleId, tenantId)

        await reply.send({
          message: 'Regra de SLA removida com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 404) {
          await reply.status(404).send({
            error: 'Regra de SLA não encontrada',
          })
        } else {
          fastify.log.error('Delete SLA rule error:', error)
          await reply.status(500).send({
            error: 'Erro ao remover regra de SLA',
          })
        }
      }
    }
  )

  /**
   * Bulk update SLA rules (replaces all existing rules)
   */
  fastify.post<BulkUpdateRulesRequest>(
    '/api/sla/rules/bulk',
    {
      schema: bulkUpdateRulesSchema,
      preHandler: [requireAuth(), requirePermission(Permission.COMPLAINT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(400).send({
            error: 'Tenant ID is required',
          })
          return
        }

        const rules = await slaService.bulkUpdateSLARules(tenantId, request.body.rules)

        await reply.send({
          rules,
          message: 'Regras de SLA atualizadas com sucesso',
        })
      } catch (error) {
        if (error.statusCode === 400) {
          await reply.status(400).send({
            error: error.message,
          })
        } else {
          fastify.log.error('Bulk update SLA rules error:', error)
          await reply.status(500).send({
            error: 'Erro ao atualizar regras de SLA',
          })
        }
      }
    }
  )
}
