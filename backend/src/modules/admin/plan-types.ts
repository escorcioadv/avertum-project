// Tipos para Sistema de Gestão de Planos

// ================================
// BILLING CYCLE TYPE
// ================================

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'

// ================================
// PLAN DATA TYPES
// ================================

export interface PlanData {
  id: string
  name: string
  displayName: string
  description?: string
  price: number
  billingCycle: BillingCycle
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
  createdAt: Date
  updatedAt: Date
}

export interface PlanLimits {
  maxUsers: number
  maxComplaints: number
  maxDocuments: number
  maxNpsSurveys: number
  maxStorageGB: number
  maxWhatsappSends: number
  maxActiveCourses: number
}

// ================================
// REQUEST TYPES
// ================================

export interface CreatePlanRequest {
  name: string
  displayName: string
  description?: string
  price: number
  billingCycle: BillingCycle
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
  billingCycle?: BillingCycle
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

export interface UpgradeTenantRequest {
  newPlan: string
  billingCycle?: 'monthly' | 'yearly'
  effectiveDate?: Date
  prorated?: boolean
}

export interface DowngradeTenantRequest {
  newPlan: string
  reason?: string
  effectiveDate?: Date
}

// ================================
// RESPONSE TYPES
// ================================

export interface CreatePlanResponse {
  plan: PlanData
  message: string
}

export interface UpdatePlanResponse {
  plan: PlanData
  message: string
}

export interface PlanListResponse {
  plans: PlanData[]
  pagination?: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface PlanDetailResponse {
  plan: PlanData
  tenantCount?: number
  revenue?: {
    monthly: number
    yearly: number
  }
}

export interface UpgradeAnalysisResponse {
  currentPlan: PlanData
  targetPlan: PlanData
  priceDifference: number
  featureComparison: {
    added: string[]
    removed: string[]
  }
  limitComparison: {
    increased: Record<string, { from: number; to: number }>
    decreased: Record<string, { from: number; to: number }>
  }
  recommended: boolean
  warnings: string[]
}

export interface UpgradeTenantResponse {
  tenant: Record<string, unknown>
  previousPlan: PlanData
  newPlan: PlanData
  message: string
}

export interface DowngradeTenantResponse {
  tenant: Record<string, unknown>
  previousPlan: PlanData
  newPlan: PlanData
  reason?: string
  message: string
}

// ================================
// BILLING TYPES
// ================================

export interface BillingCycleChange {
  tenantId: string
  previousCycle: 'monthly' | 'yearly'
  newCycle: 'monthly' | 'yearly'
  effectiveDate: Date
  proration: {
    credited: number
    charged: number
    netAmount: number
  }
}

export interface PlanChangeHistory {
  id: string
  tenantId: string
  previousPlan: string
  newPlan: string
  changeType: 'upgrade' | 'downgrade' | 'switch'
  reason?: string
  effectiveDate: Date
  changedBy: string
  billingImpact: {
    previousPrice: number
    newPrice: number
    difference: number
  }
  createdAt: Date
}

// ================================
// ANALYTICS TYPES
// ================================

export interface PlanAnalytics {
  planName: string
  totalTenants: number
  activeTenants: number
  trialTenants: number
  revenue: {
    total: number
  }
  averageUsage: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
  }
  utilizationRate: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number
  }
  churnRate: number
  conversionRate: number // From trial to paid
}

// ================================
// PLAN COMPARISON TYPES
// ================================

export interface PlanComparison {
  plans: PlanData[]
  comparison: {
    feature: string
    values: Record<string, string | number | boolean>
  }[]
  recommendations: {
    mostPopular: string
    bestValue: string
    enterprise: string
  }
}

export interface FeatureMatrix {
  [featureName: string]: {
    description: string
    plans: Record<string, boolean | string | number>
    category: 'core' | 'advanced' | 'enterprise'
  }
}

// ================================
// ERROR TYPES
// ================================

export enum PlanErrorCode {
  PLAN_NOT_FOUND = 'PLAN_NOT_FOUND',
  PLAN_NAME_EXISTS = 'PLAN_NAME_EXISTS',
  INVALID_PLAN_DATA = 'INVALID_PLAN_DATA',
  PLAN_IN_USE = 'PLAN_IN_USE',
  DOWNGRADE_NOT_ALLOWED = 'DOWNGRADE_NOT_ALLOWED',
  UPGRADE_FAILED = 'UPGRADE_FAILED',
  BILLING_ERROR = 'BILLING_ERROR',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
}

export interface PlanError extends Error {
  code: PlanErrorCode
  statusCode: number
}

// ================================
// VALIDATION TYPES
// ================================

export interface PlanValidation {
  isValid: boolean
  errors: string[]
  warnings: string[]
}

export interface TenantPlanCompatibility {
  compatible: boolean
  issues: {
    exceedsLimits: {
      users?: number
      complaints?: number
      documents?: number
      nps?: number
      storage?: number
    }
    missingFeatures: string[]
  }
  migrationSteps: string[]
}

// ================================
// CONFIGURATION TYPES
// ================================

export interface PlanConfiguration {
  defaultPlan: string
  trialPlan: string
  maxPlansPerTenant: number
  allowDowngrades: boolean
  requireApprovalForDowngrades: boolean
  billingCycles: ('monthly' | 'yearly')[]
  proration: {
    enabled: boolean
    method: 'daily' | 'monthly'
  }
  features: {
    [key: string]: {
      name: string
      description: string
      category: string
    }
  }
}
