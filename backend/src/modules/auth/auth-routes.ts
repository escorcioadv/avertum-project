// Rotas de Autenticação

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { requireAuth } from '@/plugins/auth-plugin'
import type { AuthError } from '@/shared/types/auth'
import { authService } from './auth-service'
import { getAuditService } from '@/shared/services/audit-service'
import { getTokenBlacklistService } from '@/shared/services/token-blacklist-service'
import {
  loginSchema,
  registerSchema,
  registerClinicSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  verifyEmailSchema,
  updateProfileSchema,
  type LoginRequest,
  type RegisterRequest,
  type RegisterClinicRequest,
  type RefreshTokenRequest,
  type ForgotPasswordRequest,
  type ResetPasswordRequest,
  type ChangePasswordRequest,
  type VerifyEmailRequest,
  type UpdateProfileRequest,
} from './auth-validation'

// Zod validation helper for Fastify
function createZodValidator<T>(schema: any) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const validated = schema.parse(request.body)
      request.body = validated
    } catch (error: any) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request data',
          details: error.errors || [{ message: error.message }],
        },
      })
    }
  }
}

// Helper to extract request information for audit logging
function getRequestInfo(request: FastifyRequest) {
  return {
    ip: request.ip || 'unknown',
    userAgent: request.headers['user-agent'] || 'unknown',
  }
}

