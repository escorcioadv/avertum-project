// Tipos para Sistema de Gestão de Reclamações

import type { ActionType, ComplaintStatus, ComplaintType, Priority } from '@/generated/prisma'

// ================================
// UTILITY TYPES
// ================================

// Tipo para detalhes de ações que podem conter diferentes tipos de informações
export type ActionDetails = {
  oldValue?: string | number | boolean
  newValue?: string | number | boolean
  field?: string
  reason?: string
  duration?: number
  assigneeId?: string
  assigneeName?: string
  statusFrom?: ComplaintStatus
  statusTo?: ComplaintStatus
  priorityFrom?: Priority
  priorityTo?: Priority
  additionalInfo?: string
}

// ================================
// CORE DATA TYPES
// ================================

export interface ComplaintData {
  id: string
  protocol: string
  patientName: string
  patientEmail?: string
  patientPhone?: string
  type: ComplaintType
  title?: string
  description: string
  priority: Priority
  status: ComplaintStatus
  assignee?: {
    id: string
    name: string
    email: string
  }
  createdAt: Date
  updatedAt: Date
  resolvedAt?: Date
  closedAt?: Date
  slaDeadline?: Date
  slaViolated: boolean
  attachments: string[]
  aiCategory?: string
  aiConfidence?: number
  isAiClassified: boolean
}

export interface ComplaintSummary {
  id: string
  protocol: string
  patientName: string
  patientEmail?: string
  patientPhone?: string
  type: ComplaintType
  title?: string
  priority: Priority
  status: ComplaintStatus
  assignee?: {
    id: string
    name: string
    email: string
  }
  actionCount: number
  createdAt: Date
  updatedAt: Date
  slaDeadline?: Date
  slaViolated: boolean
  aiCategory?: string
  aiConfidence?: number
}

export interface ComplaintAction {
  id: string
  type: ActionType
  message?: string
  details?: ActionDetails
  user?: {
    id: string
    name: string
    email: string
  }
  createdAt: Date
}

export interface PublicComplaintAction {
  type: ActionType
  message?: string
  createdAt: Date
}

// ================================
// REQUEST TYPES
// ================================

export interface CreateComplaintRequest {
  tenantId: string
  patientName: string
  patientEmail?: string
  patientPhone?: string
  type?: ComplaintType
  title?: string
  description: string
  attachments?: Express.Multer.File[]
  captchaToken?: string
}

export interface CreateFromNPSRequest {
  tenantId: string
  npsResponseId: string
  patientName: string
  patientEmail?: string
  score: number
  comment?: string
  surveyName?: string
  channel?: string
}

export interface UpdateComplaintRequest {
  status?: ComplaintStatus
  priority?: Priority
  assigneeId?: string
  title?: string
}

export interface ComplaintActionRequest {
  type: ActionType
  message?: string
  details?: ActionDetails
}

export interface ComplaintFilters {
  status?: ComplaintStatus
  type?: ComplaintType
  priority?: Priority
  assigneeId?: string
  slaViolated?: boolean
  search?: string
  dateFrom?: Date
  dateTo?: Date
}

export interface TimelineFilters {
  eventTypes?: ActionType[]
  dateFrom?: Date
  dateTo?: Date
  authorId?: string
  search?: string
}

export interface BulkActionRequest {
  complaintIds: string[]
  action: 'assign' | 'status' | 'priority'
  value: string
}

// ================================
// RESPONSE TYPES
// ================================

export interface CreateComplaintResponse {
  complaint: {
    id: string
    protocol: string
    patientName: string
    type: ComplaintType
    priority: Priority
    status: ComplaintStatus
    createdAt: Date
    slaDeadline?: Date
  }
  message: string
}

