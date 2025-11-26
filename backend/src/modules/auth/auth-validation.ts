import { z } from 'zod'

// Password validation with strong security requirements
const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(/^(?=.*[a-z])/, 'Password must contain at least one lowercase letter')
  .regex(/^(?=.*[A-Z])/, 'Password must contain at least one uppercase letter')
  .regex(/^(?=.*\d)/, 'Password must contain at least one number')
  .regex(/^(?=.*[@$!%*?&])/, 'Password must contain at least one special character')

// Email validation
const emailSchema = z.string()
  .email('Invalid email format')
  .max(254, 'Email must be at most 254 characters long')
  .toLowerCase()
  .trim()

// Phone validation (optional, international format)
const phoneSchema = z.string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
  .optional()

// Name validation
const nameSchema = z.string()
  .min(2, 'Name must be at least 2 characters long')
  .max(100, 'Name must be at most 100 characters long')
  .trim()
  .regex(/^[a-zA-ZÀ-ÿ\s]+$/, 'Name can only contain letters and spaces')

// CNPJ validation (basic format)
const cnpjSchema = z.string()
  .regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'Invalid CNPJ format')
  .optional()

// User role validation
const userRoleSchema = z.enum(['ADMIN', 'EQUIPE', 'SUPER_ADMIN'])

// ================================
// AUTH SCHEMAS
// ================================

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
  deviceInfo: z.object({
    userAgent: z.string().optional(),
    fingerprint: z.string().optional(),
    ip: z.string().optional(),
  }).optional(),
})

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  phone: phoneSchema,
  tenantId: z.string().cuid('Invalid tenant ID'),
  role: userRoleSchema.optional().default('EQUIPE'),
})

export const registerClinicSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: nameSchema,
  clinicName: z.string()
    .min(2, 'Clinic name must be at least 2 characters long')
    .max(200, 'Clinic name must be at most 200 characters long')
    .trim(),
  phone: phoneSchema,
  clinicCnpj: cnpjSchema,
  clinicPhone: phoneSchema,
  clinicAddress: z.object({
    street: z.string().min(1).max(200),
    number: z.string().max(20),
    complement: z.string().max(100).optional(),
    neighborhood: z.string().min(1).max(100),
    city: z.string().min(1).max(100),
    state: z.string().length(2),
    zipCode: z.string().regex(/^\d{5}-?\d{3}$/),
    country: z.string().default('BR'),
  }).optional(),
})

export const refreshTokenSchema = z.object({
  refreshToken: z.string().optional(), // Optional because it comes from cookie
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: passwordSchema,
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
})

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
})

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema,
})

// ================================
// VALIDATION HELPER FUNCTIONS
// ================================

export function validatePassword(password: string): { isValid: boolean; errors: string[] } {
  try {
    passwordSchema.parse(password)
    return { isValid: true, errors: [] }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        isValid: false,
        errors: error.errors.map(err => err.message)
      }
    }
    return { isValid: false, errors: ['Password validation failed'] }
  }
}

export function validateEmail(email: string): { isValid: boolean; errors: string[] } {
  try {
    emailSchema.parse(email)
    return { isValid: true, errors: [] }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        isValid: false,
        errors: error.errors.map(err => err.message)
      }
    }
    return { isValid: false, errors: ['Email validation failed'] }
  }
}

// Type exports for TypeScript
export type LoginRequest = z.infer<typeof loginSchema>
export type RegisterRequest = z.infer<typeof registerSchema>
export type RegisterClinicRequest = z.infer<typeof registerClinicSchema>
export type RefreshTokenRequest = z.infer<typeof refreshTokenSchema>
export type ForgotPasswordRequest = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordRequest = z.infer<typeof resetPasswordSchema>
export type ChangePasswordRequest = z.infer<typeof changePasswordSchema>
export type VerifyEmailRequest = z.infer<typeof verifyEmailSchema>
export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>