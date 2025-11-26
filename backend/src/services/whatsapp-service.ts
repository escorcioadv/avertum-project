import { FastifyInstance } from 'fastify'
import { PrismaClient } from '@/generated/prisma'
import axios, { AxiosInstance } from 'axios'

export interface WhatsAppConfig {
  provider: 'twilio' | '360dialog' | 'zenvia' | 'wppconnect'
  apiUrl: string
  apiKey: string
  accountSid?: string // Para Twilio
  authToken?: string // Para Twilio
  fromNumber: string
  isActive: boolean
}

export interface WhatsAppMessage {
  to: string // Número no formato internacional (+5511999999999)
  message: string
  templateName?: string
  templateParams?: Record<string, string>
  mediaUrl?: string
  mediaType?: 'image' | 'document' | 'audio' | 'video'
}

export interface WhatsAppResponse {
  success: boolean
  messageId?: string
  error?: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
}

export interface WhatsAppWebhookPayload {
  id: string
  from: string
  to: string
  message: string
  timestamp: number
  status: 'sent' | 'delivered' | 'read' | 'failed'
  error?: string
}

export class WhatsAppService {
  private app: FastifyInstance
  private prisma: PrismaClient
  private configs: Map<string, WhatsAppConfig> = new Map()
  private apiClients: Map<string, AxiosInstance> = new Map()

  constructor(app: FastifyInstance, prisma: PrismaClient) {
    this.app = app
    this.prisma = prisma
    this.initializeConfigs()
  }

  private async initializeConfigs() {
    try {
      // Carregar configurações do banco ou variáveis de ambiente
      const configs = await this.prisma.integration.findMany({
        where: {
          type: 'whatsapp',
          isActive: true
        }
      })

      for (const config of configs) {
        const whatsappConfig: WhatsAppConfig = {
          provider: config.provider as any,
          apiUrl: config.credentials.apiUrl,
          apiKey: config.credentials.apiKey,
          accountSid: config.credentials.accountSid,
          authToken: config.credentials.authToken,
          fromNumber: config.credentials.fromNumber,
          isActive: config.isActive
        }

        this.configs.set(config.tenantId, whatsappConfig)
        this.setupApiClient(config.tenantId, whatsappConfig)
      }

      // Configuração global padrão se não houver no banco
      if (this.configs.size === 0 && process.env.WHATSAPP_API_KEY) {
        const defaultConfig: WhatsAppConfig = {
          provider: (process.env.WHATSAPP_PROVIDER as any) || 'twilio',
          apiUrl: process.env.WHATSAPP_API_URL || 'https://api.twilio.com/2010-04-01',
          apiKey: process.env.WHATSAPP_API_KEY,
          accountSid: process.env.TWILIO_ACCOUNT_SID,
          authToken: process.env.TWILIO_AUTH_TOKEN,
          fromNumber: process.env.WHATSAPP_FROM_NUMBER || '',
          isActive: true
        }

        this.configs.set('global', defaultConfig)
        this.setupApiClient('global', defaultConfig)
      }

      this.app.log.info(`WhatsApp service initialized with ${this.configs.size} configurations`)
    } catch (error) {
      this.app.log.error('Failed to initialize WhatsApp configurations:', error)
    }
  }

  private setupApiClient(tenantId: string, config: WhatsAppConfig) {
    let apiClient: AxiosInstance

    switch (config.provider) {
      case 'twilio':
        apiClient = axios.create({
          baseURL: config.apiUrl,
          auth: {
            username: config.accountSid || config.apiKey,
            password: config.authToken || ''
          },
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        })
        break

      case '360dialog':
        apiClient = axios.create({
          baseURL: config.apiUrl,
          headers: {
            'D360-API-KEY': config.apiKey,
            'Content-Type': 'application/json'
          }
        })
        break

      case 'zenvia':
        apiClient = axios.create({
          baseURL: config.apiUrl,
          headers: {
            'X-API-TOKEN': config.apiKey,
            'Content-Type': 'application/json'
          }
        })
        break

      case 'wppconnect':
        apiClient = axios.create({
          baseURL: config.apiUrl,
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json'
          }
        })
        break

      default:
        throw new Error(`Unsupported WhatsApp provider: ${config.provider}`)
    }

