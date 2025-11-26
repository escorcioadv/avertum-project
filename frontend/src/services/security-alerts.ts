// Serviço para Configuração de Alertas de Segurança - Frontend
import { apiClient } from './api'

// ================================
// TIPOS
// ================================

export type SecurityEventType =
  | 'FAILED_LOGIN'
  | 'ACCOUNT_LOCKED'
  | 'SUSPICIOUS_ACTIVITY'
  | 'PRIVILEGE_ESCALATION'
  | 'UNAUTHORIZED_ACCESS'
  | 'DATA_BREACH'
  | 'MALWARE_DETECTED'
  | 'BRUTE_FORCE_ATTACK'
  | 'SQL_INJECTION'
  | 'XSS_ATTEMPT'
  | 'CSRF_ATTEMPT'
  | 'RATE_LIMIT_EXCEEDED'

export type SecurityAlertChannel =
  | 'EMAIL'
  | 'WEBHOOK'
  | 'SLACK'
  | 'SMS'
  | 'PUSH'
  | 'DISCORD'

export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
export type AlertAction = 'NOTIFY' | 'ESCALATE' | 'BLOCK' | 'LOG_ONLY'

export interface SecurityAlertThreshold {
  id: string
  timeWindow: number // minutes
  maxOccurrences: number
  action: AlertAction
}

export interface SecurityAlertRule {
  id: string
  eventType: SecurityEventType
  severity: SecuritySeverity
  isEnabled: boolean
  channels: SecurityAlertChannel[]
  cooldownMinutes: number
  thresholds: SecurityAlertThreshold[]
}

export interface SecurityAlertChannelConfig {
  id: string
  type: SecurityAlertChannel
  name: string
  config: Record<string, any>
  isEnabled: boolean
  isDefault: boolean
}

export interface SecurityAlertConfig {
  id: string
  tenantId?: string
  isGlobal: boolean
  isEnabled: boolean
  rules: SecurityAlertRule[]
  channels: SecurityAlertChannelConfig[]
  createdAt: string
  updatedAt: string
}

export interface SecurityAlertNotification {
  id: string
  ruleId: string
  eventType: SecurityEventType
  severity: SecuritySeverity
  action: AlertAction
  eventDetails: Record<string, any>
  sentChannels: SecurityAlertChannel[]
  sentAt?: string
  isResolved: boolean
  resolvedAt?: string
  resolvedBy?: string
  error?: string
  createdAt: string
}

// ================================
// CONFIGURAÇÃO DE ALERTAS
// ================================

// Obter configuração de alertas
export const getSecurityAlertConfig = async (tenantId?: string): Promise<SecurityAlertConfig | null> => {
  try {
    const url = tenantId
      ? `/admin/security-alerts/config/${tenantId}`
      : '/admin/security-alerts/config'

    const response = await apiClient.get<{ data: SecurityAlertConfig }>(url)
    return response.data.data
  } catch (error: any) {
    if (error.response?.status === 404) {
      return null
    }
    throw error
  }
}

// Criar configuração de alertas
export const createSecurityAlertConfig = async (data: {
  tenantId?: string
  isGlobal?: boolean
  isEnabled?: boolean
  rules?: Array<{
    eventType: SecurityEventType
    severity: SecuritySeverity
    isEnabled?: boolean
    channels?: SecurityAlertChannel[]
    cooldownMinutes?: number
    thresholds?: Array<{
      timeWindow: number
      maxOccurrences: number
      action: AlertAction
    }>
  }>
  channels?: Array<{
    type: SecurityAlertChannel
    name: string
    config: Record<string, any>
    isEnabled?: boolean
    isDefault?: boolean
  }>
}): Promise<SecurityAlertConfig> => {
  const response = await apiClient.post<{ data: SecurityAlertConfig }>(
    '/admin/security-alerts/config',
    data
  )
  return response.data.data
}

// Atualizar configuração de alertas
export const updateSecurityAlertConfig = async (
  configId: string,
  data: { isEnabled?: boolean }
): Promise<SecurityAlertConfig> => {
  const response = await apiClient.patch<{ data: SecurityAlertConfig }>(
    `/admin/security-alerts/config/${configId}`,
    data
  )
  return response.data.data
}

