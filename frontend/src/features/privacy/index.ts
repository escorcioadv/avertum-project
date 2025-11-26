/**
 * Módulo de Privacidade e LGPD - Exports principais
 */

// Componentes
export { ComplianceReport } from './components/compliance-report'
export { ConsentModal, QuickConsent } from './components/consent-modal'
export { PrivacyDashboard } from './components/privacy-dashboard'

// Hooks
export {
  useAnonymizeData,
  useAnonymizeTenantData,
  useComplianceReport,
  useConsents,
  useCreateConsent,
  useCreateExportRequest,
  useCreateRetentionPolicy,
  useExecuteRetentionPolicies,
  useExportRequests,
  usePrivacy,
  useProcessExportRequest,
  usePublicConsent,
  usePublicExportRequest,
  useRetentionPolicies,
  useRevokeConsent,
} from './hooks/use-privacy'

// Serviços
export { PrivacyApiService } from './services/privacy-api'

// Tipos
export type {
  AnonymizationFormData,
  AnonymizationRequest,
  AnonymizationResult,
  BulkAnonymizationRequest,
  ComplianceReport as ComplianceReportType,
  ComplianceState,
  Consent,
  ConsentModalProps,
  ConsentRequest,
  ConsentState,
  ExportRequest,
  ExportRequestFormData,
  ExportRequestResponse,
  ExportState,
  PaginatedPrivacyResponse,
  PrivacyActivity,
  PrivacyAlert,
  PrivacyApiResponse,
  PrivacyDashboardData,
  PrivacyUIState,
  RetentionPolicy,
  RetentionPolicyFormData,
  RetentionPolicyRequest,
  RetentionState,
  RevokeConsentData,
} from './types'

export {
  ActionAfterRetention,
  ANONYMIZATION_FIELDS,
  ANONYMIZATION_TABLES,
  AnonymizationOperation,
  CONSENT_TYPE_LABELS,
  ConsentType,
  DATA_CATEGORIES,
  DATA_CATEGORY_LABELS,
  DATA_TYPE_LABELS,
  DataType,
  EXPORT_STATUS_COLORS,
  ExportRequestStatus,
  ExportRequestType,
  REQUESTER_TYPE_LABELS,
  RequesterType,
} from './types'
