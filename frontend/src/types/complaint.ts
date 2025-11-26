// Types for Complaint module

export const ComplaintStatus = {
  ABERTA: 'ABERTA',
  EM_ANALISE: 'EM_ANALISE',
  RESOLVIDA: 'RESOLVIDA',
  ENCERRADA: 'ENCERRADA',
} as const

export type ComplaintStatus = typeof ComplaintStatus[keyof typeof ComplaintStatus]

export const ComplaintType = {
  ATENDIMENTO: 'ATENDIMENTO',
  FINANCEIRO: 'FINANCEIRO',
  TRATAMENTO: 'TRATAMENTO',
  ESTRUTURA: 'ESTRUTURA',
  GERAL: 'GERAL',
} as const

export type ComplaintType = typeof ComplaintType[keyof typeof ComplaintType]

export const ComplaintPriority = {
  BAIXA: 'BAIXA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
  URGENTE: 'URGENTE',
} as const

export type ComplaintPriority = typeof ComplaintPriority[keyof typeof ComplaintPriority]

export const ActionType = {
  STATUS_CHANGE: 'STATUS_CHANGE',
  COMMENT: 'COMMENT',
  ASSIGNMENT: 'ASSIGNMENT',
  ATTACHMENT: 'ATTACHMENT',
  EMAIL_SENT: 'EMAIL_SENT',
  SYSTEM_ACTION: 'SYSTEM_ACTION',
} as const

export type ActionType = typeof ActionType[keyof typeof ActionType]

export interface ComplaintAction {
  id: string
  type: ActionType
  message?: string
  details?: Record<string, unknown>
  userId: string
  userName: string
  createdAt: string
}

export interface Complaint {
  id: string
  protocol: string
  patientName: string
  patientEmail?: string
  patientPhone?: string
  type: ComplaintType
  priority: ComplaintPriority
  status: ComplaintStatus
  title?: string
  description: string
  assigneeId?: string
  assigneeName?: string
  slaViolated: boolean
  slaDeadline?: string
  tenantId: string
  createdAt: string
  updatedAt: string
  actions: ComplaintAction[]
  attachments?: ComplaintAttachment[]
}

export interface ComplaintAttachment {
  id: string
  fileName: string
  originalName: string
  mimeType: string
  size: number
  url: string
  createdAt: string
}

export interface CreateComplaintRequest {
  patientName: string
  patientEmail?: string
  patientPhone?: string
  type?: ComplaintType
  priority?: ComplaintPriority
  title?: string
  description: string
  captchaToken: string
  attachments?: File[]
}

export interface UpdateComplaintRequest {
  status?: ComplaintStatus
  priority?: ComplaintPriority
  assigneeId?: string
  title?: string
}

export interface ComplaintActionRequest {
  type: ActionType
  message?: string
  details?: Record<string, unknown>
}

export interface ComplaintFilters {
  status?: ComplaintStatus
  type?: ComplaintType
  priority?: ComplaintPriority
  assigneeId?: string
  slaViolated?: boolean
  search?: string
  dateFrom?: string
  dateTo?: string
}

export interface ComplaintListResponse {
  complaints: Complaint[]
  total: number
  totalPages: number
  currentPage: number
  hasNext: boolean
  hasPrev: boolean
}

export interface ComplaintStats {
  totalComplaints: number
  openComplaints: number
  resolvedComplaints: number
  slaViolations: number
  averageResolutionTime: number
  complaintsByType: Record<string, number>
  monthlyTrend: Array<{
    month: string
    count: number
    resolved: number
  }>
}

export interface PublicComplaintResponse {
  success: true
  protocol: string
  message: string
}

export interface AuthenticatedComplaintResponse {
  complaint: {
    id: string
    protocol: string
    patientName: string
    type: ComplaintType
    priority: ComplaintPriority
    status: ComplaintStatus
    createdAt: string
    slaDeadline?: string
  }
  message: string
}

export interface PublicComplaintDetails {
  protocol: string
  status: ComplaintStatus
  type: ComplaintType
  title?: string
  description: string
  createdAt: string
  updatedAt: string
  timeline: Array<{
    type: string
    message: string
    date: string
  }>
}

export interface BulkActionRequest {
  complaintIds: string[]
  action: 'assign' | 'status' | 'priority'
  value: string
}

export interface ExportRequest {
  format: 'csv' | 'xlsx'
  filters?: ComplaintFilters
  includeActions?: boolean
}