// Criar configuração padrão
export const createDefaultSecurityAlertConfig = async (tenantId?: string): Promise<SecurityAlertConfig> => {
  const url = tenantId
    ? `/admin/security-alerts/config/default/${tenantId}`
    : '/admin/security-alerts/config/default'

  const response = await apiClient.post<{ data: SecurityAlertConfig }>(url)
  return response.data.data
}

// ================================
// REGRAS DE ALERTA
// ================================

// Criar regra de alerta
export const createSecurityAlertRule = async (
  configId: string,
  ruleData: {
    eventType: SecurityEventType
    severity: SecuritySeverity
    isEnabled?: boolean
    channels?: SecurityAlertChannel[]
    cooldownMinutes?: number
    thresholds?: Array<{
      timeWindow: number
      maxOccurrences: number
      action: AlertAction
    }>
  }
): Promise<SecurityAlertRule> => {
  const response = await apiClient.post<{ data: SecurityAlertRule }>(
    `/admin/security-alerts/config/${configId}/rules`,
    ruleData
  )
  return response.data.data
}

// Atualizar regra de alerta
export const updateSecurityAlertRule = async (
  ruleId: string,
  data: {
    isEnabled?: boolean
    channels?: SecurityAlertChannel[]
    cooldownMinutes?: number
  }
): Promise<SecurityAlertRule> => {
  const response = await apiClient.patch<{ data: SecurityAlertRule }>(
    `/admin/security-alerts/rules/${ruleId}`,
    data
  )
  return response.data.data
}

// Deletar regra de alerta
export const deleteSecurityAlertRule = async (ruleId: string): Promise<void> => {
  await apiClient.delete(`/admin/security-alerts/rules/${ruleId}`)
}

// ================================
// CANAIS DE NOTIFICAÇÃO
// ================================

// Criar canal de notificação
export const createNotificationChannel = async (
  configId: string,
  channelData: {
    type: SecurityAlertChannel
    name: string
    config: Record<string, any>
    isEnabled?: boolean
    isDefault?: boolean
  }
): Promise<SecurityAlertChannelConfig> => {
  const response = await apiClient.post<{ data: SecurityAlertChannelConfig }>(
    `/admin/security-alerts/config/${configId}/channels`,
    channelData
  )
  return response.data.data
}

// Testar canal de notificação
export const testNotificationChannel = async (channelId: string): Promise<{
  success: boolean
  message: string
  details?: any
}> => {
  const response = await apiClient.post<{ data: any }>(
    `/admin/security-alerts/channels/${channelId}/test`
  )
  return response.data.data
}

// ================================
// ALERTAS E NOTIFICAÇÕES
// ================================

// Listar alertas de segurança
export const getSecurityAlerts = async (filters?: {
  eventType?: SecurityEventType
  severity?: SecuritySeverity
  isResolved?: boolean
  tenantId?: string
  dateFrom?: string
  dateTo?: string
  channel?: SecurityAlertChannel
  page?: number
  limit?: number
}): Promise<{
  notifications: SecurityAlertNotification[]
  total: number
  page: number
  totalPages: number
}> => {
  const params = new URLSearchParams()

  if (filters) {
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString())
      }
    })
  }

  const response = await apiClient.get<{ data: any }>(
    `/admin/security-alerts?${params.toString()}`
  )
  return response.data.data
}

// Resolver alerta
export const resolveSecurityAlert = async (
  alertId: string,
  resolution?: { resolution?: string; notes?: string }
): Promise<void> => {
  await apiClient.post(`/admin/security-alerts/${alertId}/resolve`, resolution)
}

// Processar evento de segurança (para testes)
export const processSecurityEvent = async (event: {
  type: SecurityEventType
  severity: SecuritySeverity
  tenantId?: string
  userId?: string
  details: Record<string, any>
  ipAddress: string
}): Promise<void> => {
  await apiClient.post('/admin/security-alerts/process-event', event)
}

