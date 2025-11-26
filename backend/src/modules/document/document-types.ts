// Tipos para Sistema de Gestão de Documentos

import type { DocumentStatus, SubmissionStatus } from '@/generated/prisma'

// ================================
// UTILITY TYPES
// ================================

// Tipo para dados de formulário que podem ser string, number, boolean ou array
export type FormDataValue = string | number | boolean | string[] | number[]
export type FormData = Record<string, FormDataValue>

// Tipo para metadados genéricos que podem conter informações diversas
export type MetadataValue = string | number | boolean | Date | null
export type Metadata = Record<string, MetadataValue>

// Tipo para campos customizados
export type CustomFieldValue = string | number | boolean | Date
export type CustomFields = Record<string, CustomFieldValue>

// Tipo para valores de campo validados
export type ValidatedFieldValue = string | number | boolean | Date | null

// ================================
// CORE DATA TYPES
// ================================

export interface DocumentTemplateData {
  id: string
  tenantId: string
  name: string
  description?: string
  category: string
  version: string
  fields: DocumentField[]
  content?: string // HTML template with dynamic fields
  pdfUrl: string
  isActive: boolean
  tenantIds?: string[] // Derived from tenantAccess
  tenants?: Array<{ id: string; name: string }> // Tenant details
  createdAt: Date
  updatedAt: Date
}

export interface DocumentField {
  name: string
  type: 'text' | 'number' | 'email' | 'phone' | 'date' | 'select' | 'checkbox' | 'textarea'
  label: string
  required: boolean
  placeholder?: string
  validation?: FieldValidation
  options?: string[] // For select fields
  defaultValue?: string
  position?: FieldPosition
}

export interface FieldValidation {
  minLength?: number
  maxLength?: number
  pattern?: string
  min?: number
  max?: number
  customMessage?: string
}

export interface FieldPosition {
  page: number
  x: number
  y: number
  width: number
  height: number
}

export interface DocumentLinkData {
  id: string
  tenantId: string
  templateId: string
  token: string
  name?: string
  expiresAt?: Date
  maxUses?: number
  usedCount: number
  isActive: boolean
  template: DocumentTemplateData
  createdAt: Date
  updatedAt: Date
}

export interface DocumentSubmissionData {
  id: string
  tenantId: string
  linkId: string
  formData: FormData
  status: SubmissionStatus
  submitterInfo?: SubmitterInfo
  createdAt: Date
  updatedAt: Date
}

export interface SubmitterInfo {
  name?: string
  email?: string
  phone?: string
  ipAddress?: string
  userAgent?: string
}

export interface DocumentData {
  id: string
  tenantId: string
  submissionId?: string
  name: string
  type: string
  status: DocumentStatus
  pdfUrl?: string
  signedPdfUrl?: string
  signatureProvider?: string
  signatureId?: string
  sha256Hash?: string
  metadata?: Metadata
  createdAt: Date
  updatedAt: Date
  signedAt?: Date
}

// ================================
// REQUEST TYPES
// ================================

export interface CreateTemplateRequest {
  name: string
  description?: string
  category: string
  fields: DocumentField[]
  content?: string // HTML template content
  pdfFile: Express.Multer.File
  tenantIds?: string[] // For multi-tenant access
}

export interface UpdateTemplateRequest {
  name?: string
  description?: string
  category?: string
  content?: string // HTML template content
  fields?: DocumentField[]
  tenantIds?: string[] // Update tenant access
  isActive?: boolean
}

export interface CreateLinkRequest {
  templateId: string
  name?: string
  expiresAt?: Date
  maxUses?: number
  customFields?: Partial<CustomFields> // Pre-fill some fields
}

export interface SubmitDocumentRequest {
  formData: FormData
  submitterInfo?: SubmitterInfo
}

export interface GenerateDocumentRequest {
  submissionId: string
  includeWatermark?: boolean
  customData?: CustomFields
}

export interface SignDocumentRequest {
  documentId: string
  provider: 'docusign' | 'clicksign'
  signers: DocumentSigner[]
  signatureOptions?: SignatureOptions
}

export interface DocumentSigner {
  name: string
  email: string
  role?: string
  order?: number
  authenticationMethod?: 'email' | 'sms' | 'none'
}

export interface SignatureOptions {
  redirectUrl?: string
  callbackUrl?: string
  expirationDays?: number
  reminderDays?: number
  message?: string
}

// ================================
// RESPONSE TYPES
// ================================

export interface CreateTemplateResponse {
  template: DocumentTemplateData
  message: string
}

