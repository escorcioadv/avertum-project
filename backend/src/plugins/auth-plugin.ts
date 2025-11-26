// Plugin de Autenticação para Fastify

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import type { PrismaClient } from '@/generated/prisma'
import { jwtService } from '@/shared/services/jwt-service'
import { getTokenBlacklistService } from '@/shared/services/token-blacklist-service'
import { getDeviceTrackingService } from '@/shared/services/device-tracking-service'
import { type AuthError, AuthErrorCode, type AuthUser, Permission } from '@/shared/types/auth'

// Extend Fastify types for authentication
declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser
    authenticate: () => Promise<void>
    requirePermission: (permission: Permission) => Promise<void>
  }
}

// Plugin options
interface AuthPluginOptions {
  prisma: PrismaClient
  jwtSecret?: string
}

async function authPlugin(fastify: FastifyInstance, options: AuthPluginOptions) {
  const { prisma } = options

  // Initialize blacklist service (assuming Redis is available on fastify instance)
  const blacklistService = fastify.redis ? getTokenBlacklistService(fastify.redis) : null

  // Initialize device tracking service
  const deviceTrackingService = getDeviceTrackingService(prisma, fastify.redis)

  // ================================
  // AUTH DECORATORS
  // ================================

  // Decorator for authentication
  fastify.decorateRequest('authenticate', async function () {
    const request = this as FastifyRequest

    try {
      // Debug logging
      console.log('[auth-plugin] authenticate called for:', request.url)
      console.log('[auth-plugin] Authorization header:', request.headers.authorization)
      console.log('[auth-plugin] All headers:', JSON.stringify(request.headers, null, 2))

      // Get token from Authorization header only (localStorage auth)
      const authHeader = request.headers.authorization
      const token = jwtService.extractTokenFromHeader(authHeader)

      if (!token) {
        console.log('[auth-plugin] ❌ No token extracted from header')
        throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Authorization token is required', 401)
      }

      console.log('[auth-plugin] ✅ Token extracted:', token.substring(0, 20) + '...')

      // Check if token is blacklisted
      if (blacklistService) {
        const isBlacklisted = await blacklistService.isTokenBlacklisted(token)
        if (isBlacklisted) {
          throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Token has been revoked', 401)
        }
      }

      // Verify and decode token
      console.log('[auth-plugin] Verifying token...')
      const payload = jwtService.verifyAccessToken(token)
      console.log('[auth-plugin] Token verified. Payload userId:', payload.userId)

      // Fetch user data from database
      console.log('[auth-plugin] Fetching user from database...')
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
              status: true,
            },
          },
        },
      })
      console.log('[auth-plugin] User fetched:', user ? 'Found' : 'Not found')

      if (!user) {
        throw createAuthError(AuthErrorCode.USER_NOT_FOUND, 'User not found', 401)
      }

      if (user.status === 'INACTIVE') {
        throw createAuthError(AuthErrorCode.USER_INACTIVE, 'User account is inactive', 403)
      }

      // SECURITY FIX: Check BOTH tenant.status AND subscriptionStatus (skip for SUPER_ADMIN)
      // This prevents unpaid trial tenants from accessing protected routes
      if (user.role !== 'SUPER_ADMIN') {
        // PASSO 1: Buscar fullTenant PRIMEIRO (antes de verificar status)
        const fullTenant = await prisma.tenant.findUnique({
          where: { id: user.tenantId! },
          select: {
            status: true,
            subscriptionStatus: true,
            manualAccessGranted: true,
            billingEnabled: true
          }
        })

        // PASSO 2: Verificar bypass PRIMEIRO (PRIORIDADE MÁXIMA)
        const hasBypass = fullTenant?.manualAccessGranted === true || fullTenant?.billingEnabled === false

        if (hasBypass) {
          // Bypass ativo: pular TODAS as verificações de status
          fastify.log.info('[auth-plugin] Bypass active - skipping all status checks', {
            tenantId: user.tenantId,
            userId: user.id,
            manualAccessGranted: fullTenant?.manualAccessGranted,
            billingEnabled: fullTenant?.billingEnabled
          })
          // Continuar para definir request.user (linha 185)
        } else {
          // PASSO 3: Apenas se NÃO houver bypass, verificar status

          // Verificar tenant.status
          if (fullTenant?.status !== 'ACTIVE') {
            throw createAuthError(AuthErrorCode.TENANT_INACTIVE, 'Organization is inactive', 403)
          }

          // BLOQUEIO POR INADIMPLÊNCIA - Bloquear acesso se subscriptionStatus for OVERDUE
          if (fullTenant?.subscriptionStatus === 'OVERDUE') {
            const error = createAuthError(
              AuthErrorCode.TENANT_INACTIVE,
              'Sua assinatura está com pagamento pendente. Por favor, regularize para continuar usando o sistema.',
              402
            )
            // Adicionar metadados específicos para tratamento no frontend
            ;(error as any).metadata = {
              redirectTo: '/clinic/billing',
              tenantId: user.tenantId
            }
            throw error
          }

          // Bloquear acesso se não estiver ACTIVE (mas permitir TRIAL)
          if (fullTenant?.subscriptionStatus !== 'ACTIVE' && fullTenant?.subscriptionStatus !== 'TRIAL') {
            throw createAuthError(
              AuthErrorCode.TENANT_INACTIVE,
              'Assinatura inativa. Por favor, realize o pagamento para acessar o sistema.',
              403
            )
          }
        }
      }

      // Update last login timestamp
      // TEMPORARILY DISABLED - CAUSING REQUEST TIMEOUT
      // await prisma.user.update({
      //   where: { id: user.id },
      //   data: { lastLoginAt: new Date() },
      // })

      // Track device session
      // TEMPORARILY DISABLED DUE TO DeviceAlertType ERROR
      // const userAgent = request.headers['user-agent'] || 'Unknown'
      // const ip = request.ip || 'unknown'

      // try {
      //   const deviceInfo = deviceTrackingService.parseDeviceInfo(userAgent, ip)
      //   await deviceTrackingService.createOrUpdateSession({
      //     userId: user.id,
      //     tenantId: user.tenantId || '',
      //     deviceInfo
      //   })
      // } catch (deviceError) {
      //   // Don't fail authentication if device tracking fails
      //   fastify.log.warn('Device tracking failed:', deviceError)
      // }

      // Set user in request context
      request.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        tenantId: user.tenantId,
        lastLoginAt: user.lastLoginAt,
      }
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        throw error // Re-throw AuthError
      }

      throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Authentication failed', 401)
    }
  })

  // Decorator for permission checking
  fastify.decorateRequest('requirePermission', async function (permission: Permission) {
    const request = this as FastifyRequest
    const startTime = Date.now()

    console.log('[auth-plugin] requirePermission called for permission:', permission)
    console.log('[auth-plugin] request.user:', request.user ? 'exists' : 'NOT EXISTS')

    if (!request.user) {
      console.log('[auth-plugin] ❌ No user in request context')
      throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Authentication required', 401)
    }

    console.log('[auth-plugin] checking permission for user role:', request.user.role)
    const hasPermission = await checkUserPermission(request.user, permission)
    const checkTime = Date.now() - startTime
    console.log(`[auth-plugin] hasPermission: ${hasPermission} (took ${checkTime}ms)`)

    if (!hasPermission) {
      console.log('[auth-plugin] ❌ Permission denied')
      throw createAuthError(
        AuthErrorCode.INSUFFICIENT_PERMISSIONS,
        `Permission required: ${permission}`,
        403
      )
    }

    console.log('[auth-plugin] ✅ Permission granted')
  })

  // ================================
  // HOOKS
  // ================================

  // Optional authentication hook
  // Re-enabled after fixing /api/admin/tenants routing issue
  fastify.addHook('preHandler', async (request, _reply) => {
    const startTime = Date.now()
    console.log('[auth-plugin] preHandler called for:', request.url)
    // Skip authentication for specific routes
    const publicRoutes = [
      '/health',
      '/',
      '/public/*',
      '/api/public/*',  // Public API routes (including /api/public/nps)
      '/uploads/*',
      '/auth/login',
      '/auth/register',
      '/auth/refresh',  // Token refresh endpoint - uses refresh_token cookie
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/verify-email',
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/refresh',  // Token refresh endpoint - uses refresh_token cookie
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/verify-email',
      '/api/course-categories',
      '/api/course-instructors',
      '/plans/public',
      '/api/plans/public',
      '/api/admin/plans*',
      '/api/admin/dashboard/ping',
      '/api/admin/dashboard/test',
      // SECURED ROUTES - Agora exigem autenticação SUPER_ADMIN:
      // '/api/admin/dashboard/stats',
      // '/api/admin/dashboard/analytics',
      // '/api/admin/dashboard/top-performers',
      // '/api/admin/dashboard/metrics',
      // '/api/admin/tenants*',  // REMOVED: Was causing PATCH to hang because request.user was undefined
      // '/api/admin/audit-logs*',  // REMOVED: Should require auth
      '/api/checkout',
      '/api/webhooks/asaas',
      '/api/payments/*/status/public',  // Public payment status check during checkout (before login)
      '/api/payments/*/confirm',  // Manual payment confirmation (when webhook doesn't arrive)
    ]

    // Special case: Allow GET /api/admin/tenants but protect other methods
    const urlPath = request.url.split('?')[0]
    if (urlPath.startsWith('/api/admin/tenants') && request.method === 'GET') {
      console.log('[auth-plugin] Allowing public GET for /api/admin/tenants')
      return
    }

    // Special case: Allow public payment status check (during checkout before login)
    // Pattern: /api/payments/{paymentId}/status/public
    if (urlPath.match(/^\/api\/payments\/[^/]+\/status\/public$/)) {
      console.log('[auth-plugin] Allowing public payment status check:', request.url)
      return
    }

    // Special case: Allow public payment confirmation (when webhook doesn't arrive)
    // Pattern: /api/payments/{paymentId}/confirm
    if (urlPath.match(/^\/api\/payments\/[^/]+\/confirm$/)) {
      console.log('[auth-plugin] Allowing public payment confirmation:', request.url)
      return
    }

    // Special case: Allow payment simulation (sandbox only)
    // Pattern: /api/payments/{paymentId}/simulate-receipt
    if (urlPath.match(/^\/api\/payments\/[^/]+\/simulate-receipt$/)) {
      console.log('[auth-plugin] Allowing public payment simulation (sandbox only):', request.url)
      return
    }

    const isPublicRoute = publicRoutes.some((route) => {
      if (route.endsWith('*')) {
        return urlPath.startsWith(route.slice(0, -1))
      }
      return urlPath === route
    })

    console.log('[auth-plugin] isPublicRoute:', isPublicRoute, 'for', request.url)

    if (isPublicRoute) {
      console.log('[auth-plugin] Skipping auth for public route:', request.url)
      return
    }

    // For protected routes, try to authenticate
    console.log('[auth-plugin] Attempting authentication for:', request.url)
    try {
      await request.authenticate()
      const authTime = Date.now() - startTime
      console.log(`[auth-plugin] Authentication successful for: ${request.url} (took ${authTime}ms)`)
    } catch (error) {
      const authTime = Date.now() - startTime
      console.log(`[auth-plugin] Authentication failed for: ${request.url} (took ${authTime}ms)`, error)
      // Let specific routes handle authentication errors
      if (request.url.startsWith('/auth/')) {
        return
      }
      throw error
    }
  })

  // ================================
  // ERROR HANDLING
  // ================================

  fastify.setErrorHandler(async (error, _request, reply) => {
    if (error && 'code' in error) {
      const authError = error as AuthError

      if (Object.values(AuthErrorCode).includes(authError.code)) {
        return reply.status(authError.statusCode).send({
          error: {
            code: authError.code,
            message: authError.message,
            statusCode: authError.statusCode,
          },
        })
      }
    }

    // For non-auth errors, let Fastify handle them
    throw error
  })
}