// ================================
// UTILITÁRIOS E FORMATAÇÃO
// ================================

export const getSecurityEventTypeLabel = (eventType: SecurityEventType): string => {
  const labels: Record<SecurityEventType, string> = {
    'FAILED_LOGIN': 'Falha no Login',
    'ACCOUNT_LOCKED': 'Conta Bloqueada',
    'SUSPICIOUS_ACTIVITY': 'Atividade Suspeita',
    'PRIVILEGE_ESCALATION': 'Elevação de Privilégios',
    'UNAUTHORIZED_ACCESS': 'Acesso Não Autorizado',
    'DATA_BREACH': 'Violação de Dados',
    'MALWARE_DETECTED': 'Malware Detectado',
    'BRUTE_FORCE_ATTACK': 'Ataque de Força Bruta',
    'SQL_INJECTION': 'Injeção SQL',
    'XSS_ATTEMPT': 'Tentativa de XSS',
    'CSRF_ATTEMPT': 'Tentativa de CSRF',
    'RATE_LIMIT_EXCEEDED': 'Limite de Taxa Excedido'
  }
  return labels[eventType] || eventType
}

export const getSecuritySeverityLabel = (severity: SecuritySeverity): string => {
  const labels: Record<SecuritySeverity, string> = {
    'LOW': 'Baixa',
    'MEDIUM': 'Média',
    'HIGH': 'Alta',
    'CRITICAL': 'Crítica'
  }
  return labels[severity] || severity
}

export const getSecuritySeverityColor = (severity: SecuritySeverity): string => {
  const colors: Record<SecuritySeverity, string> = {
    'LOW': 'text-blue-600 bg-blue-50 border-blue-200',
    'MEDIUM': 'text-yellow-600 bg-yellow-50 border-yellow-200',
    'HIGH': 'text-orange-600 bg-orange-50 border-orange-200',
    'CRITICAL': 'text-red-600 bg-red-50 border-red-200'
  }
  return colors[severity] || 'text-gray-600 bg-gray-50 border-gray-200'
}

export const getChannelTypeLabel = (channel: SecurityAlertChannel): string => {
  const labels: Record<SecurityAlertChannel, string> = {
    'EMAIL': 'E-mail',
    'WEBHOOK': 'Webhook',
    'SLACK': 'Slack',
    'SMS': 'SMS',
    'PUSH': 'Push Notification',
    'DISCORD': 'Discord'
  }
  return labels[channel] || channel
}

export const getChannelTypeIcon = (channel: SecurityAlertChannel): string => {
  const icons: Record<SecurityAlertChannel, string> = {
    'EMAIL': '📧',
    'WEBHOOK': '🔗',
    'SLACK': '💬',
    'SMS': '📱',
    'PUSH': '🔔',
    'DISCORD': '🎮'
  }
  return icons[channel] || '📡'
}

export const getActionLabel = (action: AlertAction): string => {
  const labels: Record<AlertAction, string> = {
    'NOTIFY': 'Notificar',
    'ESCALATE': 'Escalar',
    'BLOCK': 'Bloquear',
    'LOG_ONLY': 'Apenas Registrar'
  }
  return labels[action] || action
}

