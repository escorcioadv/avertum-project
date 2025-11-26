// Serviço para APIs de Auditoria e Logs do Sistema
import { apiClient } from './api'

export interface AuditLog {
  id: string
  userId: string
  userName: string
  tenantId?: string
  tenantName?: string
  action: string
  resource: string
  resourceId?: string
  success: boolean
  details?: Record<string, any>
  ipAddress: string
  userAgent: string
  location?: string
  sessionId?: string
  createdAt: string
}

export interface SecurityEvent {
  id: string
  type: 'FAILED_LOGIN' | 'ACCOUNT_LOCKED' | 'SUSPICIOUS_ACTIVITY' | 'PRIVILEGE_ESCALATION'
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  userId?: string
  tenantId?: string
  description: string
  details: Record<string, any>
  ipAddress: string
  resolved: boolean
  resolvedBy?: string
  resolvedAt?: string
  createdAt: string
}

export interface AuditFilters {
  userId?: string
  tenantId?: string
  action?: string
  resource?: string
  success?: boolean
  dateFrom?: string
  dateTo?: string
  ipAddress?: string
  page?: number
  limit?: number
}

export interface SecurityEventFilters {
  type?: SecurityEvent['type']
  severity?: SecurityEvent['severity']
  resolved?: boolean
  dateFrom?: string
  dateTo?: string
  page?: number
  limit?: number
}

export interface AuditResponse {
  logs: AuditLog[]
  total: number
  page: number
  totalPages: number
  statistics: {
    totalActions: number
    successfulActions: number
    failedActions: number
    uniqueUsers: number
  }
}

export interface SecurityEventsResponse {
  events: SecurityEvent[]
  total: number
  page: number
  totalPages: number
  summary: {
    totalEvents: number
    unresolvedEvents: number
    criticalEvents: number
    eventsByType: Record<string, number>
  }
}

export interface ExportOptions {
  format: 'csv' | 'json' | 'excel'
  includeDetails?: boolean
  includeUserAgent?: boolean
  dateRange?: {
    from: string
    to: string
  }
  filters?: AuditFilters
}

// Listar logs de auditoria
export const getAuditLogs = async (filters: AuditFilters = {}): Promise<AuditResponse> => {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      params.append(key, value.toString())
    }
  })

  const response = await apiClient.get<{ data: AuditResponse }>(
    `/admin/audit-logs?${params.toString()}`
  )

  return response.data.data
}

// Exportar logs de auditoria
export const exportAuditLogs = async (options: ExportOptions): Promise<Blob> => {
  const params = new URLSearchParams()

  params.append('format', options.format)

  if (options.includeDetails !== undefined) {
    params.append('includeDetails', options.includeDetails.toString())
  }

  if (options.includeUserAgent !== undefined) {
    params.append('includeUserAgent', options.includeUserAgent.toString())
  }

  if (options.dateRange?.from) {
    params.append('dateFrom', options.dateRange.from)
  }

  if (options.dateRange?.to) {
    params.append('dateTo', options.dateRange.to)
  }

  // Add filters
  if (options.filters) {
    Object.entries(options.filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString())
      }
    })
  }

  const response = await apiClient.get(`/admin/audit-logs/export?${params.toString()}`, {
    responseType: 'blob'
  })

  return response.data as Blob
}

// Listar eventos de segurança
export const getSecurityEvents = async (filters: SecurityEventFilters = {}): Promise<SecurityEventsResponse> => {
  const params = new URLSearchParams()

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      params.append(key, value.toString())
    }
  })

  const response = await apiClient.get<{ data: SecurityEventsResponse }>(
    `/admin/security-events?${params.toString()}`
  )

  return response.data.data
}

// Marcar evento de segurança como resolvido
export const resolveSecurityEvent = async (
  eventId: string,
  resolution: { notes?: string }
): Promise<SecurityEvent> => {
  const response = await apiClient.patch<{ data: SecurityEvent }>(
    `/admin/security-events/${eventId}/resolve`,
    resolution
  )

  return response.data.data
}

// Registrar evento de auditoria customizado
export const logAuditEvent = async (event: {
  action: string
  resource: string
  resourceId?: string
  details?: Record<string, any>
  success?: boolean
}): Promise<void> => {
  await apiClient.post('/admin/audit-logs', event)
}

// Obter estatísticas de auditoria
export const getAuditStatistics = async (dateRange?: {
  from: string
  to: string
}): Promise<{
  totalLogs: number
  actionsBreakdown: Record<string, number>
  successRate: number
  topUsers: Array<{ userId: string; userName: string; actionCount: number }>
  topResources: Array<{ resource: string; actionCount: number }>
  hourlyActivity: Array<{ hour: number; count: number }>
  dailyActivity: Array<{ date: string; count: number }>
}> => {
  const params = new URLSearchParams()

  if (dateRange?.from) {
    params.append('dateFrom', dateRange.from)
  }

  if (dateRange?.to) {
    params.append('dateTo', dateRange.to)
  }

  const response = await apiClient.get<{ data: any }>(
    `/admin/audit-logs/statistics?${params.toString()}`
  )

  return response.data.data
}

// Obter log específico
export const getAuditLog = async (logId: string): Promise<AuditLog> => {
  const response = await apiClient.get<{ data: AuditLog }>(`/admin/audit-logs/${logId}`)
  return response.data.data
}

// Utilitários para formatação
export const formatLogAction = (action: string): string => {
  const actionMap: Record<string, string> = {
    'user.login': 'Login realizado',
    'user.logout': 'Logout realizado',
    'user.create': 'Usuário criado',
    'user.update': 'Usuário atualizado',
    'user.delete': 'Usuário removido',
    'complaint.create': 'Reclamação criada',
    'complaint.update': 'Reclamação atualizada',
    'complaint.delete': 'Reclamação removida',
    'document.create': 'Documento criado',
    'document.view': 'Documento visualizado',
    'document.download': 'Documento baixado',
    'tenant.create': 'Tenant criado',
    'tenant.update': 'Tenant atualizado',
    'tenant.suspend': 'Tenant suspenso',
    'tenant.activate': 'Tenant ativado',
    'plan.change': 'Plano alterado',
    'system.backup': 'Backup realizado',
    'system.maintenance': 'Manutenção realizada'
  }

  return actionMap[action] || action
}

export const formatResource = (resource: string): string => {
  const resourceMap: Record<string, string> = {
    'user': 'Usuário',
    'tenant': 'Tenant',
    'complaint': 'Reclamação',
    'document': 'Documento',
    'nps': 'Pesquisa NPS',
    'course': 'Curso',
    'certificate': 'Certificado',
    'plan': 'Plano',
    'system': 'Sistema'
  }

  return resourceMap[resource] || resource
}

export const getLogSeverityColor = (success: boolean): string => {
  return success ? 'text-green-600' : 'text-red-600'
}

export const getSecurityEventColor = (severity: SecurityEvent['severity']): string => {
  const colors = {
    'LOW': 'text-blue-600 bg-blue-50',
    'MEDIUM': 'text-yellow-600 bg-yellow-50',
    'HIGH': 'text-orange-600 bg-orange-50',
    'CRITICAL': 'text-red-600 bg-red-50'
  }

  return colors[severity] || 'text-gray-600 bg-gray-50'
}

// Funcões para download de arquivos
export const downloadFile = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

export const generateExportFilename = (format: string): string => {
  const timestamp = new Date().toISOString().split('T')[0]
  return `audit_logs_${timestamp}.${format}`
}