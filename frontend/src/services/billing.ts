// Serviço para Previsão de Custos e Billing - Frontend
import { apiClient } from './api'

// ================================
// TIPOS
// ================================

export interface CostPredictionData {
  tenantId: string
  tenantName: string
  currentPlan: string
  currentMonthUsage: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
    whatsappSends: number
    courses: number
  }
  monthlyGrowth: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
    whatsappSends: number
    courses: number
  }
  planLimits: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
    whatsappSends: number
    courses: number
  }
  projectedCosts: {
    nextMonth: number
    next3Months: number
    next6Months: number
    nextYear: number
  }
  overage: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
    whatsappSends: number
    courses: number
  }
  recommendations: string[]
}

export interface BillingAnalytics {
  totalRevenue: number
  monthlyRecurringRevenue: number
  averageRevenuePerUser: number
  churnRate: number
  lifetimeValue: number
  customerAcquisitionCost: number
  planDistribution: Array<{
    plan: string
    count: number
    revenue: number
    percentage: number
  }>
  revenueByMonth: Array<{
    month: string
    revenue: number
    newCustomers: number
    churned: number
  }>
  topCustomersByRevenue: Array<{
    tenantId: string
    tenantName: string
    plan: string
    monthlyRevenue: number
  }>
}

export interface UsagePrediction {
  tenantId: string
  feature: string
  currentUsage: number
  limit: number
  predictedUsage: {
    nextWeek: number
    nextMonth: number
    next3Months: number
  }
  overage: {
    nextWeek: number
    nextMonth: number
    next3Months: number
  }
  confidence: number
  trend: 'increasing' | 'decreasing' | 'stable'
  seasonality: {
    hasSeasonality: boolean
    peakMonths?: number[]
    troughMonths?: number[]
  }
}

export interface PlanRecommendation {
  tenantId: string
  currentPlan: string
  recommendedPlan: string
  reason: string
  expectedSavings?: number
  expectedCosts?: number
  confidence: number
  features: {
    will_exceed: string[]
    underutilized: string[]
    optimal: string[]
  }
}

export interface CostOptimization {
  totalPotentialSavings: number
  recommendations: Array<{
    tenantId: string
    tenantName: string
    currentPlan: string
    recommendedPlan: string
    potentialSavings: number
    reason: string
    priority: 'high' | 'medium' | 'low'
  }>
  systemWideRecommendations: Array<{
    category: string
    description: string
    impact: string
    effort: 'low' | 'medium' | 'high'
  }>
}

export interface PricingConfig {
  plans: Record<string, {
    monthlyPrice: number
    features: Record<string, number>
  }>
  overage: Record<string, number>
}

// ================================
// PREVISÃO DE CUSTOS
// ================================

// Obter previsão de custos para um tenant específico
export const getCostPrediction = async (tenantId: string): Promise<CostPredictionData> => {
  const response = await apiClient.get<{ data: CostPredictionData }>(`/admin/billing/cost-prediction/${tenantId}`)
  return response.data.data
}

// Obter previsões de custos para todos os tenants
export const getCostPredictions = async (filters?: {
  page?: number
  limit?: number
}): Promise<{
  predictions: CostPredictionData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}> => {
  const params = new URLSearchParams()
  if (filters?.page) params.append('page', filters.page.toString())
  if (filters?.limit) params.append('limit', filters.limit.toString())

  const response = await apiClient.get<{ data: any }>(`/admin/billing/cost-predictions?${params.toString()}`)
  return response.data.data
}

// ================================
// ANALYTICS DE BILLING
// ================================

// Obter analytics gerais de billing
export const getBillingAnalytics = async (): Promise<BillingAnalytics> => {
  const response = await apiClient.get<{ data: BillingAnalytics }>('/admin/billing/analytics')
  return response.data.data
}

// ================================
// PREVISÃO DE USO POR FEATURE
// ================================

// Obter previsão de uso de uma feature específica
export const getUsagePrediction = async (tenantId: string, feature: string): Promise<UsagePrediction> => {
  const response = await apiClient.get<{ data: UsagePrediction }>(`/admin/billing/usage-prediction/${tenantId}/${feature}`)
  return response.data.data
}

// Obter previsões de uso para todas as features de um tenant
export const getUsagePredictions = async (tenantId: string): Promise<{
  tenantId: string
  predictions: UsagePrediction[]
}> => {
  const response = await apiClient.get<{ data: any }>(`/admin/billing/usage-predictions/${tenantId}`)
  return response.data.data
}