    this.apiClients.set(tenantId, apiClient)
  }

  async sendMessage(tenantId: string, message: WhatsAppMessage): Promise<WhatsAppResponse> {
    try {
      const config = this.configs.get(tenantId) || this.configs.get('global')
      const apiClient = this.apiClients.get(tenantId) || this.apiClients.get('global')

      if (!config || !apiClient) {
        throw new Error(`WhatsApp not configured for tenant ${tenantId}`)
      }

      if (!config.isActive) {
        throw new Error(`WhatsApp integration is disabled for tenant ${tenantId}`)
      }

      // Validar número
      const phoneNumber = this.formatPhoneNumber(message.to)
      if (!phoneNumber) {
        throw new Error('Invalid phone number format')
      }

      let response: WhatsAppResponse

      switch (config.provider) {
        case 'twilio':
          response = await this.sendViaTwilio(apiClient, config, { ...message, to: phoneNumber })
          break
        case '360dialog':
          response = await this.sendVia360Dialog(apiClient, config, { ...message, to: phoneNumber })
          break
        case 'zenvia':
          response = await this.sendViaZenvia(apiClient, config, { ...message, to: phoneNumber })
          break
        case 'wppconnect':
          response = await this.sendViaWppConnect(apiClient, config, { ...message, to: phoneNumber })
          break
        default:
          throw new Error(`Unsupported provider: ${config.provider}`)
      }

      // Registrar log da mensagem
      await this.logMessage(tenantId, message, response)

      return response

    } catch (error) {
      this.app.log.error(`Failed to send WhatsApp message for tenant ${tenantId}:`, error)

      const errorResponse: WhatsAppResponse = {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        status: 'failed'
      }

      // Registrar log do erro
      await this.logMessage(tenantId, message, errorResponse)

      return errorResponse
    }
  }

  private async sendViaTwilio(apiClient: AxiosInstance, config: WhatsAppConfig, message: WhatsAppMessage): Promise<WhatsAppResponse> {
    const data = new URLSearchParams({
      From: `whatsapp:${config.fromNumber}`,
      To: `whatsapp:${message.to}`,
      Body: message.message
    })

    if (message.mediaUrl) {
      data.append('MediaUrl', message.mediaUrl)
    }

    const response = await apiClient.post(`/Accounts/${config.accountSid}/Messages.json`, data)

    return {
      success: true,
      messageId: response.data.sid,
      status: this.mapTwilioStatus(response.data.status)
    }
  }

  private async sendVia360Dialog(apiClient: AxiosInstance, config: WhatsAppConfig, message: WhatsAppMessage): Promise<WhatsAppResponse> {
    const payload = {
      to: message.to,
      type: 'text',
      text: {
        body: message.message
      }
    }

    if (message.templateName && message.templateParams) {
      payload.type = 'template'
      payload.template = {
        name: message.templateName,
        language: { code: 'pt_BR' },
        components: [{
          type: 'body',
          parameters: Object.values(message.templateParams).map(value => ({ type: 'text', text: value }))
        }]
      }
      delete payload.text
    }

    const response = await apiClient.post('/messages', payload)

    return {
      success: true,
      messageId: response.data.messages[0]?.id,
      status: 'sent'
    }
  }

  private async sendViaZenvia(apiClient: AxiosInstance, config: WhatsAppConfig, message: WhatsAppMessage): Promise<WhatsAppResponse> {
    const payload = {
      from: config.fromNumber,
      to: message.to,
      contents: [{
        type: 'text',
        text: message.message
      }]
    }

    const response = await apiClient.post('/channels/whatsapp/messages', payload)

    return {
      success: true,
      messageId: response.data.id,
      status: 'sent'
    }
  }

  private async sendViaWppConnect(apiClient: AxiosInstance, config: WhatsAppConfig, message: WhatsAppMessage): Promise<WhatsAppResponse> {
    const payload = {
      phone: message.to.replace('+', ''),
      message: message.message
    }

    const response = await apiClient.post('/send-message', payload)

    return {
      success: response.data.success,
      messageId: response.data.id,
      status: response.data.success ? 'sent' : 'failed'
    }
  }

  private formatPhoneNumber(phone: string): string | null {
    // Remove todos os caracteres não numéricos
    const cleaned = phone.replace(/\D/g, '')

    // Verifica se é um número brasileiro válido
    if (cleaned.length === 11 && cleaned.startsWith('11')) {
      return `+55${cleaned}`
    } else if (cleaned.length === 13 && cleaned.startsWith('55')) {
      return `+${cleaned}`
    } else if (cleaned.length === 14 && cleaned.startsWith('55')) {
      return `+${cleaned}`
    }

    // Se já tem o formato internacional
    if (phone.startsWith('+')) {
      return phone
    }

    return null
  }

  private mapTwilioStatus(status: string): 'sent' | 'delivered' | 'read' | 'failed' {
    switch (status) {
      case 'queued':
      case 'sent':
        return 'sent'
      case 'delivered':
        return 'delivered'
      case 'read':
        return 'read'
      case 'failed':
      case 'undelivered':
        return 'failed'
      default:
        return 'sent'
    }
  }

  private async logMessage(tenantId: string, message: WhatsAppMessage, response: WhatsAppResponse) {
    try {
      await this.prisma.integrationLog.create({
        data: {
          tenantId,
          integrationType: 'whatsapp',
          event: 'message_sent',
          payload: {
            to: message.to,
            message: message.message,
            templateName: message.templateName,
            success: response.success,
            messageId: response.messageId,
            status: response.status,
            error: response.error
          },
          status: response.success ? 'SUCCESS' : 'FAILED',
          createdAt: new Date()
        }
      })
    } catch (error) {
      this.app.log.error('Failed to log WhatsApp message:', error)
    }
  }

  // Métodos de conveniência para diferentes tipos de notificação

  async sendComplaintNotification(tenantId: string, phoneNumber: string, protocol: string, patientName: string): Promise<WhatsAppResponse> {
    const message = `🏥 *Reclamação Registrada*\n\nOlá ${patientName},\n\nSua reclamação foi registrada com sucesso!\n\n📋 *Protocolo:* ${protocol}\n\nVocê pode acompanhar o status pelo link: ${process.env.FRONTEND_URL}/public/complaint/${protocol}\n\nObrigado!`

    return this.sendMessage(tenantId, {
      to: phoneNumber,
      message
    })
  }

  async sendSlaAlert(tenantId: string, phoneNumber: string, protocol: string, timeRemaining: string): Promise<WhatsAppResponse> {
    const message = `⏰ *Alerta de SLA*\n\n📋 Protocolo: ${protocol}\n⏱️ Tempo restante: ${timeRemaining}\n\n⚠️ Ação necessária para não violar o SLA!`

    return this.sendMessage(tenantId, {
      to: phoneNumber,
      message
    })
  }

  async sendNpsInvitation(tenantId: string, phoneNumber: string, patientName: string, npsLink: string): Promise<WhatsAppResponse> {
    const message = `🌟 *Avalie nosso atendimento*\n\nOlá ${patientName}!\n\nSua opinião é muito importante para nós. Poderia avaliar nosso atendimento?\n\n📝 Link da pesquisa: ${npsLink}\n\nLeva apenas 30 segundos!\n\nObrigado! 😊`

    return this.sendMessage(tenantId, {
      to: phoneNumber,
      message
    })
  }

  async sendDocumentReminder(tenantId: string, phoneNumber: string, patientName: string, documentLink: string): Promise<WhatsAppResponse> {
    const message = `📄 *Documento Pendente*\n\nOlá ${patientName},\n\nVocê tem um documento pendente de preenchimento.\n\n📝 Link: ${documentLink}\n\nPor favor, complete o preenchimento quando possível.\n\nObrigado!`

    return this.sendMessage(tenantId, {
      to: phoneNumber,
      message
    })
  }

  // Webhook handler
  async handleWebhook(provider: string, payload: any): Promise<void> {
    try {
      let normalizedPayload: WhatsAppWebhookPayload

      switch (provider) {
        case 'twilio':
          normalizedPayload = this.normalizeTwilioWebhook(payload)
          break
        case '360dialog':
          normalizedPayload = this.normalize360DialogWebhook(payload)
          break
        case 'zenvia':
          normalizedPayload = this.normalizeZenviaWebhook(payload)
          break
        case 'wppconnect':
          normalizedPayload = this.normalizeWppConnectWebhook(payload)
          break
        default:
          throw new Error(`Unsupported webhook provider: ${provider}`)
      }

      // Atualizar status da mensagem no banco
      await this.updateMessageStatus(normalizedPayload)

      this.app.log.info(`WhatsApp webhook processed for ${provider}:`, normalizedPayload)

    } catch (error) {
      this.app.log.error(`Failed to process WhatsApp webhook for ${provider}:`, error)
      throw error
    }
  }

  private normalizeTwilioWebhook(payload: any): WhatsAppWebhookPayload {
    return {
      id: payload.MessageSid,
      from: payload.From?.replace('whatsapp:', ''),
      to: payload.To?.replace('whatsapp:', ''),
      message: payload.Body || '',
      timestamp: Date.now(),
      status: this.mapTwilioStatus(payload.MessageStatus),
      error: payload.ErrorMessage
    }
  }

  private normalize360DialogWebhook(payload: any): WhatsAppWebhookPayload {
    const status = payload.statuses?.[0] || payload.messages?.[0]
    return {
      id: status?.id || payload.id,
      from: status?.recipient_id || payload.from,
      to: status?.recipient_id || payload.to,
      message: payload.messages?.[0]?.text?.body || '',
      timestamp: status?.timestamp || Date.now(),
      status: this.map360DialogStatus(status?.status),
      error: status?.errors?.[0]?.title
    }
  }

  private normalizeZenviaWebhook(payload: any): WhatsAppWebhookPayload {
    return {
      id: payload.id,
      from: payload.from,
      to: payload.to,
      message: payload.message?.contents?.[0]?.text || '',
      timestamp: new Date(payload.timestamp).getTime(),
      status: this.mapZenviaStatus(payload.status),
      error: payload.reason
    }
  }

  private normalizeWppConnectWebhook(payload: any): WhatsAppWebhookPayload {
    return {
      id: payload.id,
      from: payload.from,
      to: payload.to,
      message: payload.body || '',
      timestamp: payload.timestamp || Date.now(),
      status: payload.ack ? this.mapWppConnectStatus(payload.ack) : 'sent',
      error: payload.error
    }
  }

  private map360DialogStatus(status: string): 'sent' | 'delivered' | 'read' | 'failed' {
    switch (status) {
      case 'sent':
        return 'sent'
      case 'delivered':
        return 'delivered'
      case 'read':
        return 'read'
      case 'failed':
        return 'failed'
      default:
        return 'sent'
    }
  }

  private mapZenviaStatus(status: string): 'sent' | 'delivered' | 'read' | 'failed' {
    switch (status) {
      case 'SENT':
        return 'sent'
      case 'DELIVERED':
        return 'delivered'
      case 'READ':
        return 'read'
      case 'REJECTED':
      case 'FAILED':
        return 'failed'
      default:
        return 'sent'
    }
  }

  private mapWppConnectStatus(ack: number): 'sent' | 'delivered' | 'read' | 'failed' {
    switch (ack) {
      case 1:
        return 'sent'
      case 2:
        return 'delivered'
      case 3:
        return 'read'
      case -1:
        return 'failed'
      default:
        return 'sent'
    }
  }

  private async updateMessageStatus(payload: WhatsAppWebhookPayload) {
    try {
      await this.prisma.integrationLog.updateMany({
        where: {
          integrationType: 'whatsapp',
          payload: {
            path: ['messageId'],
            equals: payload.id
          }
        },
        data: {
          payload: {
            // Preservar payload existente e adicionar status atualizado
            status: payload.status,
            lastUpdated: new Date().toISOString()
          },
          status: payload.status === 'failed' ? 'FAILED' : 'SUCCESS'
        }
      })
    } catch (error) {
      this.app.log.error('Failed to update message status:', error)
    }
  }

  // Configuração de integração por tenant
  async configureIntegration(tenantId: string, config: WhatsAppConfig): Promise<void> {
    try {
      // Salvar no banco
      await this.prisma.integration.upsert({
        where: {
          tenantId_type: {
            tenantId,
            type: 'whatsapp'
          }
        },
        update: {
          provider: config.provider,
          credentials: config,
          isActive: config.isActive,
          updatedAt: new Date()
        },
        create: {
          tenantId,
          type: 'whatsapp',
          provider: config.provider,
          credentials: config,
          isActive: config.isActive
        }
      })

      // Atualizar cache
      this.configs.set(tenantId, config)
      this.setupApiClient(tenantId, config)

      this.app.log.info(`WhatsApp integration configured for tenant ${tenantId}`)

    } catch (error) {
      this.app.log.error(`Failed to configure WhatsApp integration for tenant ${tenantId}:`, error)
      throw error
    }
  }

  async getIntegrationStatus(tenantId: string): Promise<{
    isConfigured: boolean
    isActive: boolean
    provider?: string
    lastMessageSent?: Date
    messagesSentToday: number
  }> {
    try {
      const config = this.configs.get(tenantId)

      if (!config) {
        return {
          isConfigured: false,
          isActive: false,
          messagesSentToday: 0
        }
      }

      // Contar mensagens enviadas hoje
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const todayMessages = await this.prisma.integrationLog.count({
        where: {
          tenantId,
          integrationType: 'whatsapp',
          event: 'message_sent',
          createdAt: {
            gte: today
          }
        }
      })

      // Última mensagem enviada
      const lastMessage = await this.prisma.integrationLog.findFirst({
        where: {
          tenantId,
          integrationType: 'whatsapp',
          event: 'message_sent'
        },
        orderBy: {
          createdAt: 'desc'
        },
        select: {
          createdAt: true
        }
      })

      return {
        isConfigured: true,
        isActive: config.isActive,
        provider: config.provider,
        lastMessageSent: lastMessage?.createdAt,
        messagesSentToday: todayMessages
      }

    } catch (error) {
      this.app.log.error(`Failed to get WhatsApp integration status for tenant ${tenantId}:`, error)
      return {
        isConfigured: false,
        isActive: false,
        messagesSentToday: 0
      }
    }
  }
}

// Singleton instance
let whatsAppServiceInstance: WhatsAppService | null = null

export function createWhatsAppService(app: FastifyInstance, prisma: PrismaClient): WhatsAppService {
  if (!whatsAppServiceInstance) {
    whatsAppServiceInstance = new WhatsAppService(app, prisma)
  }
  return whatsAppServiceInstance
}

export function getWhatsAppService(): WhatsAppService | null {
  return whatsAppServiceInstance
}