// Validações Zod para Liberação Manual de Acesso de Tenants

import { z } from 'zod'

/**
 * Schema para liberação manual de acesso (POST /admin/tenants/:tenantId/manual-access)
 *
 * Requisitos:
 * - Reason deve ter entre 20 e 500 caracteres
 * - Reason não pode ser vazio ou apenas espaços
 */
export const GrantManualAccessSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(20, 'Justificativa deve ter no mínimo 20 caracteres')
    .max(500, 'Justificativa deve ter no máximo 500 caracteres')
    .refine((val) => val.length > 0, {
      message: 'Justificativa não pode ser vazia',
    }),
})

/**
 * Schema para alteração de status de billing (PATCH /admin/tenants/:tenantId/billing-status)
 *
 * Requisitos:
 * - billingEnabled deve ser um booleano
 */
export const ToggleBillingSchema = z.object({
  billingEnabled: z.boolean({
    required_error: 'billingEnabled é obrigatório',
    invalid_type_error: 'billingEnabled deve ser true ou false',
  }),
})

/**
 * Schema de resposta para manual access
 */
export const ManualAccessResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  manualAccessGranted: z.boolean(),
  manualAccessGrantedBy: z.string().nullable(),
  manualAccessGrantedAt: z.date().nullable(),
  manualAccessReason: z.string().nullable(),
  billingEnabled: z.boolean(),
})

// Tipos TypeScript inferidos
export type GrantManualAccessInput = z.infer<typeof GrantManualAccessSchema>
export type ToggleBillingInput = z.infer<typeof ToggleBillingSchema>
export type ManualAccessResponse = z.infer<typeof ManualAccessResponseSchema>
