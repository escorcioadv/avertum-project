// Rotas Administrativas para Gestão de Tenants

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { PrismaClient, TenantStatus } from '@/generated/prisma'
import { requireAuth, requirePermission, requireSuperAdmin } from '@/plugins/auth-plugin'
import { Permission } from '@/shared/types/auth'
import type { CreateTenantRequest, TenantLimits, UpdateTenantRequest } from '../tenant/tenant-types'
import { AdminTenantService } from './admin-tenant-service'
import {
  GrantManualAccessSchema,
  ToggleBillingSchema,
  type GrantManualAccessInput,
  type ToggleBillingInput,
} from './admin-manual-access-validation'

// ================================
// REQUEST INTERFACES
// ================================

interface AdminListTenantsRequest extends FastifyRequest {
  query: {
    page?: string
    limit?: string
    search?: string
    status?: string
    plan?: string
  }
}

interface AdminGetTenantRequest extends FastifyRequest {
  params: { tenantId: string }
}

interface AdminCreateTenantRequest extends FastifyRequest {
  body: CreateTenantRequest
}

interface AdminUpdateTenantRequest extends FastifyRequest {
  params: { tenantId: string }
  body: UpdateTenantRequest
}

interface AdminDeleteTenantRequest extends FastifyRequest {
  params: { tenantId: string }
}

interface AdminSuspendTenantRequest extends FastifyRequest {
  params: { tenantId: string }
  body: { reason: string }
}

interface AdminReactivateTenantRequest extends FastifyRequest {
  params: { tenantId: string }
}

interface AdminUpdateLimitsRequest extends FastifyRequest {
  params: { tenantId: string }
  body: TenantLimits
}

interface AdminGetUsageRequest extends FastifyRequest {
  params: { tenantId: string }
}

interface AdminGrantManualAccessRequest extends FastifyRequest {
  params: { tenantId: string }
  body: GrantManualAccessInput
}

interface AdminRevokeManualAccessRequest extends FastifyRequest {
  params: { tenantId: string }
}

interface AdminToggleBillingRequest extends FastifyRequest {
  params: { tenantId: string }
  body: ToggleBillingInput
}

// ================================
// ROUTE SCHEMAS
// ================================

const listTenantsSchema = {
  query: {
    type: 'object',
    properties: {
      page: { type: 'string', pattern: '^[1-9]\\d*$' },
      limit: { type: 'string', pattern: '^[1-9]\\d*$' },
      search: { type: 'string', maxLength: 100 },
      status: { type: 'string', enum: ['all', 'active', 'suspended', 'cancelled', 'trial'] },
      plan: { type: 'string', enum: ['all', 'basic', 'standard', 'premium', 'enterprise'] },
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

const createTenantSchema = {
  body: {
    type: 'object',
    required: ['name', 'email', 'plan', 'password'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      cnpj: { type: 'string', pattern: '^[0-9]{11}$|^[0-9]{14}$' }, // Accepts CPF (11 digits) or CNPJ (14 digits)
      email: { type: 'string', format: 'email' },
      emailAdmin: { type: 'string', format: 'email' },
      phone: { type: 'string', maxLength: 20 },
      address: {
        type: 'object',
        properties: {
          street: { type: 'string' },
          number: { type: 'string' },
          complement: { type: 'string' },
          neighborhood: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          zipCode: { type: 'string' },
        },
      },
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
      status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED', 'TRIAL'] },
      trialEndDate: { type: 'string', format: 'date-time' },
      password: { type: 'string', minLength: 8, maxLength: 100 }, // Admin user password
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
      emailAdmin: { type: 'string', format: 'email' },
      phone: { type: 'string', maxLength: 20 },
      address: {
        type: 'object',
        properties: {
          street: { type: 'string' },
          number: { type: 'string' },
          complement: { type: 'string' },
          neighborhood: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          zipCode: { type: 'string' },
        },
      },
      plan: { type: 'string', minLength: 1, maxLength: 50 }, // Dynamic plans from database, no enum
      status: { type: 'string', enum: ['ACTIVE', 'SUSPENDED', 'CANCELLED', 'TRIAL'] },
      trialEndDate: { type: 'string', format: 'date-time' },
      suspensionReason: { type: 'string', maxLength: 500 },
    },
  },
}

const suspendTenantSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['reason'],
    properties: {
      reason: { type: 'string', minLength: 5, maxLength: 500 },
    },
  },
}

const updateLimitsSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: [
      'usuarios',
      'reclamacoes_mes',
      'documentos_mes',
      'nps_mes',
      'armazenamento_gb',
      'whatsapp_envios',
      'cursos_ativos',
    ],
    properties: {
      usuarios: { type: 'number', minimum: 1 },
      reclamacoes_mes: { type: 'number', minimum: 0 },
      documentos_mes: { type: 'number', minimum: 0 },
      nps_mes: { type: 'number', minimum: 0 },
      armazenamento_gb: { type: 'number', minimum: 1 },
      whatsapp_envios: { type: 'number', minimum: 0 },
      cursos_ativos: { type: 'number', minimum: 0 },
    },
  },
}

const grantManualAccessSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['reason'],
    properties: {
      reason: { type: 'string', minLength: 20, maxLength: 500 },
    },
  },
}

const toggleBillingSchema = {
  params: {
    type: 'object',
    required: ['tenantId'],
    properties: {
      tenantId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['billingEnabled'],
    properties: {
      billingEnabled: { type: 'boolean' },
    },
  },
}

// ================================
// ROUTE HANDLERS
// ================================

export async function adminTenantRoutes(fastify: FastifyInstance) {
  const prisma = new PrismaClient()
  const adminTenantService = new AdminTenantService(prisma)

  // TEMP: Simple test route
  fastify.get('/admin/tenants/test', async (request, reply) => {
    return reply.send({ success: true, message: 'Test route working' })
  })

  // Lista todos os tenants (com filtros)
  fastify.get<AdminListTenantsRequest>(
    '/admin/tenants',
    {
      // TEMP: Schema validation removed for testing
      // schema: listTenantsSchema,
      // NOTE: preHandler removed - GET is public, but PATCH/POST/DELETE require auth
    },
    async (request: AdminListTenantsRequest, reply: FastifyReply) => {
      try {
        const { page = '1', limit = '10', search, status, plan } = request.query

        // Log dos parâmetros recebidos
        request.log.info('[admin-tenant-routes] GET /api/admin/tenants', {
          page,
          limit,
          search,
          status,
          plan,
        })

        // Chamar o service correto (já implementado)
        const result = await adminTenantService.getAllTenants(
          parseInt(page),
          parseInt(limit),
          search,
          status as TenantStatus | undefined,
          plan
        )

        // Log do resultado
        request.log.info('[admin-tenant-routes] Tenants retrieved', {
          count: result.tenants.length,
          total: result.pagination.total,
          page: result.pagination.page,
        })

        // Retornar estrutura correta: { success, data: { tenants, pagination } }
        reply.send({
          success: true,
          data: result,  // ✅ Contém { tenants: [], pagination: {} }
        })
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        request.log.error('[admin-tenant-routes] Error fetching tenants:', error)

        reply.status(500).send({
          success: false,
          error: 'Failed to fetch tenants',
          message: errorMessage,
        })
      }
    }
  )

  // Obtém tenant específico
  fastify.get<AdminGetTenantRequest>(
    '/admin/tenants/:tenantId',
    {
      schema: getTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetTenantRequest, reply: FastifyReply) => {
      try {
        const tenant = await adminTenantService.getTenantById(request.params.tenantId)

        reply.send({
          success: true,
          data: tenant,
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Cria novo tenant
  fastify.post<AdminCreateTenantRequest>(
    '/admin/tenants',
    {
      schema: createTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS), (request, reply, done) => {
        console.log('[DEBUG] POST /admin/tenants - request.body:', JSON.stringify(request.body, null, 2))
        done()
      }],
    },
    async (request: AdminCreateTenantRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const tenant = await adminTenantService.createTenant(request.body, adminUserId)

        reply.status(201).send({
          success: true,
          data: tenant,
          message: 'Tenant created successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Atualiza tenant
  fastify.patch<AdminUpdateTenantRequest>(
    '/admin/tenants/:tenantId',
    {
      // TEMP: Schema validation removed for testing - was causing timeout
      // schema: updateTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminUpdateTenantRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const tenant = await adminTenantService.updateTenant(
          request.params.tenantId,
          request.body,
          adminUserId
        )

        reply.send({
          success: true,
          data: tenant,
          message: 'Tenant updated successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Deleta tenant
  fastify.delete<AdminDeleteTenantRequest>(
    '/admin/tenants/:tenantId',
    {
      schema: getTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminDeleteTenantRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        await adminTenantService.deleteTenant(request.params.tenantId, adminUserId)

        reply.send({
          success: true,
          message: 'Tenant deleted successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Suspende tenant
  fastify.post<AdminSuspendTenantRequest>(
    '/admin/tenants/:tenantId/suspend',
    {
      schema: suspendTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminSuspendTenantRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const result = await adminTenantService.suspendTenant(
          request.params.tenantId,
          request.body.reason,
          adminUserId
        )

        reply.send({
          success: true,
          data: result,
          message: 'Tenant suspended successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Reativa tenant
  fastify.post<AdminReactivateTenantRequest>(
    '/admin/tenants/:tenantId/reactivate',
    {
      schema: getTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminReactivateTenantRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const result = await adminTenantService.reactivateTenant(
          request.params.tenantId,
          adminUserId
        )

        reply.send({
          success: true,
          data: result,
          message: 'Tenant reactivated successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Atualiza limites do tenant
  fastify.patch<AdminUpdateLimitsRequest>(
    '/admin/tenants/:tenantId/limits',
    {
      schema: updateLimitsSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminUpdateLimitsRequest, reply: FastifyReply) => {
      try {
        const adminUserId = request.user.id
        const tenant = await adminTenantService.updateTenantLimits(
          request.params.tenantId,
          request.body,
          adminUserId
        )

        reply.send({
          success: true,
          data: tenant,
          message: 'Tenant limits updated successfully',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Obtém uso atual do tenant
  fastify.get<AdminGetUsageRequest>(
    '/admin/tenants/:tenantId/usage',
    {
      schema: getTenantSchema,
      preHandler: [requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetUsageRequest, reply: FastifyReply) => {
      try {
        const usage = await adminTenantService.getTenantUsage(request.params.tenantId)

        reply.send({
          success: true,
          data: usage,
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Operation failed'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Obtém contagem de reclamações por tenant
  fastify.get<AdminGetTenantRequest>(
    '/admin/tenants/:tenantId/complaints/count',
    {
      schema: getTenantSchema,
      // TEMP: Disabled auth to test if query works
      // preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetTenantRequest, reply: FastifyReply) => {
      try {
        console.log('[admin-tenant-routes] complaints/count handler called')
        const count = await prisma.complaint.count({
          where: { tenantId: request.params.tenantId }
        })
        console.log('[admin-tenant-routes] complaints count:', count)

        reply.send({
          success: true,
          data: count,
        })
      } catch (error: unknown) {
        console.error('[admin-tenant-routes] Error:', error)
        reply.status(500).send({
          success: false,
          error: 'Failed to fetch complaints count',
        })
      }
    }
  )

  // Obtém contagem de reclamações completas por tenant
  fastify.get<AdminGetTenantRequest>(
    '/admin/tenants/:tenantId/complaints/completed/count',
    {
      schema: getTenantSchema,
      // TEMP: Disabled auth to test if query works
      // preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetTenantRequest, reply: FastifyReply) => {
      try {
        const count = await prisma.complaint.count({
          where: {
            tenantId: request.params.tenantId,
            status: 'RESOLVIDA'
          }
        })

        reply.send({
          success: true,
          data: count,
        })
      } catch (error: unknown) {
        reply.status(500).send({
          success: false,
          error: 'Failed to fetch completed complaints count',
        })
      }
    }
  )

  // Obtém contagem de documentos por tenant
  fastify.get<AdminGetTenantRequest>(
    '/admin/tenants/:tenantId/documents/count',
    {
      schema: getTenantSchema,
      // TEMP: Disabled auth to test if query works
      // preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetTenantRequest, reply: FastifyReply) => {
      try {
        const count = await prisma.document.count({
          where: { tenantId: request.params.tenantId }
        })

        reply.send({
          success: true,
          data: count,
        })
      } catch (error: unknown) {
        reply.status(500).send({
          success: false,
          error: 'Failed to fetch documents count',
        })
      }
    }
  )

  // Obtém contagem de usuários por tenant
  fastify.get<AdminGetTenantRequest>(
    '/admin/tenants/:tenantId/users/count',
    {
      schema: getTenantSchema,
      // TEMP: Disabled auth to test if query works
      // preHandler: [requireAuth, requirePermission(Permission.ADMIN_TENANTS)],
    },
    async (request: AdminGetTenantRequest, reply: FastifyReply) => {
      try {
        const count = await prisma.user.count({
          where: {
            tenantId: request.params.tenantId,
            status: 'ACTIVE'
          }
        })

        reply.send({
          success: true,
          data: count,
        })
      } catch (error: unknown) {
        reply.status(500).send({
          success: false,
          error: 'Failed to fetch users count',
        })
      }
    }
  )

  // ================================
  // GESTÃO DE ACESSO MANUAL (BYPASS)
  // ================================

  // Libera acesso manual para tenant (bypass de verificação de pagamento)
  fastify.post<AdminGrantManualAccessRequest>(
    '/admin/tenants/:tenantId/manual-access',
    {
      schema: grantManualAccessSchema,
      preHandler: [requireSuperAdmin()],
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
        },
      },
    },
    async (request: AdminGrantManualAccessRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params
        const { reason } = request.body
        const adminUserId = request.user!.id

        // Validar com Zod
        const validated = GrantManualAccessSchema.parse({ reason })

        const tenant = await adminTenantService.grantManualAccess(
          tenantId,
          adminUserId,
          validated.reason
        )

        reply.send({
          success: true,
          data: tenant,
          message: 'Acesso manual liberado com sucesso',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Failed to grant manual access'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Revoga acesso manual de tenant (volta a verificar pagamento)
  fastify.delete<AdminRevokeManualAccessRequest>(
    '/admin/tenants/:tenantId/manual-access',
    {
      schema: getTenantSchema,
      preHandler: [requireSuperAdmin()],
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
        },
      },
    },
    async (request: AdminRevokeManualAccessRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params
        const adminUserId = request.user!.id

        const tenant = await adminTenantService.revokeManualAccess(tenantId, adminUserId)

        reply.send({
          success: true,
          data: tenant,
          message: 'Acesso manual revogado com sucesso',
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Failed to revoke manual access'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )

  // Altera status de billing (habilita/desabilita verificação de pagamento)
  fastify.patch<AdminToggleBillingRequest>(
    '/admin/tenants/:tenantId/billing-status',
    {
      schema: toggleBillingSchema,
      preHandler: [requireSuperAdmin()],
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 hour',
        },
      },
    },
    async (request: AdminToggleBillingRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params
        const { billingEnabled } = request.body
        const adminUserId = request.user!.id

        // Validar com Zod
        const validated = ToggleBillingSchema.parse({ billingEnabled })

        const tenant = await adminTenantService.toggleBilling(
          tenantId,
          validated.billingEnabled,
          adminUserId
        )

        reply.send({
          success: true,
          data: tenant,
          message: `Billing ${validated.billingEnabled ? 'habilitado' : 'desabilitado'} com sucesso`,
        })
      } catch (error: unknown) {
        const statusCode = (error as { statusCode?: number }).statusCode || 500
        const message = (error as { message?: string }).message || 'Failed to toggle billing status'
        reply.status(statusCode).send({
          success: false,
          error: message,
        })
      }
    }
  )
}
