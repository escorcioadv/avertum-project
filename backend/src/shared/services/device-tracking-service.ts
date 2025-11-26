import type { PrismaClient } from '@/generated/prisma'
import type { Redis } from 'ioredis'
import crypto from 'crypto'
import UAParser from 'ua-parser-js'
import {
  DeviceAlertType,
  DeviceEventType
} from '../types/device'
import type {
  DeviceInfo,
  DeviceSession,
  CreateDeviceSessionRequest,
  DeviceAlert,
  DeviceSecurityEvent,
  DeviceStatsResponse,
  DeviceFilters,
  TrustDeviceRequest,
  BlockDeviceRequest
} from '../types/device'

class DeviceTrackingService {
  private prisma: PrismaClient
  private redis: Redis | null
  private readonly sessionTTL = 30 * 24 * 60 * 60 // 30 days in seconds
  private readonly fingerprintTTL = 24 * 60 * 60 // 24 hours for fingerprint cache
  private readonly maxConcurrentSessions = 5

  constructor(prisma: PrismaClient, redis?: Redis) {
    this.prisma = prisma
    this.redis = redis || null
  }

  /**
   * Generate device fingerprint from request information
   */
  generateFingerprint(userAgent: string, ip: string, additionalData?: Record<string, any>): string {
    const components = [
      userAgent,
      this.normalizeIP(ip),
      additionalData?.screen || '',
      additionalData?.timezone || '',
      additionalData?.language || '',
      additionalData?.platform || ''
    ]

    const fingerprint = crypto
      .createHash('sha256')
      .update(components.join('|'))
      .digest('hex')
      .substring(0, 32)

    return fingerprint
  }

  /**
   * Parse device information from user agent and IP
   */
  parseDeviceInfo(userAgent: string, ip: string, additionalData?: Record<string, any>): DeviceInfo {
    const parser = new UAParser(userAgent)
    const result = parser.getResult()

    return {
      userAgent,
      ip: this.normalizeIP(ip),
      fingerprint: this.generateFingerprint(userAgent, ip, additionalData),
      browser: `${result.browser.name || 'Unknown'} ${result.browser.version || ''}`.trim(),
      os: `${result.os.name || 'Unknown'} ${result.os.version || ''}`.trim(),
      device: result.device.type || 'desktop',
      isMobile: result.device.type === 'mobile',
      isTablet: result.device.type === 'tablet',
      isDesktop: !result.device.type || result.device.type === 'desktop',
      // Geolocation data would be added here from external service
      country: undefined,
      city: undefined
    }
  }

  /**
   * Create or update device session
   */
  async createOrUpdateSession(request: CreateDeviceSessionRequest): Promise<DeviceSession> {
    const { userId, tenantId, deviceInfo, trustedDevice = false } = request
    const { fingerprint } = deviceInfo

    try {
      // Check if device session already exists
      const existingSession = await this.getActiveSession(userId, fingerprint)

      if (existingSession) {
        // Update existing session
        const updatedSession = await this.updateSessionActivity(existingSession.id)
        return updatedSession
      }

      // Check for concurrent sessions limit
      await this.checkConcurrentSessionsLimit(userId, tenantId)

      // Check if this is a new device
      const isNewDevice = await this.isNewDevice(userId, fingerprint)

      if (isNewDevice) {
        // Generate security alert for new device
        await this.createDeviceAlert(userId, tenantId, {
          alertType: DeviceAlertType.NEW_DEVICE_LOGIN,
          deviceInfo,
          message: `New device login detected from ${deviceInfo.browser} on ${deviceInfo.os}`
        })

        // Log security event
        await this.logSecurityEvent({
          eventType: DeviceEventType.NEW_DEVICE_DETECTED,
          deviceInfo,
          userId,
          tenantId,
          severity: 'MEDIUM',
          description: 'New device detected during login'
        })
      }

      // Create new session
      const expiresAt = new Date()
      expiresAt.setSeconds(expiresAt.getSeconds() + this.sessionTTL)

      const session: DeviceSession = {
        id: crypto.randomUUID(),
        userId,
        tenantId,
        deviceFingerprint: fingerprint,
        deviceInfo,
        isActive: true,
        isTrusted: trustedDevice || !isNewDevice,
        lastActiveAt: new Date(),
        createdAt: new Date(),
        expiresAt
      }

      // Store in Redis cache for quick access
      if (this.redis) {
        await this.redis.setex(
          this.getSessionKey(session.id),
          this.sessionTTL,
          JSON.stringify(session)
        )

        // Store user's active sessions
        await this.redis.sadd(this.getUserSessionsKey(userId), session.id)
        await this.redis.expire(this.getUserSessionsKey(userId), this.sessionTTL)
      }

      // Store session metadata in database (via audit log)
      await this.logSessionEvent(session, 'SESSION_CREATED')

      return session
    } catch (error) {
      console.error('Error creating device session:', error)
      throw new Error('Failed to create device session')
    }
  }