// ================================
// UTILITY FUNCTIONS
// ================================

function createAuthError(code: AuthErrorCode, message: string, statusCode: number): AuthError {
  const error = new Error(message) as AuthError
  error.code = code
  error.statusCode = statusCode
  return error
}

// Permission checking logic
async function checkUserPermission(user: AuthUser, permission: Permission): Promise<boolean> {
  // SUPER_ADMIN has ALL permissions across ALL tenants
  if (user.role === 'SUPER_ADMIN') {
    return true
  }

  // Admin role has all permissions within their tenant
  if (user.role === 'ADMIN') {
    return true
  }

  // Define permissions for EQUIPE role
  const equipePermissions: Permission[] = [
    // Complaint permissions
    Permission.COMPLAINT_CREATE,
    Permission.COMPLAINT_READ,
    Permission.COMPLAINT_UPDATE,

    // Document permissions (read-only)
    Permission.DOCUMENT_READ,

    // NPS permissions (read-only)
    Permission.NPS_READ,

    // Course permissions
    Permission.COURSE_READ,
    Permission.COURSE_ENROLL,

    // User read permission (own profile)
    Permission.USER_READ,
  ]

  return equipePermissions.includes(permission)
}

// ================================
// HELPER FUNCTIONS FOR ROUTES
// ================================

