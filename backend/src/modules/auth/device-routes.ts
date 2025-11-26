// Device Management Routes

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireAuth } from '@/plugins/auth-plugin'
import { getDeviceTrackingService } from '@/shared/services/device-tracking-service'
import type {
  DeviceSession,
  DeviceStatsResponse,
  TrustDeviceRequest,
  BlockDeviceRequest
} from '@/shared/types/device'

async function deviceRoutes(fastify: FastifyInstance) {
  // Initialize device tracking service
  const deviceTrackingService = getDeviceTrackingService(fastify.prisma, fastify.redis)

  // ================================
  // DEVICE MANAGEMENT ENDPOINTS
  // ================================

  // Get user's active device sessions
  fastify.get<{}>>(
    '/me/devices',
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

        const sessions = await deviceTrackingService.getUserActiveSessions(request.user.id)

        return reply.status(200).send({
          sessions: sessions.map(session => ({
            id: session.id,
            deviceInfo: {
              browser: session.deviceInfo.browser,
              os: session.deviceInfo.os,
              device: session.deviceInfo.device,
              isMobile: session.deviceInfo.isMobile,
              isTablet: session.deviceInfo.isTablet,
              isDesktop: session.deviceInfo.isDesktop,
              country: session.deviceInfo.country,
              city: session.deviceInfo.city
            },
            isTrusted: session.isTrusted,
            isCurrentDevice: session.deviceFingerprint === deviceTrackingService.generateFingerprint(
              request.headers['user-agent'] || 'Unknown',
              request.ip || 'unknown'
            ),
            lastActiveAt: session.lastActiveAt,
            createdAt: session.createdAt
          }))
        })
      } catch (error) {
        fastify.log.error('Error getting user devices:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get device sessions',
          },
        })
      }
    }
  )

  // Trust or untrust a device
  fastify.patch<{ Body: TrustDeviceRequest }>(
    '/me/devices/trust',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest<{ Body: TrustDeviceRequest }>, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const { deviceFingerprint, trusted } = request.body

        if (!deviceFingerprint) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Device fingerprint is required',
            },
          })
        }

        await deviceTrackingService.updateDeviceTrust(request.user.id, {
          deviceFingerprint,
          trusted
        })

        return reply.status(200).send({
          message: `Device ${trusted ? 'trusted' : 'untrusted'} successfully`,
        })
      } catch (error) {
        fastify.log.error('Error updating device trust:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to update device trust',
          },
        })
      }
    }
  )

  // Block a device and terminate all sessions
  fastify.post<{ Body: BlockDeviceRequest }>(
    '/me/devices/block',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest<{ Body: BlockDeviceRequest }>, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const { deviceFingerprint, reason } = request.body

        if (!deviceFingerprint) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Device fingerprint is required',
            },
          })
        }

        await deviceTrackingService.blockDevice(request.user.id, {
          deviceFingerprint,
          reason
        })

        return reply.status(200).send({
          message: 'Device blocked successfully',
        })
      } catch (error) {
        fastify.log.error('Error blocking device:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to block device',
          },
        })
      }
    }
  )

  // Terminate a specific device session
  fastify.delete<{ Params: { sessionId: string } }>(
    '/me/devices/sessions/:sessionId',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest<{ Params: { sessionId: string } }>, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        const { sessionId } = request.params

        if (!sessionId) {
          return reply.status(400).send({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Session ID is required',
            },
          })
        }

        await deviceTrackingService.terminateSession(sessionId)

        return reply.status(200).send({
          message: 'Session terminated successfully',
        })
      } catch (error) {
        fastify.log.error('Error terminating session:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to terminate session',
          },
        })
      }
    }
  )

  // Get device statistics (for admin users)
  fastify.get<{}>(
    '/admin/devices/stats',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        if (!request.user?.id || !request.user?.tenantId) {
          return reply.status(401).send({
            error: {
              code: 'AUTHENTICATION_REQUIRED',
              message: 'Authentication required',
            },
          })
        }

        // Check if user is admin
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.status(403).send({
            error: {
              code: 'INSUFFICIENT_PERMISSIONS',
              message: 'Admin access required',
            },
          })
        }

        const stats = await deviceTrackingService.getDeviceStats(request.user.tenantId)

        return reply.status(200).send(stats)
      } catch (error) {
        fastify.log.error('Error getting device stats:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get device statistics',
          },
        })
      }
    }
  )

  // Get current device information
  fastify.get<{}>(
    '/me/device/current',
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

        const userAgent = request.headers['user-agent'] || 'Unknown'
        const ip = request.ip || 'unknown'

        const deviceInfo = deviceTrackingService.parseDeviceInfo(userAgent, ip)

        // Get current session if exists
        const currentSession = await deviceTrackingService.getActiveSession(
          request.user.id,
          deviceInfo.fingerprint
        )

        return reply.status(200).send({
          deviceInfo: {
            fingerprint: deviceInfo.fingerprint,
            browser: deviceInfo.browser,
            os: deviceInfo.os,
            device: deviceInfo.device,
            isMobile: deviceInfo.isMobile,
            isTablet: deviceInfo.isTablet,
            isDesktop: deviceInfo.isDesktop,
            country: deviceInfo.country,
            city: deviceInfo.city
          },
          session: currentSession ? {
            id: currentSession.id,
            isTrusted: currentSession.isTrusted,
            lastActiveAt: currentSession.lastActiveAt,
            createdAt: currentSession.createdAt
          } : null
        })
      } catch (error) {
        fastify.log.error('Error getting current device info:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to get device information',
          },
        })
      }
    }
  )

  // Cleanup expired sessions (admin only)
  fastify.post<{}>(
    '/admin/devices/cleanup',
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

        // Check if user is admin
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.status(403).send({
            error: {
              code: 'INSUFFICIENT_PERMISSIONS',
              message: 'Admin access required',
            },
          })
        }

        const cleanedCount = await deviceTrackingService.cleanupExpiredSessions()

        return reply.status(200).send({
          message: `Cleaned up ${cleanedCount} expired sessions`,
          cleanedCount
        })
      } catch (error) {
        fastify.log.error('Error cleaning up sessions:', error)
        return reply.status(500).send({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Failed to cleanup sessions',
          },
        })
      }
    }
  )
}

export default deviceRoutes