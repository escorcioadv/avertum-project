// Password Policy Types

export interface PasswordPolicy {
  id: string
  tenantId?: string // null for global policy
  name: string
  description?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date

  // Password requirements
  minLength: number
  maxLength?: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumbers: boolean
  requireSpecialChars: boolean
  specialCharsPattern?: string // Custom special chars pattern

  // Advanced requirements
  preventCommonPasswords: boolean
  preventPasswordReuse: number // Number of previous passwords to check
  preventUserInfoInPassword: boolean // Prevent name, email parts
  preventSequentialChars: boolean // Prevent "123", "abc"
  preventRepeatingChars: boolean // Prevent "aaa", "111"

  // Expiration policy
  passwordExpiryDays?: number
  warnBeforeExpiryDays?: number
  enforceExpiryForAdmins: boolean

  // Account lockout (related to password attempts)
  maxFailedAttempts: number
  lockoutDurationMinutes: number
  lockoutResetAfterSuccessfulLogin: boolean
}

export interface PasswordValidationResult {
  isValid: boolean
  score: number // 0-100 strength score
  errors: PasswordValidationError[]
  warnings: string[]
  suggestions: string[]
}

export interface PasswordValidationError {
  code: PasswordErrorCode
  message: string
  requirement?: string
}

export interface PasswordStrengthResult {
  score: number // 0-100
  level: PasswordStrengthLevel
  feedback: PasswordStrengthFeedback
}

export interface PasswordStrengthFeedback {
  warning?: string
  suggestions: string[]
}

export interface PasswordHistoryEntry {
  id: string
  userId: string
  passwordHash: string
  createdAt: Date
}

export interface CreatePasswordPolicyRequest {
  name: string
  description?: string
  tenantId?: string

  // Basic requirements
  minLength?: number
  maxLength?: number
  requireUppercase?: boolean
  requireLowercase?: boolean
  requireNumbers?: boolean
  requireSpecialChars?: boolean
  specialCharsPattern?: string

  // Advanced requirements
  preventCommonPasswords?: boolean
  preventPasswordReuse?: number
  preventUserInfoInPassword?: boolean
  preventSequentialChars?: boolean
  preventRepeatingChars?: boolean

  // Expiration
  passwordExpiryDays?: number
  warnBeforeExpiryDays?: number
  enforceExpiryForAdmins?: boolean

  // Lockout
  maxFailedAttempts?: number
  lockoutDurationMinutes?: number
  lockoutResetAfterSuccessfulLogin?: boolean
}

export interface UpdatePasswordPolicyRequest {
  name?: string
  description?: string
  isActive?: boolean

  // Basic requirements
  minLength?: number
  maxLength?: number
  requireUppercase?: boolean
  requireLowercase?: boolean
  requireNumbers?: boolean
  requireSpecialChars?: boolean
  specialCharsPattern?: string

  // Advanced requirements
  preventCommonPasswords?: boolean
  preventPasswordReuse?: number
  preventUserInfoInPassword?: boolean
  preventSequentialChars?: boolean
  preventRepeatingChars?: boolean

  // Expiration
  passwordExpiryDays?: number
  warnBeforeExpiryDays?: number
  enforceExpiryForAdmins?: boolean

  // Lockout
  maxFailedAttempts?: number
  lockoutDurationMinutes?: number
  lockoutResetAfterSuccessfulLogin?: boolean
}

export interface PasswordPolicyListResponse {
  policies: PasswordPolicy[]
  total: number
  page: number
  limit: number
}

export interface UserPasswordInfo {
  userId: string
  lastPasswordChange: Date
  passwordExpiresAt?: Date
  mustChangePassword: boolean
  failedAttempts: number
  lockedUntil?: Date
  passwordHistory: PasswordHistoryEntry[]
}

export interface PasswordChangeRequest {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface ForcePasswordChangeRequest {
  userId: string
  reason: string
  requireChangeOnNextLogin: boolean
}

export interface PasswordExpiryNotification {
  userId: string
  tenantId: string
  daysUntilExpiry: number
  passwordExpiresAt: Date
  notificationSent: boolean
  sentAt?: Date
}

// Enums
export enum PasswordErrorCode {
  TOO_SHORT = 'TOO_SHORT',
  TOO_LONG = 'TOO_LONG',
  MISSING_UPPERCASE = 'MISSING_UPPERCASE',
  MISSING_LOWERCASE = 'MISSING_LOWERCASE',
  MISSING_NUMBERS = 'MISSING_NUMBERS',
  MISSING_SPECIAL_CHARS = 'MISSING_SPECIAL_CHARS',
  INVALID_SPECIAL_CHARS = 'INVALID_SPECIAL_CHARS',
  COMMON_PASSWORD = 'COMMON_PASSWORD',
  PASSWORD_REUSED = 'PASSWORD_REUSED',
  CONTAINS_USER_INFO = 'CONTAINS_USER_INFO',
  SEQUENTIAL_CHARS = 'SEQUENTIAL_CHARS',
  REPEATING_CHARS = 'REPEATING_CHARS',
  PASSWORD_EXPIRED = 'PASSWORD_EXPIRED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED'
}

export enum PasswordStrengthLevel {
  VERY_WEAK = 'VERY_WEAK',
  WEAK = 'WEAK',
  FAIR = 'FAIR',
  GOOD = 'GOOD',
  STRONG = 'STRONG'
}

export enum PasswordChangeReason {
  USER_REQUEST = 'USER_REQUEST',
  ADMIN_FORCED = 'ADMIN_FORCED',
  PASSWORD_EXPIRED = 'PASSWORD_EXPIRED',
  SECURITY_INCIDENT = 'SECURITY_INCIDENT',
  POLICY_CHANGE = 'POLICY_CHANGE'
}

// Default policies
export const DEFAULT_PASSWORD_POLICY: Omit<PasswordPolicy, 'id' | 'createdAt' | 'updatedAt'> = {
  tenantId: undefined,
  name: 'Default Policy',
  description: 'Default password policy for all users',
  isActive: true,

  // Basic requirements
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  specialCharsPattern: '[@$!%*?&]',

  // Advanced requirements
  preventCommonPasswords: true,
  preventPasswordReuse: 5,
  preventUserInfoInPassword: true,
  preventSequentialChars: true,
  preventRepeatingChars: true,

  // Expiration policy (disabled by default)
  passwordExpiryDays: undefined,
  warnBeforeExpiryDays: 7,
  enforceExpiryForAdmins: false,

  // Account lockout
  maxFailedAttempts: 5,
  lockoutDurationMinutes: 30,
  lockoutResetAfterSuccessfulLogin: true
}

export const STRICT_PASSWORD_POLICY: Omit<PasswordPolicy, 'id' | 'createdAt' | 'updatedAt'> = {
  tenantId: undefined,
  name: 'Strict Policy',
  description: 'Strict password policy for high-security environments',
  isActive: true,

  // Basic requirements
  minLength: 12,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  specialCharsPattern: '[@$!%*?&#+\\-_=]',

  // Advanced requirements
  preventCommonPasswords: true,
  preventPasswordReuse: 10,
  preventUserInfoInPassword: true,
  preventSequentialChars: true,
  preventRepeatingChars: true,

  // Expiration policy
  passwordExpiryDays: 90,
  warnBeforeExpiryDays: 14,
  enforceExpiryForAdmins: true,

  // Account lockout
  maxFailedAttempts: 3,
  lockoutDurationMinutes: 60,
  lockoutResetAfterSuccessfulLogin: false
}