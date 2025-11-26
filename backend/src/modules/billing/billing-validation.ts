// Schemas Zod para validação de inputs do módulo de billing

import { z } from 'zod'

export const UpgradeSchema = z.object({
  newPlanId: z.string().cuid('ID do plano inválido'),
  paymentMethod: z.enum(['PIX', 'BOLETO', 'CREDIT_CARD'], {
    errorMap: () => ({ message: 'Método de pagamento deve ser PIX, BOLETO ou CREDIT_CARD' })
  }),
  creditCard: z.object({
    holderName: z.string().min(3, 'Nome do titular deve ter no mínimo 3 caracteres'),
    number: z.string().regex(/^\d{13,19}$/, 'Número do cartão inválido'),
    expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/, 'Mês de validade inválido'),
    expiryYear: z.string().regex(/^\d{4}$/, 'Ano de validade inválido'),
    ccv: z.string().regex(/^\d{3,4}$/, 'CVV inválido'),
    holderInfo: z.object({
      email: z.string().email('Email inválido'),
      phone: z.string().regex(/^\+55\d{11}$/, 'Telefone deve estar no formato +55DDxxxxxxx'),
      postalCode: z.string().regex(/^\d{8}$/, 'CEP deve conter 8 dígitos'),
      address: z.string().min(3, 'Endereço deve ter no mínimo 3 caracteres'),
      addressNumber: z.string().min(1, 'Número do endereço é obrigatório'),
      addressComplement: z.string().optional(),
    })
  }).optional()
}).superRefine((data, ctx) => {
  if (data.paymentMethod === 'CREDIT_CARD' && !data.creditCard) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Dados do cartão de crédito são obrigatórios para este método de pagamento',
      path: ['creditCard'],
    })
  }
})

export const PayInvoiceSchema = z.object({
  paymentMethod: z.enum(['PIX', 'BOLETO', 'CREDIT_CARD'], {
    errorMap: () => ({ message: 'Método de pagamento deve ser PIX, BOLETO ou CREDIT_CARD' })
  }),
  creditCard: z.object({
    holderName: z.string().min(3, 'Nome do titular deve ter no mínimo 3 caracteres'),
    number: z.string().regex(/^\d{13,19}$/, 'Número do cartão inválido'),
    expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/, 'Mês de validade inválido'),
    expiryYear: z.string().regex(/^\d{4}$/, 'Ano de validade inválido'),
    ccv: z.string().regex(/^\d{3,4}$/, 'CVV inválido'),
    holderInfo: z.object({
      email: z.string().email('Email inválido'),
      phone: z.string().regex(/^\+55\d{11}$/, 'Telefone deve estar no formato +55DDxxxxxxxxx'),
      postalCode: z.string().regex(/^\d{8}$/, 'CEP deve conter 8 dígitos'),
      address: z.string().min(3, 'Endereço deve ter no mínimo 3 caracteres'),
      addressNumber: z.string().min(1, 'Número do endereço é obrigatório'),
      addressComplement: z.string().optional(),
    })
  }).optional()
}).superRefine((data, ctx) => {
  if (data.paymentMethod === 'CREDIT_CARD' && !data.creditCard) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Dados do cartão de crédito são obrigatórios para este método de pagamento',
      path: ['creditCard'],
    })
  }
})

export const PaymentFiltersSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'RECEIVED', 'OVERDUE', 'REFUNDED', 'CANCELLED', 'FAILED']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  offset: z.coerce.number().int().min(0).optional()
}).transform((data) => {
  // Se page foi fornecido mas offset não, calcular offset
  if (data.page && !data.offset) {
    data.offset = (data.page - 1) * (data.limit || 20)
  }
  // Se nem page nem offset foram fornecidos, usar offset 0
  if (!data.page && !data.offset) {
    data.offset = 0
  }
  return {
    status: data.status,
    limit: data.limit || 20,
    offset: data.offset || 0
  }
})

export type UpgradeInput = z.infer<typeof UpgradeSchema>
export type PayInvoiceInput = z.infer<typeof PayInvoiceSchema>
export type PaymentFilters = z.infer<typeof PaymentFiltersSchema>