export interface ComplaintListResponse {
  complaints: ComplaintSummary[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ComplaintDetailResponse {
  complaint: ComplaintData
  actions?: ComplaintAction[] | PublicComplaintAction[]
}

export interface TimelineResponse {
  complaintId: string
  actions: ComplaintAction[]
  totalCount: number
  filteredCount: number
}

export interface UpdateComplaintResponse {
  complaint: {
    id: string
    protocol: string
    status: ComplaintStatus
    priority: Priority
    assigneeId?: string
    updatedAt: Date
  }
  message: string
}

export interface ComplaintStatsResponse {
  totalComplaints: number
  openComplaints: number
  resolvedComplaints: number
  slaViolations: number
  averageResolutionTime: number // in hours
  complaintsByType: Record<ComplaintType, number>
  complaintsByStatus: Record<ComplaintStatus, number>
  complaintsByPriority: Record<Priority, number>
  monthlyTrend: {
    month: string
    count: number
    resolved: number
  }[]
}

export interface SLAReport {
  totalComplaints: number
  onTimeResolutions: number
  lateResolutions: number
  averageResolutionTime: number
  slaComplianceRate: number
  violationsByType: Record<ComplaintType, number>
}

// ================================
// SLA CONFIGURATION
// ================================

export interface SLAConfig {
  tenantId: string
  rules: SLARule[]
  businessHours: BusinessHours
  escalationRules: EscalationRule[]
}

export interface SLARule {
  complaintType: ComplaintType
  priority: Priority
  responseTime: number // in hours
  resolutionTime: number // in hours
}

export interface BusinessHours {
  enabled: boolean
  timezone: string
  schedule: {
    monday: TimeSlot
    tuesday: TimeSlot
    wednesday: TimeSlot
    thursday: TimeSlot
    friday: TimeSlot
    saturday?: TimeSlot
    sunday?: TimeSlot
  }
  holidays: Date[]
}

export interface TimeSlot {
  start: string // HH:MM format
  end: string // HH:MM format
}

export interface EscalationRule {
  id: string
  condition: 'sla_violation' | 'high_priority' | 'unassigned'
  threshold: number // hours
  actions: EscalationAction[]
}

export interface EscalationAction {
  type: 'email' | 'sms' | 'webhook'
  target: string
  template?: string
}

// ================================
// AI CLASSIFICATION
// ================================

export interface AIClassificationRequest {
  description: string
  title?: string
}

export interface AIClassificationResponse {
  category: string
  confidence: number
  reasoning: string
  suggestedPriority: Priority
  suggestedActions: string[]
}

export interface AIClassificationLog {
  id: string
  complaintId: string
  request: AIClassificationRequest
  response: AIClassificationResponse
  model: string
  processingTime: number
  createdAt: Date
}

// ================================
// NOTIFICATION TYPES
// ================================

export interface NotificationTemplate {
  id: string
  name: string
  type: 'email' | 'sms' | 'whatsapp'
  subject?: string
  template: string
  variables: string[]
}

export interface NotificationSetting {
  tenantId: string
  emailEnabled: boolean
  smsEnabled: boolean
  whatsappEnabled: boolean
  templates: Record<string, string> // template name -> template id
}

export interface NotificationLog {
  id: string
  complaintId: string
  type: 'email' | 'sms' | 'whatsapp'
  recipient: string
  template: string
  status: 'pending' | 'sent' | 'failed'
  sentAt?: Date
  errorMessage?: string
}

// ================================
// EXPORT TYPES
// ================================

export interface ExportRequest {
  format: 'pdf' | 'csv' | 'xlsx'
  filters?: ComplaintFilters
  template?: string
  includeActions?: boolean
  includeAttachments?: boolean
}

export interface ExportResponse {
  fileUrl: string
  fileName: string
  fileSize: number
  hash: string
  expiresAt: Date
}

export interface DossierRequest {
  complaintId: string
  includeAttachments: boolean
  digitalSignature: boolean
  watermark?: string
}

// ================================
// ERROR TYPES
// ================================

export enum ComplaintErrorCode {
  COMPLAINT_NOT_FOUND = 'COMPLAINT_NOT_FOUND',
  INVALID_PROTOCOL = 'INVALID_PROTOCOL',
  INVALID_ASSIGNEE = 'INVALID_ASSIGNEE',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  CAPTCHA_FAILED = 'CAPTCHA_FAILED',
  FILE_TOO_LARGE = 'FILE_TOO_LARGE',
  UNSUPPORTED_FILE_TYPE = 'UNSUPPORTED_FILE_TYPE',
  SLA_CONFIG_INVALID = 'SLA_CONFIG_INVALID',
  AI_SERVICE_UNAVAILABLE = 'AI_SERVICE_UNAVAILABLE',
  NOTIFICATION_FAILED = 'NOTIFICATION_FAILED',
  EXPORT_FAILED = 'EXPORT_FAILED',
  CREATE_FAILED = 'CREATE_FAILED',
  UPDATE_FAILED = 'UPDATE_FAILED',
  DELETE_FAILED = 'DELETE_FAILED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
}

export interface ComplaintError extends Error {
  code: ComplaintErrorCode
  statusCode: number
}

// ================================
// VALIDATION TYPES
// ================================

export interface ComplaintValidation {
  isValid: boolean
  errors: string[]
}

export interface CreateComplaintValidation extends ComplaintValidation {
  data?: CreateComplaintRequest
}

export interface UpdateComplaintValidation extends ComplaintValidation {
  data?: UpdateComplaintRequest
}

// ================================
// WEBHOOK TYPES
// ================================

export interface ComplaintWebhookPayload {
  event: 'complaint.created' | 'complaint.updated' | 'complaint.resolved' | 'complaint.sla_violated'
  complaint: ComplaintData
  timestamp: Date
  changes?: Partial<ComplaintData>
  action?: ComplaintAction
}

// ================================
// INTEGRATION TYPES
// ================================

export interface CaptchaVerification {
  token: string
  remoteip?: string
}

export interface CaptchaResponse {
  success: boolean
  challenge_ts?: string
  hostname?: string
  'error-codes'?: string[]
}

export interface FileUploadConfig {
  maxSize: number // in bytes
  allowedTypes: string[]
  virusScan: boolean
  storageProvider: 'local' | 's3' | 'gcs'
}

export interface EmailConfig {
  provider: 'sendgrid' | 'ses' | 'mailgun'
  templates: Record<string, string>
  fromEmail: string
  fromName: string
}

// ================================
// ANALYTICS TYPES
// ================================

export interface ComplaintAnalytics {
  tenantId: string
  period: 'day' | 'week' | 'month' | 'quarter' | 'year'
  metrics: {
    totalComplaints: number
    newComplaints: number
    resolvedComplaints: number
    slaViolations: number
    averageResolutionTime: number
    customerSatisfaction: number
  }
  trends: {
    complaintsGrowth: number // percentage
    resolutionTimeImprovement: number
    slaComplianceRate: number
  }
  breakdowns: {
    byType: Record<ComplaintType, number>
    byStatus: Record<ComplaintStatus, number>
    byPriority: Record<Priority, number>
    byAssignee: Array<{
      userId: string
      userName: string
      count: number
      avgResolutionTime: number
    }>
  }
}

export interface ComplaintHeatmap {
  date: string
  hour: number
  count: number
  priority: 'low' | 'medium' | 'high'
}

export interface SentimentAnalysis {
  complaintId: string
  sentiment: 'positive' | 'neutral' | 'negative'
  score: number // -1 to 1
  keywords: string[]
  emotions: Record<string, number>
  suggestions: string[]
}

// ================================
// CHAT MESSAGE TYPES
// ================================

export interface ChatMessageResponse {
  id: string
  message: string
  createdAt: Date
  user: {
    id: string
    name: string
    email: string
  } | null
  isFromPatient: boolean
  isRead: boolean
}

export interface ChatMessagesListResponse {
  messages: ChatMessageResponse[]
  total: number
  unreadCount?: number
}

export interface UnreadCountsResponse {
  [complaintId: string]: number
}

export interface MarkMessagesAsReadRequest {
  messageIds: string[] | 'all'
}