export function requireAuth() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    console.log('[requireAuth] Called for:', request.url)
    console.log('[requireAuth] User exists:', !!request.user)
    // Autenticação já foi feita pelo global preHandler
    // await request.authenticate()
    console.log('[requireAuth] Completed')
  }
}

export function requirePermission(permission: Permission) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    console.log('[requirePermission] Called for:', request.url, 'permission:', permission)
    console.log('[requirePermission] User exists:', !!request.user)
    // Autenticação já foi feita pelo global preHandler
    // await request.authenticate()
    await request.requirePermission(permission)
    console.log('[requirePermission] Completed successfully')
  }
}

export function requireRole(role: 'ADMIN' | 'EQUIPE') {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await request.authenticate()

    if (request.user?.role !== role) {
      throw createAuthError(AuthErrorCode.INSUFFICIENT_PERMISSIONS, `Role required: ${role}`, 403)
    }
  }
}

export function requireAdmin() {
  return requireRole('ADMIN')
}

export function requireSuperAdmin() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    // Authentication is already handled by the global preHandler
    // We just need to check the role
    if (!request.user) {
      throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Authentication required', 401)
    }

    if (request.user.role !== 'SUPER_ADMIN') {
      throw createAuthError(AuthErrorCode.INSUFFICIENT_PERMISSIONS, 'Super admin access required', 403)
    }
  }
}

// Multi-tenant helper
export function ensureTenantAccess(resourceTenantId?: string) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await request.authenticate()

    if (!request.user) {
      throw createAuthError(AuthErrorCode.INVALID_TOKEN, 'Authentication required', 401)
    }

    if (resourceTenantId && resourceTenantId !== request.user.tenantId) {
      throw createAuthError(
        AuthErrorCode.INSUFFICIENT_PERMISSIONS,
        'Access denied to this resource',
        403
      )
    }
  }
}

// Optional authentication (sets user if token is present and valid)
export function optionalAuth() {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    try {
      await request.authenticate()
    } catch {
      // Ignore authentication errors for optional auth
      // User will be undefined if authentication fails
    }
  }
}

// Alias for backward compatibility - used in settings-routes and other admin routes
export const authenticateUser = requireAuth()

// Export plugin
export default fp(authPlugin, {
  name: 'auth',
  dependencies: [],
})
