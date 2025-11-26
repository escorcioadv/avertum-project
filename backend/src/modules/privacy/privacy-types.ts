/**
 * Tipos para o módulo de Privacidade e LGPD
 */

import type {
  ActionAfterRetention,
  AnonymizationOperation,
  ConsentType,
  DataType,
  ExportRequestStatus,
  ExportRequestType,
  RequesterType,
} from '../../generated/prisma'

// ================================
// CONSENT TYPES
// ================================

export interface CreateConsentRequest {
  consentType: ConsentType
  accepted: boolean
  dataSubjectName?: string
  dataSubjectEmail?: string
  version?: string
}

export interface ConsentResponse {
  id: string
  consentType: ConsentType
  accepted: boolean
  version: string
  createdAt: Date
  revokedAt?: Date
  dataSubjectName?: string
  dataSubjectEmail?: string
}

export interface RevokeConsentRequest {
  consentId: string
  reason?: string
}

// ================================
// DATA RETENTION TYPES
// ================================

export interface CreateRetentionPolicyRequest {
  dataType: DataType
  retentionDays: number
  actionAfterRetention: ActionAfterRetention
  gracePeriodDays?: number
  notifyBeforeDays?: number[]
}

export interface RetentionPolicyResponse {
  id: string
  dataType: DataType
  retentionDays: number
  actionAfterRetention: ActionAfterRetention
  gracePeriodDays: number
  notifyBeforeDays?: number[]
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

// ================================
// DATA EXPORT TYPES
// ================================

export interface CreateExportRequestData {
  requesterName: string
  requesterEmail: string
  requesterType: RequesterType
  requestType: ExportRequestType
  dataCategories: string[]
  dateRange?: {
    from: string
    to: string
  }
  reason?: string
}

export interface ExportRequestResponse {
  id: string
  requesterName: string
  requesterEmail: string
  requesterType: RequesterType
  requestType: ExportRequestType
  dataCategories: string[]
  status: ExportRequestStatus
  reason?: string
  fileUrl?: string
  fileSize?: number
  sha256Hash?: string
  createdAt: Date
  processedAt?: Date
  expiresAt?: Date
}

export interface ProcessExportRequest {
  requestId: string
  includeCategories: string[]
  excludeCategories?: string[]
  format?: 'json' | 'csv' | 'pdf'
}

// ================================
// ANONYMIZATION TYPES
// ================================

export interface AnonymizeDataRequest {
  tableName: string
  operation: AnonymizationOperation
  fieldsToAnonymize: string[]
  preserveStats?: boolean
  whereConditions?: Record<string, unknown>
  reason?: string
}

export interface AnonymizationResult {
  tableName: string
  recordsAffected: number
  operation: AnonymizationOperation
  fieldsAnonymized: string[]
  preserveStats: boolean
  executedAt: Date
  logId: string
}

export interface BulkAnonymizationRequest {
  tenantId: string
  operations: AnonymizeDataRequest[]
  reason: string
}

// ================================
// COMPLIANCE TYPES
// ================================

export interface ComplianceReport {
  tenantId: string
  reportDate: Date
  totalConsents: number
  activeConsents: number
  revokedConsents: number
  exportRequests: {
    total: number
    pending: number
    completed: number
    failed: number
  }
  retentionPolicies: {
    total: number
    active: number
    inactive: number
  }
  anonymizationLogs: {
    total: number
    lastMonth: number
  }
  dataSubjects: {
    totalUsers: number
    totalPatients: number
  }
}

export interface DataSubjectRights {
  hasRightToAccess: boolean
  hasRightToRectification: boolean
  hasRightToErasure: boolean
  hasRightToPortability: boolean
  hasRightToRestriction: boolean
  hasRightToObject: boolean
}

export interface PrivacySettings {
  tenantId: string
  cookieConsentRequired: boolean
  emailMarketingOptIn: boolean
  dataRetentionDays: number
  automaticAnonymization: boolean
  exportRequestNotifications: boolean
  privacyOfficerEmail: string
  dpoContact?: string
}

// ================================
// API RESPONSE TYPES
// ================================

export interface PrivacyApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  metadata?: {
    total?: number
    page?: number
    limit?: number
  }
}

export interface PaginatedPrivacyResponse<T> extends PrivacyApiResponse<T[]> {
  metadata: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

// ================================
// VALIDATION SCHEMAS
// ================================

export interface ConsentValidation {
  consentType: ConsentType
  isRequired: boolean
  minimumAge?: number
  parentalConsentRequired?: boolean
  expirationDays?: number
}

export interface DataExportValidation {
  maxRequestsPerDay: number
  maxFileSizeMB: number
  allowedFormats: string[]
  retentionDaysForFiles: number
}

// ================================
// BACKGROUND JOB TYPES
// ================================

export interface RetentionPolicyJob {
  tenantId?: string
  policyId: string
  dryRun?: boolean
}

export interface ExportGenerationJob {
  requestId: string
  tenantId: string
  userId?: string
  format: 'json' | 'csv' | 'pdf'
}

export interface AnonymizationJob {
  tenantId: string
  trigger: 'manual' | 'retention_policy' | 'deletion_request'
  operations: AnonymizeDataRequest[]
}

// ================================
// AUDIT TYPES
// ================================

export interface PrivacyAuditEvent {
  tenantId: string
  userId?: string
  action:
    | 'consent_given'
    | 'consent_revoked'
    | 'export_requested'
    | 'data_anonymized'
    | 'policy_created'
    | 'policy_updated'
  entityType: 'consent' | 'export_request' | 'retention_policy' | 'anonymization_log'
  entityId: string
  details: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  timestamp: Date
}
