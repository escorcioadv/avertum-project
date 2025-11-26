// Privacy and LGPD Types

export interface ConsentRequest {
  consentType?: ConsentType
  dataTypes?: DataType[]
  purpose?: string
  legalBasis?: string
  retentionPeriod?: number
  isRequired?: boolean
  accepted?: boolean
  dataSubjectName?: string
  dataSubjectEmail?: string
}

export interface Consent {
  id: string
  userId: string
  tenantId: string
  consentType: ConsentType
  dataTypes: DataType[]
  purpose: string
  legalBasis: string
  status: 'granted' | 'revoked' | 'expired'
  grantedAt?: string
  revokedAt?: string
  expiresAt?: string
  metadata?: Record<string, unknown>
}

export interface RevokeConsentData {
  consentId: string
  reason?: string
}

export interface RetentionPolicyRequest {
  name: string
  description: string
  dataTypes: DataType[]
  retentionPeriod: number
  actionAfterRetention: ActionAfterRetention
  isEnabled: boolean
}

export interface RetentionPolicy {
  id: string
  tenantId: string
  name: string
  description: string
  dataTypes: DataType[]
  retentionPeriod: number
  actionAfterRetention: ActionAfterRetention
  isEnabled: boolean
  createdAt: string
  updatedAt: string
}

export interface ExportRequest {
  id: string
  userId: string
  tenantId: string
  requesterType: RequesterType
  requestType: ExportRequestType
  status: ExportRequestStatus
  dataTypes: DataType[]
  purpose: string
  requestedAt: string
  completedAt?: string
  downloadUrl?: string
  expiresAt?: string
}

export interface ExportRequestResponse {
  request: ExportRequest
  downloadUrl?: string
}

export interface AnonymizationRequest {
  dataTypes: DataType[]
  userId?: string
  operation: AnonymizationOperation
  metadata?: Record<string, unknown>
}

export interface AnonymizationResult {
  id: string
  operation: AnonymizationOperation
  affectedRecords: number
  completedAt: string
  metadata?: Record<string, unknown>
}

export interface BulkAnonymizationRequest {
  tenantId: string
  dataTypes: DataType[]
  operation: AnonymizationOperation
  criteria?: Record<string, unknown>
}

export interface ComplianceReport {
  id: string
  tenantId: string
  reportType: 'consent' | 'retention' | 'export' | 'anonymization' | 'general'
  period: {
    start: string
    end: string
  }
  data: Record<string, unknown>
  generatedAt: string
  reportDate?: string
  activeConsents: number
  totalConsents: number
  revokedConsents?: number
  dataSubjects?: number
  exportRequests: {
    pending: number
    completed: number
    failed: number
  }
  retentionPolicies: {
    active: number
    total: number
  }
  anonymizationLogs: {
    lastMonth: number
    total: number
  }
}

export interface PrivacyDashboardData {
  activeConsents: number
  revokedConsents: number
  pendingExportRequests: number
  completedExportRequests: number
  retentionPolicies: number
  recentActivities: PrivacyActivity[]
  alerts: PrivacyAlert[]
}

export interface PrivacyActivity {
  id: string
  type:
    | 'consent_granted'
    | 'consent_revoked'
    | 'export_requested'
    | 'data_anonymized'
    | 'retention_executed'
  description: string
  userId?: string
  timestamp: string
  metadata?: Record<string, unknown>
}

export interface PrivacyAlert {
  id: string
  type: 'consent_expiring' | 'retention_due' | 'export_overdue' | 'compliance_issue'
  severity: 'low' | 'medium' | 'high' | 'critical'
  message: string
  actionRequired: boolean
  createdAt: string
}

export interface ConsentModalProps {
  isOpen: boolean
  onClose: () => void
  onConsent: (data: ConsentRequest) => void
  requiredDataTypes?: DataType[]
  purpose?: string
}

export interface ExportRequestFormData {
  requestType: ExportRequestType
  dataTypes: DataType[]
  purpose: string
}

export interface RetentionPolicyFormData {
  name: string
  description: string
  dataTypes: DataType[]
  retentionPeriod: number
  actionAfterRetention: ActionAfterRetention
  isEnabled: boolean
}

export interface AnonymizationFormData {
  dataTypes: DataType[]
  operation: AnonymizationOperation
  userId?: string
}

// UI State Types
export interface PrivacyUIState {
  loading: boolean
  error: string | null
  success: string | null
}

export interface PrivacyDataState {
  consents: ConsentState
  exports: ExportState
  retention: RetentionState
  compliance: ComplianceState
}

export interface ConsentState {
  consents: Consent[]
  isLoading: boolean
  error?: string
}

export interface ExportState {
  requests: ExportRequest[]
  isLoading: boolean
  error?: string
}

export interface RetentionState {
  policies: RetentionPolicy[]
  isLoading: boolean
  error?: string
}

export interface ComplianceState {
  reports: ComplianceReport[]
  isLoading: boolean
  error?: string
}

export interface PrivacyApiResponse<T = unknown> {
  data: T
  success: boolean
  message?: string
  error?: string
}

