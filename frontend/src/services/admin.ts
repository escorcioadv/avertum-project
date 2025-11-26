import { apiClient } from './api'
import type { CreateTenantFormData } from '../features/admin/components/new-tenant-modal'

export interface AdminStatsResponse {
  totalTenants: number
  activeTenants: number
  mrr: number
  churnRate: number
  newTenantsThisMonth: number
  totalUsers: number
  totalComplaints: number
  totalDocuments: number
}

export async function fetchAdminStats() {
  const res = await apiClient.get<{ success: boolean; data: AdminStatsResponse }>(
    '/admin/dashboard/stats'
  )
  return res.data.data
}

export type Timeframe = 'hour' | 'day' | 'week' | 'month' | 'year'

export interface AdminAnalyticsItem {
  timestamp: string
  tenants: {
    new: number
    cancelled: number
    upgraded: number
    downgraded: number
  }
  revenue: {
    amount: number
    growth: number
  }
  usage: {
    complaints: number
    documents: number
    nps: number
    activeUsers: number
  }
  performance: {
    avgResponseTime: number
    errorRate: number
    uptime: number
  }
}

export interface AdminAnalyticsResponse {
  timeframe: Timeframe
  data: AdminAnalyticsItem[]
}

export async function fetchAdminAnalytics(params?: {
  timeframe?: Timeframe
  startDate?: string
  endDate?: string
}) {
  const res = await apiClient.get<{ success: boolean; data: AdminAnalyticsResponse }>(
    '/admin/dashboard/analytics',
    { params }
  )
  return res.data.data
}

export async function fetchTopPlans(limit = 5) {
  const res = await apiClient.get<{
    success: boolean
    data: { plans: { byAdoption: Array<{ planName: string; totalTenants: number }> } }
  }>('/admin/dashboard/top-performers', {
    params: { metric: 'revenue', limit, timeframe: 'month' },
  })
  return res.data.data.plans.byAdoption
}

export async function fetchFinancialMetrics() {
  const res = await apiClient.get<{
    success: boolean
    data: { financial: { revenue: { current: { monthly: number } } } }
  }>('/admin/dashboard/metrics', { params: { category: 'financial' } })
  return res.data.data
}

// Tenant Management
export interface TenantAddress {
  rua?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  estado?: string
  cep?: string
  [key: string]: any
}

export type TenantData = {
  id: string
  nome: string
  cnpj: string
  email_admin: string
  email?: string
  emailAdmin?: string
  telefone: string
  endereco: TenantAddress
  plano: string
  status: 'active' | 'suspended' | 'cancelled' | 'trial'
  limites: {
    usuarios: number
    reclamacoes_mes: number
    documentos_mes: number
    nps_mes: number
    armazenamento_gb: number
    whatsapp_envios: number
    cursos_ativos: number
    [key: string]: number
  }
  data_trial_fim?: string
  data_suspensao?: string
  motivo_suspensao?: string
  [key: string]: any
}

export interface TenantUsage {
  users_count: number
  complaints_this_month: number
  documents_this_month: number
  nps_this_month: number
  storage_used_gb: number
  whatsapp_sent_this_month: number
  active_courses: number
}

export interface ListTenantsResponse {
  success: boolean
  data: {
    tenants: TenantData[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }
}

export interface CreateTenantResponse {
  success: boolean
  data: TenantData
  message: string
}

export interface UpdateTenantResponse {
  success: boolean
  data: TenantData
  message: string
}

export async function fetchTenants(params?: {
  page?: number
  limit?: number
  search?: string
  status?: string
  plan?: string
}): Promise<ListTenantsResponse> {
  const res = await apiClient.get<ListTenantsResponse>('/admin/tenants', { params })
  return res.data
}

export async function fetchTenantById(tenantId: string): Promise<{ success: boolean; data: TenantData }> {
  const res = await apiClient.get<{ success: boolean; data: TenantData }>(`/admin/tenants/${tenantId}`)
  return res.data
}

export async function createTenant(tenantData: CreateTenantFormData & { password?: string }): Promise<CreateTenantResponse> {
  const res = await apiClient.post<CreateTenantResponse>('/admin/tenants', {
    name: tenantData.name,
    email: tenantData.email,
    emailAdmin: tenantData.emailAdmin,
    phone: tenantData.phone.replace(/\D/g, ''), // Remove formatting
    cnpj: tenantData.cnpj.replace(/\D/g, ''), // Remove formatting
    address: tenantData.address,
    plan: tenantData.plan.toLowerCase(), // Normalize to lowercase for schema validation
    status: tenantData.status,
    trialEndDate: tenantData.trialEndDate ? new Date(tenantData.trialEndDate).toISOString() : undefined,
    password: tenantData.password, // Include password field for new tenant creation
  })
  return res.data
}

export async function updateTenant(tenantId: string, tenantData: Partial<CreateTenantFormData>): Promise<UpdateTenantResponse> {
  const res = await apiClient.patch<UpdateTenantResponse>(`/admin/tenants/${tenantId}`, {
    name: tenantData.name,
    email: tenantData.email,
    emailAdmin: tenantData.emailAdmin,
    phone: tenantData.phone?.replace(/\D/g, ''),
    cnpj: tenantData.cnpj?.replace(/\D/g, ''),
    address: tenantData.address,
    plan: tenantData.plan?.toLowerCase(), // Normalize to lowercase for schema validation
    status: tenantData.status,
    trialEndDate: tenantData.trialEndDate ? new Date(tenantData.trialEndDate).toISOString() : undefined,
  })
  return res.data
}

export async function deleteTenant(tenantId: string): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.delete<{ success: boolean; message: string }>(`/admin/tenants/${tenantId}`)
  return res.data
}

