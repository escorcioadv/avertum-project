// Plugin de Multi-Tenant para Fastify
// Responsável pelo isolamento completo de dados por tenant

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import type { PrismaClient } from '@/generated/prisma'
import type { AuthError } from '@/shared/types/auth'

// Extend Fastify types for tenant context
declare module 'fastify' {
  interface FastifyRequest {
    tenant?: TenantContext
    requireTenantAccess: (resourceTenantId?: string) => Promise<void>
    checkPlanLimit: (feature: PlanFeature, increment?: number) => Promise<void>
  }
}

// ================================
// TYPES
// ================================

export interface TenantContext {
  id: string
  name: string
  status: string
  plan: string
  planLimits: Record<string, unknown>
}

export enum PlanFeature {
  USERS = 'users',
  COMPLAINTS = 'complaints',
  DOCUMENTS = 'documents',
  NPS_SURVEYS = 'npsSurveys',
  STORAGE_MB = 'storageMB',
  API_CALLS_MONTH = 'apiCallsMonth',
}

export interface PlanLimits {
  users: number
  complaints: number
  documents: number
  npsSurveys: number
  storageMB: number
  apiCallsMonth: number
}

// Default plan limits
const DEFAULT_PLAN_LIMITS: Record<string, PlanLimits> = {
  basic: {
    users: 3,
    complaints: 100,
    documents: 50,
    npsSurveys: 10,
    storageMB: 500,
    apiCallsMonth: 1000,
  },
  standard: {
    users: 10,
    complaints: 500,
    documents: 200,
    npsSurveys: 50,
    storageMB: 2000,
    apiCallsMonth: 5000,
  },
  premium: {
    users: 25,
    complaints: 2000,
    documents: 1000,
    npsSurveys: 200,
    storageMB: 10000,
    apiCallsMonth: 20000,
  },
  enterprise: {
    users: -1, // Unlimited
    complaints: -1,
    documents: -1,
    npsSurveys: -1,
    storageMB: -1,
    apiCallsMonth: -1,
  },
}

// Plugin options
interface TenantPluginOptions {
  prisma: PrismaClient
}

