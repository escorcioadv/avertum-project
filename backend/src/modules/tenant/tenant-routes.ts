// Rotas para Gestão de Tenants (Clínicas)

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { requireTenant } from '@/plugins/tenant-plugin'
import { Permission } from '@/shared/types/auth'
import { tenantService } from './tenant-service'
import type {
  ChangePlanRequest,
  CreateTenantRequest,
  ListTenantsQuery,
  SuspendTenantRequest,
  UpdateTenantRequest,
} from './tenant-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreateTenantRequestInterface extends FastifyRequest {
  body: CreateTenantRequest
}

interface UpdateTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
  body: UpdateTenantRequest
}

interface GetTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
}

interface ListTenantsRequestInterface extends FastifyRequest {
  query: ListTenantsQuery
}

interface ChangePlanRequestInterface extends FastifyRequest {
  params: { tenantId: string }
  body: ChangePlanRequest
}

interface SuspendTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
  body: SuspendTenantRequest
}

interface DeleteTenantRequestInterface extends FastifyRequest {
  params: { tenantId: string }
}

// ================================
// ROUTE SCHEMAS
// ================================

const createTenantSchema = {
  body: {
    type: 'object',
    required: ['name', 'email', 'plan'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      cnpj: { type: 'string', pattern: '^[0-9]{11}$|^[0-9]{14}$' }, // Accepts CPF (11 digits) or CNPJ (14 digits)
      email: { type: 'string', format: 'email' },
      phone: { type: 'string', maxLength: 20 },
      address: { type: 'string', maxLength: 500 },
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
      status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED'] },
    },
  },
}

const updateTenantSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      cnpj: { type: 'string', pattern: '^[0-9]{11}$|^[0-9]{14}$' }, // Accepts CPF (11 digits) or CNPJ (14 digits)
      email: { type: 'string', format: 'email' },
      phone: { type: 'string', maxLength: 20 },
      address: { type: 'string', maxLength: 500 },
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
      status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED'] },
    },
  },
}

const getTenantSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
}

const listTenantsSchema = {
  querystring: {
    type: 'object',
    properties: {
      page: { type: 'integer', minimum: 1, default: 1 },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      search: { type: 'string', maxLength: 100 },
      status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED'] },
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
    },
  },
}

const changePlanSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['plan'],
    properties: {
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
      customLimits: {
        type: 'object',
        properties: {
          users: { type: 'integer', minimum: -1 },
          complaints: { type: 'integer', minimum: -1 },
          documents: { type: 'integer', minimum: -1 },
          npsSurveys: { type: 'integer', minimum: -1 },
          storageMB: { type: 'integer', minimum: -1 },
          apiCallsMonth: { type: 'integer', minimum: -1 },
        },
      },
    },
  },
}

