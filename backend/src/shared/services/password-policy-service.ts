import type { PrismaClient } from '@/generated/prisma'
import bcrypt from 'bcrypt'
import type {
  PasswordPolicy,
  PasswordValidationResult,
  PasswordValidationError,
  PasswordStrengthResult,
  PasswordHistoryEntry,
  UserPasswordInfo,
  PasswordExpiryNotification,
  CreatePasswordPolicyRequest,
  UpdatePasswordPolicyRequest,
  PasswordErrorCode,
  PasswordStrengthLevel,
  PasswordChangeReason
} from '../types/password'
import { DEFAULT_PASSWORD_POLICY, STRICT_PASSWORD_POLICY } from '../types/password'

// Common weak passwords list (subset for demonstration)
const COMMON_PASSWORDS = new Set([
  'password', '123456', '123456789', 'qwerty', 'abc123', 'password123',
  'admin', 'letmein', 'welcome', 'monkey', '1234567890', 'password1',
  'qwerty123', 'admin123', 'root', 'user', 'guest', 'test', 'demo',
  '12345678', 'abcdefgh', 'iloveyou', 'superman', 'batman', 'master'
])

class PasswordPolicyService {
  private prisma: PrismaClient
  private readonly saltRounds = 12

  constructor(prisma: PrismaClient) {
    this.prisma = prisma
  }

