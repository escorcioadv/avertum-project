import { apiClient } from './api'
import type { Tenant } from './tenant-api'

export interface GrantManualAccessRequest {
  reason: string
}

export interface ToggleBillingRequest {
  billingEnabled: boolean
}

export interface ManualAccessResponse {
  success: boolean
  data: Tenant
  message?: string
}

/**
 * Concede acesso manual ao tenant (bypass de verificação de pagamento)
 *
 * @param tenantId - ID do tenant
 * @param reason - Justificativa para liberação manual (20-500 chars)
 * @returns Tenant atualizado com campos de manual access
 */
export const grantManualAccess = async (
  tenantId: string,
  reason: string
): Promise<Tenant> => {
  const response = await apiClient.post<ManualAccessResponse>(
    `/admin/tenants/${tenantId}/manual-access`,
    { reason: reason.trim() }
  )
  return response.data.data
}

/**
 * Revoga acesso manual do tenant
 *
 * @param tenantId - ID do tenant
 * @returns Tenant atualizado com campos de manual access resetados
 */
export const revokeManualAccess = async (
  tenantId: string
): Promise<Tenant> => {
  const response = await apiClient.delete<ManualAccessResponse>(
    `/admin/tenants/${tenantId}/manual-access`
  )
  return response.data.data
}

/**
 * Alterna o status de billing do tenant
 *
 * @param tenantId - ID do tenant
 * @param billingEnabled - Se billing está habilitado ou não
 * @returns Tenant atualizado
 */
export const toggleBilling = async (
  tenantId: string,
  billingEnabled: boolean
): Promise<Tenant> => {
  const response = await apiClient.patch<ManualAccessResponse>(
    `/admin/tenants/${tenantId}/billing-status`,
    { billingEnabled }
  )
  return response.data.data
}