// ================================
// RECOMENDAÇÕES DE PLANO
// ================================

// Obter recomendação de plano para um tenant específico
export const getPlanRecommendation = async (tenantId: string): Promise<PlanRecommendation | null> => {
  const response = await apiClient.get<{ data: PlanRecommendation | null }>(`/admin/billing/plan-recommendation/${tenantId}`)
  return response.data.data
}

// Obter todas as recomendações de plano
export const getPlanRecommendations = async (filters?: {
  onlyWithRecommendations?: boolean
}): Promise<{
  recommendations: PlanRecommendation[]
  total: number
  totalSavings: number
}> => {
  const params = new URLSearchParams()
  if (filters?.onlyWithRecommendations !== undefined) {
    params.append('onlyWithRecommendations', filters.onlyWithRecommendations.toString())
  }

  const response = await apiClient.get<{ data: any }>(`/admin/billing/plan-recommendations?${params.toString()}`)
  return response.data.data
}

// ================================
// OTIMIZAÇÃO DE CUSTOS
// ================================

// Obter análise de otimização de custos
export const getCostOptimization = async (): Promise<CostOptimization> => {
  const response = await apiClient.get<{ data: CostOptimization }>('/admin/billing/cost-optimization')
  return response.data.data
}

// ================================
// CONFIGURAÇÕES DE PREÇOS
// ================================

// Obter configurações de preços
export const getPricingConfig = async (): Promise<PricingConfig> => {
  const response = await apiClient.get<{ data: PricingConfig }>('/admin/billing/pricing-config')
  return response.data.data
}

// ================================
// EXPORTS
// ================================

// Exportar relatório de previsões de custos
export const exportCostPredictions = async (options: {
  format?: 'csv' | 'json'
  tenantIds?: string[]
}): Promise<Blob> => {
  const response = await apiClient.post('/admin/billing/export-cost-predictions', options, {
    responseType: 'blob'
  })
  return response.data as Blob
}

// Exportar relatório de otimização de custos
export const exportCostOptimization = async (options: {
  format?: 'csv' | 'json'
}): Promise<Blob> => {
  const response = await apiClient.post('/admin/billing/export-cost-optimization', options, {
    responseType: 'blob'
  })
  return response.data as Blob
}

// ================================
// UTILITÁRIOS
// ================================

export const formatCurrency = (value: number, currency = 'BRL'): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency
  }).format(value)
}

export const formatPercentage = (value: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 2
  }).format(value / 100)
}

export const getPriorityColor = (priority: 'high' | 'medium' | 'low'): string => {
  const colors = {
    high: 'text-red-600 bg-red-50 border-red-200',
    medium: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    low: 'text-green-600 bg-green-50 border-green-200'
  }
  return colors[priority]
}

export const getTrendColor = (trend: 'increasing' | 'decreasing' | 'stable'): string => {
  const colors = {
    increasing: 'text-red-600',
    decreasing: 'text-green-600',
    stable: 'text-gray-600'
  }
  return colors[trend]
}

export const getTrendIcon = (trend: 'increasing' | 'decreasing' | 'stable'): string => {
  const icons = {
    increasing: '↗️',
    decreasing: '↘️',
    stable: '➡️'
  }
  return icons[trend]
}

export const getPlanDisplayName = (plan: string): string => {
  const names: Record<string, string> = {
    'basic': 'Básico',
    'professional': 'Profissional',
    'enterprise': 'Enterprise',
    'custom': 'Personalizado'
  }
  return names[plan] || plan
}

export const getFeatureDisplayName = (feature: string): string => {
  const names: Record<string, string> = {
    'users': 'Usuários',
    'complaints': 'Reclamações',
    'documents': 'Documentos',
    'nps': 'Pesquisas NPS',
    'storage': 'Armazenamento (MB)',
    'whatsappSends': 'Envios WhatsApp',
    'courses': 'Cursos'
  }
  return names[feature] || feature
}

export const calculateUsagePercentage = (current: number, limit: number): number => {
  if (limit === -1) return 0 // Unlimited
  return Math.round((current / limit) * 100)
}

export const getUsageColor = (percentage: number): string => {
  if (percentage >= 90) return 'text-red-600 bg-red-50'
  if (percentage >= 70) return 'text-yellow-600 bg-yellow-50'
  return 'text-green-600 bg-green-50'
}

export const downloadFile = (blob: Blob, filename: string) => {
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  window.URL.revokeObjectURL(url)
  document.body.removeChild(a)
}