// Configurações padrão recomendadas
export const getRecommendedAlertRules = (): Array<{
  eventType: SecurityEventType
  severity: SecuritySeverity
  description: string
  recommendedChannels: SecurityAlertChannel[]
  defaultThresholds: Array<{
    timeWindow: number
    maxOccurrences: number
    action: AlertAction
  }>
}> => [
  {
    eventType: 'FAILED_LOGIN',
    severity: 'MEDIUM',
    description: 'Múltiplas tentativas de login falharam',
    recommendedChannels: ['EMAIL'],
    defaultThresholds: [
      { timeWindow: 15, maxOccurrences: 5, action: 'NOTIFY' },
      { timeWindow: 60, maxOccurrences: 10, action: 'ESCALATE' }
    ]
  },
  {
    eventType: 'ACCOUNT_LOCKED',
    severity: 'HIGH',
    description: 'Conta foi bloqueada por tentativas suspeitas',
    recommendedChannels: ['EMAIL', 'SMS'],
    defaultThresholds: [
      { timeWindow: 5, maxOccurrences: 1, action: 'NOTIFY' }
    ]
  },
  {
    eventType: 'PRIVILEGE_ESCALATION',
    severity: 'CRITICAL',
    description: 'Tentativa de elevação de privilégios detectada',
    recommendedChannels: ['EMAIL', 'SMS', 'WEBHOOK', 'SLACK'],
    defaultThresholds: [
      { timeWindow: 1, maxOccurrences: 1, action: 'ESCALATE' }
    ]
  },
  {
    eventType: 'SUSPICIOUS_ACTIVITY',
    severity: 'HIGH',
    description: 'Atividade suspeita detectada',
    recommendedChannels: ['EMAIL', 'SLACK'],
    defaultThresholds: [
      { timeWindow: 30, maxOccurrences: 1, action: 'NOTIFY' },
      { timeWindow: 120, maxOccurrences: 3, action: 'ESCALATE' }
    ]
  },
  {
    eventType: 'BRUTE_FORCE_ATTACK',
    severity: 'HIGH',
    description: 'Ataque de força bruta detectado',
    recommendedChannels: ['EMAIL', 'WEBHOOK'],
    defaultThresholds: [
      { timeWindow: 10, maxOccurrences: 20, action: 'NOTIFY' },
      { timeWindow: 30, maxOccurrences: 50, action: 'BLOCK' }
    ]
  },
  {
    eventType: 'SQL_INJECTION',
    severity: 'CRITICAL',
    description: 'Tentativa de SQL Injection detectada',
    recommendedChannels: ['EMAIL', 'SMS', 'WEBHOOK', 'SLACK'],
    defaultThresholds: [
      { timeWindow: 1, maxOccurrences: 1, action: 'ESCALATE' }
    ]
  }
]

// Validação de configurações de canal
export const validateChannelConfig = (
  type: SecurityAlertChannel,
  config: Record<string, any>
): { isValid: boolean; errors: string[] } => {
  const errors: string[] = []

  switch (type) {
    case 'EMAIL':
      if (!config.recipient) errors.push('E-mail do destinatário é obrigatório')
      if (config.recipient && !config.recipient.includes('@')) {
        errors.push('E-mail deve ter formato válido')
      }
      break

    case 'WEBHOOK':
      if (!config.url) errors.push('URL do webhook é obrigatória')
      if (config.url && !config.url.startsWith('http')) {
        errors.push('URL deve começar com http:// ou https://')
      }
      break

    case 'SLACK':
      if (!config.webhookUrl) errors.push('URL do webhook do Slack é obrigatória')
      break

    case 'SMS':
      if (!config.phone) errors.push('Número de telefone é obrigatório')
      if (!config.provider) errors.push('Provedor de SMS é obrigatório')
      break

    case 'DISCORD':
      if (!config.webhookUrl) errors.push('URL do webhook do Discord é obrigatória')
      break
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Template de configurações de canal por tipo
export const getChannelConfigTemplate = (type: SecurityAlertChannel): Record<string, any> => {
  const templates: Record<SecurityAlertChannel, Record<string, any>> = {
    'EMAIL': {
      recipient: '',
      sender: 'security@juridico-saas.com',
      subject: 'Alerta de Segurança - {{eventType}}'
    },
    'WEBHOOK': {
      url: 'https://api.example.com/webhook',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000
    },
    'SLACK': {
      webhookUrl: '',
      channel: '#security-alerts',
      username: 'Security Bot',
      emoji: ':warning:'
    },
    'SMS': {
      provider: 'twilio',
      phone: '+55119999999999',
      apiKey: '',
      apiSecret: ''
    },
    'PUSH': {
      provider: 'firebase',
      token: '',
      topic: 'security-alerts'
    },
    'DISCORD': {
      webhookUrl: '',
      username: 'Security Bot',
      avatar: ''
    }
  }

  return templates[type] || {}
}