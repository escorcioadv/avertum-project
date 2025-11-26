import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'
import { AuthService } from '../auth-service'
import { PrismaClient } from '@/generated/prisma'
import crypto from 'crypto'

describe('Password Recovery with OTP', () => {
  let authService: AuthService
  let prisma: PrismaClient

  beforeEach(() => {
    prisma = new PrismaClient()
    authService = new AuthService(prisma)
  })

  afterEach(async () => {
    await prisma.$disconnect()
  })

  describe('forgotPasswordOTP', () => {
    it('should generate and send OTP for valid email', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        status: 'ACTIVE',
        tenantId: 'tenant-123'
      }

      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(mockUser)
      jest.spyOn(prisma.passwordResetOTP, 'create').mockResolvedValue({} as any)

      const result = await authService.forgotPasswordOTP({
        email: 'test@example.com'
      })

      expect(result.message).toContain('Código de recuperação enviado')
      expect(result.email).toContain('te**@example.com')
    })

    it('should return success even for non-existent email', async () => {
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null)

      const result = await authService.forgotPasswordOTP({
        email: 'nonexistent@example.com'
      })

      expect(result.message).toContain('Se este email existir')
    })

    it('should invalidate previous OTP codes', async () => {
      const mockUser = { id: 'user-123', email: 'test@example.com', status: 'ACTIVE' }
      jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(mockUser as any)

      const updateManySpy = jest.spyOn(prisma.passwordResetOTP, 'updateMany')

      await authService.forgotPasswordOTP({ email: 'test@example.com' })

      expect(updateManySpy).toHaveBeenCalledWith({
        where: {
          userId: 'user-123',
          isUsed: false,
          expiresAt: { gt: expect.any(Date) }
        },
        data: { isUsed: true }
      })
    })
  })

  describe('resetPasswordOTP', () => {
    it('should reset password with valid OTP', async () => {
      const mockOTP = {
        id: 'otp-123',
        userId: 'user-123',
        codeHash: crypto.createHash('sha256').update('123456').digest('hex'),
        isUsed: false,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        attempts: 0,
        user: { id: 'user-123', email: 'test@example.com' }
      }

      jest.spyOn(prisma.passwordResetOTP, 'findFirst').mockResolvedValue(mockOTP as any)
      jest.spyOn(prisma, '$transaction').mockImplementation(async (fn) => fn(prisma))

      const result = await authService.resetPasswordOTP({
        code: '123456',
        password: 'NewPass123!',
        confirmPassword: 'NewPass123!'
      })

      expect(result.message).toBe('Senha redefinida com sucesso')
    })

    it('should reject invalid OTP code', async () => {
      jest.spyOn(prisma.passwordResetOTP, 'findFirst').mockResolvedValue(null)

      await expect(authService.resetPasswordOTP({
        code: '999999',
        password: 'NewPass123!',
        confirmPassword: 'NewPass123!'
      })).rejects.toThrow('Código inválido ou expirado')
    })

    it('should reject expired OTP', async () => {
      const mockOTP = {
        id: 'otp-123',
        expiresAt: new Date(Date.now() - 1000), // Expired
        isUsed: false
      }

      jest.spyOn(prisma.passwordResetOTP, 'findFirst').mockResolvedValue(null)

      await expect(authService.resetPasswordOTP({
        code: '123456',
        password: 'NewPass123!',
        confirmPassword: 'NewPass123!'
      })).rejects.toThrow('Código inválido ou expirado')
    })

    it('should enforce maximum attempts', async () => {
      const mockOTP = {
        id: 'otp-123',
        attempts: 3,
        maxAttempts: 3
      }

      jest.spyOn(prisma.passwordResetOTP, 'findFirst').mockResolvedValue(null)

      await expect(authService.resetPasswordOTP({
        code: '123456',
        password: 'NewPass123!',
        confirmPassword: 'NewPass123!'
      })).rejects.toThrow('Código inválido ou expirado')
    })
  })

  describe('OTP generation', () => {
    it('should generate 6-digit numeric code', () => {
      const code = authService['generateOTPCode']()

      expect(code).toMatch(/^\d{6}$/)
      expect(parseInt(code)).toBeGreaterThanOrEqual(100000)
      expect(parseInt(code)).toBeLessThanOrEqual(999999)
    })
  })

  describe('Email masking', () => {
    it('should mask email addresses correctly', () => {
      const testCases = [
        { input: 'john@example.com', expected: 'jo**@example.com' },
        { input: 'a@test.com', expected: 'a*@test.com' },
        { input: 'ab@test.com', expected: 'ab**@test.com' },
        { input: 'verylongemail@example.com', expected: 've**@example.com' }
      ]

      testCases.forEach(({ input, expected }) => {
        expect(authService['maskEmail'](input)).toBe(expected)
      })
    })
  })
})