  /**
   * Get active password policy for tenant or global default
   */
  async getActivePolicy(tenantId?: string): Promise<PasswordPolicy> {
    try {
      // Try to get tenant-specific policy first
      if (tenantId) {
        const tenantPolicy = await this.prisma.passwordPolicy?.findFirst({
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
      const globalPolicy = await this.prisma.passwordPolicy?.findFirst({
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
        ...DEFAULT_PASSWORD_POLICY,
        id: 'default',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    } catch (error) {
      console.error('Error getting password policy:', error)
      return {
        ...DEFAULT_PASSWORD_POLICY,
        id: 'default',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    }
  }

  /**
   * Validate password against policy
   */
  async validatePassword(
    password: string,
    userInfo?: { email?: string; name?: string },
    tenantId?: string,
    userId?: string
  ): Promise<PasswordValidationResult> {
    const policy = await this.getActivePolicy(tenantId)
    const errors: PasswordValidationError[] = []
    const warnings: string[] = []
    const suggestions: string[] = []

    // Basic length validation
    if (password.length < policy.minLength) {
      errors.push({
        code: 'TOO_SHORT' as PasswordErrorCode,
        message: `Password must be at least ${policy.minLength} characters long`,
        requirement: `Minimum ${policy.minLength} characters`
      })
    }

    if (policy.maxLength && password.length > policy.maxLength) {
      errors.push({
        code: 'TOO_LONG' as PasswordErrorCode,
        message: `Password must not exceed ${policy.maxLength} characters`,
        requirement: `Maximum ${policy.maxLength} characters`
      })
    }

    // Character requirements
    if (policy.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push({
        code: 'MISSING_UPPERCASE' as PasswordErrorCode,
        message: 'Password must contain at least one uppercase letter',
        requirement: 'At least one uppercase letter (A-Z)'
      })
      suggestions.push('Add uppercase letters')
    }

    if (policy.requireLowercase && !/[a-z]/.test(password)) {
      errors.push({
        code: 'MISSING_LOWERCASE' as PasswordErrorCode,
        message: 'Password must contain at least one lowercase letter',
        requirement: 'At least one lowercase letter (a-z)'
      })
      suggestions.push('Add lowercase letters')
    }

    if (policy.requireNumbers && !/\d/.test(password)) {
      errors.push({
        code: 'MISSING_NUMBERS' as PasswordErrorCode,
        message: 'Password must contain at least one number',
        requirement: 'At least one number (0-9)'
      })
      suggestions.push('Add numbers')
    }

    if (policy.requireSpecialChars) {
      const pattern = policy.specialCharsPattern || '[@$!%*?&]'
      const regex = new RegExp(`[${pattern.replace(/[\[\]\\]/g, '\\$&')}]`)

      if (!regex.test(password)) {
        errors.push({
          code: 'MISSING_SPECIAL_CHARS' as PasswordErrorCode,
          message: 'Password must contain at least one special character',
          requirement: `At least one special character: ${pattern}`
        })
        suggestions.push(`Add special characters: ${pattern}`)
      }
    }

    // Common password check
    if (policy.preventCommonPasswords && COMMON_PASSWORDS.has(password.toLowerCase())) {
      errors.push({
        code: 'COMMON_PASSWORD' as PasswordErrorCode,
        message: 'This password is too common and easily guessed',
        requirement: 'Avoid common passwords'
      })
      suggestions.push('Use a more unique password')
    }

    // User info check
    if (policy.preventUserInfoInPassword && userInfo) {
      const lowerPassword = password.toLowerCase()

      if (userInfo.name && lowerPassword.includes(userInfo.name.toLowerCase())) {
        errors.push({
          code: 'CONTAINS_USER_INFO' as PasswordErrorCode,
          message: 'Password should not contain your name',
          requirement: 'No personal information'
        })
        suggestions.push('Remove personal information from password')
      }

      if (userInfo.email) {
        const emailLocal = userInfo.email.split('@')[0].toLowerCase()
        if (lowerPassword.includes(emailLocal)) {
          errors.push({
            code: 'CONTAINS_USER_INFO' as PasswordErrorCode,
            message: 'Password should not contain parts of your email',
            requirement: 'No personal information'
          })
          suggestions.push('Remove email parts from password')
        }
      }
    }

    // Sequential characters check
    if (policy.preventSequentialChars && this.hasSequentialChars(password)) {
      errors.push({
        code: 'SEQUENTIAL_CHARS' as PasswordErrorCode,
        message: 'Password should not contain sequential characters',
        requirement: 'No sequential characters (abc, 123)'
      })
      suggestions.push('Avoid sequential characters')
    }

    // Repeating characters check
    if (policy.preventRepeatingChars && this.hasRepeatingChars(password)) {
      errors.push({
        code: 'REPEATING_CHARS' as PasswordErrorCode,
        message: 'Password should not contain repeating characters',
        requirement: 'No repeating characters (aaa, 111)'
      })
      suggestions.push('Avoid repeating characters')
    }

    // Password reuse check
    if (policy.preventPasswordReuse && userId) {
      const isReused = await this.isPasswordReused(userId, password, policy.preventPasswordReuse)
      if (isReused) {
        errors.push({
          code: 'PASSWORD_REUSED' as PasswordErrorCode,
          message: `This password has been used in your last ${policy.preventPasswordReuse} passwords`,
          requirement: `No reuse of last ${policy.preventPasswordReuse} passwords`
        })
        suggestions.push('Use a completely new password')
      }
    }

    // Calculate strength score
    const strengthResult = this.calculatePasswordStrength(password)

    return {
      isValid: errors.length === 0,
      score: strengthResult.score,
      errors,
      warnings,
      suggestions: [...suggestions, ...strengthResult.feedback.suggestions]
    }
  }

  /**
   * Calculate password strength
   */
  calculatePasswordStrength(password: string): PasswordStrengthResult {
    let score = 0
    let level: PasswordStrengthLevel = 'VERY_WEAK'
    const feedback: { warning?: string; suggestions: string[] } = { suggestions: [] }

    // Length scoring
    if (password.length >= 8) score += 10
    if (password.length >= 12) score += 10
    if (password.length >= 16) score += 10

    // Character variety scoring
    if (/[a-z]/.test(password)) score += 10
    if (/[A-Z]/.test(password)) score += 10
    if (/\d/.test(password)) score += 10
    if (/[@$!%*?&]/.test(password)) score += 15
    if (/[^a-zA-Z0-9@$!%*?&]/.test(password)) score += 5 // Other special chars

    // Pattern scoring
    const uniqueChars = new Set(password).size
    if (uniqueChars >= password.length * 0.7) score += 10 // Good character diversity

    // Penalty for common patterns
    if (/(.)\1{2,}/.test(password)) score -= 10 // Repeating characters
    if (/012|123|234|345|456|567|678|789|890/.test(password)) score -= 10 // Sequential numbers
    if (/abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz/.test(password.toLowerCase())) score -= 10 // Sequential letters

    // Determine level
    if (score < 30) {
      level = 'VERY_WEAK'
      feedback.warning = 'This password is very weak'
      feedback.suggestions.push('Use a longer password with mixed characters')
    } else if (score < 50) {
      level = 'WEAK'
      feedback.warning = 'This password is weak'
      feedback.suggestions.push('Add more character variety')
    } else if (score < 70) {
      level = 'FAIR'
      feedback.suggestions.push('Consider adding special characters')
    } else if (score < 85) {
      level = 'GOOD'
    } else {
      level = 'STRONG'
    }

    return {
      score: Math.min(100, Math.max(0, score)),
      level,
      feedback
    }
  }

  /**
   * Hash password
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds)
  }

  /**
   * Verify password
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash)
  }

  /**
   * Store password in history
   */
  async storePasswordHistory(userId: string, passwordHash: string): Promise<void> {
    try {
      const policy = await this.getActivePolicy()

      if (policy.preventPasswordReuse > 0) {
        // Add new password to history
        await this.prisma.passwordHistory?.create({
          data: {
            userId,
            passwordHash,
            createdAt: new Date()
          }
        })

        // Clean up old password history beyond the limit
        const oldPasswords = await this.prisma.passwordHistory?.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          skip: policy.preventPasswordReuse
        })

        if (oldPasswords && oldPasswords.length > 0) {
          await this.prisma.passwordHistory?.deleteMany({
            where: {
              id: {
                in: oldPasswords.map(p => p.id)
              }
            }
          })
        }
      }
    } catch (error) {
      console.error('Error storing password history:', error)
    }
  }

  /**
   * Check if password has been reused
   */
  async isPasswordReused(userId: string, password: string, historyCount: number): Promise<boolean> {
    try {
      const passwordHistory = await this.prisma.passwordHistory?.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: historyCount
      })

      if (!passwordHistory) return false

      for (const historicalPassword of passwordHistory) {
        const isMatch = await this.verifyPassword(password, historicalPassword.passwordHash)
        if (isMatch) {
          return true
        }
      }

      return false
    } catch (error) {
      console.error('Error checking password reuse:', error)
      return false
    }
  }

  /**
   * Get users with expiring passwords
   */
  async getUsersWithExpiringPasswords(tenantId?: string): Promise<PasswordExpiryNotification[]> {
    const policy = await this.getActivePolicy(tenantId)

    if (!policy.passwordExpiryDays) {
      return []
    }

    const now = new Date()
    const warnBeforeDays = policy.warnBeforeExpiryDays || 7
    const expiryThreshold = new Date()
    expiryThreshold.setDate(now.getDate() + warnBeforeDays)

    try {
      // This would require a query to users with password expiry tracking
      // For now, return empty array as the implementation would depend on
      // adding password expiry tracking to the User model
      return []
    } catch (error) {
      console.error('Error getting users with expiring passwords:', error)
      return []
    }
  }

  /**
   * Force password change for user
   */
  async forcePasswordChange(userId: string, reason: PasswordChangeReason): Promise<void> {
    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          // This would require adding fields to User model:
          // mustChangePassword: true,
          // passwordChangeReason: reason,
          updatedAt: new Date()
        }
      })
    } catch (error) {
      console.error('Error forcing password change:', error)
      throw new Error('Failed to force password change')
    }
  }

  /**
   * Create password policy
   */
  async createPolicy(request: CreatePasswordPolicyRequest): Promise<PasswordPolicy> {
    try {
      const policyData = {
        ...DEFAULT_PASSWORD_POLICY,
        ...request,
        id: crypto.randomUUID(),
        createdAt: new Date(),
        updatedAt: new Date()
      }

      // In a real implementation, this would create in database
      // For now, return the created policy
      return policyData
    } catch (error) {
      console.error('Error creating password policy:', error)
      throw new Error('Failed to create password policy')
    }
  }

  /**
   * Update password policy
   */
  async updatePolicy(policyId: string, request: UpdatePasswordPolicyRequest): Promise<PasswordPolicy> {
    try {
      // In a real implementation, this would update in database
      // For now, return updated policy
      const existingPolicy = await this.getActivePolicy()

      return {
        ...existingPolicy,
        ...request,
        updatedAt: new Date()
      }
    } catch (error) {
      console.error('Error updating password policy:', error)
      throw new Error('Failed to update password policy')
    }
  }

  // Private helper methods

  private hasSequentialChars(password: string): boolean {
    const sequences = [
      'abcdefghijklmnopqrstuvwxyz',
      '0123456789',
      'qwertyuiop',
      'asdfghjkl',
      'zxcvbnm'
    ]

    const lowerPassword = password.toLowerCase()

    for (const sequence of sequences) {
      for (let i = 0; i <= sequence.length - 3; i++) {
        const subseq = sequence.substring(i, i + 3)
        if (lowerPassword.includes(subseq)) {
          return true
        }
      }
    }

    return false
  }

  private hasRepeatingChars(password: string): boolean {
    // Check for 3 or more repeating characters
    return /(.)\1{2,}/.test(password)
  }

  private mapPrismaToPolicy(prismaPolicy: any): PasswordPolicy {
    return {
      id: prismaPolicy.id,
      tenantId: prismaPolicy.tenantId,
      name: prismaPolicy.name,
      description: prismaPolicy.description,
      isActive: prismaPolicy.isActive,
      createdAt: prismaPolicy.createdAt,
      updatedAt: prismaPolicy.updatedAt,

      minLength: prismaPolicy.minLength,
      maxLength: prismaPolicy.maxLength,
      requireUppercase: prismaPolicy.requireUppercase,
      requireLowercase: prismaPolicy.requireLowercase,
      requireNumbers: prismaPolicy.requireNumbers,
      requireSpecialChars: prismaPolicy.requireSpecialChars,
      specialCharsPattern: prismaPolicy.specialCharsPattern,

      preventCommonPasswords: prismaPolicy.preventCommonPasswords,
      preventPasswordReuse: prismaPolicy.preventPasswordReuse,
      preventUserInfoInPassword: prismaPolicy.preventUserInfoInPassword,
      preventSequentialChars: prismaPolicy.preventSequentialChars,
      preventRepeatingChars: prismaPolicy.preventRepeatingChars,

      passwordExpiryDays: prismaPolicy.passwordExpiryDays,
      warnBeforeExpiryDays: prismaPolicy.warnBeforeExpiryDays,
      enforceExpiryForAdmins: prismaPolicy.enforceExpiryForAdmins,

      maxFailedAttempts: prismaPolicy.maxFailedAttempts,
      lockoutDurationMinutes: prismaPolicy.lockoutDurationMinutes,
      lockoutResetAfterSuccessfulLogin: prismaPolicy.lockoutResetAfterSuccessfulLogin
    }
  }
}

// Export singleton instance
let passwordPolicyServiceInstance: PasswordPolicyService

export const getPasswordPolicyService = (prisma: PrismaClient): PasswordPolicyService => {
  if (!passwordPolicyServiceInstance) {
    passwordPolicyServiceInstance = new PasswordPolicyService(prisma)
  }
  return passwordPolicyServiceInstance
}

export { PasswordPolicyService }