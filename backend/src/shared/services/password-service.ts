// Serviço de Gerenciamento de Senhas

import crypto from 'node:crypto'
import bcrypt from 'bcrypt'
import type { PasswordConfig } from '@/shared/types/auth'
import { DEFAULT_PASSWORD_REQUIREMENTS, validatePassword } from '@/shared/utils/validation'

export class PasswordService {
  private readonly saltRounds: number
  private readonly config: PasswordConfig

  constructor(config: Partial<PasswordConfig> = {}) {
    this.config = {
      saltRounds: config.saltRounds || 12,
      minLength: config.minLength || DEFAULT_PASSWORD_REQUIREMENTS.minLength,
      requireUppercase: config.requireUppercase ?? DEFAULT_PASSWORD_REQUIREMENTS.requireUppercase,
      requireLowercase: config.requireLowercase ?? DEFAULT_PASSWORD_REQUIREMENTS.requireLowercase,
      requireNumbers: config.requireNumbers ?? DEFAULT_PASSWORD_REQUIREMENTS.requireNumbers,
      requireSpecialChars:
        config.requireSpecialChars ?? DEFAULT_PASSWORD_REQUIREMENTS.requireSpecialChars,
    }
    this.saltRounds = this.config.saltRounds
  }

  // ================================
  // PASSWORD HASHING
  // ================================

  /**
   * Hash a password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    try {
      // Validate password strength
      const validation = validatePassword(password, {
        minLength: this.config.minLength,
        requireUppercase: this.config.requireUppercase,
        requireLowercase: this.config.requireLowercase,
        requireNumbers: this.config.requireNumbers,
        requireSpecialChars: this.config.requireSpecialChars,
      })

      if (!validation.isValid) {
        throw new Error(`Password validation failed: ${validation.errors.join(', ')}`)
      }

      return await bcrypt.hash(password, this.saltRounds)
    } catch (error) {
      throw new Error(
        `Failed to hash password: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  /**
   * Verify a password against its hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hash)
    } catch (error) {
      // Log error but don't expose details for security
      console.error('Password verification error:', error)
      return false
    }
  }

  /**
   * Check if a hash needs to be updated (different salt rounds)
   */
  needsRehash(hash: string): boolean {
    try {
      const rounds = bcrypt.getRounds(hash)
      return rounds !== this.saltRounds
    } catch (_error) {
      // If we can't determine rounds, assume it needs rehashing
      return true
    }
  }

  // ================================
  // PASSWORD GENERATION
  // ================================

  /**
   * Generate a secure random password
   */
  generateSecurePassword(length: number = 16): string {
    const charset = {
      lowercase: 'abcdefghijklmnopqrstuvwxyz',
      uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      numbers: '0123456789',
      special: '!@#$%^&*()_+-=[]{}|;:,.<>?',
    }

    let password = ''
    let availableChars = ''

    // Ensure at least one character from each required category
    if (this.config.requireLowercase) {
      password += this.getRandomChar(charset.lowercase)
      availableChars += charset.lowercase
    }

    if (this.config.requireUppercase) {
      password += this.getRandomChar(charset.uppercase)
      availableChars += charset.uppercase
    }

    if (this.config.requireNumbers) {
      password += this.getRandomChar(charset.numbers)
      availableChars += charset.numbers
    }

    if (this.config.requireSpecialChars) {
      password += this.getRandomChar(charset.special)
      availableChars += charset.special
    }

    // If no requirements, use all character sets
    if (!availableChars) {
      availableChars = charset.lowercase + charset.uppercase + charset.numbers + charset.special
    }

    // Fill the rest randomly
    const remainingLength = length - password.length
    for (let i = 0; i < remainingLength; i++) {
      password += this.getRandomChar(availableChars)
    }

    // Shuffle the password to avoid predictable patterns
    return this.shuffleString(password)
  }

  /**
   * Generate a temporary password for password reset
   */
  generateTemporaryPassword(): string {
    return this.generateSecurePassword(12)
  }

  // ================================
  // PASSWORD RESET TOKENS
  // ================================

