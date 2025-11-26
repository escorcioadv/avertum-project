import type { PrismaClient } from '@/generated/prisma'
import type { Redis } from 'ioredis'
import type {
  AccountLockoutPolicy,
  AccountLockoutStatus,
  FailedLoginAttempt,
  LockoutEvent,
  LockoutStatsResponse,
  UnlockAccountRequest,
  BulkUnlockRequest
} from '../types/account-lockout'
import {
  LockoutEventType,
  LockoutTrigger,
  UnlockReason
} from '../types/account-lockout'
import { DEFAULT_LOCKOUT_POLICY } from '../types/account-lockout'

class AccountLockoutService {
  private prisma: PrismaClient
  private redis: Redis | null
  private readonly cachePrefix = 'lockout:'
  private readonly attemptPrefix = 'attempts:'

  constructor(prisma: PrismaClient, redis?: Redis) {
    this.prisma = prisma
    this.redis = redis || null
  }

  /**
   * Get active lockout policy for tenant or global default
   */
  async getActivePolicy(tenantId?: string): Promise<AccountLockoutPolicy> {
    try {
      // Try to get tenant-specific policy first
      if (tenantId) {
        const tenantPolicy = await this.prisma.accountLockoutPolicy?.findFirst({
          where: {
            tenantId,
            isActive: true
          },
          orderBy: {
            updatedAt: 'desc'
          }
        })

        if (tenantPolicy) {
          return this.mapPrismaToPolicy(tenantPolicy)
        }
      }

      // Try to get global policy
      const globalPolicy = await this.prisma.accountLockoutPolicy?.findFirst({
        where: {
          tenantId: null,
          isActive: true
        },
        orderBy: {
          updatedAt: 'desc'
        }
      })

      if (globalPolicy) {
        return this.mapPrismaToPolicy(globalPolicy)
      }

      // Return default policy if no policies found
      return {
        ...DEFAULT_LOCKOUT_POLICY,
        id: 'default',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    } catch (error) {
      console.error('Error getting lockout policy:', error)
      return {
        ...DEFAULT_LOCKOUT_POLICY,
        id: 'default',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    }
  }

  /**
   * Record a failed login attempt
   */
  async recordFailedAttempt(
    userId: string | null,
    email: string,
    ip: string,
    userAgent: string,
    tenantId?: string,
    errorCode?: string
  ): Promise<{ shouldLock: boolean; lockoutStatus?: AccountLockoutStatus }> {
    const policy = await this.getActivePolicy(tenantId)

    // Check if user is exempt from lockout
    if (this.isExemptFromLockout(userId, ip, tenantId, policy)) {
      return { shouldLock: false }
    }

    const now = new Date()

    try {
      // Record the failed attempt
      const attemptRecord: FailedLoginAttempt = {
        id: crypto.randomUUID(),
        userId,
        email,
        ip,
        userAgent,
        attemptedAt: now,
        lockoutTriggered: false,
        errorCode,
        tenantId
      }

      // For non-existent users (userId is null), just log the attempt without lockout tracking
      if (!userId) {
        await this.storeFailedAttempt(attemptRecord)
        return { shouldLock: false }
      }

      // Get current failed attempts count
      const currentStatus = await this.getAccountLockoutStatus(userId)

      // Check if account is currently locked
      if (currentStatus.isLocked && currentStatus.lockoutEndsAt && currentStatus.lockoutEndsAt > now) {
        // Account is still locked, don't increment attempts
        return { shouldLock: true, lockoutStatus: currentStatus }
      }

      // Increment failed attempts
      const newFailedAttempts = currentStatus.failedAttempts + 1

      // Check if we should trigger lockout
      if (newFailedAttempts >= policy.maxFailedAttempts) {
        const lockoutDuration = this.calculateLockoutDuration(currentStatus.totalLockouts, policy)
        const lockoutEndsAt = new Date(now.getTime() + lockoutDuration * 60 * 1000)

        const lockoutStatus: AccountLockoutStatus = {
          userId,
          isLocked: true,
          failedAttempts: newFailedAttempts,
          lockoutStartedAt: now,
          lockoutEndsAt,
          lockoutReason: 'Exceeded maximum failed login attempts',
          lastFailedAttemptAt: now,
          lastFailedAttemptIP: ip,
          totalLockouts: currentStatus.totalLockouts + 1,
          lastSuccessfulLoginAt: currentStatus.lastSuccessfulLoginAt
        }

        // Store lockout status in cache
        await this.storeLockoutStatus(userId, lockoutStatus)

        // Log lockout event
        await this.logLockoutEvent({
          userId,
          tenantId,
          eventType: LockoutEventType.ACCOUNT_LOCKED,
          triggeredBy: LockoutTrigger.FAILED_ATTEMPTS,
          lockoutDurationMinutes: lockoutDuration,
          previousFailedAttempts: newFailedAttempts,
          details: {
            ip,
            userAgent,
            email
          }
        })

        // Mark attempt as triggering lockout
        attemptRecord.lockoutTriggered = true

        // Store failed attempt record
        await this.storeFailedAttempt(attemptRecord)

        return { shouldLock: true, lockoutStatus }
      } else {
        // Update failed attempts count
        const updatedStatus: AccountLockoutStatus = {
          ...currentStatus,
          failedAttempts: newFailedAttempts,
          lastFailedAttemptAt: now,
          lastFailedAttemptIP: ip,
          isLocked: false,
          lockoutStartedAt: undefined,
          lockoutEndsAt: undefined,
          lockoutReason: undefined
        }

        await this.storeLockoutStatus(userId, updatedStatus)

        // Log failed attempt
        await this.logLockoutEvent({
          userId,
          tenantId,
          eventType: LockoutEventType.FAILED_ATTEMPT,
          triggeredBy: LockoutTrigger.FAILED_ATTEMPTS,
          previousFailedAttempts: newFailedAttempts,
          details: {
            ip,
            userAgent,
            email
          }
        })

        // Store failed attempt record
        await this.storeFailedAttempt(attemptRecord)

        return { shouldLock: false, lockoutStatus: updatedStatus }
      }
    } catch (error) {
      console.error('Error recording failed attempt:', error)
      return { shouldLock: false }
    }
  }

  /**
   * Check if account is currently locked
   */
  async isAccountLocked(userId: string): Promise<boolean> {
    const status = await this.getAccountLockoutStatus(userId)
    const now = new Date()

    if (!status.isLocked || !status.lockoutEndsAt) {
      return false
    }

    // Check if lockout has expired
    if (status.lockoutEndsAt <= now) {
      // Auto-unlock expired lockout
      await this.unlockAccount(userId, UnlockReason.TIME_EXPIRED)
      return false
    }

    return true
  }

  /**
   * Get account lockout status
   */
  async getAccountLockoutStatus(userId: string): Promise<AccountLockoutStatus> {
    try {
      // Try to get from cache first
      if (this.redis) {
        const cached = await this.redis.get(this.getLockoutStatusKey(userId))
        if (cached) {
          const status = JSON.parse(cached) as AccountLockoutStatus
          // Parse dates
          if (status.lockoutStartedAt) status.lockoutStartedAt = new Date(status.lockoutStartedAt)
          if (status.lockoutEndsAt) status.lockoutEndsAt = new Date(status.lockoutEndsAt)
          if (status.lastFailedAttemptAt) status.lastFailedAttemptAt = new Date(status.lastFailedAttemptAt)
          if (status.lastSuccessfulLoginAt) status.lastSuccessfulLoginAt = new Date(status.lastSuccessfulLoginAt)
          return status
        }
      }

      // Default status for new user
      return {
        userId,
        isLocked: false,
        failedAttempts: 0,
        totalLockouts: 0
      }
    } catch (error) {
      console.error('Error getting lockout status:', error)
      return {
        userId,
        isLocked: false,
        failedAttempts: 0,
        totalLockouts: 0
      }
    }
  }

  /**
   * Reset failed attempts on successful login
   */
  async resetFailedAttempts(userId: string, tenantId?: string): Promise<void> {
    const policy = await this.getActivePolicy(tenantId)

    if (policy.resetAfterSuccessfulLogin) {
      const currentStatus = await this.getAccountLockoutStatus(userId)

      const updatedStatus: AccountLockoutStatus = {
        ...currentStatus,
        failedAttempts: 0,
        isLocked: false,
        lockoutStartedAt: undefined,
        lockoutEndsAt: undefined,
        lockoutReason: undefined,
        lastSuccessfulLoginAt: new Date()
      }

      await this.storeLockoutStatus(userId, updatedStatus)

      // Log reset event
      await this.logLockoutEvent({
        userId,
        tenantId,
        eventType: LockoutEventType.ATTEMPTS_RESET,
        triggeredBy: LockoutTrigger.SUCCESSFUL_LOGIN,
        previousFailedAttempts: currentStatus.failedAttempts,
        details: {
          ip: '127.0.0.1', // Default IP for successful login reset
          userAgent: 'System'
        }
      })
    }
  }

  /**
   * Manually unlock account (admin action)
   */
  async unlockAccount(userId: string, reason: UnlockReason, adminUserId?: string): Promise<void> {
    try {
      const currentStatus = await this.getAccountLockoutStatus(userId)

      if (!currentStatus.isLocked) {
        return // Already unlocked
      }

      const updatedStatus: AccountLockoutStatus = {
        ...currentStatus,
        isLocked: false,
        lockoutStartedAt: undefined,
        lockoutEndsAt: undefined,
        lockoutReason: undefined
      }

      await this.storeLockoutStatus(userId, updatedStatus)

      // Log unlock event
      await this.logLockoutEvent({
        userId,
        eventType: LockoutEventType.ACCOUNT_UNLOCKED,
        triggeredBy: reason === UnlockReason.TIME_EXPIRED ? LockoutTrigger.AUTOMATIC_UNLOCK : LockoutTrigger.ADMIN_ACTION,
        details: {
          reason,
          adminUserId
        }
      })
    } catch (error) {
      console.error('Error unlocking account:', error)
      throw new Error('Failed to unlock account')
    }
  }

  /**
   * Bulk unlock accounts
   */
  async bulkUnlockAccounts(request: BulkUnlockRequest): Promise<{ success: number; failed: number }> {
    let success = 0
    let failed = 0

    for (const userId of request.userIds) {
      try {
        await this.unlockAccount(userId, UnlockReason.ADMIN_UNLOCK, request.adminUserId)
        success++
      } catch (error) {
        console.error(`Failed to unlock account ${userId}:`, error)
        failed++
      }
    }

    return { success, failed }
  }

  /**
   * Get lockout statistics
   */
  async getLockoutStats(tenantId?: string): Promise<LockoutStatsResponse> {
    try {
      // This would typically query from database
      // For now, implementing a basic version

      return {
        totalLockedAccounts: 0,
        totalFailedAttempts: 0,
        recentLockouts: [],
        topFailedIPs: [],
        lockoutsByHour: [],
        averageLockoutDuration: 0
      }
    } catch (error) {
      console.error('Error getting lockout stats:', error)
      throw new Error('Failed to get lockout statistics')
    }
  }

  /**
   * Clean up expired lockouts and old failed attempts
   */
  async cleanupExpiredData(): Promise<{ cleanedLockouts: number; cleanedAttempts: number }> {
    try {
      // Auto-unlock expired lockouts
      // Clean up old failed attempt records
      // This would typically involve database queries

      return {
        cleanedLockouts: 0,
        cleanedAttempts: 0
      }
    } catch (error) {
      console.error('Error cleaning up expired data:', error)
      return {
        cleanedLockouts: 0,
        cleanedAttempts: 0
      }
    }
  }

  // Private helper methods

  private calculateLockoutDuration(previousLockouts: number, policy: AccountLockoutPolicy): number {
    if (!policy.enableProgressiveLockout) {
      return policy.lockoutDurationMinutes
    }

    if (policy.progressiveLockoutSteps && previousLockouts < policy.progressiveLockoutSteps.length) {
      return policy.progressiveLockoutSteps[previousLockouts]
    }

    // Use increment factor for lockouts beyond defined steps
    const baseDuration = policy.lockoutDurationMinutes
    const incrementFactor = policy.lockoutIncrementFactor || 2
    const calculatedDuration = baseDuration * Math.pow(incrementFactor, previousLockouts)

    // Cap at maximum duration
    const maxDuration = policy.maxLockoutDurationMinutes || 1440 // 24 hours default
    return Math.min(calculatedDuration, maxDuration)
  }

  private isExemptFromLockout(
    userId: string | null,
    ip: string,
    tenantId: string | undefined,
    policy: AccountLockoutPolicy
  ): boolean {
    // Check IP exemptions
    if (policy.exemptIPs && policy.exemptIPs.includes(ip)) {
      return true
    }

    // Check tenant whitelist
    if (tenantId && policy.whitelistTenants && policy.whitelistTenants.includes(tenantId)) {
      return true
    }

    // Role exemptions would require user lookup
    // For now, return false (no exemption)
    return false
  }

  private async storeLockoutStatus(userId: string, status: AccountLockoutStatus): Promise<void> {
    if (this.redis) {
      const ttl = status.lockoutEndsAt
        ? Math.max(0, Math.floor((status.lockoutEndsAt.getTime() - Date.now()) / 1000)) + 3600 // Add 1 hour buffer
        : 86400 // 24 hours default

      await this.redis.setex(
        this.getLockoutStatusKey(userId),
        ttl,
        JSON.stringify(status)
      )
    }
  }

  private async storeFailedAttempt(attempt: FailedLoginAttempt): Promise<void> {
    // Store in audit log for security tracking
    try {
      await this.prisma.auditLog.create({
        data: {
          action: 'FAILED_LOGIN_ATTEMPT',
          severity: attempt.lockoutTriggered ? 'HIGH' : 'MEDIUM',
          userId: attempt.userId || null, // Ensure null for non-existent users
          tenantId: attempt.tenantId || null,
          ip: attempt.ip,
          userAgent: attempt.userAgent,
          details: JSON.stringify({
            email: attempt.email,
            lockoutTriggered: attempt.lockoutTriggered,
            errorCode: attempt.errorCode
          }),
          success: false,
          timestamp: attempt.attemptedAt
        }
      })
    } catch (error) {
      console.error('Error storing failed attempt:', error)
    }
  }

  private async logLockoutEvent(event: Partial<LockoutEvent>): Promise<void> {
    try {
      // Ensure required fields are present
      if (!event.userId) {
        console.error('Cannot log lockout event: userId is required')
        return
      }

      await this.prisma.auditLog.create({
        data: {
          action: event.eventType || 'LOCKOUT_EVENT',
          severity: event.eventType === LockoutEventType.ACCOUNT_LOCKED ? 'HIGH' : 'MEDIUM',
          userId: event.userId,
          tenantId: event.tenantId || null,
          ip: event.details?.ip || '127.0.0.1',
          userAgent: event.details?.userAgent || 'System',
          details: JSON.stringify({
            eventType: event.eventType,
            triggeredBy: event.triggeredBy,
            lockoutDurationMinutes: event.lockoutDurationMinutes,
            previousFailedAttempts: event.previousFailedAttempts,
            details: event.details
          }),
          success: true,
          timestamp: new Date()
        }
      })
    } catch (error) {
      console.error('Error logging lockout event:', error)
    }
  }

  private getLockoutStatusKey(userId: string): string {
    return `${this.cachePrefix}status:${userId}`
  }

  private mapPrismaToPolicy(prismaPolicy: any): AccountLockoutPolicy {
    return {
      id: prismaPolicy.id,
      tenantId: prismaPolicy.tenantId,
      name: prismaPolicy.name,
      description: prismaPolicy.description,
      isActive: prismaPolicy.isActive,
      createdAt: prismaPolicy.createdAt,
      updatedAt: prismaPolicy.updatedAt,

      maxFailedAttempts: prismaPolicy.maxFailedAttempts,
      lockoutDurationMinutes: prismaPolicy.lockoutDurationMinutes,
      lockoutIncrementFactor: prismaPolicy.lockoutIncrementFactor,
      maxLockoutDurationMinutes: prismaPolicy.maxLockoutDurationMinutes,

      resetFailedAttemptsAfterMinutes: prismaPolicy.resetFailedAttemptsAfterMinutes,
      resetAfterSuccessfulLogin: prismaPolicy.resetAfterSuccessfulLogin,

      enableProgressiveLockout: prismaPolicy.enableProgressiveLockout,
      progressiveLockoutSteps: prismaPolicy.progressiveLockoutSteps,

      exemptRoles: prismaPolicy.exemptRoles,
      exemptIPs: prismaPolicy.exemptIPs,
      whitelistTenants: prismaPolicy.whitelistTenants
    }
  }
}

// Export singleton instance
let accountLockoutServiceInstance: AccountLockoutService

export const getAccountLockoutService = (prisma: PrismaClient, redis?: Redis): AccountLockoutService => {
  if (!accountLockoutServiceInstance) {
    accountLockoutServiceInstance = new AccountLockoutService(prisma, redis)
  }
  return accountLockoutServiceInstance
}

export { AccountLockoutService }