export default async function tenantRoutes(fastify: FastifyInstance) {
  // ================================
  // TENANT CRUD ROUTES
  // ================================

  // Create new tenant (Super Admin only)
  fastify.post<CreateTenantRequestInterface>(
    '/',
    {
      schema: createTenantSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_CREATE)],
    },
    async (request, reply) => {
      const result = await tenantService.createTenant(request.body)

      await reply.status(201).send(result)
    }
  )

  // Update tenant
  fastify.put<UpdateTenantRequestInterface>(
    '/:tenantId',
    {
      schema: updateTenantSchema,
      preHandler: [
        requireAuth(),
        async (request: FastifyRequest, reply: FastifyReply) => {
          // Allow tenant admin to update their own tenant, or super admin to update any
          if (
            request.user?.role === 'ADMIN' &&
            (request.params as unknown).tenantId === request.user.tenantId
          ) {
            return // Tenant admin updating own tenant
          }

          // Otherwise require global tenant update permission (super admin)
          await requirePermission(Permission.TENANT_UPDATE)(request, reply)
        },
      ],
    },
    async (request, reply) => {
      const result = await tenantService.updateTenant(request.params.tenantId, request.body)

      await reply.send(result)
    }
  )

  // Get tenant details
  fastify.get<GetTenantRequestInterface>(
    '/:tenantId',
    {
      schema: getTenantSchema,
      preHandler: [
        requireAuth(),
        async (request: FastifyRequest, reply: FastifyReply) => {
          // Allow users to view their own tenant, or super admin to view any
          if ((request.params as unknown).tenantId === request.user?.tenantId) {
            return // User viewing own tenant
          }

          // Otherwise require global tenant read permission (super admin)
          await requirePermission(Permission.TENANT_READ)(request, reply)
        },
      ],
    },
    async (request, reply) => {
      const result = await tenantService.getTenant(request.params.tenantId)

      await reply.send(result)
    }
  )

  // List tenants (Super Admin only)
  fastify.get<ListTenantsRequestInterface>(
    '/',
    {
      schema: listTenantsSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_READ)],
    },
    async (request, reply) => {
      const { page, limit, search, status, plan } = request.query

      const result = await tenantService.listTenants(page, limit, search, status, plan)

      await reply.send(result)
    }
  )

  // Delete tenant (Super Admin only)
  fastify.delete<DeleteTenantRequestInterface>(
    '/:tenantId',
    {
      schema: getTenantSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_DELETE)],
    },
    async (request, reply) => {
      await tenantService.deleteTenant(request.params.tenantId)

      await reply.status(204).send()
    }
  )

  // ================================
  // PLAN MANAGEMENT ROUTES
  // ================================

  // Change tenant plan
  fastify.put<ChangePlanRequestInterface>(
    '/:tenantId/plan',
    {
      schema: changePlanSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_UPDATE)],
    },
    async (request, reply) => {
      const { plan, customLimits } = request.body

      const result = await tenantService.changePlan(request.params.tenantId, plan, customLimits)

      await reply.send(result)
    }
  )

  // Suspend tenant
  fastify.put<SuspendTenantRequestInterface>(
    '/:tenantId/suspend',
    {
      params: {
        type: 'object',
        required: ['tenantId'],
        properties: {
          tenantId: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          reason: { type: 'string', maxLength: 500 },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_UPDATE)],
    },
    async (request, reply) => {
      const result = await tenantService.suspendTenant(request.params.tenantId, request.body.reason)

      await reply.send(result)
    }
  )

  // Activate tenant
  fastify.put<GetTenantRequestInterface>(
    '/:tenantId/activate',
    {
      schema: getTenantSchema,
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_UPDATE)],
    },
    async (request, reply) => {
      const result = await tenantService.activateTenant(request.params.tenantId)

      await reply.send(result)
    }
  )

  // ================================
  // USAGE & ANALYTICS ROUTES
  // ================================

  // Get tenant usage statistics
  fastify.get<GetTenantRequestInterface>(
    '/:tenantId/usage',
    {
      schema: getTenantSchema,
      preHandler: [
        requireAuth(),
        async (request: FastifyRequest, reply: FastifyReply) => {
          // Allow users to view their own tenant usage, or super admin to view any
          if ((request.params as unknown).tenantId === request.user?.tenantId) {
            return // User viewing own tenant usage
          }

          // Otherwise require global tenant read permission
          await requirePermission(Permission.TENANT_READ)(request, reply)
        },
      ],
    },
    async (request, reply) => {
      const usage = await tenantService.getTenantUsage(request.params.tenantId)

      await reply.send({
        tenantId: request.params.tenantId,
        usage,
      })
    }
  )

  // ================================
  // SELF-SERVICE ROUTES (for tenant admins)
  // ================================

  // Get current tenant info (for logged-in user's tenant)
  fastify.get(
    '/me',
    {
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      // Check if user has a tenant
      if (!request.user?.tenantId) {
        await reply.status(404).send({
          success: false,
          error: 'User is not associated with any tenant',
          code: 'NO_TENANT',
        })
        return
      }

      const result = await tenantService.getTenant(request.user?.tenantId)

      await reply.send(result)
    }
  )

  // Update current tenant (tenant admin only)
  fastify.put(
    '/me',
    {
      schema: {
        body: {
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 100 },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string', maxLength: 20 },
            address: { type: 'string', maxLength: 500 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_UPDATE)],
    },
    async (request, reply) => {
      // Check if user has a tenant
      if (!request.user?.tenantId) {
        await reply.status(404).send({
          success: false,
          error: 'User is not associated with any tenant',
          code: 'NO_TENANT',
        })
        return
      }

      const result = await tenantService.updateTenant(
        request.user?.tenantId,
        request.body as UpdateTenantRequest
      )

      await reply.send(result)
    }
  )

  // Get current tenant usage
  fastify.get(
    '/me/usage',
    {
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      // Check if user has a tenant
      if (!request.user?.tenantId) {
        await reply.status(404).send({
          success: false,
          error: 'User is not associated with any tenant',
          code: 'NO_TENANT',
        })
        return
      }

      const usage = await tenantService.getTenantUsage(request.user?.tenantId)

      await reply.send({
        tenantId: request.user?.tenantId,
        usage,
      })
    }
  )

  // ================================
  // CLINIC INFO ROUTES
  // ================================

  // Get clinic information
  fastify.get(
    '/clinic-info',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            tenantId: { type: 'string' }, // Opcional para SUPER_ADMIN
          },
        },
      },
      preHandler: [requireAuth(), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { tenantId: queryTenantId } = request.query as { tenantId?: string }
        const isSuperAdmin = request.user?.role === 'SUPER_ADMIN'

        let tenantId: string | null | undefined

        // SUPER_ADMIN pode especificar tenantId via query
        if (isSuperAdmin && queryTenantId) {
          tenantId = queryTenantId
          fastify.log.info(`[clinic-info] SUPER_ADMIN accessing tenant: ${tenantId}`)
        } else {
          tenantId = request.user?.tenantId
        }

        // Se ainda não tem tenantId, tentar usar o primeiro tenant disponível (fallback)
        if (!tenantId && isSuperAdmin) {
          const firstTenant = await fastify.prisma.tenant.findFirst({
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          })

          if (firstTenant) {
            tenantId = firstTenant.id
            fastify.log.info(`[clinic-info] SUPER_ADMIN using first tenant as fallback: ${tenantId}`)
          }
        }

        if (!tenantId) {
          await reply.status(404).send({
            error: 'Tenant não encontrado',
          })
          return
        }

        const tenant = await fastify.prisma.tenant.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            cnpj: true,
            logo: true,
            cro: true,
            website: true,
            responsavel: true,
          },
        })

        if (!tenant) {
          await reply.status(404).send({
            error: 'Clínica não encontrada',
          })
          return
        }

        await reply.send({ clinic: tenant })
      } catch (error) {
        fastify.log.error('Get clinic info error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Update clinic information
  fastify.patch(
    '/clinic-info',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            tenantId: { type: 'string' }, // Opcional para SUPER_ADMIN
          },
        },
        body: {
          type: 'object',
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 100 },
            email: { type: 'string', format: 'email' },
            phone: { type: 'string', maxLength: 20 },
            address: { type: 'object' },
            cnpj: { type: 'string' },
            logo: { type: 'string' },
            cro: { type: 'string', maxLength: 50 },
            website: { type: 'string', maxLength: 200 },
            responsavel: { type: 'string', maxLength: 100 },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.TENANT_UPDATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { tenantId: queryTenantId } = request.query as { tenantId?: string }
        const isSuperAdmin = request.user?.role === 'SUPER_ADMIN'

        let tenantId: string | null | undefined

        // SUPER_ADMIN pode especificar tenantId via query
        if (isSuperAdmin && queryTenantId) {
          tenantId = queryTenantId
          fastify.log.info(`[clinic-info] SUPER_ADMIN updating tenant: ${tenantId}`)
        } else {
          tenantId = request.user?.tenantId
        }

        // Se ainda não tem tenantId, tentar usar o primeiro tenant disponível (fallback)
        if (!tenantId && isSuperAdmin) {
          const firstTenant = await fastify.prisma.tenant.findFirst({
            orderBy: { createdAt: 'asc' },
            select: { id: true },
          })

          if (firstTenant) {
            tenantId = firstTenant.id
            fastify.log.info(`[clinic-info] SUPER_ADMIN updating first tenant as fallback: ${tenantId}`)
          }
        }

        if (!tenantId) {
          await reply.status(404).send({
            error: 'Tenant não encontrado',
          })
          return
        }

        const updateData = request.body as {
          name?: string
          email?: string
          phone?: string
          address?: any
          cnpj?: string
          logo?: string
          cro?: string
          website?: string
          responsavel?: string
        }

        const updatedTenant = await fastify.prisma.tenant.update({
          where: { id: tenantId },
          data: updateData,
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            cnpj: true,
            logo: true,
            cro: true,
            website: true,
            responsavel: true,
          },
        })

        await reply.send({
          message: 'Dados da clínica atualizados com sucesso',
          clinic: updatedTenant,
        })
      } catch (error) {
        fastify.log.error('Update clinic info error:', error)
        await reply.status(500).send({
          error: 'Erro ao atualizar dados da clínica',
        })
      }
    }
  )
}