async function authRoutes(fastify: FastifyInstance) {
  // Initialize audit service
  const auditService = getAuditService(fastify.prisma)

  // Initialize blacklist service (if Redis is available)
  const blacklistService = fastify.redis ? getTokenBlacklistService(fastify.redis) : null

  // ================================
  // PUBLIC ROUTES
  // ================================

  // Clinic Registration (creates tenant + admin user)
  fastify.post<{ Body: RegisterClinicRequest }>(
    '/register-clinic',
    {
      preValidation: createZodValidator(registerClinicSchema),
    },
    async (request: FastifyRequest<{ Body: RegisterClinicRequest }>, reply: FastifyReply) => {
      try {
        const result = await authService.registerClinic(request.body)

        // Return user data WITH tokens in body (no cookies)
        return reply.status(201).send({
          user: result.user,
          tenant: result.tenant,
          token: result.token,
          refreshToken: result.refreshToken
        })
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Clinic registration error:', error)
        console.error('Full error details:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // User Registration
  fastify.post<{ Body: RegisterRequest }>(
    '/register',
    {
      preValidation: createZodValidator(registerSchema),
    },
    async (request: FastifyRequest<{ Body: RegisterRequest }>, reply: FastifyReply) => {
      try {
        const result = await authService.register(request.body)
        return reply.status(201).send(result)
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Registration error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // User Login
  fastify.post<{ Body: LoginRequest }>(
    '/login',
    {
      preValidation: createZodValidator(loginSchema),
    },
    async (request: FastifyRequest<{ Body: LoginRequest }>, reply: FastifyReply) => {
      const { ip, userAgent } = getRequestInfo(request)

      try {
        const result = await authService.login(request.body)

        // Log successful login
        await auditService.logLoginSuccess(
          result.user.id,
          result.user.tenantId ?? '',  // Use nullish coalescing para SUPER_ADMIN
          ip,
          userAgent,
          { email: request.body.email }
        )

        // Return user data WITH tokens in body (localStorage auth)
        return reply.status(200).send({
          user: result.user,
          tenant: result.tenant,
          token: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken
        })
      } catch (error) {
        // Log failed login attempt
        await auditService.logLoginFailed(
          request.body.email,
          ip,
          userAgent,
          error instanceof Error ? error.message : 'Unknown error',
          error && typeof error === 'object' && 'code' in error ? (error as AuthError).code : undefined
        )

        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Login error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // Refresh Token
  fastify.post(
    '/refresh',
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Get refresh token from request body
        const { refreshToken } = request.body as { refreshToken?: string }

        if (!refreshToken) {
          return reply.status(401).send({
            error: {
              code: 'INVALID_REFRESH_TOKEN',
              message: 'Refresh token is required'
            }
          })
        }

        const result = await authService.refreshToken({ refreshToken })

        // Return new tokens in body
        return reply.status(200).send({
          token: result.tokens.accessToken,
          refreshToken: result.tokens.refreshToken,
          user: result.user
        })
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Token refresh error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // Forgot Password
  fastify.post<{ Body: ForgotPasswordRequest }>(
    '/forgot-password',
    {
      preValidation: createZodValidator(forgotPasswordSchema),
    },
    async (request: FastifyRequest<{ Body: ForgotPasswordRequest }>, reply: FastifyReply) => {
      try {
        const result = await authService.forgotPassword(request.body)
        return reply.status(200).send(result)
      } catch (error) {
        fastify.log.error('Forgot password error:', error)
        // Always return success for security
        return reply.status(200).send({
          message: 'If this email exists, you will receive password reset instructions',
        })
      }
    }
  )

  // Reset Password
  fastify.post<{ Body: ResetPasswordRequest }>(
    '/reset-password',
    {
      preValidation: createZodValidator(resetPasswordSchema),
    },
    async (request: FastifyRequest<{ Body: ResetPasswordRequest }>, reply: FastifyReply) => {
      try {
        const result = await authService.resetPassword(request.body)
        return reply.status(200).send(result)
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Reset password error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // ================================
  // PROTECTED ROUTES
  // ================================

  // Logout (no authentication required - allow logout even with invalid/expired tokens)
  fastify.post(
    '/logout',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { ip, userAgent } = getRequestInfo(request)

      try {
        // Get tokens from Authorization header or body
        const authHeader = request.headers.authorization
        const accessToken = authHeader?.replace('Bearer ', '')
        const { refreshToken } = request.body as { refreshToken?: string }

        // Try to verify token manually (without requiring auth)
        let userId: string | undefined
        let tenantId: string | undefined

        if (accessToken) {
          try {
            const jwtService = (await import('@/shared/services/jwt-service')).getJWTService()
            const decoded = jwtService.verifyAccessToken(accessToken)
            userId = decoded.userId
            tenantId = decoded.tenantId ?? undefined
          } catch (error) {
            // Token invalid or expired - that's ok for logout
            fastify.log.warn('Logout with invalid token:', error)
          }
        }

        // Blacklist the access token if available
        if (accessToken && blacklistService && userId) {
          await blacklistService.blacklistToken(
            accessToken,
            userId,
            'User logout'
          )

          // Log token blacklisting
          await auditService.logTokenBlacklisted(
            userId,
            tenantId ?? '',
            ip,
            userAgent,
            'User logout'
          )
        }

        // Blacklist the refresh token if available
        if (refreshToken && blacklistService && userId) {
          await blacklistService.blacklistToken(
            refreshToken,
            userId,
            'User logout'
          )
        }

        if (accessToken) {
          try {
            await authService.logout(accessToken, refreshToken)
          } catch (error) {
            // Ignore errors in logout service - token might be expired
            fastify.log.warn('Logout service error (ignored):', error)
          }
        }

        // Log successful logout if we have user info
        if (userId) {
          await auditService.logLogout(
            userId,
            tenantId ?? '',
            ip,
            userAgent
          )
        }

        return reply.status(200).send({
          message: 'Logged out successfully',
        })
      } catch (error) {
        fastify.log.error('Logout error:', error)
        // Return success even on error for better UX
        return reply.status(200).send({
          message: 'Logged out successfully',
        })
      }
    }
  )

  // Change Password
  fastify.post<{ Body: ChangePasswordRequest }>(
    '/change-password',
    {
      preValidation: createZodValidator(changePasswordSchema),
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest<{ Body: ChangePasswordRequest }>, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              message: 'Authentication required',
            },
          })
        }

        const result = await authService.changePassword(request.user.id, request.body)
        return reply.status(200).send(result)
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error) {
          const authError = error as AuthError
          const statusCode = authError.statusCode && authError.statusCode >= 200 && authError.statusCode < 600
            ? authError.statusCode
            : 500
          return reply.status(statusCode).send({
            error: {
              code: authError.code,
              message: authError.message,
              ...(authError.metadata ? { metadata: authError.metadata } : {}) // Include paymentId if present
            },
          })
        }

        fastify.log.error('Change password error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // Get Current User Profile
  fastify.get(
    '/me',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        if (!request.user) {
          return reply.status(401).send({
            error: {
              message: 'Authentication required',
            },
          })
        }

        // Buscar dados completos do usuário incluindo tenant
        const user = await fastify.prisma.user.findUnique({
          where: { id: request.user.id },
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

        if (!user) {
          return reply.status(404).send({
            error: {
              message: 'User not found',
            },
          })
        }

        return reply.status(200).send({
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            status: user.status,
            tenantId: user.tenantId,
            lastLoginAt: user.lastLoginAt,
          },
          tenant: user.tenant ? {
            id: user.tenant.id,
            name: user.tenant.name,
            status: user.tenant.status,
          } : null,
        })
      } catch (error) {
        fastify.log.error('Get profile error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // Update User Profile
  fastify.patch(
    '/me',
    {
      preValidation: createZodValidator(updateProfileSchema),
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        if (!request.user?.id) {
          return reply.status(401).send({
            error: {
              message: 'Authentication required',
            },
          })
        }

        const { name, phone } = request.body as { name?: string; phone?: string }
        const updateData: Record<string, unknown> = {}

        if (name) updateData.name = name.trim()
        if (phone !== undefined) updateData.phone = phone?.trim() || null

        // Update user profile (using Prisma directly for simplicity)
        const prisma = new (await import('@/generated/prisma')).PrismaClient()

        const updatedUser = await prisma.user.update({
          where: { id: request.user.id },
          data: updateData,
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            role: true,
            status: true,
            lastLoginAt: true,
          },
        })

        await prisma.$disconnect()

        return reply.status(200).send({
          user: updatedUser,
          message: 'Profile updated successfully',
        })
      } catch (error) {
        fastify.log.error('Update profile error:', error)
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
          },
        })
      }
    }
  )

  // Verify Token (for client-side validation)
  fastify.post(
    '/verify-token',
    {
      preHandler: [requireAuth()],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // If we reach here, the token is valid (middleware would have thrown otherwise)
      return reply.status(200).send({
        valid: true,
        user: request.user,
      })
    }
  )
}

export default authRoutes