  /**
   * Generate a secure password reset token
   */
  generateResetToken(): string {
    return crypto.randomBytes(32).toString('hex')
  }

  /**
   * Generate a secure email verification token
   */
  generateVerificationToken(): string {
    return crypto.randomBytes(24).toString('hex')
  }

  /**
   * Hash a token for secure storage
   */
  async hashToken(token: string): Promise<string> {
    return crypto.createHash('sha256').update(token).digest('hex')
  }

  /**
   * Verify a token against its hash
   */
  async verifyToken(token: string, hash: string): Promise<boolean> {
    const tokenHash = await this.hashToken(token)
    return crypto.timingSafeEqual(Buffer.from(tokenHash), Buffer.from(hash))
  }

  // ================================
  // UTILITIES
  // ================================

  /**
   * Get a random character from a string
   */
  private getRandomChar(chars: string): string {
    const randomIndex = crypto.randomInt(0, chars.length)
    return chars[randomIndex]
  }

  /**
   * Shuffle a string randomly
   */
  private shuffleString(str: string): string {
    const array = str.split('')
    for (let i = array.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1)
      ;[array[i], array[j]] = [array[j], array[i]]
    }
    return array.join('')
  }

  /**
   * Check password strength and return score (0-4)
   */
  checkPasswordStrength(password: string): {
    score: number
    feedback: string[]
    isStrong: boolean
  } {
    const feedback: string[] = []
    let score = 0

    // Length check
    if (password.length >= 8) score++
    else feedback.push('Use pelo menos 8 caracteres')

    if (password.length >= 12) score++
    else if (password.length >= 8) feedback.push('Use 12+ caracteres para maior segurança')

    // Character variety checks
    if (/[a-z]/.test(password)) score++
    else feedback.push('Inclua letras minúsculas')

    if (/[A-Z]/.test(password)) score++
    else feedback.push('Inclua letras maiúsculas')

    if (/\d/.test(password)) score++
    else feedback.push('Inclua números')

    if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]/.test(password)) score++
    else feedback.push('Inclua caracteres especiais')

    // Common patterns check
    const commonPatterns = [
      /123/,
      /abc/i,
      /qwerty/i,
      /password/i,
      /admin/i,
      /(.)\1{2,}/, // Repeated characters
    ]

    if (commonPatterns.some((pattern) => pattern.test(password))) {
      score = Math.max(0, score - 1)
      feedback.push('Evite padrões comuns e sequências')
    }

    // Adjust score based on length (max 4)
    score = Math.min(4, score)

    return {
      score,
      feedback,
      isStrong: score >= 3,
    }
  }

  /**
   * Validate password change request
   */
  async validatePasswordChange(
    currentPassword: string,
    newPassword: string,
    currentHash: string
  ): Promise<{ isValid: boolean; errors: string[] }> {
    const errors: string[] = []

    // Verify current password
    const isCurrentValid = await this.verifyPassword(currentPassword, currentHash)
    if (!isCurrentValid) {
      errors.push('Senha atual incorreta')
    }

    // Validate new password
    const newPasswordValidation = validatePassword(newPassword, {
      minLength: this.config.minLength,
      requireUppercase: this.config.requireUppercase,
      requireLowercase: this.config.requireLowercase,
      requireNumbers: this.config.requireNumbers,
      requireSpecialChars: this.config.requireSpecialChars,
    })

    errors.push(...newPasswordValidation.errors)

    // Check if new password is different from current
    const isSamePassword = await this.verifyPassword(newPassword, currentHash)
    if (isSamePassword) {
      errors.push('A nova senha deve ser diferente da senha atual')
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }
}

// Export singleton instance
export const passwordService = new PasswordService({
  saltRounds: parseInt(process.env.PASSWORD_SALT_ROUNDS || '12', 10),
  minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8', 10),
  requireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE !== 'false',
  requireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE !== 'false',
  requireNumbers: process.env.PASSWORD_REQUIRE_NUMBERS !== 'false',
  requireSpecialChars: process.env.PASSWORD_REQUIRE_SPECIAL !== 'false',
})
