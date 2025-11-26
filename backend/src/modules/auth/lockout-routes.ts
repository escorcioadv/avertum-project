// Account Lockout Management Routes

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireAuth, requireAdmin } from '@/plugins/auth-plugin'
import { getAccountLockoutService } from '@/shared/services/account-lockout-service'
import type {
  UnlockAccountRequest,
  BulkUnlockRequest,
  LockoutStatsResponse
} from '@/shared/types/account-lockout'

async function lockoutRoutes(fastify: FastifyInstance) {
  // Initialize lockout service
  const lockoutService = getAccountLockoutService(fastify.prisma, fastify.redis)

  // ================================
  // USER LOCKOUT STATUS ENDPOINTS
  // ================================

  // Get current user's lockout status
  fastify.get<{}>(
    '/me/lockout-status',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const status = await lockoutService.getAccountLockoutStatus(request.user.id)

        return reply.status(200).send({
          status: {
            isLocked: status.isLocked,
            failedAttempts: status.failedAttempts,
            lockoutEndsAt: status.lockoutEndsAt,
            lockoutReason: status.lockoutReason,
            totalLockouts: status.totalLockouts
          }
        })
      } catch (error) {
        fastify.log.error('Error getting lockout status:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get lockout status',
          },
        })
      }
    }
  )

  // ================================
  // ADMIN LOCKOUT MANAGEMENT ENDPOINTS
  // ================================

  // Get lockout statistics (admin only)
  fastify.get<{}>(
    '/admin/lockouts/stats',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        if (!request.user?.tenantId) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const stats = await lockoutService.getLockoutStats(request.user.tenantId)

        return reply.status(200).send(stats)
      } catch (error) {
        fastify.log.error('Error getting lockout stats:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get lockout statistics',
          },
        })
      }
    }
  )

  // Check specific user's lockout status (admin only)
  fastify.get<{ Params: { userId: string } }>(
    '/admin/lockouts/users/:userId',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest<{ Params: { userId: string } }>, reply: FastifyReply) => {
      try {
        const { userId } = request.params

        if (!userId) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'User ID is required',
            },
          })
        }

        const status = await lockoutService.getAccountLockoutStatus(userId)

        return reply.status(200).send({
          userId,
          status
        })
      } catch (error) {
        fastify.log.error('Error getting user lockout status:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get user lockout status',
          },
        })
      }
    }
  )

  // Unlock specific user account (admin only)
  fastify.post<{ Params: { userId: string }; Body: { reason: string } }>(
    '/admin/lockouts/users/:userId/unlock',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest<{ Params: { userId: string }; Body: { reason: string } }>, reply: FastifyReply) => {
      try {
        const { userId } = request.params
        const { reason } = request.body

        if (!userId) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'User ID is required',
            },
          })
        }

        if (!reason || reason.trim() === '') {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Unlock reason is required',
            },
          })
        }

        await lockoutService.unlockAccount(userId, 'ADMIN_UNLOCK' as any, request.user?.id)

        return reply.status(200).send({
          message: 'Account unlocked successfully',
          userId,
          unlockedBy: request.user?.id,
          reason: reason.trim()
        })
      } catch (error) {
        fastify.log.error('Error unlocking account:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to unlock account',
          },
        })
      }
    }
  )

  // Bulk unlock accounts (admin only)
  fastify.post<{ Body: BulkUnlockRequest }>(
    '/admin/lockouts/bulk-unlock',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest<{ Body: BulkUnlockRequest }>, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const { userIds, reason } = request.body

        if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'User IDs array is required',
            },
          })
        }

        if (!reason || reason.trim() === '') {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Unlock reason is required',
            },
          })
        }

        const unlockRequest: BulkUnlockRequest = {
          userIds,
          reason: reason.trim(),
          adminUserId: request.user.id
        }

        const result = await lockoutService.bulkUnlockAccounts(unlockRequest)

        return reply.status(200).send({
          message: 'Bulk unlock completed',
          result: {
            totalRequested: userIds.length,
            successful: result.success,
            failed: result.failed
          },
          adminUserId: request.user.id,
          reason: reason.trim()
        })
      } catch (error) {
        fastify.log.error('Error bulk unlocking accounts:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to bulk unlock accounts',
          },
        })
      }
    }
  )

  // Cleanup expired lockouts (admin only)
  fastify.post<{}>(
    '/admin/lockouts/cleanup',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const result = await lockoutService.cleanupExpiredData()

        return reply.status(200).send({
          message: 'Cleanup completed successfully',
          result: {
            cleanedLockouts: result.cleanedLockouts,
            cleanedAttempts: result.cleanedAttempts
          },
          cleanedAt: new Date().toISOString(),
          cleanedBy: request.user?.id
        })
      } catch (error) {
        fastify.log.error('Error cleaning up lockout data:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to cleanup lockout data',
          },
        })
      }
    }
  )

  // ================================
  // SYSTEM ENDPOINTS
  // ================================

  // Health check for lockout service
  fastify.get<{}>(
    '/lockouts/health',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Basic health check - could be expanded to check Redis connectivity, etc.
        return reply.status(200).send({
          status: 'healthy',
          service: 'account-lockout',
          timestamp: new Date().toISOString(),
          redisAvailable: !!fastify.redis
        })
      } catch (error) {
        fastify.log.error('Lockout service health check failed:', error)
        return reply.status(503).send({
          status: 'unhealthy',
          service: 'account-lockout',
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString()
        })
      }
    }
  )

  // Get lockout configuration (admin only)
  fastify.get<{}>(
    '/admin/lockouts/config',
    {
      preHandler: [requireAdmin()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const policy = await lockoutService.getActivePolicy(request.user?.tenantId)

        return reply.status(200).send({
          policy: {
            name: policy.name,
            description: policy.description,
            maxFailedAttempts: policy.maxFailedAttempts,
            lockoutDurationMinutes: policy.lockoutDurationMinutes,
            enableProgressiveLockout: policy.enableProgressiveLockout,
            progressiveLockoutSteps: policy.progressiveLockoutSteps,
            resetAfterSuccessfulLogin: policy.resetAfterSuccessfulLogin,
            exemptRoles: policy.exemptRoles
          }
        })
      } catch (error) {
        fastify.log.error('Error getting lockout config:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get lockout configuration',
          },
        })
      }
    }
  )
}

export default lockoutRoutes