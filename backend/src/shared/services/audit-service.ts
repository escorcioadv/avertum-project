import type { PrismaClient } from '@/generated/prisma'
import type {
  AuditAction,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogStats,
  AuditSeverity,
  CreateAuditLogRequest,
} from '../types/audit'
import { AuditSeverity as DefaultSeverity } from '../types/audit'

class AuditService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new audit log entry
   */
  async log(data: CreateAuditLogRequest): Promise<AuditLogEntry> {
    // Determine severity if not provided
    const severity = data.severity || this.determineSeverity(data.action, data.success)

    const auditLog = await this.prisma.auditLog.create({
      data: {
        action: data.action,
        severity,
        userId: data.userId || null,
        tenantId: data.tenantId || null,
        ip: data.ip,
        userAgent: data.userAgent,
        resource: data.resource,
        resourceId: data.resourceId,
        details: data.details ? JSON.stringify(data.details) : null,
        success: data.success,
        errorMessage: data.errorMessage,
        errorCode: data.errorCode,
        country: data.country,
        city: data.city,
        deviceFingerprint: data.deviceFingerprint,
        timestamp: new Date(),
      },
    })

    // Convert to AuditLogEntry format
    return {
      id: auditLog.id,
      action: auditLog.action as AuditAction,
      severity: auditLog.severity as AuditSeverity,
      userId: auditLog.userId,
      tenantId: auditLog.tenantId,
      ip: auditLog.ip,
      userAgent: auditLog.userAgent,
      resource: auditLog.resource,
      resourceId: auditLog.resourceId,
      details: auditLog.details ? JSON.parse(auditLog.details) : undefined,
      success: auditLog.success,
      errorMessage: auditLog.errorMessage,
      errorCode: auditLog.errorCode,
      timestamp: auditLog.timestamp,
      country: auditLog.country,
      city: auditLog.city,
      deviceFingerprint: auditLog.deviceFingerprint,
    }
  }

  /**
   * Log successful login
   */
  async logLoginSuccess(userId: string, tenantId: string, ip: string, userAgent: string, details?: Record<string, any>): Promise<void> {
    await this.log({
      action: 'LOGIN_SUCCESS' as AuditAction,
      severity: DefaultSeverity.LOW,
      userId,
      tenantId,
      ip,
      userAgent,
      details,
      success: true,
    })
  }

  /**
   * Log failed login attempt
   */
  async logLoginFailed(email: string, ip: string, userAgent: string, errorMessage: string, errorCode?: string): Promise<void> {
    await this.log({
      action: 'LOGIN_FAILED' as AuditAction,
      severity: DefaultSeverity.MEDIUM,
      ip,
      userAgent,
      details: { email },
      success: false,
      errorMessage,
      errorCode,
    })
  }

  /**
   * Log successful logout
   */
  async logLogout(userId: string, tenantId: string, ip: string, userAgent: string): Promise<void> {
    await this.log({
      action: 'LOGOUT' as AuditAction,
      severity: DefaultSeverity.LOW,
      userId,
      tenantId,
      ip,
      userAgent,
      success: true,
    })
  }

  /**
   * Log password change
   */
  async logPasswordChanged(userId: string, tenantId: string, ip: string, userAgent: string): Promise<void> {
    await this.log({
      action: 'PASSWORD_CHANGED' as AuditAction,
      severity: DefaultSeverity.MEDIUM,
      userId,
      tenantId,
      ip,
      userAgent,
      success: true,
    })
  }

  /**
   * Log suspicious activity
   */
  async logSuspiciousActivity(userId: string | undefined, ip: string, userAgent: string, reason: string, details?: Record<string, any>): Promise<void> {
    await this.log({
      action: 'SUSPICIOUS_ACTIVITY' as AuditAction,
      severity: DefaultSeverity.HIGH,
      userId,
      ip,
      userAgent,
      details: { reason, ...details },
      success: false,
      errorMessage: reason,
    })
  }

  /**
   * Log account lockout
   */
  async logAccountLocked(userId: string, tenantId: string, ip: string, userAgent: string, reason: string): Promise<void> {
    await this.log({
      action: 'ACCOUNT_LOCKED' as AuditAction,
      severity: DefaultSeverity.CRITICAL,
      userId,
      tenantId,
      ip,
      userAgent,
      details: { reason },
      success: true,
    })
  }

  /**
   * Log rate limit exceeded
   */
  async logRateLimitExceeded(userId: string | undefined, ip: string, userAgent: string, endpoint: string): Promise<void> {
    await this.log({
      action: 'RATE_LIMIT_EXCEEDED' as AuditAction,
      severity: DefaultSeverity.HIGH,
      userId,
      ip,
      userAgent,
      resource: endpoint,
      success: false,
      errorMessage: 'Rate limit exceeded',
    })
  }

  /**
   * Log token blacklisting
   */
  async logTokenBlacklisted(userId: string, tenantId: string, ip: string, userAgent: string, reason: string): Promise<void> {
    await this.log({
      action: 'TOKEN_BLACKLISTED' as AuditAction,
      severity: DefaultSeverity.MEDIUM,
      userId,
      tenantId,
      ip,
      userAgent,
      details: { reason },
      success: true,
    })
  }

  /**
   * Get audit logs with filtering and pagination
   */
  async getLogs(filters: AuditLogFilters): Promise<{ logs: AuditLogEntry[]; total: number; page: number; limit: number }> {
    const page = filters.page || 1
    const limit = Math.min(filters.limit || 50, 100) // Max 100 per page
    const skip = (page - 1) * limit

    const where: any = {}

    if (filters.userId) where.userId = filters.userId
    if (filters.tenantId) where.tenantId = filters.tenantId
    if (filters.action) where.action = filters.action
    if (filters.severity) where.severity = filters.severity
    if (filters.ip) where.ip = filters.ip
    if (filters.success !== undefined) where.success = filters.success

    if (filters.startDate || filters.endDate) {
      where.timestamp = {}
      if (filters.startDate) where.timestamp.gte = filters.startDate
      if (filters.endDate) where.timestamp.lte = filters.endDate
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ])

    const formattedLogs: AuditLogEntry[] = logs.map(log => ({
      id: log.id,
      action: log.action as AuditAction,
      severity: log.severity as AuditSeverity,
      userId: log.userId,
      tenantId: log.tenantId,
      ip: log.ip,
      userAgent: log.userAgent,
      resource: log.resource,
      resourceId: log.resourceId,
      details: log.details ? JSON.parse(log.details) : undefined,
      success: log.success,
      errorMessage: log.errorMessage,
      errorCode: log.errorCode,
      timestamp: log.timestamp,
      country: log.country,
      city: log.city,
      deviceFingerprint: log.deviceFingerprint,
    }))

    return {
      logs: formattedLogs,
      total,
      page,
      limit,
    }
  }

  /**
   * Get audit statistics
   */
  async getStats(tenantId?: string, startDate?: Date, endDate?: Date): Promise<AuditLogStats> {
    const where: any = {}

    if (tenantId) where.tenantId = tenantId

    if (startDate || endDate) {
      where.timestamp = {}
      if (startDate) where.timestamp.gte = startDate
      if (endDate) where.timestamp.lte = endDate
    }

    const [
      totalLogs,
      successCount,
      failureCount,
      topActions,
      topUsers,
      criticalEvents,
      highSeverityEvents,
    ] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.count({ where: { ...where, success: true } }),
      this.prisma.auditLog.count({ where: { ...where, success: false } }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where,
        _count: { action: true },
        orderBy: { _count: { action: 'desc' } },
        take: 10,
      }),
      this.prisma.auditLog.groupBy({
        by: ['userId'],
        where: { ...where, userId: { not: null } },
        _count: { userId: true },
        orderBy: { _count: { userId: 'desc' } },
        take: 10,
      }),
      this.prisma.auditLog.count({ where: { ...where, severity: 'CRITICAL' } }),
      this.prisma.auditLog.count({ where: { ...where, severity: 'HIGH' } }),
    ])

    const successRate = totalLogs > 0 ? (successCount / totalLogs) * 100 : 0
    const failureRate = totalLogs > 0 ? (failureCount / totalLogs) * 100 : 0

    return {
      totalLogs,
      successRate: Math.round(successRate * 100) / 100,
      failureRate: Math.round(failureRate * 100) / 100,
      topActions: topActions.map(item => ({
        action: item.action as AuditAction,
        count: item._count.action,
      })),
      topUsers: topUsers.map(item => ({
        userId: item.userId!,
        count: item._count.userId,
      })),
      criticalEvents,
      highSeverityEvents,
    }
  }

  /**
   * Clean old audit logs (for data retention)
   */
  async cleanOldLogs(olderThanDays: number = 90): Promise<number> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays)

    const result = await this.prisma.auditLog.deleteMany({
      where: {
        timestamp: {
          lt: cutoffDate,
        },
        severity: {
          in: ['LOW', 'MEDIUM'], // Keep HIGH and CRITICAL logs longer
        },
      },
    })

    return result.count
  }

  /**
   * Determine severity based on action and success
   */
  private determineSeverity(action: AuditAction, success: boolean): AuditSeverity {
    // Critical actions
    if (action.includes('ACCOUNT_LOCKED') || action.includes('SUSPICIOUS_ACTIVITY')) {
      return DefaultSeverity.CRITICAL
    }

    // High severity for failures and security events
    if (!success || action.includes('FAILED') || action.includes('RATE_LIMIT')) {
      return DefaultSeverity.HIGH
    }

    // Medium severity for important actions
    if (action.includes('PASSWORD') || action.includes('TOKEN_BLACKLISTED')) {
      return DefaultSeverity.MEDIUM
    }

    // Low severity for routine actions
    return DefaultSeverity.LOW
  }
}

// Export singleton instance
let auditServiceInstance: AuditService

export const getAuditService = (prisma: PrismaClient): AuditService => {
  if (!auditServiceInstance) {
    auditServiceInstance = new AuditService(prisma)
  }
  return auditServiceInstance
}

export { AuditService }