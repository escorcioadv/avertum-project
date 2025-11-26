// Serviço de Gerenciamento de JWT

import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import {
  type AuthError,
  AuthErrorCode,
  type JWTConfig,
  type JWTPayload,
  type RefreshTokenPayload,
  type TokenPair,
} from '@/shared/types/auth'

export class JWTService {
  private readonly config: JWTConfig

  constructor(config?: Partial<JWTConfig>) {
    this.config = {
      accessTokenSecret:
        config?.accessTokenSecret || process.env.JWT_ACCESS_SECRET || 'your-access-secret-key',
      refreshTokenSecret:
        config?.refreshTokenSecret || process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key',
      accessTokenExpiresIn:
        config?.accessTokenExpiresIn || process.env.JWT_ACCESS_EXPIRES_IN || '7d', // Changed from 15m to 7d
      refreshTokenExpiresIn:
        config?.refreshTokenExpiresIn || process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    }
  }

  // ================================
  // ACCESS TOKEN METHODS
  // ================================

  /**
   * Generate an access token
   */
  generateAccessToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    try {
      const options: jwt.SignOptions = {
        expiresIn: this.config.accessTokenExpiresIn,
        algorithm: 'HS256',
        issuer: 'juridico-saas',
        audience: 'juridico-saas-users',
      }
      return jwt.sign(payload, this.config.accessTokenSecret, options)
    } catch (_error) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_TOKEN,
        'Failed to generate access token',
        500
      )
    }
  }

  /**
   * Verify and decode an access token
   */
  verifyAccessToken(token: string): JWTPayload {
    try {
      const decoded = jwt.verify(token, this.config.accessTokenSecret, {
        algorithms: ['HS256'],
        issuer: 'juridico-saas',
        audience: 'juridico-saas-users',
      }) as JWTPayload

      return decoded
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw this.createAuthError(AuthErrorCode.TOKEN_EXPIRED, 'Access token has expired', 401)
      }

      if (error instanceof jwt.JsonWebTokenError) {
        throw this.createAuthError(AuthErrorCode.INVALID_TOKEN, 'Invalid access token', 401)
      }

      throw this.createAuthError(AuthErrorCode.INVALID_TOKEN, 'Token verification failed', 401)
    }
  }

  /**
   * Decode token without verification (for debugging)
   */
  decodeAccessToken(token: string): JWTPayload | null {
    try {
      return jwt.decode(token) as JWTPayload
    } catch {
      return null
    }
  }

  // ================================
  // REFRESH TOKEN METHODS
  // ================================

  /**
   * Generate a refresh token
   */
  generateRefreshToken(payload: Omit<RefreshTokenPayload, 'iat' | 'exp'>): string {
    try {
      const options: jwt.SignOptions = {
        expiresIn: this.config.refreshTokenExpiresIn,
        algorithm: 'HS256',
        issuer: 'juridico-saas',
        audience: 'juridico-saas-refresh',
      }
      return jwt.sign(payload, this.config.refreshTokenSecret, options)
    } catch (_error) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_REFRESH_TOKEN,
        'Failed to generate refresh token',
        500
      )
    }
  }

  /**
   * Verify and decode a refresh token
   */
  verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
      const decoded = jwt.verify(token, this.config.refreshTokenSecret, {
        algorithms: ['HS256'],
        issuer: 'juridico-saas',
        audience: 'juridico-saas-refresh',
      }) as RefreshTokenPayload

      return decoded
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw this.createAuthError(AuthErrorCode.TOKEN_EXPIRED, 'Refresh token has expired', 401)
      }

      if (error instanceof jwt.JsonWebTokenError) {
        throw this.createAuthError(
          AuthErrorCode.INVALID_REFRESH_TOKEN,
          'Invalid refresh token',
          401
        )
      }

      throw this.createAuthError(
        AuthErrorCode.INVALID_REFRESH_TOKEN,
        'Refresh token verification failed',
        401
      )
    }
  }

  // ================================
  // TOKEN PAIR METHODS
  // ================================

  /**
   * Generate a complete token pair (access + refresh)
   */
  generateTokenPair(userPayload: Omit<JWTPayload, 'iat' | 'exp'>): TokenPair {
    const tokenId = crypto.randomUUID()

    const accessToken = this.generateAccessToken(userPayload)
    const refreshToken = this.generateRefreshToken({
      userId: userPayload.userId,
      tokenId,
    })

    // Extract expiration time from access token
    const decoded = this.decodeAccessToken(accessToken)
    const expiresIn = decoded?.exp ? decoded.exp - Math.floor(Date.now() / 1000) : 604800 // 7 days default (7 * 24 * 60 * 60)

    return {
      accessToken,
      refreshToken,
      expiresIn,
    }
  }

  /**
   * Refresh a token pair using a valid refresh token
   */
  refreshTokenPair(
    refreshToken: string,
    newUserPayload: Omit<JWTPayload, 'iat' | 'exp'>
  ): TokenPair {
    // Verify the refresh token first
    this.verifyRefreshToken(refreshToken)

    // Generate new token pair
    return this.generateTokenPair(newUserPayload)
  }

  // ================================
  // UTILITY METHODS
  // ================================

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader?: string): string | null {
    if (!authHeader) {
      return null
    }

    const parts = authHeader.split(' ')
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null
    }

    return parts[1] || null
  }

  /**
   * Check if token is expired without throwing
   */
  isTokenExpired(token: string): boolean {
    try {
      this.verifyAccessToken(token)
      return false
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        const authError = error as AuthError
        return authError.code === AuthErrorCode.TOKEN_EXPIRED
      }
      return true
    }
  }

  /**
   * Get token expiration date
   */
  getTokenExpiration(token: string): Date | null {
    const decoded = this.decodeAccessToken(token)
    if (!decoded?.exp) {
      return null
    }

    return new Date(decoded.exp * 1000)
  }

  /**
   * Get time until token expiration in seconds
   */
  getTimeUntilExpiration(token: string): number | null {
    const expiration = this.getTokenExpiration(token)
    if (!expiration) {
      return null
    }

    const now = new Date()
    const timeUntilExpiration = Math.floor((expiration.getTime() - now.getTime()) / 1000)

    return Math.max(0, timeUntilExpiration)
  }

  /**
   * Create a signed logout token (for blacklisting)
   */
  createLogoutToken(accessToken: string): string {
    const decoded = this.decodeAccessToken(accessToken)
    if (!decoded) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_TOKEN,
        'Cannot create logout token from invalid access token',
        400
      )
    }

    return crypto
      .createHmac('sha256', this.config.accessTokenSecret)
      .update(accessToken)
      .digest('hex')
  }

  /**
   * Verify logout token
   */
  verifyLogoutToken(accessToken: string, logoutToken: string): boolean {
    try {
      const expectedToken = this.createLogoutToken(accessToken)
      return crypto.timingSafeEqual(Buffer.from(expectedToken), Buffer.from(logoutToken))
    } catch {
      return false
    }
  }

  // ================================
  // ERROR HANDLING
  // ================================

  private createAuthError(code: AuthErrorCode, message: string, statusCode: number): AuthError {
    const error = new Error(message) as AuthError
    error.code = code
    error.statusCode = statusCode
    return error
  }

  // ================================
  // VALIDATION METHODS
  // ================================

  /**
   * Validate JWT configuration
   */
  validateConfig(): { isValid: boolean; errors: string[] } {
    const errors: string[] = []

    if (!this.config.accessTokenSecret || this.config.accessTokenSecret.length < 32) {
      errors.push('Access token secret must be at least 32 characters long')
    }

    if (!this.config.refreshTokenSecret || this.config.refreshTokenSecret.length < 32) {
      errors.push('Refresh token secret must be at least 32 characters long')
    }

    if (this.config.accessTokenSecret === this.config.refreshTokenSecret) {
      errors.push('Access and refresh token secrets must be different')
    }

    // Validate expiration formats
    try {
      const options: jwt.SignOptions = { expiresIn: this.config.accessTokenExpiresIn }
      jwt.sign({}, this.config.accessTokenSecret, options)
    } catch {
      errors.push('Invalid access token expiration format')
    }

    try {
      const options: jwt.SignOptions = { expiresIn: this.config.refreshTokenExpiresIn }
      jwt.sign({}, this.config.refreshTokenSecret, options)
    } catch {
      errors.push('Invalid refresh token expiration format')
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }
}

// Export singleton instance
export const jwtService = new JWTService()
