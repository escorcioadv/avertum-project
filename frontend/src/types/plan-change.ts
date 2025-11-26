// Plan Change Types for Frontend
export type PlanChangeType =
  | 'UPGRADE'
  | 'DOWNGRADE'
  | 'TRIAL_TO_PAID'
  | 'PLAN_SWITCH'
  | 'PLAN_RENEWAL'
  | 'PLAN_CANCELLATION'
  | 'ADMIN_CHANGE'

export interface PlanChangeHistoryItem {
  id: string
  tenantId: string
  tenantName: string
  previousPlan: string
  newPlan: string
  previousLimits?: any
  newLimits?: any
  changeType: PlanChangeType
  changeReason?: string
  prorationAmount?: number
  effectiveDate: string
  changedBy: string
  changedByName: string
  isActive: boolean
  billingCycle?: string
  trialExtended: boolean
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface PlanChangeHistoryResponse {
  planChanges: PlanChangeHistoryItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface PlanChangeStats {
  totalChanges: number
  recentChanges: number
  changesByType: Record<PlanChangeType, number>
  revenue: {
    totalProration: number
    monthlyImpact: number
  }
  trends: {
    upgrades: number
    downgrades: number
    cancellations: number
  }
}

export interface PlanChangeFilters {
  tenantId?: string
  changeType?: PlanChangeType
  dateFrom?: string
  dateTo?: string
  changedBy?: string
  isActive?: boolean
  page?: number
  limit?: number
}

export interface CreatePlanChangeRequest {
  tenantId: string
  newPlan: string
  changeType: PlanChangeType
  changeReason?: string
  effectiveDate?: string
  billingCycle?: 'monthly' | 'yearly'
  trialExtended?: boolean
  notes?: string
}

export interface PlanChangeAnalysis {
  planDifferences: {
    features: {
      added: string[]
      removed: string[]
      modified: string[]
    }
    limits: {
      increased: Record<string, { from: number; to: number }>
      decreased: Record<string, { from: number; to: number }>
    }
  }
  billingImpact: {
    monthlyDifference: number
    yearlyDifference: number
    prorationAmount: number
    effectiveDate: string
  }
  usageImpact: {
    currentUsage: any
    newLimits: any
    overageRisk: string[]
    underutilization: string[]
  }
}

export interface PlanChangeValidation {
  isValid: boolean
  errors: string[]
  warnings: string[]
  recommendations: string[]
}

export const PLAN_CHANGE_TYPE_LABELS: Record<PlanChangeType, string> = {
  UPGRADE: 'Upgrade',
  DOWNGRADE: 'Downgrade',
  TRIAL_TO_PAID: 'Trial → Pago',
  PLAN_SWITCH: 'Mudança de Plano',
  PLAN_RENEWAL: 'Renovação',
  PLAN_CANCELLATION: 'Cancelamento',
  ADMIN_CHANGE: 'Alteração Admin'
}

export const PLAN_CHANGE_TYPE_COLORS: Record<PlanChangeType, string> = {
  UPGRADE: 'bg-green-100 text-green-800',
  DOWNGRADE: 'bg-red-100 text-red-800',
  TRIAL_TO_PAID: 'bg-blue-100 text-blue-800',
  PLAN_SWITCH: 'bg-purple-100 text-purple-800',
  PLAN_RENEWAL: 'bg-indigo-100 text-indigo-800',
  PLAN_CANCELLATION: 'bg-gray-100 text-gray-800',
  ADMIN_CHANGE: 'bg-yellow-100 text-yellow-800'
}

export const PLAN_NAMES: Record<string, string> = {
  basic: 'Básico',
  pro: 'Profissional',
  enterprise: 'Corporativo'
}

export const PLAN_COLORS: Record<string, string> = {
  basic: 'bg-blue-100 text-blue-800',
  pro: 'bg-purple-100 text-purple-800',
  enterprise: 'bg-yellow-100 text-yellow-800'
}