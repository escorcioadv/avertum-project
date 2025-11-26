export interface PlanLimits {
  users: number
  complaints: number
  storage: number
  documents: number
  [key: string]: number
}

export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'

export type Plan = {
  id: string
  name: string
  displayName?: string
  description?: string
  price: number // Preço único do plano
  billingCycle: BillingCycle // Periodicidade FIXA do plano
  currency?: string
  // DEPRECATED - manter para compatibilidade com código antigo, mas não usar em novos componentes
  monthlyPrice?: number
  yearlyPrice?: number
  trialDays?: number
  features?: string[]
  popular?: boolean
  enterprise?: boolean
  active?: boolean
  isActive?: boolean
  limits: PlanLimits
  maxUsers?: number
  maxComplaints?: number
  maxDocuments?: number
  maxNpsSurveys?: number
  maxStorageGB?: number
  maxWhatsappSends?: number
  maxActiveCourses?: number
  createdAt?: Date | string
  updatedAt?: Date | string
  [key: string]: any
}

export interface TenantStats {
  id: string
  name: string
  domain: string
  email?: string
  phone?: string
  address?: {
    street?: string
    number?: string
    complement?: string
    neighborhood?: string
    city?: string
    state?: string
    zipCode?: string
  }
  plan: {
    id: string
    name: string
    price: number
    limits: {
      users: number
      complaints: number
      storage: number
      documents: number
    }
  }
  currentUsage: {
    users: number
    complaints?: number
    documents: number
    storage: number // in GB
  }
  lastActivity: string
  status: 'active' | 'inactive' | 'suspended' | 'pending'
  createdAt: string
  updatedAt?: string
  revenue: number
  userCount?: number

  // Campos de liberação manual de acesso
  manualAccessGranted?: boolean
  manualAccessGrantedBy?: string | null
  manualAccessGrantedAt?: string | null
  manualAccessReason?: string | null
  manualAccessGrantor?: {
    id: string
    name: string
    email: string
  }
  billingEnabled?: boolean
}

export interface PlanChange {
  id: string
  tenantId: string
  fromPlan: string
  toPlan: string
  changeType: 'upgrade' | 'downgrade'
  reason?: string
  effectiveDate: string
  changedBy: string
  createdAt: string
}

export interface AuditLog {
  id: string
  tenantId: string
  userId: string
  action: string
  resource: string
  resourceId?: string
  details: Record<string, unknown>
  ipAddress: string
  userAgent: string
  createdAt: string
  user?: {
    id: string
    name: string
    email: string
  }
  tenant?: {
    id: string
    name: string
  }
}

export interface UsageMetrics {
  tenantId: string
  period: string
  metrics: {
    activeUsers: number
    totalComplaints: number
    completedComplaints: number
    generatedDocuments: number
    storageUsed: number
    apiCalls: number
  }
  date: string
}

export interface TenantFilters {
  search?: string
  plan?: string
  status?: 'active' | 'inactive' | 'suspended' | 'pending'
  dateFrom?: string
  dateTo?: string
}

export interface BatchAction {
  action: 'activate' | 'deactivate' | 'suspend' | 'changePlan' | 'delete'
  tenantIds: string[]
  parameters?: Record<string, unknown>
}

export interface AdminStats {
  totalTenants: number
  activeTenants: number
  revenue: number
  growthRate: number
  topPlans: Array<{
    plan: string
    count: number
    percentage: number
  }>
  usageMetrics: {
    totalUsers: number
    totalComplaints: number
    totalDocuments: number
    totalStorage: number
  }
}
