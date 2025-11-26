// Serviço de Autenticação

import { createHash, randomInt } from 'crypto'
import { PrismaClient } from '@/generated/prisma'
import { jwtService } from '@/shared/services/jwt-service'
import { passwordService } from '@/shared/services/password-service'
import { getPasswordPolicyService } from '@/shared/services/password-policy-service'
import { getAccountLockoutService } from '@/shared/services/account-lockout-service'
import { SLAService } from '../sla/sla-service'
import {
  type AuthError,
  AuthErrorCode,
  type AuthUser,
  type ChangePasswordRequest,
  type ChangePasswordResponse,
  type ForgotPasswordRequest,
  type ForgotPasswordResponse,
  type ForgotPasswordOTPRequest,
  type ForgotPasswordOTPResponse,
  type ResetPasswordOTPRequest,
  type ValidateOTPResponse,
  type LoginRequest,
  type LoginResponse,
  type RefreshTokenRequest,
  type RefreshTokenResponse,
  type RegisterRequest,
  type RegisterResponse,
  type ResetPasswordRequest,
  type ResetPasswordResponse,
} from '@/shared/types/auth'
import { validateLogin, validateRegistration } from '@/shared/utils/validation'

export class AuthService {
  private jwtService = jwtService
  private passwordService = passwordService
  private passwordPolicyService: ReturnType<typeof getPasswordPolicyService>
  private accountLockoutService: ReturnType<typeof getAccountLockoutService>

  constructor(private readonly prisma: PrismaClient) {
    this.passwordPolicyService = getPasswordPolicyService(prisma)
    this.accountLockoutService = getAccountLockoutService(prisma)
  }

  // ================================
  // USER REGISTRATION
  // ================================

