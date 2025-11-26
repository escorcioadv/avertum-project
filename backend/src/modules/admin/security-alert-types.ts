// Tipos para Sistema de Alertas de Segurança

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

// ================================
// CONFIGURAÇÃO DE ALERTAS
// ================================

export interface SecurityAlertConfig {
  id: string
  tenantId?: string
  isGlobal: boolean
  isEnabled: boolean
  rules: SecurityAlertRule[]
  channels: SecurityAlertChannelConfig[]
  createdAt: Date
  updatedAt: Date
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

export interface SecurityAlertThreshold {
  id: string
  timeWindow: number // minutes
  maxOccurrences: number
  action: AlertAction
}

export interface SecurityAlertChannelConfig {
  id: string
  type: SecurityAlertChannel
  name: string
  config: Record<string, any>
  isEnabled: boolean
  isDefault: boolean
}

// ================================
// NOTIFICAÇÕES
// ================================

export interface SecurityAlertNotification {
  id: string
  ruleId: string
  eventType: SecurityEventType
  severity: SecuritySeverity
  action: AlertAction
  eventDetails: Record<string, any>
  sentChannels: SecurityAlertChannel[]
  sentAt?: Date
  isResolved: boolean
  resolvedAt?: Date
  resolvedBy?: string
  error?: string
  createdAt: Date
}

// ================================
// REQUEST/RESPONSE TYPES
// ================================

export interface CreateSecurityAlertConfigData {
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
}

export interface UpdateSecurityAlertConfigData {
  isEnabled?: boolean
}

export interface SecurityAlertConfigResponse {
  config: SecurityAlertConfig
}

export interface SecurityAlertRulesResponse {
  rules: SecurityAlertRule[]
  total: number
}

export interface SecurityAlertNotificationsResponse {
  notifications: SecurityAlertNotification[]
  total: number
  page: number
  totalPages: number
}

// ================================
// CHANNEL CONFIGURATIONS
// ================================

export interface EmailChannelConfig {
  recipient: string
  sender?: string
  subject?: string
  template?: string
  smtp?: {
    host: string
    port: number
    secure: boolean
    user: string
    pass: string
  }
}

export interface WebhookChannelConfig {
  url: string
  method?: 'POST' | 'PUT'
  headers?: Record<string, string>
  retries?: number
  timeout?: number
  secret?: string
}

export interface SlackChannelConfig {
  webhookUrl: string
  channel?: string
  username?: string
  emoji?: string
}

export interface SMSChannelConfig {
  provider: 'twilio' | 'aws_sns' | 'custom'
  phone: string
  apiKey?: string
  apiSecret?: string
  region?: string
}

export interface PushChannelConfig {
  provider: 'firebase' | 'apple' | 'custom'
  token?: string
  apiKey?: string
  topic?: string
}

export interface DiscordChannelConfig {
  webhookUrl: string
  username?: string
  avatar?: string
}

// ================================
// ALERTAS PRÉ-DEFINIDOS
// ================================

export const DEFAULT_SECURITY_RULES: Array<{
  eventType: SecurityEventType
  severity: SecuritySeverity
  description: string
  recommendedChannels: SecurityAlertChannel[]
  defaultThresholds: Array<{
    timeWindow: number
    maxOccurrences: number
    action: AlertAction
  }>
}> = [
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
    eventType: 'SUSPICIOUS_ACTIVITY',
    severity: 'HIGH',
    description: 'Atividade suspeita detectada',
    recommendedChannels: ['EMAIL', 'SLACK', 'WEBHOOK'],
    defaultThresholds: [
      { timeWindow: 30, maxOccurrences: 1, action: 'NOTIFY' },
      { timeWindow: 120, maxOccurrences: 3, action: 'ESCALATE' }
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
  },
  {
    eventType: 'XSS_ATTEMPT',
    severity: 'HIGH',
    description: 'Tentativa de Cross-Site Scripting detectada',
    recommendedChannels: ['EMAIL', 'WEBHOOK'],
    defaultThresholds: [
      { timeWindow: 5, maxOccurrences: 1, action: 'NOTIFY' },
      { timeWindow: 60, maxOccurrences: 3, action: 'ESCALATE' }
    ]
  },
  {
    eventType: 'RATE_LIMIT_EXCEEDED',
    severity: 'MEDIUM',
    description: 'Limite de taxa excedido',
    recommendedChannels: ['EMAIL'],
    defaultThresholds: [
      { timeWindow: 60, maxOccurrences: 5, action: 'NOTIFY' }
    ]
  }
]

// ================================
// TEMPLATES DE NOTIFICAÇÃO
// ================================

export interface AlertTemplate {
  eventType: SecurityEventType
  severity: SecuritySeverity
  templates: {
    email?: {
      subject: string
      body: string
    }
    slack?: {
      text: string
      color: string
    }
    sms?: {
      message: string
    }
    webhook?: {
      payload: Record<string, any>
    }
  }
}

export const DEFAULT_ALERT_TEMPLATES: AlertTemplate[] = [
  {
    eventType: 'FAILED_LOGIN',
    severity: 'MEDIUM',
    templates: {
      email: {
        subject: '🔒 Alerta de Segurança: Tentativas de Login Falharam',
        body: 'Detectamos múltiplas tentativas de login falharam na sua conta. Se não foi você, altere sua senha imediatamente.'
      },
      slack: {
        text: '🔒 *Alerta de Segurança*: Múltiplas tentativas de login falharam',
        color: 'warning'
      },
      sms: {
        message: 'ALERTA: Tentativas de login suspeitas detectadas. Verifique sua conta.'
      }
    }
  },
  {
    eventType: 'PRIVILEGE_ESCALATION',
    severity: 'CRITICAL',
    templates: {
      email: {
        subject: '🚨 ALERTA CRÍTICO: Tentativa de Elevação de Privilégios',
        body: 'ATENÇÃO: Detectamos uma tentativa de elevação de privilégios no sistema. Ação imediata necessária.'
      },
      slack: {
        text: '🚨 *ALERTA CRÍTICO*: Tentativa de elevação de privilégios detectada',
        color: 'danger'
      },
      sms: {
        message: 'CRÍTICO: Tentativa de hack detectada. Acesse o painel admin AGORA.'
      }
    }
  }
]

// ================================
// FILTROS E QUERIES
// ================================

export interface SecurityAlertFilters {
  eventType?: SecurityEventType
  severity?: SecuritySeverity
  isResolved?: boolean
  tenantId?: string
  dateFrom?: string
  dateTo?: string
  channel?: SecurityAlertChannel
  page?: number
  limit?: number
}

export interface SecurityAlertStats {
  totalAlerts: number
  resolvedAlerts: number
  criticalAlerts: number
  alertsByType: Record<SecurityEventType, number>
  alertsBySeverity: Record<SecuritySeverity, number>
  alertsByChannel: Record<SecurityAlertChannel, number>
  avgResolutionTime: number
  topTenantsByAlerts: Array<{
    tenantId: string
    tenantName: string
    alertCount: number
  }>
}

// ================================
// CONFIGURAÇÕES AVANÇADAS
// ================================

export interface AlertEscalationRule {
  id: string
  fromSeverity: SecuritySeverity
  toSeverity: SecuritySeverity
  timeMinutes: number
  condition: 'UNRESOLVED' | 'REPEATED'
  escalateToChannels: SecurityAlertChannel[]
  escalateToUsers?: string[]
}

export interface AlertSuppressionRule {
  id: string
  eventType: SecurityEventType
  condition: string // JSON expression
  duration: number // minutes
  reason: string
}

export interface AlertCorrelationRule {
  id: string
  name: string
  eventTypes: SecurityEventType[]
  timeWindow: number // minutes
  minimumEvents: number
  correlationKey: string // field to correlate on
  action: AlertAction
  channels: SecurityAlertChannel[]
}