export interface PaginatedPrivacyResponse<T = unknown> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
}

// Const objects (enums not allowed with erasableSyntaxOnly)
export const ConsentType = {
  MARKETING: 'marketing',
  ANALYTICS: 'analytics',
  FUNCTIONAL: 'functional',
  NECESSARY: 'necessary',
  THIRD_PARTY: 'third_party',
  PRIVACY_POLICY: 'privacy_policy',
  TERMS_OF_USE: 'terms_of_use',
  DATA_PROCESSING: 'data_processing',
  COOKIES: 'cookies',
} as const
export type ConsentType = typeof ConsentType[keyof typeof ConsentType]

export const DataType = {
  PERSONAL_INFO: 'personal_info',
  CONTACT_INFO: 'contact_info',
  FINANCIAL_DATA: 'financial_data',
  HEALTH_DATA: 'health_data',
  LOCATION_DATA: 'location_data',
  USAGE_DATA: 'usage_data',
  DEVICE_DATA: 'device_data',
  BIOMETRIC_DATA: 'biometric_data',
} as const
export type DataType = typeof DataType[keyof typeof DataType]

export const ActionAfterRetention = {
  DELETE: 'delete',
  ANONYMIZE: 'anonymize',
  ARCHIVE: 'archive',
} as const
export type ActionAfterRetention = typeof ActionAfterRetention[keyof typeof ActionAfterRetention]

export const RequesterType = {
  DATA_SUBJECT: 'data_subject',
  LEGAL_REPRESENTATIVE: 'legal_representative',
  AUTHORIZED_AGENT: 'authorized_agent',
} as const
export type RequesterType = typeof RequesterType[keyof typeof RequesterType]

export const ExportRequestType = {
  FULL_EXPORT: 'full_export',
  PARTIAL_EXPORT: 'partial_export',
  RECTIFICATION: 'rectification',
  PORTABILITY: 'portability',
} as const
export type ExportRequestType = typeof ExportRequestType[keyof typeof ExportRequestType]

export const ExportRequestStatus = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
  EXPIRED: 'expired',
} as const
export type ExportRequestStatus = typeof ExportRequestStatus[keyof typeof ExportRequestStatus]

export const AnonymizationOperation = {
  HASH: 'hash',
  MASK: 'mask',
  GENERALIZE: 'generalize',
  SUPPRESS: 'suppress',
  SUBSTITUTE: 'substitute',
} as const
export type AnonymizationOperation = typeof AnonymizationOperation[keyof typeof AnonymizationOperation]

// Labels and constants
export const CONSENT_TYPE_LABELS = {
  [ConsentType.MARKETING]: 'Marketing',
  [ConsentType.ANALYTICS]: 'Analytics',
  [ConsentType.FUNCTIONAL]: 'Functional',
  [ConsentType.NECESSARY]: 'Necessary',
  [ConsentType.THIRD_PARTY]: 'Third Party',
  [ConsentType.PRIVACY_POLICY]: 'Privacy Policy',
  [ConsentType.TERMS_OF_USE]: 'Terms of Use',
  [ConsentType.DATA_PROCESSING]: 'Data Processing',
  [ConsentType.COOKIES]: 'Cookies',
}

export const DATA_TYPE_LABELS = {
  [DataType.PERSONAL_INFO]: 'Personal Information',
  [DataType.CONTACT_INFO]: 'Contact Information',
  [DataType.FINANCIAL_DATA]: 'Financial Data',
  [DataType.HEALTH_DATA]: 'Health Data',
  [DataType.LOCATION_DATA]: 'Location Data',
  [DataType.USAGE_DATA]: 'Usage Data',
  [DataType.DEVICE_DATA]: 'Device Data',
  [DataType.BIOMETRIC_DATA]: 'Biometric Data',
}

export const EXPORT_STATUS_COLORS = {
  [ExportRequestStatus.PENDING]: 'yellow',
  [ExportRequestStatus.PROCESSING]: 'blue',
  [ExportRequestStatus.COMPLETED]: 'green',
  [ExportRequestStatus.FAILED]: 'red',
  [ExportRequestStatus.EXPIRED]: 'gray',
}

export const REQUESTER_TYPE_LABELS = {
  [RequesterType.DATA_SUBJECT]: 'Data Subject',
  [RequesterType.LEGAL_REPRESENTATIVE]: 'Legal Representative',
  [RequesterType.AUTHORIZED_AGENT]: 'Authorized Agent',
}

export const DATA_CATEGORIES = ['personal_info', 'contact_info', 'financial_data', 'health_data']

export const DATA_CATEGORY_LABELS = {
  personal_info: 'Personal Information',
  contact_info: 'Contact Information',
  financial_data: 'Financial Data',
  health_data: 'Health Data',
}

export const ANONYMIZATION_TABLES = ['users', 'complaints', 'documents', 'audit_logs']

export const ANONYMIZATION_FIELDS = {
  users: ['name', 'email', 'phone', 'document'],
  complaints: ['description', 'contact_info'],
  documents: ['content', 'metadata'],
  audit_logs: ['user_info', 'ip_address'],
}
