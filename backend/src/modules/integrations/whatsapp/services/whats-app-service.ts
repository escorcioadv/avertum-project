import { Twilio } from 'twilio'
import type {
  Dialog360Credentials,
  MetaCredentials,
  TwilioCredentials,
  WhatsAppConfiguration,
  WhatsAppMessage,
  WhatsAppSendResult,
  WhatsAppTemplate,
  WhatsAppTemplateData,
  WhatsAppTemplateMessage,
  WhatsAppTextMessage,
  ZenviaCredentials,
} from '../types'

export class WhatsAppService {
  private configuration: WhatsAppConfiguration
  private twilioClient?: Twilio

  constructor(configuration: WhatsAppConfiguration) {
    this.configuration = configuration
    this.initialize()
  }

  private initialize(): void {
    switch (this.configuration.provider.type) {
      case 'twilio':
        this.initializeTwilio()
        break
      case 'meta':
        // Meta WhatsApp Business API initialization
        break
      case '360dialog':
        // 360Dialog initialization
        break
      case 'zenvia':
        // Zenvia initialization
        break
      default:
        throw new Error(`Unsupported WhatsApp provider: ${this.configuration.provider.type}`)
    }
  }

  private initializeTwilio(): void {
    const credentials = this.configuration.credentials as TwilioCredentials
    this.twilioClient = new Twilio(credentials.accountSid, credentials.authToken)
  }

  async sendMessage(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    try {
      switch (this.configuration.provider.type) {
        case 'twilio':
          return await this.sendWithTwilio(message)
        case 'meta':
          return await this.sendWithMeta(message)
        case '360dialog':
          return await this.sendWith360Dialog(message)
        case 'zenvia':
          return await this.sendWithZenvia(message)
        default:
          throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
      }
    } catch (error) {
      console.error('WhatsApp message send failed:', error)
      return {
        messageId: '',
        status: 'failed',
        timestamp: new Date(),
        error: error instanceof Error ? error.message : String(error),
      }
    }
  }

  private async sendWithTwilio(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    if (!this.twilioClient) {
      throw new Error('Twilio client not initialized')
    }

    const credentials = this.configuration.credentials as TwilioCredentials
    const messageOptions: unknown = {
      from: credentials.fromNumber,
      to: `whatsapp:${message.to}`,
    }

    switch (message.type) {
      case 'text': {
        const textContent = message.content as WhatsAppTextMessage
        messageOptions.body = textContent.body
        break
      }

      case 'template': {
        const templateContent = message.content as WhatsAppTemplateMessage
        messageOptions.contentSid = templateContent.name // Twilio template SID
        if (templateContent.components) {
          messageOptions.contentVariables = JSON.stringify(
            this.extractTemplateVariables(templateContent.components)
          )
        }
        break
      }

      case 'media': {
        const mediaContent = message.content as unknown
        messageOptions.mediaUrl = [mediaContent.mediaUrl]
        if (mediaContent.caption) {
          messageOptions.body = mediaContent.caption
        }
        break
      }

      default:
        throw new Error(`Unsupported message type for Twilio: ${message.type}`)
    }

    const result = await this.twilioClient.messages.create(messageOptions)

    return {
      messageId: result.sid,
      status: 'sent',
      timestamp: new Date(),
      providerResponse: result,
    }
  }

  private async sendWithMeta(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    const credentials = this.configuration.credentials as MetaCredentials
    const url = `https://graph.facebook.com/v18.0/${credentials.phoneNumberId}/messages`

    const payload: unknown = {
      messaging_product: 'whatsapp',
      to: message.to,
    }

    switch (message.type) {
      case 'text': {
        const textContent = message.content as WhatsAppTextMessage
        payload.type = 'text'
        payload.text = {
          body: textContent.body,
          preview_url: textContent.previewUrl || false,
        }
        break
      }

      case 'template': {
        const templateContent = message.content as WhatsAppTemplateMessage
        payload.type = 'template'
        payload.template = {
          name: templateContent.name,
          language: { code: templateContent.language },
          components: templateContent.components || [],
        }
        break
      }

      case 'media': {
        const mediaContent = message.content as unknown
        payload.type = mediaContent.mediaType
        payload[mediaContent.mediaType] = {
          link: mediaContent.mediaUrl,
          caption: mediaContent.caption,
          filename: mediaContent.filename,
        }
        break
      }

      case 'interactive':
        payload.type = 'interactive'
        payload.interactive = message.content
        break

      default:
        throw new Error(`Unsupported message type for Meta: ${message.type}`)
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${credentials.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`Meta API error: ${data.error?.message || 'Unknown error'}`)
    }

    return {
      messageId: data.messages[0].id,
      status: 'sent',
      timestamp: new Date(),
      providerResponse: data,
    }
  }

  private async sendWith360Dialog(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    const credentials = this.configuration.credentials as Dialog360Credentials
    const url = 'https://waba.360dialog.io/v1/messages'

    const payload: unknown = {
      to: message.to,
      type: message.type,
    }

    // 360Dialog uses similar structure to Meta
    switch (message.type) {
      case 'text':
        payload.text = message.content
        break
      case 'template':
        payload.template = message.content
        break
      default:
        payload[message.type] = message.content
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'D360-API-KEY': credentials.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`360Dialog API error: ${data.error?.message || 'Unknown error'}`)
    }