async function tenantPlugin(fastify: FastifyInstance, options: TenantPluginOptions) {
  const { prisma } = options

  // ================================
  // TENANT DECORATORS
  // ================================

  // Decorator for tenant access verification
  fastify.decorateRequest('requireTenantAccess', async function (resourceTenantId?: string) {
    const request = this as FastifyRequest

    fastify.log.info('[requireTenantAccess] 1. Starting tenant access verification')

    if (!request.user) {
      fastify.log.error('[requireTenantAccess] ❌ No user in request')
      throw createTenantError(
        'AUTHENTICATION_REQUIRED',
        'Authentication required for tenant access',
        401
      )
    }

    fastify.log.info(`[requireTenantAccess] 2. User: ${request.user.id}, tenantId: ${request.user.tenantId}`)

    // Load tenant context if not already loaded
    if (!request.tenant) {
      fastify.log.info('[requireTenantAccess] 3. No tenant context loaded, loading...')

      // SUPER_ADMIN users don't have a tenant (tenantId is null)
      if (!request.user.tenantId) {
        fastify.log.info('[requireTenantAccess] 4. User has no tenantId')
        if (request.user.role !== 'SUPER_ADMIN') {
          fastify.log.error('[requireTenantAccess] ❌ User is not SUPER_ADMIN')
          throw createTenantError('TENANT_NOT_FOUND', 'User has no associated tenant', 404)
        }
        // SUPER_ADMIN doesn't need tenant context
        fastify.log.info('[requireTenantAccess] ✅ SUPER_ADMIN - skipping tenant check')
        return
      }

      fastify.log.info(`[requireTenantAccess] 5. Fetching tenant from database: ${request.user.tenantId}`)

      const tenant = await prisma.tenant.findUnique({
        where: { id: request.user.tenantId },
        select: {
          id: true,
          name: true,
          status: true,
          plan: true,
          planLimits: true,
          subscriptionStatus: true,
          manualAccessGranted: true,
          billingEnabled: true,
        },
      })

      fastify.log.info(`[requireTenantAccess] 6. Tenant fetched: ${tenant ? 'Found' : 'Not Found'}`)

      if (!tenant) {
        fastify.log.error('[requireTenantAccess] ❌ Tenant not found in database')
        throw createTenantError('TENANT_NOT_FOUND', 'Tenant not found', 404)
      }

      fastify.log.info(`[requireTenantAccess] 7. Tenant status: ${tenant.status}, subscriptionStatus: ${tenant.subscriptionStatus}`)

      // VERIFICAR BYPASS PRIMEIRO (prioridade máxima)
      const hasBypass = tenant.manualAccessGranted === true || tenant.billingEnabled === false

      if (hasBypass) {
        // Bypass ativo: pular verificação de status
        fastify.log.info('[requireTenantAccess] ✅ Bypass active - skipping status checks', {
          tenantId: tenant.id,
          manualAccessGranted: tenant.manualAccessGranted,
          billingEnabled: tenant.billingEnabled,
        })
        // Continuar para definir tenant context (abaixo)
      } else {
        // Apenas se NÃO houver bypass, verificar status
        if (tenant.status !== 'ACTIVE') {
          fastify.log.error(`[requireTenantAccess] ❌ Tenant is ${tenant.status}`)
          throw createTenantError('TENANT_INACTIVE', 'Tenant is inactive', 403)
        }

        // Verificar subscriptionStatus também
        if (tenant.subscriptionStatus === 'OVERDUE') {
          throw createTenantError('SUBSCRIPTION_OVERDUE', 'Subscription payment is overdue', 402)
        }

        if (tenant.subscriptionStatus !== 'ACTIVE' && tenant.subscriptionStatus !== 'TRIAL') {
          throw createTenantError('SUBSCRIPTION_INACTIVE', 'Subscription is inactive', 403)
        }
      }

      // Set tenant context
      request.tenant = {
        id: tenant.id,
        name: tenant.name,
        status: tenant.status,
        plan: tenant.plan,
        planLimits:
          (tenant.planLimits as unknown) ||
          DEFAULT_PLAN_LIMITS[tenant.plan] ||
          DEFAULT_PLAN_LIMITS.basic,
      }

      fastify.log.info('[requireTenantAccess] 8. Tenant context set successfully')
    } else {
      fastify.log.info('[requireTenantAccess] Tenant context already loaded')
    }

    // Check if accessing resource from same tenant (SUPER_ADMIN can access any tenant)
    if (
      resourceTenantId &&
      resourceTenantId !== request.user.tenantId &&
      request.user.role !== 'SUPER_ADMIN'
    ) {
      fastify.log.error(`[requireTenantAccess] ❌ Cross-tenant access attempt: ${resourceTenantId} vs ${request.user.tenantId}`)
      throw createTenantError(
        'CROSS_TENANT_ACCESS_DENIED',
        'Access denied: cannot access resource from different tenant',
        403
      )
    }

    fastify.log.info('[requireTenantAccess] ✅ Tenant access verification completed')
  })

  // Decorator for plan limit checking
  fastify.decorateRequest(
    'checkPlanLimit',
    async function (feature: PlanFeature, increment: number = 1) {
      const request = this as FastifyRequest

      // SUPER_ADMIN users have unlimited access
      if (request.user?.role === 'SUPER_ADMIN') {
        return
      }

      if (!request.tenant) {
        await request.requireTenantAccess()
      }

      const planLimits = request.tenant?.planLimits
      const currentLimit = planLimits[feature]

      // -1 means unlimited (enterprise plan)
      if (currentLimit === -1) {
        return
      }

      // Get current usage
      const currentUsage = await getCurrentUsage(prisma, request.tenant?.id, feature)

      if (currentUsage + increment > currentLimit) {
        throw createTenantError(
          'PLAN_LIMIT_EXCEEDED',
          `Plan limit exceeded for ${feature}. Current: ${currentUsage}, Limit: ${currentLimit}`,
          402 // Payment Required
        )
      }
    }
  )

  // ================================
  // HOOKS
  // ================================

  // Auto-inject tenant context for authenticated requests
  // Re-enabled after fixing /api/admin/tenants routing issue
  fastify.addHook('preHandler', async (request, _reply) => {
    // Skip for public routes
    const publicRoutes = ['/health', '/', '/public/*', '/auth/*']

    const isPublicRoute = publicRoutes.some((route) => {
      if (route.endsWith('*')) {
        return request.url.startsWith(route.slice(0, -1))
      }
      return request.url === route
    })

    if (isPublicRoute) {
      return
    }

    // For authenticated routes, load tenant context (except SUPER_ADMIN)
    if (request.user && request.user.role !== 'SUPER_ADMIN') {
      try {
        await request.requireTenantAccess()
      } catch (_error) {
        // Let route handlers decide if they need tenant access
        // This hook just makes it available if authentication succeeded
      }
    }
  })

  // ================================
  // QUERY HELPERS
  // ================================

  // Add tenant-aware query helpers to Fastify
  fastify.decorate('tenantQuery', {
    // Get Prisma query with automatic tenant filtering
    forTenant: (tenantId: string) => {
      return {
        where: { tenantId },
        // Helper to add tenant ID to create operations
        createWithTenant: (data: unknown) => ({
          ...data,
          tenantId,
        }),
      }
    },
  })
}

