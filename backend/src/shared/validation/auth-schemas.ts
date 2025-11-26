import { z } from 'zod';

// Common validation patterns
const emailSchema = z.string().email('E-mail inválido').min(1, 'E-mail é obrigatório');
const passwordSchema = z.string()
  .min(8, 'Senha deve ter pelo menos 8 caracteres')
  .regex(/(?=.*[a-z])/, 'Senha deve conter pelo menos uma letra minúscula')
  .regex(/(?=.*[A-Z])/, 'Senha deve conter pelo menos uma letra maiúscula')
  .regex(/(?=.*\d)/, 'Senha deve conter pelo menos um número')
  .regex(/(?=.*[@$!%*?&])/, 'Senha deve conter pelo menos um caractere especial');

const phoneSchema = z.string()
  .regex(/^\(\d{2}\)\s\d{4,5}-\d{4}$/, 'Telefone deve estar no formato (11) 99999-9999')
  .optional();

const cnpjSchema = z.string()
  .regex(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'CNPJ deve estar no formato 00.000.000/0000-00')
  .optional();

// Auth schemas
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  phone: phoneSchema,
  termsAccepted: z.boolean().refine(val => val === true, 'Deve aceitar os termos de uso'),
  tenantData: z.object({
    name: z.string().min(2, 'Nome da empresa é obrigatório').max(200, 'Nome muito longo'),
    cnpj: cnpjSchema,
    phone: phoneSchema,
    address: z.object({
      street: z.string().min(1, 'Endereço é obrigatório'),
      number: z.string().min(1, 'Número é obrigatório'),
      complement: z.string().optional(),
      neighborhood: z.string().min(1, 'Bairro é obrigatório'),
      city: z.string().min(1, 'Cidade é obrigatória'),
      state: z.string().length(2, 'Estado deve ter 2 caracteres'),
      zipCode: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP inválido')
    }).optional()
  }).optional()
}).refine(data => data.password === data.confirmPassword, {
  message: 'Senhas não coincidem',
  path: ['confirmPassword']
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Senha é obrigatória'),
  rememberMe: z.boolean().optional()
});

export const forgotPasswordSchema = z.object({
  email: emailSchema
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token é obrigatório'),
  password: passwordSchema,
  confirmPassword: z.string()
}).refine(data => data.password === data.confirmPassword, {
  message: 'Senhas não coincidem',
  path: ['confirmPassword']
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Senha atual é obrigatória'),
  newPassword: passwordSchema,
  confirmPassword: z.string()
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Senhas não coincidem',
  path: ['confirmPassword']
});

export const updateProfileSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(100, 'Nome muito longo'),
  phone: phoneSchema,
  avatar: z.string().url('URL de avatar inválida').optional()
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token é obrigatório')
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Token de verificação é obrigatório')
});

// Type exports
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;