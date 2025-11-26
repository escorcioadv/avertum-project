// Rotas para Gestão de Integrações

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { integrationService } from './integration-service'

// ================================
// REQUEST INTERFACES
// ================================

interface ListIntegrationsRequestInterface extends FastifyRequest {
  query: {
    provider?: string
    active?: boolean
  }
}

interface GetIntegrationRequestInterface extends FastifyRequest {
  params: { provider: string }
}

interface SaveIntegrationRequestInterface extends FastifyRequest {
  params: { provider: string }
  body: {
    apiKey: string
    environment: 'sandbox' | 'production'
    settings?: Record<string, any>
  }
}

interface RemoveIntegrationRequestInterface extends FastifyRequest {
  params: { provider: string }
}

interface TestIntegrationRequestInterface extends FastifyRequest {
  params: { provider: string }
}

// ================================
// ROUTE SCHEMAS
// ================================

const listIntegrationsSchema = {
  querystring: {
    type: 'object',
    properties: {
      provider: { type: 'string' },
      active: { type: 'boolean' },
    },
  },
}

const getIntegrationSchema = {
  params: {
    type: 'object',
    required: ['provider'],
    properties: {
      provider: { type: 'string' },
    },
  },
}

const saveIntegrationSchema = {
  params: {
    type: 'object',
    required: ['provider'],
    properties: {
      provider: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['apiKey', 'environment'],
    properties: {
      apiKey: { type: 'string', minLength: 1 },
      environment: { type: 'string', enum: ['sandbox', 'production'] },
      settings: { type: 'object' },
    },
  },
}

const removeIntegrationSchema = {
  params: {
    type: 'object',
    required: ['provider'],
    properties: {
      provider: { type: 'string' },
    },
  },
}

const testIntegrationSchema = {
  params: {
    type: 'object',
    required: ['provider'],
    properties: {
      provider: { type: 'string' },
    },
  },
}

// ================================
// ROUTES IMPLEMENTATION
// ================================

export default async function integrationRoutes(fastify: FastifyInstance) {
  // List all integrations for tenant
  fastify.get<ListIntegrationsRequestInterface>(
    '/api/integrations',
    {
      schema: listIntegrationsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { provider, active } = request.query

        const result = await integrationService.listIntegrations(
          request.user?.tenantId,
          { provider, active }
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List integrations error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get specific integration
  fastify.get<GetIntegrationRequestInterface>(
    '/api/integrations/:provider',
    {
      schema: getIntegrationSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await integrationService.getIntegration(
          request.user?.tenantId,
          request.params.provider
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Get integration error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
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

  // Save or update integration
  fastify.put<SaveIntegrationRequestInterface>(
    '/api/integrations/:provider',
    {
      schema: saveIntegrationSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await integrationService.saveIntegration(
          request.user?.tenantId,
          request.params.provider,
          request.body,
          request.user?.id
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Save integration error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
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

  // Remove integration
  fastify.delete<RemoveIntegrationRequestInterface>(
    '/api/integrations/:provider',
    {
      schema: removeIntegrationSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        await integrationService.removeIntegration(
          request.user?.tenantId,
          request.params.provider
        )

        await reply.send({
          message: 'Integração removida com sucesso',
        })
      } catch (error) {
        fastify.log.error('Remove integration error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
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

  // Test integration connection
  fastify.post<TestIntegrationRequestInterface>(
    '/api/integrations/:provider/test',
    {
      schema: testIntegrationSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await integrationService.testIntegration(
          request.user?.tenantId,
          request.params.provider
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Test integration error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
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

  // Get available providers
  fastify.get(
    '/api/integrations/providers',
    {
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_MANAGE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await integrationService.getAvailableProviders()

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Get providers error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )
}