  async register(data: RegisterRequest): Promise<RegisterResponse> {
    // Validate input data
    const validation = validateRegistration(data)
    if (!validation.isValid) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        validation.errors.join(', '),
        400
      )
    }

    // Check if user already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase().trim() },
    })

    if (existingUser) {
      throw this.createAuthError(
        AuthErrorCode.USER_ALREADY_EXISTS,
        'User with this email already exists',
        409
      )
    }

    // Verify tenant exists and is active
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: data.tenantId },
    })

    if (!tenant) {
      throw this.createAuthError(AuthErrorCode.INVALID_CREDENTIALS, 'Invalid organization', 400)
    }

    // SECURITY FIX: Check both tenant.status AND tenant.subscriptionStatus
    // to prevent unpaid trial users from accessing the system
    if (tenant.status !== 'ACTIVE') {
      throw this.createAuthError(AuthErrorCode.TENANT_INACTIVE, 'Organization is not active', 403)
    }

    if (tenant.subscriptionStatus !== 'ACTIVE') {
      throw this.createAuthError(
        AuthErrorCode.TENANT_INACTIVE,
        'Assinatura inativa. Por favor, realize o pagamento para acessar o sistema.',
        403
      )
    }

    // Check plan limits for users
    const userCount = await this.prisma.user.count({
      where: { tenantId: data.tenantId },
    })

    const planLimits = tenant.planLimits as unknown
    if (planLimits?.users && userCount >= planLimits.users) {
      throw this.createAuthError(
        AuthErrorCode.INSUFFICIENT_PERMISSIONS,
        'User limit reached for this plan',
        402
      )
    }

    try {
      // Validate password against policy
      const passwordValidation = await this.passwordPolicyService.validatePassword(
        data.password,
        { email: data.email, name: data.name },
        data.tenantId
      )

      if (!passwordValidation.isValid) {
        throw this.createAuthError(
          AuthErrorCode.INVALID_CREDENTIALS,
          `Password policy violation: ${passwordValidation.errors.map(e => e.message).join(', ')}`,
          400
        )
      }

      // Hash password using policy service
      const hashedPassword = await this.passwordPolicyService.hashPassword(data.password)

      // Create user
      const user = await this.prisma.user.create({
        data: {
          email: data.email.toLowerCase().trim(),
          password: hashedPassword,
          name: data.name.trim(),
          phone: data.phone?.trim(),
          role: data.role || 'EQUIPE',
          tenantId: data.tenantId,
          status: 'ACTIVE',
        },
        include: {
          tenant: {
            select: {
              name: true,
            },
          },
        },
      })

      // Store password in history for reuse prevention
      await this.passwordPolicyService.storePasswordHistory(user.id, hashedPassword)

      // TODO: Send welcome email
      // await this.sendWelcomeEmail(user);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
          lastLoginAt: user.lastLoginAt,
        },
        message: 'User registered successfully',
      }
    } catch (error) {
      console.error('🔥 Registration error:', error)
      console.error('🔥 Error type:', typeof error)
      console.error('🔥 Error message:', error?.message)
      console.error('🔥 Error stack:', error?.stack)
      throw this.createAuthError(AuthErrorCode.INVALID_CREDENTIALS, 'Failed to register user', 500)
    }
  }

  // ================================
  // CLINIC REGISTRATION (TENANT + ADMIN USER)
  // ================================

  async registerClinic(data: any): Promise<any> {
    console.log('🔥 Starting registerClinic with data:', data)
    console.log('🔥 Prisma client status:', !!this.prisma)

    try {
      // Check if user already exists
      console.log('🔥 Checking if user exists...')
      const existingUser = await this.prisma.user.findUnique({
        where: { email: data.email.toLowerCase().trim() },
      })
      console.log('🔥 User check completed:', !!existingUser)

      if (existingUser) {
        throw this.createAuthError(
          AuthErrorCode.USER_ALREADY_EXISTS,
          'User with this email already exists',
          409
        )
      }

      // Check if clinic name already exists
      console.log('🔥 Checking if clinic exists...')
      const existingTenant = await this.prisma.tenant.findFirst({
        where: { name: { equals: data.clinicName.trim(), mode: 'insensitive' } },
      })
      console.log('🔥 Clinic check completed:', !!existingTenant)

      if (existingTenant) {
        throw this.createAuthError(
          AuthErrorCode.TENANT_INACTIVE,
          'Clinic with this name already exists',
          409
        )
      }

      console.log('🔥 Starting transaction...')
      return await this.prisma.$transaction(async (prisma) => {
        // Create tenant (clinic)
        const tenant = await prisma.tenant.create({
          data: {
            name: data.clinicName.trim(),
            cnpj: data.clinicCnpj?.trim(),
            email: data.email.toLowerCase().trim(),
            phone: data.clinicPhone?.trim(),
            address: data.clinicAddress || {},
            plan: 'basic',
            status: 'ACTIVE',
            planLimits: {
              users: 3,
              complaints: 100,
              documents: 50,
              npsSurveys: 10,
              storageMB: 500,
              apiCallsMonth: 1000,
            },
          },
        })

        // Validate password against policy
        const passwordValidation = await this.passwordPolicyService.validatePassword(
          data.password,
          { email: data.email, name: data.name }
        )

        if (!passwordValidation.isValid) {
          throw this.createAuthError(
            AuthErrorCode.INVALID_CREDENTIALS,
            `Password policy violation: ${passwordValidation.errors.map(e => e.message).join(', ')}`,
            400
          )
        }

        // Hash password using policy service
        const hashedPassword = await this.passwordPolicyService.hashPassword(data.password)

        // Create admin user
        const user = await prisma.user.create({
          data: {
            email: data.email.toLowerCase().trim(),
            password: hashedPassword,
            name: data.name.trim(),
            phone: data.phone?.trim(),
            role: 'ADMIN',
            tenantId: tenant.id,
            status: 'ACTIVE',
          },
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                plan: true,
                status: true,
              },
            },
          },
        })

        // Store password in history for reuse prevention
        await this.passwordPolicyService.storePasswordHistory(user.id, hashedPassword)

        // Criar SLA settings com regras padrão para nova clínica
        try {
          // Create mock app for SLAService (only needs log methods)
          const mockApp = {
            log: {
              info: (...args: any[]) => console.log('[SLA Info]', ...args),
              warn: (...args: any[]) => console.warn('[SLA Warn]', ...args),
              error: (...args: any[]) => console.error('[SLA Error]', ...args),
            }
          } as any

          const slaService = new SLAService(prisma, mockApp)
          await slaService.createSLASettings({
            tenantId: tenant.id,
            escalationEnabled: false,
            notifyOnViolation: true,
            notifyBeforeViolation: false,
            notificationEmails: [data.email],
          })

          console.log('[AuthService] SLA settings created for new tenant:', { tenantId: tenant.id })
        } catch (slaError) {
          console.error('[AuthService] Failed to create SLA settings for new tenant:', {
            tenantId: tenant.id,
            error: slaError
          })
          // Não falhar o registro se SLA não for criado - pode ser configurado depois
        }

        // Generate JWT tokens
        const tokenPair = jwtService.generateTokenPair({
          userId: user.id,
          tenantId: user.tenantId,
          role: user.role,
        })

        // Store refresh token hash only (not the token itself for security)
        const crypto = await import('crypto')
        const tokenHash = crypto.createHash('sha256').update(tokenPair.refreshToken).digest('hex')

        await prisma.refreshToken.create({
          data: {
            tokenHash: tokenHash,
            userId: user.id,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          },
        })

        return {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            tenantId: user.tenantId,
            role: user.role,
            emailVerified: false,
            createdAt: user.createdAt.toISOString(),
            updatedAt: user.updatedAt.toISOString(),
          },
          tenant: {
            id: user.tenant.id,
            name: user.tenant.name,
            domain: '',
            plan: user.tenant.plan,
            isActive: user.tenant.status === 'ACTIVE',
            createdAt: tenant.createdAt.toISOString(),
            updatedAt: tenant.updatedAt.toISOString(),
          },
          token: tokenPair.accessToken,
          refreshToken: tokenPair.refreshToken,
        }
      })
    } catch (error) {
      console.error('Clinic registration error:', error)
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Failed to register clinic',
        500
      )
    }
  }

  // ================================
  // USER LOGIN
  // ================================

  async login(data: LoginRequest): Promise<LoginResponse> {
    // Validate input data
    const validation = validateLogin(data)
    if (!validation.isValid) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        validation.errors.join(', '),
        400
      )
    }

    // Find user by email first to check lockout status
    const user = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase().trim() },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    })

    // Check account lockout status if user exists
    if (user) {
      const isLocked = await this.accountLockoutService.isAccountLocked(user.id)
      if (isLocked) {
        const lockoutStatus = await this.accountLockoutService.getAccountLockoutStatus(user.id)
        const remainingTime = lockoutStatus.lockoutEndsAt
          ? Math.ceil((lockoutStatus.lockoutEndsAt.getTime() - Date.now()) / (1000 * 60))
          : 0

        throw this.createAuthError(
          AuthErrorCode.USER_INACTIVE,
          `Account is locked due to multiple failed login attempts. Try again in ${remainingTime} minutes.`,
          423 // HTTP 423 Locked
        )
      }
    }

    if (!user) {
      // Record failed attempt for non-existent user (for security monitoring)
      const userAgent = 'unknown' // This would come from the request context
      const ip = 'unknown' // This would come from the request context

      await this.accountLockoutService.recordFailedAttempt(
        null, // No user ID for non-existent user
        data.email,
        ip,
        userAgent,
        undefined,
        'USER_NOT_FOUND'
      )

      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Invalid email or password',
        401
      )
    }

    // Verify password using policy service
    const isPasswordValid = await this.passwordPolicyService.verifyPassword(data.password, user.password)
    if (!isPasswordValid) {
      // Record failed login attempt
      const userAgent = 'unknown' // This would come from the request context
      const ip = 'unknown' // This would come from the request context

      const lockoutResult = await this.accountLockoutService.recordFailedAttempt(
        user.id,
        user.email,
        ip,
        userAgent,
        user.tenantId ?? undefined,  // Use nullish coalescing para SUPER_ADMIN
        'INVALID_PASSWORD'
      )

      if (lockoutResult.shouldLock && lockoutResult.lockoutStatus) {
        const remainingTime = lockoutResult.lockoutStatus.lockoutEndsAt
          ? Math.ceil((lockoutResult.lockoutStatus.lockoutEndsAt.getTime() - Date.now()) / (1000 * 60))
          : 0

        throw this.createAuthError(
          AuthErrorCode.USER_INACTIVE,
          `Account locked due to multiple failed login attempts. Try again in ${remainingTime} minutes.`,
          423 // HTTP 423 Locked
        )
      }

      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Invalid email or password',
        401
      )
    }

    // Check if manual access bypass is active (MUST be checked BEFORE any status validation)
    // This applies to all users except SUPER_ADMIN
    if (user.role !== 'SUPER_ADMIN') {
      // Fetch tenant access control settings
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: user.tenantId! },
        select: {
          status: true,
          subscriptionStatus: true,
          manualAccessGranted: true,
          billingEnabled: true
        }
      })

      // Check if any bypass is active
      const hasBypass = tenant?.manualAccessGranted === true || tenant?.billingEnabled === false

      if (hasBypass) {
        // Log which bypass is active
        if (tenant?.manualAccessGranted === true) {
          console.info('[auth-service] Manual access granted by SUPER_ADMIN - bypassing all status and payment checks', {
            tenantId: user.tenantId,
            userId: user.id,
            email: data.email,
            userStatus: user.status,
            tenantStatus: tenant.status,
            subscriptionStatus: tenant.subscriptionStatus
          })
        } else if (tenant?.billingEnabled === false) {
          console.info('[auth-service] Billing disabled for tenant - bypassing all payment checks', {
            tenantId: user.tenantId,
            userId: user.id,
            email: data.email
          })
        }

        // Skip ALL status checks - proceed directly to token generation
        // (Continue execution after this block)
      } else {
        // No bypass active - run normal validation flow

        // Check user status
        if (user.status === 'INACTIVE') {
          // Try to fetch latest PENDING payment for this tenant (to redirect to payment page)
          let paymentId: string | undefined
          try {
            if (user.tenantId) {
              const latestPayment = await this.prisma.payment.findFirst({
                where: {
                  tenantId: user.tenantId,
                  status: 'PENDING'
                },
                orderBy: { createdAt: 'desc' },
                select: { id: true }
              })
              paymentId = latestPayment?.id
            }
          } catch (error) {
            // Ignore error if payment fetch fails (non-critical)
            console.error('[AuthService] Failed to fetch pending payment:', error)
          }

          throw this.createAuthError(
            AuthErrorCode.USER_INACTIVE,
            'Usuário aguardando ativação. Por favor, complete o pagamento para ativar sua conta. Se já pagou, aguarde alguns minutos para confirmação.',
            403,
            paymentId ? { paymentId } : undefined
          )
        }

        // Check tenant status
        if (user.tenant?.status !== 'ACTIVE') {
          let paymentId: string | undefined
          try {
            if (user.tenantId) {
              const latestPayment = await this.prisma.payment.findFirst({
                where: {
                  tenantId: user.tenantId,
                  status: 'PENDING'
                },
                orderBy: { createdAt: 'desc' },
                select: { id: true }
              })
              paymentId = latestPayment?.id
            }
          } catch (error) {
            console.error('[AuthService] Failed to fetch pending payment:', error)
          }

          throw this.createAuthError(
            AuthErrorCode.TENANT_INACTIVE,
            `Organization is ${user.tenant?.status?.toLowerCase() || 'inactive'}. Por favor, complete o pagamento para ativar. Se já pagou, aguarde alguns minutos.`,
            403,
            paymentId ? { paymentId } : undefined
          )
        }

        // Check subscription status
        if (tenant?.subscriptionStatus !== 'ACTIVE') {
          let paymentId: string | undefined
          try {
            if (user.tenantId) {
              const latestPayment = await this.prisma.payment.findFirst({
                where: {
                  tenantId: user.tenantId,
                  status: 'PENDING'
                },
                orderBy: { createdAt: 'desc' },
                select: { id: true }
              })
              paymentId = latestPayment?.id
            }
          } catch (error) {
            console.error('[AuthService] Failed to fetch pending payment:', error)
          }

          throw this.createAuthError(
            AuthErrorCode.TENANT_INACTIVE,
            `Assinatura ${tenant?.subscriptionStatus?.toLowerCase() || 'inativa'}. Por favor, complete o pagamento para acessar o sistema. Se já pagou, aguarde alguns minutos para confirmação.`,
            403,
            paymentId ? { paymentId } : undefined
          )
        }
      }
    }

    try {
      // Generate token pair (tenantId pode ser null para SUPER_ADMIN)
      const tokens = jwtService.generateTokenPair({
        userId: user.id,
        email: user.email,
        tenantId: user.tenantId,  // Pode ser null para SUPER_ADMIN
        role: user.role,
      })

      // Store refresh token in database
      await this.storeRefreshToken(user.id, tokens.refreshToken)

      // Update last login
      await this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })

      // Reset failed login attempts on successful login
      await this.accountLockoutService.resetFailedAttempts(user.id, user.tenantId ?? undefined)

      const authUser: AuthUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        tenantId: user.tenantId,
        lastLoginAt: new Date(),
      }

      return {
        user: authUser,
        tenant: user.tenant ? {
          id: user.tenant.id,
          name: user.tenant.name,
          status: user.tenant.status,
        } : null,
        tokens,
      }
    } catch (error) {
      console.error('Login error:', error)
      throw this.createAuthError(AuthErrorCode.INVALID_CREDENTIALS, 'Login failed', 500)
    }
  }

  // ================================
  // TOKEN REFRESH
  // ================================

  async refreshToken(data: RefreshTokenRequest): Promise<RefreshTokenResponse> {
    try {
      // Verify refresh token
      const payload = jwtService.verifyRefreshToken(data.refreshToken)

      // Check if refresh token exists in database
      const crypto = await import('crypto')
      const tokenHash = crypto.createHash('sha256').update(data.refreshToken).digest('hex')

      const storedToken = await this.prisma.refreshToken.findFirst({
        where: {
          userId: payload.userId,
          tokenHash: tokenHash,
          expiresAt: {
            gt: new Date(),
          },
          isRevoked: false,
        },
      })

      if (!storedToken) {
        throw this.createAuthError(
          AuthErrorCode.INVALID_REFRESH_TOKEN,
          'Invalid or expired refresh token',
          401
        )
      }

      // Get user data
      const user = await this.prisma.user.findUnique({
        where: { id: payload.userId },
        include: {
          tenant: {
            select: {
              status: true,
            },
          },
        },
      })

      if (!user || user.status === 'INACTIVE' || user.tenant.status !== 'ACTIVE') {
        throw this.createAuthError(
          AuthErrorCode.USER_INACTIVE,
          'User or organization is inactive',
          403
        )
      }

      // Revoke old refresh token
      await this.revokeRefreshToken(data.refreshToken)

      // Generate new token pair
      const tokens = jwtService.generateTokenPair({
        userId: user.id,
        email: user.email,
        tenantId: user.tenantId,
        role: user.role,
      })

      // Store new refresh token
      await this.storeRefreshToken(user.id, tokens.refreshToken)

      return { tokens }
    } catch (error) {
      if (error instanceof Error && 'code' in error) {
        throw error // Re-throw AuthError
      }

      throw this.createAuthError(AuthErrorCode.INVALID_REFRESH_TOKEN, 'Token refresh failed', 401)
    }
  }

  // ================================
  // LOGOUT
  // ================================

  async logout(accessToken: string, refreshToken?: string): Promise<void> {
    try {
      // Verify access token to get user info
      const _payload = jwtService.verifyAccessToken(accessToken)

      // Revoke refresh token if provided
      if (refreshToken) {
        await this.revokeRefreshToken(refreshToken)
      }

      // Revoke all refresh tokens for user (optional - for logout from all devices)
      // await this.revokeAllUserTokens(payload.userId);

      // Add access token to blacklist (if implementing token blacklisting)
      // await this.blacklistToken(accessToken);
    } catch (error) {
      // Even if token verification fails, we should complete logout gracefully
      console.warn('Logout warning:', error)
    }
  }

  // ================================
  // PASSWORD RESET
  // ================================

  async forgotPassword(data: ForgotPasswordRequest): Promise<ForgotPasswordResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase().trim() },
      include: {
        tenant: {
          select: {
            name: true,
            status: true,
          },
        },
      },
    })

    // Always return success message for security (don't reveal if email exists)
    const successMessage = 'If this email exists, you will receive password reset instructions'

    if (!user || user.tenant.status !== 'ACTIVE') {
      return { message: successMessage }
    }

    try {
      // Generate reset token
      const resetToken = passwordService.generateResetToken()
      const tokenHash = await passwordService.hashToken(resetToken)
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

      // Store reset token in database - delete old tokens and create new one
      await this.prisma.passwordResetToken.deleteMany({
        where: {
          userId: user.id,
        },
      })

      await this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: tokenHash,
          expiresAt: expiresAt,
          isUsed: false,
        },
      })

      // TODO: Send reset email
      // await this.sendPasswordResetEmail(user, resetToken);

      return { message: successMessage }
    } catch (error) {
      console.error('Forgot password error:', error)
      return { message: successMessage }
    }
  }

  async resetPassword(data: ResetPasswordRequest): Promise<ResetPasswordResponse> {
    // Find reset token
    const tokenHash = await passwordService.hashToken(data.token)

    const resetRecord = await this.prisma.passwordResetToken.findFirst({
      where: {
        tokenHash: tokenHash,
        expiresAt: {
          gt: new Date(),
        },
        isUsed: false,
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    if (!resetRecord) {
      throw this.createAuthError(
        AuthErrorCode.RESET_TOKEN_INVALID,
        'Invalid or expired reset token',
        400
      )
    }


    try {
      // Get user for validation context
      const user = await this.prisma.user.findUnique({
        where: { id: resetRecord.userId },
        select: { email: true, name: true, tenantId: true }
      })

      if (!user) {
        throw this.createAuthError(AuthErrorCode.USER_NOT_FOUND, 'User not found', 404)
      }

      // Validate new password against policy
      const passwordValidation = await this.passwordPolicyService.validatePassword(
        data.newPassword,
        { email: user.email, name: user.name },
        user.tenantId ?? undefined,  // Use nullish coalescing para SUPER_ADMIN
        resetRecord.userId
      )

      if (!passwordValidation.isValid) {
        throw this.createAuthError(
          AuthErrorCode.INVALID_CREDENTIALS,
          `Password policy violation: ${passwordValidation.errors.map(e => e.message).join(', ')}`,
          400
        )
      }

      // Hash new password using policy service
      const hashedPassword = await this.passwordPolicyService.hashPassword(data.newPassword)

      // Update user password
      await this.prisma.user.update({
        where: { id: resetRecord.userId },
        data: { password: hashedPassword },
      })

      // Store password in history for reuse prevention
      await this.passwordPolicyService.storePasswordHistory(resetRecord.userId, hashedPassword)

      // Mark token as used
      await this.prisma.passwordResetToken.update({
        where: {
          id: resetRecord.id,
        },
        data: {
          isUsed: true,
        },
      })

      // Revoke all refresh tokens for security
      await this.revokeAllUserTokens(resetRecord.userId)

      return { message: 'Password reset successfully' }
    } catch (error) {
      console.error('Reset password error:', error)
      throw this.createAuthError(AuthErrorCode.INVALID_CREDENTIALS, 'Failed to reset password', 500)
    }
  }

  // ================================
  // PASSWORD RESET WITH OTP
  // ================================

  /**
   * Gera e envia código OTP para recuperação de senha
   */
  async forgotPasswordOTP(data: ForgotPasswordOTPRequest): Promise<ForgotPasswordOTPResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: data.email.toLowerCase().trim() },
      include: {
        tenant: {
          select: { name: true, status: true }
        }
      }
    })

    // Sempre retorna sucesso por segurança
    if (!user) {
      console.info(`Password reset attempted for non-existent email: ${data.email}`)
      return { message: 'Se este email existir, você receberá um código de recuperação' }
    }

    // Verifica se usuário está ativo
    if (user.status !== 'ACTIVE') {
      console.warn(`Password reset attempted for inactive user: ${user.id}`)
      return { message: 'Se este email existir, você receberá um código de recuperação' }
    }

    // Verifica se tenant está ativo (exceto SUPER_ADMIN)
    if (user.role !== 'SUPER_ADMIN' && user.tenant?.status !== 'ACTIVE') {
      console.warn(`Password reset attempted for inactive tenant: ${user.tenantId}`)
      return { message: 'Se este email existir, você receberá um código de recuperação' }
    }

    try {
      // Invalida códigos anteriores
      await this.prisma.passwordResetOTP.updateMany({
        where: {
          userId: user.id,
          isUsed: false,
          expiresAt: { gt: new Date() }
        },
        data: { isUsed: true }
      })

      // Gera código de 6 dígitos
      const code = this.generateOTPCode()
      const codeHash = createHash('sha256').update(code).digest('hex')

      // Salva no banco
      await this.prisma.passwordResetOTP.create({
        data: {
          userId: user.id,
          code: code, // Guardar temporariamente para log/debug
          codeHash: codeHash,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutos
          ipAddress: data.ipAddress,
          userAgent: data.userAgent
        }
      })

      // TODO: Envia email com código OTP
      // await this.emailService.sendPasswordResetOTP({
      //   to: user.email,
      //   userName: user.name,
      //   code: code,
      //   expiryMinutes: 10
      // })

      // TODO: Log de auditoria
      // await this.auditService.log({
      //   action: 'PASSWORD_RESET_REQUESTED',
      //   userId: user.id,
      //   tenantId: user.tenantId,
      //   metadata: { email: user.email }
      // })

      console.info(`OTP code generated for user ${user.id}: ${code}`) // TODO: Remove in production

      return {
        message: 'Código de recuperação enviado para seu email',
        email: this.maskEmail(user.email)
      }
    } catch (error) {
      console.error('Forgot password OTP error:', error)
      return { message: 'Se este email existir, você receberá um código de recuperação' }
    }
  }

  /**
   * Reseta senha usando código OTP
   */
  async resetPasswordOTP(data: ResetPasswordOTPRequest): Promise<ResetPasswordResponse> {
    // Valida formato do código
    if (!/^\d{6}$/.test(data.code)) {
      throw this.createAuthError(AuthErrorCode.INVALID_CODE, 'Código inválido', 400)
    }

    // Valida se as senhas coincidem
    if (data.password !== data.confirmPassword) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Senhas não coincidem',
        400
      )
    }

    const codeHash = createHash('sha256').update(data.code).digest('hex')

    // Busca código válido
    const otpRecord = await this.prisma.passwordResetOTP.findFirst({
      where: {
        codeHash: codeHash,
        isUsed: false,
        expiresAt: { gt: new Date() },
        attempts: { lt: 3 }
      },
      include: { user: true }
    })

    if (!otpRecord) {
      // Incrementa tentativas se encontrar código usado ou expirado
      await this.prisma.passwordResetOTP.updateMany({
        where: { codeHash: codeHash },
        data: { attempts: { increment: 1 } }
      })

      throw this.createAuthError(AuthErrorCode.INVALID_CODE, 'Código inválido ou expirado', 400)
    }

    try {
      // Valida nova senha usando policy service
      const passwordValidation = await this.passwordPolicyService.validatePassword(
        data.password,
        { email: otpRecord.user.email, name: otpRecord.user.name },
        otpRecord.user.tenantId ?? undefined,  // Use nullish coalescing para SUPER_ADMIN
        otpRecord.userId
      )

      if (!passwordValidation.isValid) {
        await this.prisma.passwordResetOTP.update({
          where: { id: otpRecord.id },
          data: { attempts: { increment: 1 } }
        })
        throw this.createAuthError(
          AuthErrorCode.WEAK_PASSWORD,
          `Password policy violation: ${passwordValidation.errors.map(e => e.message).join(', ')}`,
          400
        )
      }

      // Hash da nova senha
      const hashedPassword = await this.passwordPolicyService.hashPassword(data.password)

      // Atualiza senha e marca código como usado em transação
      await this.prisma.$transaction(async (tx) => {
        // Atualiza senha
        await tx.user.update({
          where: { id: otpRecord.userId },
          data: {
            password: hashedPassword,
            passwordChangedAt: new Date()
          }
        })

        // Marca código como usado
        await tx.passwordResetOTP.update({
          where: { id: otpRecord.id },
          data: {
            isUsed: true,
            usedAt: new Date()
          }
        })

        // Revoga todos os refresh tokens para forçar re-login
        await tx.refreshToken.updateMany({
          where: { userId: otpRecord.userId },
          data: { isRevoked: true }
        })
      })

      // Store password in history for reuse prevention
      await this.passwordPolicyService.storePasswordHistory(otpRecord.userId, hashedPassword)

      // TODO: Log de auditoria
      // await this.auditService.log({
      //   action: 'PASSWORD_RESET_COMPLETED',
      //   userId: otpRecord.userId,
      //   metadata: { method: 'OTP' }
      // })

      console.info(`Password reset completed for user ${otpRecord.userId} using OTP`)

      return { message: 'Senha redefinida com sucesso' }
    } catch (error) {
      console.error('Reset password OTP error:', error)

      // Se é um erro de auth que já criamos, re-lança
      if (error instanceof Error && 'code' in error) {
        throw error
      }

      throw this.createAuthError(AuthErrorCode.INVALID_CREDENTIALS, 'Falha ao redefinir senha', 500)
    }
  }

  /**
   * Valida código OTP sem usá-lo
   */
  async validateOTP(code: string): Promise<ValidateOTPResponse> {
    if (!/^\d{6}$/.test(code)) {
      return { valid: false }
    }

    const codeHash = createHash('sha256').update(code).digest('hex')

    const otpRecord = await this.prisma.passwordResetOTP.findFirst({
      where: {
        codeHash: codeHash,
        isUsed: false,
        expiresAt: { gt: new Date() },
        attempts: { lt: 3 }
      }
    })

    if (!otpRecord) {
      return { valid: false }
    }

    const remainingTime = Math.floor((otpRecord.expiresAt.getTime() - Date.now()) / 1000)
    return { valid: true, remainingTime }
  }

  // ================================
  // PASSWORD CHANGE
  // ================================

  async changePassword(
    userId: string,
    data: ChangePasswordRequest
  ): Promise<ChangePasswordResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      throw this.createAuthError(AuthErrorCode.USER_NOT_FOUND, 'User not found', 404)
    }

    // Verify current password
    const isCurrentPasswordValid = await this.passwordPolicyService.verifyPassword(
      data.currentPassword,
      user.password
    )

    if (!isCurrentPasswordValid) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Current password is incorrect',
        400
      )
    }

    // Validate new password against policy
    const passwordValidation = await this.passwordPolicyService.validatePassword(
      data.newPassword,
      { email: user.email, name: user.name },
      user.tenantId ?? undefined,  // Use nullish coalescing para SUPER_ADMIN
      userId
    )

    if (!passwordValidation.isValid) {
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        `Password policy violation: ${passwordValidation.errors.map(e => e.message).join(', ')}`,
        400
      )
    }

    try {
      // Hash new password using policy service
      const hashedPassword = await this.passwordPolicyService.hashPassword(data.newPassword)

      // Update password
      await this.prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      })

      // Store password in history for reuse prevention
      await this.passwordPolicyService.storePasswordHistory(userId, hashedPassword)

      // Revoke all refresh tokens to force re-login on all devices
      await this.revokeAllUserTokens(userId)

      return { message: 'Password changed successfully' }
    } catch (error) {
      console.error('Change password error:', error)
      throw this.createAuthError(
        AuthErrorCode.INVALID_CREDENTIALS,
        'Failed to change password',
        500
      )
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const crypto = await import('crypto')
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

    await this.prisma.refreshToken.create({
      data: {
        userId: userId,
        tokenHash: tokenHash,
        expiresAt: expiresAt,
      },
    })
  }

  private async revokeRefreshToken(refreshToken: string): Promise<void> {
    const crypto = await import('crypto')
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: tokenHash,
      },
      data: {
        isRevoked: true,
      },
    })
  }

  private async revokeAllUserTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: {
        userId: userId,
      },
      data: {
        isRevoked: true,
      },
    })
  }

  /**
   * Gera código OTP de 6 dígitos
   */
  private generateOTPCode(): string {
    return randomInt(100000, 999999).toString()
  }

  /**
   * Mascara email para privacidade
   */
  private maskEmail(email: string): string {
    const [local, domain] = email.split('@')
    if (local.length <= 2) {
      return `${local[0]}*@${domain}`
    }
    return `${local.substring(0, 2)}**@${domain}`
  }

  private createAuthError(code: AuthErrorCode, message: string, statusCode: number, metadata?: Record<string, any>): AuthError {
    const error = new Error(message) as AuthError
    error.code = code
    error.statusCode = statusCode
    if (metadata) {
      error.metadata = metadata
    }
    return error
  }
}

// Export singleton instance
export const authService = new AuthService(new PrismaClient())
