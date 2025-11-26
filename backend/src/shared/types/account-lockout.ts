// Account Lockout Types

export interface AccountLockoutPolicy {
  id: string
  tenantId?: string // null for global policy
  name: string
  description?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date

  // Lockout configuration
  maxFailedAttempts: number
  lockoutDurationMinutes: number
  lockoutIncrementFactor?: number // Multiplier for progressive lockouts
  maxLockoutDurationMinutes?: number // Maximum lockout duration

  // Reset conditions
  resetFailedAttemptsAfterMinutes?: number // Reset counter after successful activity
  resetAfterSuccessfulLogin: boolean

  // Progressive lockout (optional)
  enableProgressiveLockout: boolean
  progressiveLockoutSteps?: number[] // [30, 60, 120, 240] minutes

  // Exceptions
  exemptRoles?: string[] // Roles exempt from lockout (e.g., SUPER_ADMIN)
  exemptIPs?: string[] // IP addresses exempt from lockout
  whitelistTenants?: string[] // Tenants exempt from lockout
}

export interface AccountLockoutStatus {
  userId: string
  isLocked: boolean
  failedAttempts: number
  lockoutStartedAt?: Date
  lockoutEndsAt?: Date
  lockoutReason?: string
  lastFailedAttemptAt?: Date
  lastFailedAttemptIP?: string
  totalLockouts: number
  lastSuccessfulLoginAt?: Date
}

export interface FailedLoginAttempt {
  id: string
  userId?: string // null for non-existent users
  email: string
  ip: string
  userAgent: string
  attemptedAt: Date
  lockoutTriggered: boolean
  errorCode?: string
  tenantId?: string
}

export interface LockoutEvent {
  id: string
  userId: string
  tenantId?: string
  eventType: LockoutEventType
  triggeredAt: Date
  triggeredBy: LockoutTrigger
  lockoutDurationMinutes?: number
  previousFailedAttempts: number
  details?: Record<string, any>
}

export interface CreateLockoutPolicyRequest {
  name: string
  description?: string
  tenantId?: string

  maxFailedAttempts?: number
  lockoutDurationMinutes?: number
  lockoutIncrementFactor?: number
  maxLockoutDurationMinutes?: number

  resetFailedAttemptsAfterMinutes?: number
  resetAfterSuccessfulLogin?: boolean

  enableProgressiveLockout?: boolean
  progressiveLockoutSteps?: number[]

  exemptRoles?: string[]
  exemptIPs?: string[]
  whitelistTenants?: string[]
}

export interface UpdateLockoutPolicyRequest {
  name?: string
  description?: string
  isActive?: boolean

  maxFailedAttempts?: number
  lockoutDurationMinutes?: number
  lockoutIncrementFactor?: number
  maxLockoutDurationMinutes?: number

  resetFailedAttemptsAfterMinutes?: number
  resetAfterSuccessfulLogin?: boolean

  enableProgressiveLockout?: boolean
  progressiveLockoutSteps?: number[]

  exemptRoles?: string[]
  exemptIPs?: string[]
  whitelistTenants?: string[]
}

export interface UnlockAccountRequest {
  userId: string
  reason: string
  adminUserId?: string
}

export interface LockoutStatsResponse {
  totalLockedAccounts: number
  totalFailedAttempts: number
  recentLockouts: LockoutEvent[]
  topFailedIPs: Array<{ ip: string; attempts: number }>
  lockoutsByHour: Array<{ hour: number; count: number }>
  averageLockoutDuration: number
}

export interface BulkUnlockRequest {
  userIds: string[]
  reason: string
  adminUserId: string
}

export interface LockoutNotification {
  userId: string
  tenantId?: string
  email: string
  lockoutStartedAt: Date
  lockoutEndsAt: Date
  failedAttempts: number
  lastAttemptIP: string
  notificationSent: boolean
  sentAt?: Date
}

// Enums
export enum LockoutEventType {
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  ACCOUNT_UNLOCKED = 'ACCOUNT_UNLOCKED',
  LOCKOUT_EXTENDED = 'LOCKOUT_EXTENDED',
  ATTEMPTS_RESET = 'ATTEMPTS_RESET',
  FAILED_ATTEMPT = 'FAILED_ATTEMPT'
}

export enum LockoutTrigger {
  FAILED_ATTEMPTS = 'FAILED_ATTEMPTS',
  ADMIN_ACTION = 'ADMIN_ACTION',
  SECURITY_INCIDENT = 'SECURITY_INCIDENT',
  POLICY_CHANGE = 'POLICY_CHANGE',
  AUTOMATIC_UNLOCK = 'AUTOMATIC_UNLOCK',
  SUCCESSFUL_LOGIN = 'SUCCESSFUL_LOGIN'
}

export enum UnlockReason {
  ADMIN_UNLOCK = 'ADMIN_UNLOCK',
  TIME_EXPIRED = 'TIME_EXPIRED',
  POLICY_CHANGE = 'POLICY_CHANGE',
  SECURITY_CLEARANCE = 'SECURITY_CLEARANCE',
  USER_VERIFICATION = 'USER_VERIFICATION'
}

// Default policies
export const DEFAULT_LOCKOUT_POLICY: Omit<AccountLockoutPolicy, 'id' | 'createdAt' | 'updatedAt'> = {
  tenantId: undefined,
  name: 'Default Lockout Policy',
  description: 'Standard account lockout policy',
  isActive: true,

  maxFailedAttempts: 5,
  lockoutDurationMinutes: 30,
  lockoutIncrementFactor: 2,
  maxLockoutDurationMinutes: 1440, // 24 hours

  resetFailedAttemptsAfterMinutes: 60,
  resetAfterSuccessfulLogin: true,

  enableProgressiveLockout: false,
  progressiveLockoutSteps: [30, 60, 120, 240],

  exemptRoles: ['SUPER_ADMIN'],
  exemptIPs: [],
  whitelistTenants: []
}

export const STRICT_LOCKOUT_POLICY: Omit<AccountLockoutPolicy, 'id' | 'createdAt' | 'updatedAt'> = {
  tenantId: undefined,
  name: 'Strict Lockout Policy',
  description: 'High-security account lockout policy',
  isActive: true,

  maxFailedAttempts: 3,
  lockoutDurationMinutes: 60,
  lockoutIncrementFactor: 3,
  maxLockoutDurationMinutes: 2880, // 48 hours

  resetFailedAttemptsAfterMinutes: 120,
  resetAfterSuccessfulLogin: false, // Don't reset on successful login for stricter security

  enableProgressiveLockout: true,
  progressiveLockoutSteps: [60, 180, 360, 720, 1440], // Progressive: 1h, 3h, 6h, 12h, 24h

  exemptRoles: [], // No exemptions for strict policy
  exemptIPs: [],
  whitelistTenants: []
}

// Rate limiting integration
export interface RateLimitConfig {
  windowMs: number
  maxAttempts: number
  skipSuccessfulRequests: boolean
  skipFailedRequests: boolean
  keyGenerator?: (ip: string, userId?: string) => string
}