  /**
   * Get active session by user and device fingerprint
   */
  async getActiveSession(userId: string, deviceFingerprint: string): Promise<DeviceSession | null> {
    try {
      if (!this.redis) {
        return null
      }

      // Get all user sessions
      const sessionIds = await this.redis.smembers(this.getUserSessionsKey(userId))

      for (const sessionId of sessionIds) {
        const sessionData = await this.redis.get(this.getSessionKey(sessionId))
        if (sessionData) {
          const session = JSON.parse(sessionData) as DeviceSession
          if (session.deviceFingerprint === deviceFingerprint && session.isActive) {
            return session
          }
        }
      }

      return null
    } catch (error) {
      console.error('Error getting active session:', error)
      return null
    }
  }

  /**
   * Update session activity timestamp
   */
  async updateSessionActivity(sessionId: string): Promise<DeviceSession> {
    try {
      if (!this.redis) {
        throw new Error('Redis not available')
      }

      const sessionData = await this.redis.get(this.getSessionKey(sessionId))
      if (!sessionData) {
        throw new Error('Session not found')
      }

      const session = JSON.parse(sessionData) as DeviceSession
      session.lastActiveAt = new Date()

      // Update in Redis
      await this.redis.setex(
        this.getSessionKey(sessionId),
        this.sessionTTL,
        JSON.stringify(session)
      )

      return session
    } catch (error) {
      console.error('Error updating session activity:', error)
      throw new Error('Failed to update session activity')
    }
  }

  /**
   * Terminate device session
   */
  async terminateSession(sessionId: string): Promise<void> {
    try {
      if (!this.redis) {
        return
      }

      // Get session to log termination
      const sessionData = await this.redis.get(this.getSessionKey(sessionId))
      if (sessionData) {
        const session = JSON.parse(sessionData) as DeviceSession
        session.isActive = false

        // Log session termination
        await this.logSessionEvent(session, 'SESSION_TERMINATED')

        // Remove from user's active sessions
        await this.redis.srem(this.getUserSessionsKey(session.userId), sessionId)
      }

      // Remove session from Redis
      await this.redis.del(this.getSessionKey(sessionId))
    } catch (error) {
      console.error('Error terminating session:', error)
    }
  }

