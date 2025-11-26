// SLA Service - API client for SLA settings
import type { ComplaintPriority, ComplaintType } from '../types/complaint'
import { apiClient } from './api'

export interface SLARuleData {
  id?: string
  type: ComplaintType | 'ALL'
  priority: ComplaintPriority | 'ALL'
  deadlineHours: number
  warningHours?: number
  description?: string
  order?: number
}

export interface SLASettingsData {
  id?: string
  tenantId?: string
  escalationEnabled: boolean
  escalationHours?: number
  notifyOnViolation: boolean
  notifyBeforeViolation: boolean
  warningHoursBeforeViolation?: number
  notificationEmails: string[]
  rules: SLARuleData[]
  createdAt?: string
  updatedAt?: string
}

export interface UpdateSLASettingsRequest {
  escalationEnabled?: boolean
  escalationHours?: number
  notifyOnViolation?: boolean
  notifyBeforeViolation?: boolean
  warningHoursBeforeViolation?: number
  notificationEmails?: string[]
}

export interface BulkUpdateRulesRequest {
  rules: SLARuleData[]
}

export class SLAService {
  /**
   * Get SLA settings for current tenant
   */
  async getSLASettings(): Promise<SLASettingsData> {
    const response = await apiClient.get<SLASettingsData>('/sla/settings')
    return response.data
  }

  /**
   * Update SLA settings (without rules)
   */
  async updateSLASettings(data: UpdateSLASettingsRequest): Promise<{
    settings: SLASettingsData
    message: string
  }> {
    const response = await apiClient.put<{
      settings: SLASettingsData
      message: string
    }>('/sla/settings', data)
    return response.data
  }

  /**
   * Bulk update SLA rules (replaces all rules)
   */
  async bulkUpdateRules(data: BulkUpdateRulesRequest): Promise<{
    rules: SLARuleData[]
    message: string
  }> {
    const response = await apiClient.post<{
      rules: SLARuleData[]
      message: string
    }>('/sla/rules/bulk', data)
    return response.data
  }

  /**
   * Save complete SLA configuration (settings + rules)
   * This is a convenience method that calls both update settings and bulk update rules
   */
  async saveSLAConfiguration(
    settings: UpdateSLASettingsRequest,
    rules: SLARuleData[]
  ): Promise<{
    settings: SLASettingsData
    message: string
  }> {
    // First, save the rules
    await this.bulkUpdateRules({ rules })

    // Then, update the settings
    const result = await this.updateSLASettings(settings)

    return result
  }
}

export const slaService = new SLAService()