    return {
      messageId: data.messages[0].id,
      status: 'sent',
      timestamp: new Date(),
      providerResponse: data,
    }
  }

  private async sendWithZenvia(message: WhatsAppMessage): Promise<WhatsAppSendResult> {
    const credentials = this.configuration.credentials as ZenviaCredentials
    const url = 'https://api.zenvia.com/v2/channels/whatsapp/messages'

    const payload: unknown = {
      from: credentials.from,
      to: message.to,
    }

    switch (message.type) {
      case 'text': {
        const textContent = message.content as WhatsAppTextMessage
        payload.contents = [
          {
            type: 'text',
            text: textContent.body,
          },
        ]
        break
      }

      case 'template': {
        const templateContent = message.content as WhatsAppTemplateMessage
        payload.contents = [
          {
            type: 'template',
            templateId: templateContent.name,
            fields: this.extractTemplateVariables(templateContent.components || []),
          },
        ]
        break
      }

      default:
        throw new Error(`Unsupported message type for Zenvia: ${message.type}`)
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-API-TOKEN': credentials.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`Zenvia API error: ${data.error?.message || 'Unknown error'}`)
    }

    return {
      messageId: data.id,
      status: 'sent',
      timestamp: new Date(),
      providerResponse: data,
    }
  }

  async sendFromTemplate(
    templateName: string,
    templateData: WhatsAppTemplateData,
    recipient: string,
    language: string = 'pt_BR'
  ): Promise<WhatsAppSendResult> {
    const template = await this.getTemplate(templateName)

    if (!template) {
      throw new Error(`Template not found: ${templateName}`)
    }

    // Build template components with variables
    const components = template.components.map((component) => {
      if (component.type === 'body' && component.parameters) {
        return {
          ...component,
          parameters: component.parameters.map((param) => ({
            type: 'text',
            text: templateData[param.text || ''] || '',
          })),
        }
      }
      return component
    })

    const message: WhatsAppMessage = {
      to: recipient,
      type: 'template',
      content: {
        name: templateName,
        language,
        components,
      } as WhatsAppTemplateMessage,
      metadata: {
        templateData,
      },
    }

    return await this.sendMessage(message)
  }

  private extractTemplateVariables(components: unknown[]): Record<string, unknown> {
    const variables: Record<string, unknown> = {}

    components.forEach((component, index) => {
      if (component.parameters) {
        component.parameters.forEach((param: unknown, paramIndex: number) => {
          variables[`${index}_${paramIndex}`] = param.text || param
        })
      }
    })

    return variables
  }

  private async getTemplate(templateName: string): Promise<WhatsAppTemplate | null> {
    // This should fetch from database
    // For now, return predefined templates
    const templates: Record<string, WhatsAppTemplate> = {
      protocol_notification: {
        id: 'protocol_notification',
        name: 'protocol_notification',
        language: 'pt_BR',
        status: 'approved',
        category: 'utility',
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'recipientName' },
              { type: 'text', text: 'protocol' },
              { type: 'text', text: 'trackingUrl' },
            ],
          },
        ],
        variables: ['recipientName', 'protocol', 'trackingUrl'],
        createdAt: new Date(),
        approvedAt: new Date(),
      },
      sla_alert: {
        id: 'sla_alert',
        name: 'sla_alert',
        language: 'pt_BR',
        status: 'approved',
        category: 'utility',
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: 'protocol' }],
          },
        ],
        variables: ['protocol'],
        createdAt: new Date(),
        approvedAt: new Date(),
      },
      nps_survey: {
        id: 'nps_survey',
        name: 'nps_survey',
        language: 'pt_BR',
        status: 'approved',
        category: 'utility',
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'recipientName' },
              { type: 'text', text: 'clinicName' },
              { type: 'text', text: 'npsLink' },
            ],
          },
        ],
        variables: ['recipientName', 'clinicName', 'npsLink'],
        createdAt: new Date(),
        approvedAt: new Date(),
      },
    }

    return templates[templateName] || null
  }

  async testConnection(): Promise<boolean> {
    try {
      switch (this.configuration.provider.type) {
        case 'twilio':
          if (!this.twilioClient) return false
          // Test with Twilio's account info
          await this.twilioClient.api
            .accounts((this.configuration.credentials as TwilioCredentials).accountSid)
            .fetch()
          return true

        case 'meta': {
          const credentials = this.configuration.credentials as MetaCredentials
          const url = `https://graph.facebook.com/v18.0/${credentials.phoneNumberId}`
          const response = await fetch(url, {
            headers: {
              Authorization: `Bearer ${credentials.accessToken}`,
            },
          })
          return response.ok
        }

        default:
          return true // Assume other providers work if credentials are provided
      }
    } catch (error) {
      console.error('WhatsApp connection test failed:', error)
      return false
    }
  }

  getProviderInfo() {
    return {
      name: this.configuration.provider.name,
      type: this.configuration.provider.type,
      fromNumber: this.configuration.fromNumber,
    }
  }

  // Utility methods for sending common message types
  async sendTextMessage(to: string, text: string): Promise<WhatsAppSendResult> {
    return await this.sendMessage({
      to,
      type: 'text',
      content: { body: text },
    })
  }

  async sendProtocolNotification(
    to: string,
    data: { recipientName: string; protocol: string; trackingUrl: string }
  ): Promise<WhatsAppSendResult> {
    return await this.sendFromTemplate('protocol_notification', data, to)
  }

  async sendSLAAlert(to: string, data: { protocol: string }): Promise<WhatsAppSendResult> {
    return await this.sendFromTemplate('sla_alert', data, to)
  }

  async sendNPSSurvey(
    to: string,
    data: { recipientName: string; clinicName: string; npsLink: string }
  ): Promise<WhatsAppSendResult> {
    return await this.sendFromTemplate('nps_survey', data, to)
  }
}
