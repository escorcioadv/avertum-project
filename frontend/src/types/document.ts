// Types for Document module

export const DocumentTemplateStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  DRAFT: 'DRAFT',
} as const

export type DocumentTemplateStatus = typeof DocumentTemplateStatus[keyof typeof DocumentTemplateStatus]

export const DocumentFieldType = {
  TEXT: 'TEXT',
  EMAIL: 'EMAIL',
  NUMBER: 'NUMBER',
  DATE: 'DATE',
  PHONE: 'PHONE',
  SELECT: 'SELECT',
  CHECKBOX: 'CHECKBOX',
  TEXTAREA: 'TEXTAREA',
  FILE: 'FILE',
} as const

export type DocumentFieldType = typeof DocumentFieldType[keyof typeof DocumentFieldType]

export const DocumentLinkStatus = {
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const

export type DocumentLinkStatus = typeof DocumentLinkStatus[keyof typeof DocumentLinkStatus]

export const DocumentSubmissionStatus = {
  PENDING: 'PENDING',
  SUBMITTED: 'SUBMITTED',
  SIGNED: 'SIGNED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const

export type DocumentSubmissionStatus = typeof DocumentSubmissionStatus[keyof typeof DocumentSubmissionStatus]

export const SignatureStatus = {
  PENDING: 'PENDING',
  SIGNED: 'SIGNED',
  DECLINED: 'DECLINED',
  EXPIRED: 'EXPIRED',
} as const

export type SignatureStatus = typeof SignatureStatus[keyof typeof SignatureStatus]

export interface DocumentField {
  id: string
  name: string
  label: string
  type: DocumentFieldType
  required: boolean
  options?: string[] // For SELECT type
  placeholder?: string
  validation?: {
    min?: number
    max?: number
    pattern?: string
    message?: string
  }
  position: {
    x: number
    y: number
    width?: number
    height?: number
  }
}

export type DocumentTemplate = {
  id: string
  name: string
  description?: string | null
  category: string
  version: string
  fields: DocumentField[]
  content?: string // HTML template content
  pdfUrl?: string | null
  isActive: boolean
  tenantId: string // Deprecated - kept for compatibility
  tenantIds?: string[] // Array of tenant IDs with access
  tenants?: Array<{ id: string; name: string }> // Tenant details
  createdAt: string
  updatedAt: string
  [key: string]: any
}

export interface DocumentLink {
  id: string
  templateId: string
  template: Pick<DocumentTemplate, 'id' | 'name' | 'fileName'>
  name: string
  description?: string
  expiresAt?: string
  maxSubmissions?: number
  currentSubmissions: number
  status: DocumentLinkStatus
  token: string
  publicUrl: string
  qrCodeUrl: string
  requiresSignature: boolean
  signatories?: DocumentSignatory[]
  // Sistema de Lembretes
  remindersSent: number
  lastReminderAt?: string
  reminderDays: number[]
  settings: {
    allowMultipleSubmissions: boolean
    showProgress: boolean
    customSuccessMessage?: string
    notifyOnSubmission: boolean
    emailTemplate?: string
  }
  tenantId: string
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface DocumentSignatory {
  id: string
  name: string
  email: string
  role: string
  order: number
  status: SignatureStatus
  signedAt?: string
  declinedAt?: string
  declineReason?: string
}

export interface DocumentSubmission {
  id: string
  linkId: string
  link: Pick<DocumentLink, 'id' | 'name' | 'template' | 'requiresSignature'>
  submitterName: string
  submitterEmail: string
  submitterPhone?: string
  status: DocumentSubmissionStatus
  formData: Record<string, unknown>
  generatedDocumentUrl?: string
  signedDocumentUrl?: string
  hash?: string
  signatories?: DocumentSignatory[]
  submittedAt: string
  completedAt?: string
  ipAddress: string
  userAgent: string
  externalStorage?: Record<string, {
    fileId: string
    uploadedAt: string
    filename: string
  }>
}

export interface CreateTemplateRequest {
  name: string
  description?: string
  category: string
  file?: File // PDF file (optional if content is provided)
  content?: string // HTML content (optional if file is provided)
  fields: Array<{
    name: string
    type: string
    required: boolean
    placeholder?: string
    label?: string
    position?: {
      x: number
      y: number
      width?: number
      height?: number
    }
  }>
  tenantIds?: string[] // IDs das clínicas com acesso (apenas para SUPER_ADMIN)
}

export interface UpdateTemplateRequest {
  name?: string
  description?: string
  category?: string
  content?: string // HTML template content
  status?: DocumentTemplateStatus
  fields?: DocumentField[]
  tenantIds?: string[] // Array of tenant IDs with access (SUPER_ADMIN only)
  isActive?: boolean
}

export interface CreateLinkRequest {
  templateId: string
  name: string
  description?: string
  expiresAt?: string
  maxSubmissions?: number
  requiresSignature: boolean
  signatories?: Omit<DocumentSignatory, 'id' | 'status' | 'signedAt' | 'declinedAt'>[]
  settings: DocumentLink['settings']
}

export interface UpdateLinkRequest {
  name?: string
  description?: string
  expiresAt?: string
  maxSubmissions?: number
  status?: DocumentLinkStatus
  settings?: Partial<DocumentLink['settings']>
}

export interface CreateLinkResponse {
  link: DocumentLink
  publicUrl: string
  qrCode: string
  message: string
}

export interface SubmitDocumentRequest {
  submitterName: string
  submitterEmail: string
  submitterPhone?: string
  formData: Record<string, unknown>
  acceptTerms: boolean
}

export interface DocumentFilters {
  status?: DocumentTemplateStatus | DocumentLinkStatus | DocumentSubmissionStatus
  category?: string
  search?: string
  dateFrom?: string
  dateTo?: string
  createdBy?: string
}

export interface DocumentTemplateListResponse {
  templates: DocumentTemplate[]
  total: number
  totalPages: number
  currentPage: number
  hasNext: boolean
  hasPrev: boolean
}

export interface DocumentLinkListResponse {
  links: DocumentLink[]
  total: number
  totalPages: number
  currentPage: number
  hasNext: boolean
  hasPrev: boolean
}

export interface DocumentSubmissionListResponse {
  submissions: DocumentSubmission[]
  total: number
  totalPages: number
  currentPage: number
  hasNext: boolean
  hasPrev: boolean
}

export interface DocumentStats {
  totalTemplates: number
  activeLinks: number
  totalSubmissions: number
  completedSubmissions: number
  pendingSignatures: number
  submissionsByCategory: Record<string, number>
  monthlySubmissions: Array<{
    month: string
    submissions: number
    completed: number
  }>
}

export interface DocumentPreview {
  templateId: string
  formData: Record<string, unknown>
  previewUrl: string
}

export interface BulkTemplateAction {
  templateIds: string[]
  action: 'activate' | 'deactivate' | 'delete'
}

export interface BulkLinkAction {
  linkIds: string[]
  action: 'activate' | 'expire' | 'delete'
}

export interface ExportDocumentsRequest {
  format: 'csv' | 'xlsx'
  type: 'templates' | 'links' | 'submissions'
  filters?: DocumentFilters
  includeFormData?: boolean
}

export interface DocumentValidationResult {
  valid: boolean
  errors: Array<{
    field: string
    message: string
  }>
}

export interface SignatureRequest {
  submissionId: string
  signatoryEmail: string
  message?: string
}

export interface SignatureStatusUpdate {
  submissionId: string
  signatoryId: string
  status: SignatureStatus
  signedDocument?: string
  declineReason?: string
}