  /**
   * Get user's active sessions
   */
  async getUserActiveSessions(userId: string): Promise<DeviceSession[]> {
    try {
      if (!this.redis) {
        return []
      }

      const sessionIds = await this.redis.smembers(this.getUserSessionsKey(userId))
      const sessions: DeviceSession[] = []

      for (const sessionId of sessionIds) {
        const sessionData = await this.redis.get(this.getSessionKey(sessionId))
        if (sessionData) {
          const session = JSON.parse(sessionData) as DeviceSession
          if (session.isActive) {
            sessions.push(session)
          }
        }
      }

      return sessions.sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime())
    } catch (error) {
      console.error('Error getting user active sessions:', error)
      return []
    }
  }

  /**
   * Trust or untrust a device
   */
  async updateDeviceTrust(userId: string, request: TrustDeviceRequest): Promise<void> {
    const { deviceFingerprint, trusted } = request

    try {
      // Update all sessions for this device
      const sessions = await this.getUserActiveSessions(userId)

      for (const session of sessions) {
        if (session.deviceFingerprint === deviceFingerprint) {
          session.isTrusted = trusted

          if (this.redis) {
            await this.redis.setex(
              this.getSessionKey(session.id),
              this.sessionTTL,
              JSON.stringify(session)
            )
          }
        }
      }

      // Log security event
      await this.logSecurityEvent({
        eventType: trusted ? DeviceEventType.DEVICE_APPROVED : DeviceEventType.DEVICE_BLOCKED,
        deviceInfo: sessions.find(s => s.deviceFingerprint === deviceFingerprint)?.deviceInfo || {} as DeviceInfo,
        userId,
        severity: 'LOW',
        description: `Device ${trusted ? 'trusted' : 'untrusted'} by user`
      })
    } catch (error) {
      console.error('Error updating device trust:', error)
      throw new Error('Failed to update device trust')
    }
  }

  /**
   * Block device and terminate all sessions
   */
  async blockDevice(userId: string, request: BlockDeviceRequest): Promise<void> {
    const { deviceFingerprint, reason } = request

    try {
      // Get all sessions for this device
      const sessions = await this.getUserActiveSessions(userId)
      const deviceSessions = sessions.filter(s => s.deviceFingerprint === deviceFingerprint)

      // Terminate all sessions for this device
      for (const session of deviceSessions) {
        await this.terminateSession(session.id)
      }

      // Create security alert
      if (deviceSessions.length > 0) {
        await this.createDeviceAlert(userId, deviceSessions[0].tenantId, {
          alertType: DeviceAlertType.DEVICE_CHANGE,
          deviceInfo: deviceSessions[0].deviceInfo,
          message: `Device blocked: ${reason || 'Security concern'}`
        })
      }

      // Log security event
      await this.logSecurityEvent({
        eventType: DeviceEventType.DEVICE_BLOCKED,
        deviceInfo: deviceSessions[0]?.deviceInfo || {} as DeviceInfo,
        userId,
        severity: 'HIGH',
        description: `Device blocked: ${reason || 'Security concern'}`
      })
    } catch (error) {
      console.error('Error blocking device:', error)
      throw new Error('Failed to block device')
    }
  }

  /**
   * Get device statistics for tenant
   */
  async getDeviceStats(tenantId: string): Promise<DeviceStatsResponse> {
    try {
      // This would typically query from both Redis and database
      // For now, implementing a basic version

      const recentLogins = await this.getRecentSessions(tenantId, 10)

      return {
        totalDevices: recentLogins.length,
        activeDevices: recentLogins.filter(s => s.isActive).length,
        trustedDevices: recentLogins.filter(s => s.isTrusted).length,
        suspiciousDevices: recentLogins.filter(s => !s.isTrusted).length,
        recentLogins,
        alertsCount: 0, // Would query from alerts
        topCountries: [],
        topBrowsers: []
      }
    } catch (error) {
      console.error('Error getting device stats:', error)
      throw new Error('Failed to get device statistics')
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      if (!this.redis) {
        return 0
      }

      // This is a simplified cleanup - in production, you'd want to
      // scan through all session keys and check expiration
      return 0
    } catch (error) {
      console.error('Error cleaning up expired sessions:', error)
      return 0
    }
  }

  // Private helper methods

  private async isNewDevice(userId: string, deviceFingerprint: string): Promise<boolean> {
    if (!this.redis) {
      return true // Assume new device if no cache
    }

    const key = `device:${userId}:${deviceFingerprint}`
    const exists = await this.redis.exists(key)

    if (!exists) {
      // Mark as seen for future checks
      await this.redis.setex(key, this.fingerprintTTL * 30, '1') // Keep for 30 days
      return true
    }

    return false
  }

  private async checkConcurrentSessionsLimit(userId: string, tenantId: string): Promise<void> {
    const activeSessions = await this.getUserActiveSessions(userId)

    if (activeSessions.length >= this.maxConcurrentSessions) {
      // Create alert for too many concurrent sessions
      await this.createDeviceAlert(userId, tenantId, {
        alertType: DeviceAlertType.CONCURRENT_SESSIONS,
        deviceInfo: {} as DeviceInfo,
        message: `Too many concurrent sessions detected (${activeSessions.length})`
      })

      // Optionally terminate oldest session
      const oldestSession = activeSessions[activeSessions.length - 1]
      await this.terminateSession(oldestSession.id)
    }
  }

  private async createDeviceAlert(
    userId: string,
    tenantId: string,
    alert: {
      alertType: DeviceAlertType
      deviceInfo: DeviceInfo
      message: string
    }
  ): Promise<void> {
    // Store alert in database (would need DeviceAlert model)
    // For now, we'll log it in audit log

    await this.logSecurityEvent({
      eventType: DeviceEventType.SUSPICIOUS_LOGIN,
      deviceInfo: alert.deviceInfo,
      userId,
      tenantId,
      severity: 'MEDIUM',
      description: alert.message
    })
  }

  private async logSecurityEvent(event: DeviceSecurityEvent): Promise<void> {
    // Log security event in audit log
    try {
      await this.prisma.auditLog.create({
        data: {
          action: event.eventType,
          severity: event.severity,
          userId: event.userId,
          tenantId: event.tenantId,
          ip: event.deviceInfo.ip,
          userAgent: event.deviceInfo.userAgent,
          deviceFingerprint: event.deviceInfo.fingerprint,
          details: JSON.stringify({
            deviceInfo: event.deviceInfo,
            eventType: event.eventType,
            description: event.description,
            metadata: event.metadata
          }),
          success: true,
          timestamp: new Date()
        }
      })
    } catch (error) {
      console.error('Error logging security event:', error)
    }
  }

  private async logSessionEvent(session: DeviceSession, eventType: string): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: eventType,
          severity: 'LOW',
          userId: session.userId,
          tenantId: session.tenantId,
          ip: session.deviceInfo.ip,
          userAgent: session.deviceInfo.userAgent,
          deviceFingerprint: session.deviceFingerprint,
          details: JSON.stringify({
            sessionId: session.id,
            deviceInfo: session.deviceInfo,
            isTrusted: session.isTrusted
          }),
          success: true,
          timestamp: new Date()
        }
      })
    } catch (error) {
      console.error('Error logging session event:', error)
    }
  }

  private async getRecentSessions(tenantId: string, limit: number): Promise<DeviceSession[]> {
    // In a real implementation, this would query from database
    // For now, return empty array
    return []
  }

  private normalizeIP(ip: string): string {
    // Remove IPv6 prefix if present
    if (ip.startsWith('::ffff:')) {
      return ip.substring(7)
    }
    return ip
  }

  private getSessionKey(sessionId: string): string {
    return `device:session:${sessionId}`
  }

  private getUserSessionsKey(userId: string): string {
    return `device:user:${userId}:sessions`
  }
}

// Export singleton instance
let deviceTrackingServiceInstance: DeviceTrackingService

export const getDeviceTrackingService = (prisma: PrismaClient, redis?: Redis): DeviceTrackingService => {
  if (!deviceTrackingServiceInstance) {
    deviceTrackingServiceInstance = new DeviceTrackingService(prisma, redis)
  }
  return deviceTrackingServiceInstance
}

export { DeviceTrackingService }