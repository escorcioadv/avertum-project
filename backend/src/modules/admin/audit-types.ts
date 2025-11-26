// Tipos para Sistema de Auditoria

import type { AuditCategory } from '@/generated/prisma'

// ================================
// AUDIT DATA TYPES
// ================================

export interface AuditLogData {
  id: string
  tenantId?: string
  userId: string
  category: AuditCategory
  action: string
  entityType: string
  entityId: string
  previousData?: Record<string, unknown>
  newData?: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  createdAt: Date

  // Dados relacionados (se incluídos)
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

export interface SecurityEvent {
  id: string
  type:
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'PASSWORD_CHANGED'
    | 'UNAUTHORIZED_ACCESS'
    | 'SUSPICIOUS_ACTIVITY'
  userId?: string
  tenantId?: string
  ipAddress: string
  userAgent: string
  details: Record<string, unknown>
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  createdAt: Date
}

// ================================
// REQUEST TYPES
// ================================

export interface ListAuditLogsQuery {
  page?: number
  limit?: number
  tenantId?: string
  userId?: string
  category?: AuditCategory
  action?: string
  entityType?: string
  entityId?: string
  startDate?: Date
  endDate?: Date
  search?: string
}

export interface ExportAuditLogsQuery {
  tenantId?: string
  category?: AuditCategory
  startDate?: Date
  endDate?: Date
  format?: 'csv' | 'json' | 'xlsx'
}

export interface SecurityEventQuery {
  page?: number
  limit?: number
  type?: string
  severity?: string
  tenantId?: string
  startDate?: Date
  endDate?: Date
}

// ================================
// RESPONSE TYPES
// ================================

export interface AuditLogListResponse {
  logs: AuditLogData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  summary: {
    totalLogs: number
    categoriesBreakdown: Record<string, number>
    actionsBreakdown: Record<string, number>
    entityTypesBreakdown: Record<string, number>
  }
}

export interface SecurityEventListResponse {
  events: SecurityEvent[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  summary: {
    totalEvents: number
    severityBreakdown: Record<string, number>
    typeBreakdown: Record<string, number>
  }
}

export interface AuditStatsResponse {
  overview: {
    totalLogs: number
    logsToday: number
    logsThisWeek: number
    logsThisMonth: number
  }
  categories: {
    category: AuditCategory
    count: number
    percentage: number
  }[]
  actions: {
    action: string
    count: number
    percentage: number
  }[]
  entities: {
    entityType: string
    count: number
    percentage: number
  }[]
  timeline: {
    date: string
    count: number
  }[]
  topUsers: {
    userId: string
    userName: string
    actionCount: number
  }[]
  topTenants: {
    tenantId: string
    tenantName: string
    actionCount: number
  }[]
}

export interface ExportAuditResponse {
  downloadUrl: string
  fileName: string
  format: string
  recordCount: number
  generatedAt: Date
  expiresAt: Date
}

// ================================
// ANALYTICS TYPES
// ================================

export interface AuditAnalytics {
  period: 'day' | 'week' | 'month' | 'year'
  data: {
    date: string
    totalActions: number
    categoriesBreakdown: Record<AuditCategory, number>
    uniqueUsers: number
    uniqueTenants: number
    topActions: {
      action: string
      count: number
    }[]
  }[]
}

export interface UserActivityReport {
  userId: string
  userName: string
  userEmail: string
  tenantId?: string
  tenantName?: string
  period: {
    from: Date
    to: Date
  }
  summary: {
    totalActions: number
    categoriesBreakdown: Record<AuditCategory, number>
    actionsBreakdown: Record<string, number>
    entitiesBreakdown: Record<string, number>
  }
  timeline: {
    date: string
    actions: number
  }[]
  recentActions: AuditLogData[]
}

export interface TenantActivityReport {
  tenantId: string
  tenantName: string
  period: {
    from: Date
    to: Date
  }
  summary: {
    totalActions: number
    activeUsers: number
    categoriesBreakdown: Record<AuditCategory, number>
    actionsBreakdown: Record<string, number>
    entitiesBreakdown: Record<string, number>
  }
  timeline: {
    date: string
    actions: number
    activeUsers: number
  }[]
  topUsers: {
    userId: string
    userName: string
    actionCount: number
  }[]
  recentActions: AuditLogData[]
}

// ================================
// COMPLIANCE TYPES
// ================================

export interface ComplianceReport {
  reportId: string
  type: 'LGPD' | 'SOX' | 'GDPR' | 'CUSTOM'
  period: {
    from: Date
    to: Date
  }
  scope: {
    tenantIds?: string[]
    categories?: AuditCategory[]
    actions?: string[]
  }
  summary: {
    totalEvents: number
    compliantEvents: number
    nonCompliantEvents: number
    complianceRate: number
  }
  findings: {
    type: 'VIOLATION' | 'WARNING' | 'INFO'
    description: string
    count: number
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    recommendations: string[]
  }[]
  generatedAt: Date
  generatedBy: string
}

export interface RetentionPolicy {
  id: string
  name: string
  description: string
  categories: AuditCategory[]
  retentionDays: number
  autoDelete: boolean
  archiveBeforeDelete: boolean
  active: boolean
  createdAt: Date
  updatedAt: Date
}

// ================================
// FILTERING TYPES
// ================================

export interface AuditFilter {
  field: 'category' | 'action' | 'entityType' | 'userId' | 'tenantId' | 'ipAddress' | 'createdAt'
  operator:
    | 'eq'
    | 'ne'
    | 'in'
    | 'nin'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'contains'
    | 'startsWith'
    | 'endsWith'
  value: string | number | boolean | Date | (string | number | boolean | Date)[]
}

export interface AuditSearchCriteria {
  filters: AuditFilter[]
  sort: {
    field: string
    order: 'asc' | 'desc'
  }
  pagination: {
    page: number
    limit: number
  }
  includes?: ('user' | 'tenant')[]
}

// ================================
// ERROR TYPES
// ================================

export enum AuditErrorCode {
  AUDIT_LOG_NOT_FOUND = 'AUDIT_LOG_NOT_FOUND',
  INVALID_FILTER = 'INVALID_FILTER',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',
  EXPORT_FAILED = 'EXPORT_FAILED',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
  RETENTION_POLICY_VIOLATION = 'RETENTION_POLICY_VIOLATION',
}

export interface AuditError extends Error {
  code: AuditErrorCode
  statusCode: number
}

// ================================
// CONFIGURATION TYPES
// ================================

export interface AuditConfiguration {
  enabled: boolean
  defaultRetentionDays: number
  maxExportRecords: number
  allowedExportFormats: ('csv' | 'json' | 'xlsx')[]
  autoArchiveEnabled: boolean
  realTimeAlerts: {
    enabled: boolean
    criticalActions: string[]
    suspiciousPatterns: {
      maxActionsPerMinute: number
      maxFailedLoginsPerHour: number
      unusualLocationAccess: boolean
    }
  }
  compliance: {
    lgpdEnabled: boolean
    gdprEnabled: boolean
    soxEnabled: boolean
    customRules: {
      name: string
      conditions: AuditFilter[]
      action: 'LOG' | 'ALERT' | 'BLOCK'
    }[]
  }
}