// ================================
// UTILITY FUNCTIONS
// ================================

function createTenantError(code: string, message: string, statusCode: number): AuthError {
  const error = new Error(message) as AuthError
  error.code = code as unknown
  error.statusCode = statusCode
  return error
}

async function getCurrentUsage(
  prisma: PrismaClient,
  tenantId: string,
  feature: PlanFeature
): Promise<number> {
  switch (feature) {
    case PlanFeature.USERS:
      return await prisma.user.count({ where: { tenantId } })

    case PlanFeature.COMPLAINTS:
      return await prisma.complaint.count({ where: { tenantId } })

    case PlanFeature.DOCUMENTS:
      return await prisma.document.count({ where: { tenantId } })

    case PlanFeature.NPS_SURVEYS:
      return await prisma.nPSSurvey.count({ where: { tenantId } })

    case PlanFeature.STORAGE_MB:
      // TODO: Implement storage calculation
      return 0

    case PlanFeature.API_CALLS_MONTH:
      // TODO: Implement API call tracking
      return 0

    default:
      return 0
  }
}

// ================================
// HELPER FUNCTIONS FOR ROUTES
// ================================

export function requireTenant() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await request.requireTenantAccess()
  }
}

export function requireTenantResource(getTenantId: (request: FastifyRequest) => string) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const resourceTenantId = getTenantId(request)
    await request.requireTenantAccess(resourceTenantId)
  }
}

export function checkPlanFeature(feature: PlanFeature, increment: number = 1) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await request.checkPlanLimit(feature, increment)
  }
}

// Middleware to ensure all queries are tenant-scoped
export function ensureTenantScope() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await request.requireTenantAccess()

    // Add tenant context to request for easy access in handlers
    if (!request.params) {
      request.params = {}
    }

    ;(request.params as unknown).tenantId = request.user?.tenantId
  }
}

export function optionalTenant() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const tenantHeader = request.headers['x-tenant-id']

    if (request.user?.tenantId || !tenantHeader) {
      // Authentication already loaded tenant context or no header provided
      if (request.user?.tenantId && !request.tenant) {
        await request.requireTenantAccess()
      }
      return
    }

    const tenantId = Array.isArray(tenantHeader) ? tenantHeader[0] : tenantHeader

    if (!tenantId) {
      return
    }

    const prisma: PrismaClient | undefined = (request.server as any).prisma

    if (!prisma) {
      return
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        status: true,
        plan: true,
        planLimits: true,
        subscriptionStatus: true,
        manualAccessGranted: true,
        billingEnabled: true,
      },
    })

    if (tenant) {
      // Verificar bypass ou status ativo
      const hasBypass = tenant.manualAccessGranted === true || tenant.billingEnabled === false
      const isAccessible = hasBypass || tenant.status === 'ACTIVE'

      if (isAccessible) {
        request.tenant = {
          id: tenant.id,
          name: tenant.name,
          status: tenant.status,
          plan: tenant.plan,
          planLimits:
            (tenant.planLimits as unknown) ||
            DEFAULT_PLAN_LIMITS[tenant.plan] ||
            DEFAULT_PLAN_LIMITS.basic,
        }
      }
    }
  }
}

// Export plugin
export default fp(tenantPlugin, {
  name: 'tenant',
  dependencies: ['auth'],
})

// Export types and helpers
export { type TenantContext, type PlanLimits, DEFAULT_PLAN_LIMITS }