export interface TemplateListResponse {
  templates: DocumentTemplateData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface CreateLinkResponse {
  link: DocumentLinkData
  publicUrl: string
  qrCode?: string
  message: string
}

export interface LinkListResponse {
  links: DocumentLinkData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface DocumentFormResponse {
  template: {
    id: string
    name: string
    description?: string
    category: string
    fields: DocumentField[]
  }
  link: {
    id: string
    name?: string
    expiresAt?: Date
    maxUses?: number
    usedCount: number
  }
  preFilledData?: FormData
}

export interface SubmitDocumentResponse {
  submission: DocumentSubmissionData
  document?: DocumentData
  message: string
}

export interface DocumentListResponse {
  documents: DocumentData[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface SignatureStatusResponse {
  documentId: string
  status: DocumentStatus
  signatureId?: string
  signedAt?: Date
  signedPdfUrl?: string
  signers: SignerStatus[]
}

export interface SignerStatus {
  name: string
  email: string
  status: 'pending' | 'signed' | 'declined'
  signedAt?: Date
  declinedReason?: string
}

export interface DocumentStatsResponse {
  totalTemplates: number
  activeTemplates: number
  totalLinks: number
  activeLinks: number
  totalSubmissions: number
  pendingDocuments: number
  signedDocuments: number
  templateUsage: Array<{
    templateId: string
    templateName: string
    usageCount: number
  }>
  monthlyTrend: Array<{
    month: string
    submissions: number
    completions: number
  }>
}

// ================================
// PDF PROCESSING TYPES
// ================================

export interface PDFFieldInfo {
  name: string
  type: string
  value?: string
  options?: string[]
  required?: boolean
  readonly?: boolean
  page: number
  coordinates: {
    x: number
    y: number
    width: number
    height: number
  }
}

export interface PDFProcessingResult {
  success: boolean
  outputPath?: string
  outputBuffer?: Buffer
  error?: string
  fieldCount?: number
  pageCount?: number
}

export interface PDFAnalysisResult {
  fields: PDFFieldInfo[]
  pageCount: number
  hasSignatureFields: boolean
  formType: 'acroform' | 'xfa' | 'none'
  metadata: {
    title?: string
    author?: string
    creator?: string
    producer?: string
    creationDate?: Date
    modificationDate?: Date
  }
}

// ================================
// DIGITAL SIGNATURE TYPES
// ================================

export interface DocuSignConfig {
  accountId: string
  integrationKey: string
  secretKey: string
  privateKey: string
  environment: 'sandbox' | 'production'
}

export interface ClickSignConfig {
  accessToken: string
  environment: 'sandbox' | 'production'
}

export interface SignatureWebhookPayload {
  event: string
  documentId: string
  status: string
  signedAt?: string
  signedPdfUrl?: string
  signers: Array<{
    email: string
    status: string
    signedAt?: string
  }>
  metadata: Metadata
}

// ================================
// VALIDATION TYPES
// ================================

export interface DocumentValidation {
  isValid: boolean
  errors: string[]
  warnings?: string[]
}

export interface FieldValidationResult {
  field: string
  isValid: boolean
  error?: string
  value?: ValidatedFieldValue
}

// ================================
// ERROR TYPES
// ================================

export enum DocumentErrorCode {
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  LINK_NOT_FOUND = 'LINK_NOT_FOUND',
  LINK_EXPIRED = 'LINK_EXPIRED',
  LINK_EXHAUSTED = 'LINK_EXHAUSTED',
  INVALID_PDF = 'INVALID_PDF',
  PDF_PROCESSING_FAILED = 'PDF_PROCESSING_FAILED',
  FIELD_VALIDATION_FAILED = 'FIELD_VALIDATION_FAILED',
  SIGNATURE_FAILED = 'SIGNATURE_FAILED',
  WEBHOOK_VERIFICATION_FAILED = 'WEBHOOK_VERIFICATION_FAILED',
  PROVIDER_UNAVAILABLE = 'PROVIDER_UNAVAILABLE',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  TEMPLATE_VERSION_CONFLICT = 'TEMPLATE_VERSION_CONFLICT',
  SUBMISSION_NOT_FOUND = 'SUBMISSION_NOT_FOUND',
  DOCUMENT_NOT_FOUND = 'DOCUMENT_NOT_FOUND',
  INVALID_FORM_DATA = 'INVALID_FORM_DATA',
  CREATE_FAILED = 'CREATE_FAILED',
  UPDATE_FAILED = 'UPDATE_FAILED',
  DELETE_FAILED = 'DELETE_FAILED',
  FETCH_FAILED = 'FETCH_FAILED',
  // Document Reminder Error Codes
  NO_ADMIN_USERS = 'NO_ADMIN_USERS',
  EMAIL_SEND_FAILED = 'EMAIL_SEND_FAILED',
  REMINDER_SEND_FAILED = 'REMINDER_SEND_FAILED',
  INVALID_REMINDER_DAYS = 'INVALID_REMINDER_DAYS',
}

export interface DocumentError extends Error {
  code: DocumentErrorCode
  statusCode: number
}

// ================================
// ANALYTICS TYPES
// ================================

export interface DocumentAnalytics {
  tenantId: string
  period: 'day' | 'week' | 'month' | 'quarter' | 'year'
  metrics: {
    templatesCreated: number
    linksGenerated: number
    documentsSubmitted: number
    documentsCompleted: number
    averageCompletionTime: number // in minutes
    completionRate: number // percentage
  }
  performance: {
    popularTemplates: Array<{
      templateId: string
      name: string
      usageCount: number
    }>
    conversionRates: Array<{
      templateId: string
      linkClicks: number
      submissions: number
      completions: number
      conversionRate: number
    }>
  }
}

// ================================
// WEBHOOK TYPES
// ================================

export interface DocumentWebhookPayload {
  event: 'document.created' | 'document.submitted' | 'document.signed' | 'document.completed'
  document: DocumentData
  submission?: DocumentSubmissionData
  timestamp: Date
  metadata?: Metadata
}

// ================================
// INTEGRATION TYPES
// ================================

export interface QRCodeOptions {
  size: number
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H'
  margin: number
  format: 'png' | 'svg'
  color: {
    dark: string
    light: string
  }
}

export interface NotificationSettings {
  emailEnabled: boolean
  smsEnabled: boolean
  webhookEnabled: boolean
  templates: {
    linkGenerated?: string
    documentSubmitted?: string
    documentSigned?: string
    reminderEmail?: string
  }
}
