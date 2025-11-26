// Tipos para Sistema de Gestão de Tenants

import type { TenantStatus } from '@/generated/prisma'
import type { PlanLimits } from '@/plugins/tenant-plugin'

// ================================
// TENANT DATA TYPES
// ================================

export interface TenantData {
  id: string
  name: string
  cnpj: string | null
  email: string
  phone: string | null
  address: object | null
  status: TenantStatus
  plan: string
  planLimits: PlanLimits
  emailAdmin: string | null
  trialEndDate: Date | null
  suspensionDate: Date | null
  suspensionReason: string | null
  createdAt: Date
  updatedAt: Date
}

export interface TenantUsage {
  users: number
  complaints: number
  documents: number
  npsSurveys: number
  storageMB: number
  apiCallsMonth: number
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

// ================================
// REQUEST TYPES
// ================================

export interface CreateTenantRequest {
  name: string
  cnpj?: string
  email: string
  phone?: string
  address?: object
  plan: string
  planLimits?: PlanLimits
  status?: TenantStatus
  emailAdmin?: string
  trialEndDate?: Date
  password?: string // Password for admin user creation
}

export interface TenantAdminData extends TenantData {
  endereco: object
  limites: PlanLimits
  data_trial_fim?: Date
  data_suspensao?: Date
  motivo_suspensao?: string
}

export interface UpdateTenantRequest {
  name?: string
  cnpj?: string
  email?: string
  phone?: string
  address?: object
  plan?: string
  planLimits?: PlanLimits
  status?: TenantStatus
  emailAdmin?: string
  trialEndDate?: Date
  suspensionReason?: string
}

export interface ListTenantsQuery {
  page?: number
  limit?: number
  search?: string
  status?: TenantStatus
  plan?: string
}

export interface ChangePlanRequest {
  plan: string
  customLimits?: PlanLimits
}

export interface SuspendTenantRequest {
  reason?: string
}

// ================================
// RESPONSE TYPES
// ================================

export interface CreateTenantResponse {
  tenant: TenantData
  message: string
}

export interface UpdateTenantResponse {
  tenant: TenantData
  message: string
}

export interface TenantDetailResponse {
  tenant: TenantData
  usage: TenantUsage
}

export interface TenantListResponse {
  tenants: TenantData[]
  pagination: PaginationMeta
}

export interface TenantUsageResponse {
  tenantId: string
  usage: TenantUsage
  limits: PlanLimits
  utilizationPercentage: {
    users: number
    complaints: number
    documents: number
    npsSurveys: number
    storageMB: number
    apiCallsMonth: number
  }
}

export interface TenantStatsResponse {
  totalTenants: number
  activeTenants: number
  suspendedTenants: number
  cancelledTenants: number
  planDistribution: Record<string, number>
  newTenantsThisMonth: number
  totalRevenue: number
}

// ================================
// ERROR TYPES
// ================================

export enum TenantErrorCode {
  TENANT_NOT_FOUND = 'TENANT_NOT_FOUND',
  CNPJ_ALREADY_EXISTS = 'CNPJ_ALREADY_EXISTS',
  INVALID_CNPJ = 'INVALID_CNPJ',
  INVALID_PLAN = 'INVALID_PLAN',
  INVALID_DATA = 'INVALID_DATA',
  PLAN_LIMIT_EXCEEDED = 'PLAN_LIMIT_EXCEEDED',
  CREATE_FAILED = 'CREATE_FAILED',
  UPDATE_FAILED = 'UPDATE_FAILED',
  DELETE_FAILED = 'DELETE_FAILED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  TENANT_INACTIVE = 'TENANT_INACTIVE',
}

export interface TenantError extends Error {
  code: TenantErrorCode
  statusCode: number
}

// ================================
// VALIDATION SCHEMAS
// ================================

export interface TenantValidation {
  isValid: boolean
  errors: string[]
}

export interface CreateTenantValidation extends TenantValidation {
  data?: CreateTenantRequest
}

export interface UpdateTenantValidation extends TenantValidation {
  data?: UpdateTenantRequest
}

// ================================
// WEBHOOK TYPES
// ================================

export interface TenantWebhookPayload {
  event:
    | 'tenant.created'
    | 'tenant.updated'
    | 'tenant.suspended'
    | 'tenant.activated'
    | 'tenant.deleted'
  tenant: TenantData
  timestamp: Date
  changes?: Partial<TenantData> // For update events
}

// ================================
// ANALYTICS TYPES
// ================================

export interface TenantAnalytics {
  tenantId: string
  period: 'day' | 'week' | 'month' | 'year'
  metrics: {
    complaintsCreated: number
    complaintsResolved: number
    documentsGenerated: number
    npsScore: number
    npsResponses: number
    userActivity: number
    apiCalls: number
    storageUsed: number
  }
  trends: {
    complaintsGrowth: number // Percentage
    documentsGrowth: number
    npsImprovement: number
    userGrowth: number
  }
}

export interface TenantHealthScore {
  tenantId: string
  score: number // 0-100
  factors: {
    planUtilization: number
    userActivity: number
    complaintResolutionTime: number
    npsScore: number
    paymentStatus: number
  }
  recommendations: string[]
  riskLevel: 'low' | 'medium' | 'high'
}

// ================================
// PLAN MANAGEMENT TYPES
// ================================

export interface PlanFeatureMatrix {
  [planName: string]: {
    features: string[]
    limits: PlanLimits
    price: number
    currency: string
    billingCycle: 'monthly' | 'yearly'
    popular?: boolean
    enterprise?: boolean
  }
}

export interface PlanUpgradeAnalysis {
  currentPlan: string
  suggestedPlan: string
  reason: string
  estimatedSavings?: number
  requiredUpgrade?: boolean
  utilizationWarnings: string[]
}

// ================================
// AUDIT TYPES
// ================================

export interface TenantAuditLog {
  id: string
  tenantId: string
  action: string
  performedBy: string // User ID
  performedByName: string
  details: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  timestamp: Date
}

export interface TenantAuditResponse {
  logs: TenantAuditLog[]
  pagination: PaginationMeta
}

// ================================
// ADMIN SPECIFIC TYPES
// ================================

export interface AdminTenantData {
  id: string
  name: string                    // ← Era "nome"
  cnpj: string
  emailAdmin: string              // ← Era "email_admin"
  phone: string                   // ← Era "telefone"
  address: object                 // ← Era "endereco"
  plan: string                    // ← Era "plano"
  status: 'active' | 'suspended' | 'cancelled' | 'trial'  // ← lowercase inglês
  limits: TenantLimits | null     // ← Era "limites"
  trialEndDate?: string           // ← Era "data_trial_fim", agora ISO string
  suspensionDate?: string         // ← Era "data_suspensao", agora ISO string
  suspensionReason?: string       // ← Era "motivo_suspensao"
  // Novos campos de acesso manual (bypass de verificação de pagamento)
  manualAccessGranted?: boolean   // ← NOVO: Se acesso manual está liberado
  manualAccessGrantedBy?: string | null  // ← NOVO: ID do SUPER_ADMIN que liberou
  manualAccessGrantedAt?: string | null  // ← NOVO: Timestamp de quando foi liberado (ISO string)
  manualAccessReason?: string | null     // ← NOVO: Justificativa obrigatória para LGPD
  manualAccessGrantor?: {         // ← NOVO: Dados do admin que liberou
    id: string
    name: string
    email: string
  }
  billingEnabled?: boolean        // ← NOVO: Se verificação de billing está ativa
  createdAt: string               // ← NOVO (estava faltando)
  updatedAt: string               // ← NOVO (estava faltando)
  usersCount?: number             // ← NOVO (para compatibilidade)
  complaintsCount?: number        // ← NOVO (para compatibilidade)
}

export interface TenantLimits {
  usuarios: number
  reclamacoes_mes: number
  documentos_mes: number
  nps_mes: number
  armazenamento_gb: number
  whatsapp_envios: number
  cursos_ativos: number
}

export interface TenantUsageData {
  users_count: number
  complaints_this_month: number
  documents_this_month: number
  nps_this_month: number
  storage_used_gb: number
  whatsapp_sent_this_month: number
  active_courses: number
}

export interface SuspendTenantData {
  reason: string
  suspendedAt: Date
}

export interface TenantStatusChange {
  previousStatus: TenantStatus
  newStatus: TenantStatus
  reason?: string
  changedBy: string
  changedAt: Date
}
