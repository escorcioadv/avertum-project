export enum AuditAction {
  // Authentication actions
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  REGISTER_SUCCESS = 'REGISTER_SUCCESS',
  REGISTER_FAILED = 'REGISTER_FAILED',

  // Password actions
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  PASSWORD_RESET_REQUESTED = 'PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET_COMPLETED = 'PASSWORD_RESET_COMPLETED',
  PASSWORD_RESET_FAILED = 'PASSWORD_RESET_FAILED',

  // Token actions
  TOKEN_REFRESHED = 'TOKEN_REFRESHED',
  TOKEN_BLACKLISTED = 'TOKEN_BLACKLISTED',
  TOKEN_REFRESH_FAILED = 'TOKEN_REFRESH_FAILED',

  // Email verification
  EMAIL_VERIFICATION_SENT = 'EMAIL_VERIFICATION_SENT',
  EMAIL_VERIFIED = 'EMAIL_VERIFIED',
  EMAIL_VERIFICATION_FAILED = 'EMAIL_VERIFICATION_FAILED',

  // Security events
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  ACCOUNT_UNLOCKED = 'ACCOUNT_UNLOCKED',
  SUSPICIOUS_ACTIVITY = 'SUSPICIOUS_ACTIVITY',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',

  // Profile actions
  PROFILE_UPDATED = 'PROFILE_UPDATED',
  PROFILE_UPDATE_FAILED = 'PROFILE_UPDATE_FAILED',

  // Device tracking
  NEW_DEVICE_LOGIN = 'NEW_DEVICE_LOGIN',
  DEVICE_REGISTERED = 'DEVICE_REGISTERED',
  DEVICE_REMOVED = 'DEVICE_REMOVED',
}

export enum AuditSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export interface AuditLogEntry {
  id: string
  action: AuditAction
  severity: AuditSeverity
  userId?: string
  tenantId?: string

  // Request information
  ip: string
  userAgent: string

  // Additional context
  resource?: string
  resourceId?: string
  details?: Record<string, any>

  // Result information
  success: boolean
  errorMessage?: string
  errorCode?: string

  // Timestamp
  timestamp: Date

  // Geolocation (if available)
  country?: string
  city?: string

  // Device fingerprint
  deviceFingerprint?: string
}

export interface CreateAuditLogRequest {
  action: AuditAction
  severity?: AuditSeverity
  userId?: string
  tenantId?: string
  ip: string
  userAgent: string
  resource?: string
  resourceId?: string
  details?: Record<string, any>
  success: boolean
  errorMessage?: string
  errorCode?: string
  country?: string
  city?: string
  deviceFingerprint?: string
}

export interface AuditLogFilters {
  userId?: string
  tenantId?: string
  action?: AuditAction
  severity?: AuditSeverity
  startDate?: Date
  endDate?: Date
  ip?: string
  success?: boolean
  page?: number
  limit?: number
}

export interface AuditLogStats {
  totalLogs: number
  successRate: number
  failureRate: number
  topActions: Array<{ action: AuditAction; count: number }>
  topUsers: Array<{ userId: string; count: number }>
  criticalEvents: number
  highSeverityEvents: number
}