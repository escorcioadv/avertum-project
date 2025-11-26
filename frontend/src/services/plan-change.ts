import { apiClient } from './api'
import type {
  PlanChangeHistoryResponse,
  PlanChangeStats,
  PlanChangeFilters,
  CreatePlanChangeRequest,
  PlanChangeAnalysis,
  PlanChangeValidation,
  PlanChangeHistoryItem
} from '../types/plan-change'

export async function getPlanChangeHistory(filters: PlanChangeFilters = {}): Promise<PlanChangeHistoryResponse> {
  const params = new URLSearchParams()

  if (filters.tenantId) params.append('tenantId', filters.tenantId)
  if (filters.changeType) params.append('changeType', filters.changeType)
  if (filters.dateFrom) params.append('dateFrom', filters.dateFrom)
  if (filters.dateTo) params.append('dateTo', filters.dateTo)
  if (filters.changedBy) params.append('changedBy', filters.changedBy)
  if (filters.isActive !== undefined) params.append('isActive', filters.isActive.toString())
  if (filters.page) params.append('page', filters.page.toString())
  if (filters.limit) params.append('limit', filters.limit.toString())

  const response = await apiClient.get<{
    success: boolean
    data: PlanChangeHistoryResponse
  }>(`/admin/plan-changes?${params.toString()}`)

  return response.data.data
}

export async function getPlanChangeStats(filters: PlanChangeFilters = {}): Promise<PlanChangeStats> {
  const params = new URLSearchParams()

  if (filters.tenantId) params.append('tenantId', filters.tenantId)
  if (filters.dateFrom) params.append('dateFrom', filters.dateFrom)
  if (filters.dateTo) params.append('dateTo', filters.dateTo)

  const response = await apiClient.get<{
    success: boolean
    data: PlanChangeStats
  }>(`/admin/plan-changes/stats?${params.toString()}`)

  return response.data.data
}

export async function getPlanChangeDetail(id: string): Promise<{
  planChange: PlanChangeHistoryItem
  tenant: any
  impactAnalysis: any
}> {
  const response = await apiClient.get<{
    success: boolean
    data: {
      planChange: PlanChangeHistoryItem
      tenant: any
      impactAnalysis: any
    }
  }>(`/admin/plan-changes/${id}`)

  return response.data.data
}

export async function createPlanChange(data: CreatePlanChangeRequest): Promise<{
  planChange: PlanChangeHistoryItem
  validation: {
    warnings: string[]
    recommendations: string[]
  }
}> {
  const response = await apiClient.post<{
    success: boolean
    data: PlanChangeHistoryItem
    validation: {
      warnings: string[]
      recommendations: string[]
    }
  }>('/admin/plan-changes', data)

  return {
    planChange: response.data.data,
    validation: response.data.validation
  }
}

export async function updatePlanChange(
  id: string,
  data: {
    changeReason?: string
    effectiveDate?: string
    notes?: string
    isActive?: boolean
  }
): Promise<PlanChangeHistoryItem> {
  const response = await apiClient.patch<{
    success: boolean
    data: PlanChangeHistoryItem
  }>(`/admin/plan-changes/${id}`, data)

  return response.data.data
}

export async function analyzePlanChange(
  tenantId: string,
  currentPlan: string,
  newPlan: string
): Promise<PlanChangeAnalysis> {
  const params = new URLSearchParams({
    tenantId,
    currentPlan,
    newPlan
  })

  const response = await apiClient.get<{
    success: boolean
    data: PlanChangeAnalysis
  }>(`/admin/plan-changes/analyze?${params.toString()}`)

  return response.data.data
}

export async function validatePlanChange(data: CreatePlanChangeRequest): Promise<PlanChangeValidation> {
  const response = await apiClient.post<{
    success: boolean
    data: PlanChangeValidation
  }>('/admin/plan-changes/validate', data)

  return response.data.data
}

export async function cancelPlanChange(id: string): Promise<void> {
  await apiClient.post(`/admin/plan-changes/${id}/cancel`)
}

export async function executeScheduledChanges(): Promise<void> {
  await apiClient.post('/admin/plan-changes/execute-scheduled')
}

export async function exportPlanChanges(options: {
  format?: 'csv' | 'excel' | 'json'
  filters?: PlanChangeFilters
  includeDetails?: boolean
  includeAnalysis?: boolean
}): Promise<Blob> {
  const params = new URLSearchParams()

  if (options.format) params.append('format', options.format)
  if (options.includeDetails) params.append('includeDetails', options.includeDetails.toString())
  if (options.includeAnalysis) params.append('includeAnalysis', options.includeAnalysis.toString())

  // Add filter params
  if (options.filters?.tenantId) params.append('tenantId', options.filters.tenantId)
  if (options.filters?.changeType) params.append('changeType', options.filters.changeType)
  if (options.filters?.dateFrom) params.append('dateFrom', options.filters.dateFrom)
  if (options.filters?.dateTo) params.append('dateTo', options.filters.dateTo)

  const response = await apiClient.get(`/admin/plan-changes/export?${params.toString()}`, {
    responseType: 'blob'
  })

  return response.data as Blob
}