export async function suspendTenant(tenantId: string, reason: string): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.post<{ success: boolean; message: string }>(`/admin/tenants/${tenantId}/suspend`, { reason })
  return res.data
}

export async function reactivateTenant(tenantId: string): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.post<{ success: boolean; message: string }>(`/admin/tenants/${tenantId}/reactivate`)
  return res.data
}

export async function fetchTenantUsage(tenantId: string): Promise<{ success: boolean; data: TenantUsage }> {
  const res = await apiClient.get<{ success: boolean; data: TenantUsage }>(`/admin/tenants/${tenantId}/usage`)
  return res.data
}

// Plan Management
export interface PlanData {
  id: string
  name: string
  displayName: string
  description?: string
  price: number // Preço único
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY' // Periodicidade fixa
  // DEPRECATED - manter para compatibilidade com backend antigo
  monthlyPrice?: number
  yearlyPrice?: number
  currency: string
  maxUsers: number
  maxComplaints: number
  maxDocuments: number
  maxNpsSurveys: number
  maxStorageGB: number
  maxWhatsappSends: number
  maxActiveCourses: number
  features: string[]
  trialDays: number
  popular: boolean
  enterprise: boolean
  active: boolean
  createdAt: Date | string
  updatedAt: Date | string
}

export interface CreatePlanRequest {
  name: string
  displayName: string
  description?: string
  price: number // Preço único
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY' // Periodicidade fixa
  // DEPRECATED - manter para compatibilidade com backend antigo
  monthlyPrice?: number
  yearlyPrice?: number
  currency?: string
  maxUsers: number
  maxComplaints: number
  maxDocuments: number
  maxNpsSurveys: number
  maxStorageGB: number
  maxWhatsappSends: number
  maxActiveCourses: number
  features: string[]
  trialDays?: number
  popular?: boolean
  enterprise?: boolean
  active?: boolean
}

export interface UpdatePlanRequest {
  displayName?: string
  description?: string
  price?: number
  billingCycle?: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
  // DEPRECATED - manter para compatibilidade
  monthlyPrice?: number
  yearlyPrice?: number
  currency?: string
  maxUsers?: number
  maxComplaints?: number
  maxDocuments?: number
  maxNpsSurveys?: number
  maxStorageGB?: number
  maxWhatsappSends?: number
  maxActiveCourses?: number
  features?: string[]
  trialDays?: number
  popular?: boolean
  enterprise?: boolean
  active?: boolean
}

export interface ListPlansResponse {
  success: boolean
  data: PlanData[]
}

export interface CreatePlanResponse {
  success: boolean
  data: { plan: PlanData; message: string }
}

export interface UpdatePlanResponse {
  success: boolean
  data: { plan: PlanData; message: string }
}

export async function fetchPlans(activeOnly?: boolean): Promise<ListPlansResponse> {
  const params = activeOnly ? { activeOnly: 'true' } : {}
  const res = await apiClient.get<{ success: boolean; data: { plans: PlanData[] } }>('/admin/plans', { params })
  return {
    success: res.data.success,
    data: res.data.data.plans
  }
}

export async function fetchPlanById(planId: string): Promise<{ success: boolean; data: PlanData }> {
  const res = await apiClient.get<{ success: boolean; data: { plan: PlanData } }>(`/admin/plans/${planId}`)
  return {
    success: res.data.success,
    data: res.data.data.plan
  }
}

export async function createPlan(planData: CreatePlanRequest): Promise<CreatePlanResponse> {
  const res = await apiClient.post<CreatePlanResponse>('/admin/plans', planData)
  return res.data
}

export async function updatePlan(planId: string, planData: UpdatePlanRequest): Promise<UpdatePlanResponse> {
  const res = await apiClient.patch<UpdatePlanResponse>(`/admin/plans/${planId}`, planData)
  return res.data
}

export async function deletePlan(planId: string): Promise<{ success: boolean; message: string }> {
  const res = await apiClient.delete<{ success: boolean; message: string }>(`/admin/plans/${planId}`)
  return res.data
}

export async function togglePlanStatus(planId: string, active: boolean): Promise<UpdatePlanResponse> {
  const res = await apiClient.patch<UpdatePlanResponse>(`/admin/plans/${planId}`, { active })
  return res.data
}
