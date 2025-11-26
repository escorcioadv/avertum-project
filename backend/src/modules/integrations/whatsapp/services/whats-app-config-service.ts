import type {
  Dialog360Credentials,
  MetaCredentials,
  TwilioCredentials,
  WhatsAppConfiguration,
  WhatsAppProvider,
  ZenviaCredentials,
} from '../types'

export class WhatsAppConfigService {
  private defaultConfig: WhatsAppConfiguration | null = null
  private tenantConfigs: Map<string, WhatsAppConfiguration> = new Map()

  constructor() {
    this.defaultConfig = this.loadDefaultConfiguration()
  }

  private loadDefaultConfiguration(): WhatsAppConfiguration | null {
    const provider = process.env.WHATSAPP_PROVIDER

    if (!provider) {
      return null // WhatsApp not configured
    }

    switch (provider) {
      case 'twilio':
        if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
          return null
        }
        return {
          provider: { name: 'Twilio', type: 'twilio' },
          credentials: {
            accountSid: process.env.TWILIO_ACCOUNT_SID,
            authToken: process.env.TWILIO_AUTH_TOKEN,
            fromNumber: process.env.TWILIO_WHATSAPP_FROM || '',
          } as TwilioCredentials,
          fromNumber: process.env.TWILIO_WHATSAPP_FROM || '',
          webhookUrl: process.env.WEBHOOK_BASE_URL
            ? `${process.env.WEBHOOK_BASE_URL}/whatsapp`
            : undefined,
        }

      case 'meta':
        if (!process.env.META_WHATSAPP_ACCESS_TOKEN || !process.env.META_WHATSAPP_PHONE_NUMBER_ID) {
          return null
        }
        return {
          provider: { name: 'Meta WhatsApp Business', type: 'meta' },
          credentials: {
            accessToken: process.env.META_WHATSAPP_ACCESS_TOKEN,
            phoneNumberId: process.env.META_WHATSAPP_PHONE_NUMBER_ID,
            verifyToken: process.env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN || '',
          } as MetaCredentials,
          fromNumber: process.env.META_WHATSAPP_PHONE_NUMBER_ID,
          webhookUrl: process.env.WEBHOOK_BASE_URL
            ? `${process.env.WEBHOOK_BASE_URL}/whatsapp`
            : undefined,
          verifyToken: process.env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN,
        }

      default:
        return null
    }
  }

  getConfiguration(tenantId?: string): WhatsAppConfiguration | null {
    if (tenantId && this.tenantConfigs.has(tenantId)) {
      const config = this.tenantConfigs.get(tenantId)
      if (config) {
        return config
      }
    }

    return this.defaultConfig
  }

  async setTenantConfiguration(tenantId: string, config: WhatsAppConfiguration): Promise<void> {
    // Validate configuration
    await this.validateConfiguration(config)

    this.tenantConfigs.set(tenantId, config)

    // TODO: Save to database
    console.log(`WhatsApp configuration updated for tenant ${tenantId}`)
  }

  async removeTenantConfiguration(tenantId: string): Promise<void> {
    this.tenantConfigs.delete(tenantId)

    // TODO: Remove from database
    console.log(`WhatsApp configuration removed for tenant ${tenantId}`)
  }

  private async validateConfiguration(config: WhatsAppConfiguration): Promise<void> {
    if (!config.provider || !config.provider.type) {
      throw new Error('Provider type is required')
    }

    if (!config.fromNumber) {
      throw new Error('From number is required')
    }

    // Validate provider-specific credentials
    switch (config.provider.type) {
      case 'twilio':
        this.validateTwilioCredentials(config.credentials as TwilioCredentials)
        break
      case 'meta':
        this.validateMetaCredentials(config.credentials as MetaCredentials)
        break
      case '360dialog':
        this.validate360DialogCredentials(config.credentials as Dialog360Credentials)
        break
      case 'zenvia':
        this.validateZenviaCredentials(config.credentials as ZenviaCredentials)
        break
      default:
        throw new Error(`Unsupported provider type: ${config.provider.type}`)
    }
  }

  private validateTwilioCredentials(credentials: TwilioCredentials): void {
    if (!credentials.accountSid) {
      throw new Error('Twilio Account SID is required')
    }

    if (!credentials.authToken) {
      throw new Error('Twilio Auth Token is required')
    }

    if (!credentials.fromNumber) {
      throw new Error('Twilio from number is required')
    }

    if (!credentials.fromNumber.startsWith('whatsapp:')) {
      throw new Error('Twilio from number must start with "whatsapp:"')
    }
  }

  private validateMetaCredentials(credentials: MetaCredentials): void {
    if (!credentials.accessToken) {
      throw new Error('Meta access token is required')
    }

    if (!credentials.phoneNumberId) {
      throw new Error('Meta phone number ID is required')
    }

    if (!credentials.verifyToken) {
      throw new Error('Meta verify token is required')
    }
  }

  private validate360DialogCredentials(credentials: Dialog360Credentials): void {
    if (!credentials.apiKey) {
      throw new Error('360Dialog API key is required')
    }

    if (!credentials.clientId) {
      throw new Error('360Dialog client ID is required')
    }

    if (!credentials.channelId) {
      throw new Error('360Dialog channel ID is required')
    }
  }

  private validateZenviaCredentials(credentials: ZenviaCredentials): void {
    if (!credentials.apiKey) {
      throw new Error('Zenvia API key is required')
    }

    if (!credentials.from) {
      throw new Error('Zenvia from number is required')
    }
  }

  getTenantProviders(): { tenantId: string; provider: WhatsAppProvider }[] {
    return Array.from(this.tenantConfigs.entries()).map(([tenantId, config]) => ({
      tenantId,
      provider: config.provider,
    }))
  }

  getDefaultProvider(): WhatsAppProvider | null {
    return this.defaultConfig?.provider || null
  }

  async testConfiguration(config: WhatsAppConfiguration): Promise<boolean> {
    try {
      const { WhatsAppService } = await import('./whats-app-service')
      const whatsappService = new WhatsAppService(config)

      return await whatsappService.testConnection()
    } catch (error) {
      console.error('WhatsApp configuration test failed:', error)
      return false
    }
  }

  isConfigured(tenantId?: string): boolean {
    const config = this.getConfiguration(tenantId)
    return config !== null
  }

  // Helper methods to create configurations for different providers
  static createTwilioConfig(
    accountSid: string,
    authToken: string,
    fromNumber: string,
    webhookUrl?: string
  ): WhatsAppConfiguration {
    return {
      provider: { name: 'Twilio', type: 'twilio' },
      credentials: {
        accountSid,
        authToken,
        fromNumber,
      } as TwilioCredentials,
      fromNumber,
      webhookUrl,
    }
  }

  static createMetaConfig(
    accessToken: string,
    phoneNumberId: string,
    verifyToken: string,
    webhookUrl?: string,
    appId?: string,
    appSecret?: string
  ): WhatsAppConfiguration {
    return {
      provider: { name: 'Meta WhatsApp Business', type: 'meta' },
      credentials: {
        accessToken,
        phoneNumberId,
        verifyToken,
        appId,
        appSecret,
      } as MetaCredentials,
      fromNumber: phoneNumberId,
      webhookUrl,
      verifyToken,
    }
  }

  static create360DialogConfig(
    apiKey: string,
    clientId: string,
    channelId: string,
    fromNumber: string,
    webhookUrl?: string
  ): WhatsAppConfiguration {
    return {
      provider: { name: '360Dialog', type: '360dialog' },
      credentials: {
        apiKey,
        clientId,
        channelId,
      } as Dialog360Credentials,
      fromNumber,
      webhookUrl,
    }
  }

  static createZenviaConfig(
    apiKey: string,
    from: string,
    webhookUrl?: string
  ): WhatsAppConfiguration {
    return {
      provider: { name: 'Zenvia', type: 'zenvia' },
      credentials: {
        apiKey,
        from,
      } as ZenviaCredentials,
      fromNumber: from,
      webhookUrl,
    }
  }

  // Template management
  getApprovedTemplates(): string[] {
    // This would typically fetch from database or provider API
    // For now, return predefined templates
    return ['protocol_notification', 'sla_alert', 'nps_survey', 'document_ready']
  }

  async submitTemplateForApproval(
    templateName: string,
    _components: unknown[],
    _category: 'marketing' | 'utility' | 'authentication' = 'utility'
  ): Promise<boolean> {
    // This would submit to the provider for approval
    // Implementation depends on the provider

    console.log(`Template "${templateName}" submitted for approval`)

    // TODO: Submit to provider API
    // TODO: Save to database with pending status

    return true
  }

  async getTemplateStatus(templateName: string): Promise<{
    status: 'pending' | 'approved' | 'rejected'
    reason?: string
  } | null> {
    // This would check the status with the provider
    // For now, return mock data

    const mockStatuses: Record<string, unknown> = {
      protocol_notification: { status: 'approved' },
      sla_alert: { status: 'approved' },
      nps_survey: { status: 'approved' },
      document_ready: { status: 'pending' },
    }

    return mockStatuses[templateName] || null
  }

  // Webhook verification for Meta
  verifyWebhook(mode: string, token: string, challenge: string, tenantId?: string): string | null {
    const config = this.getConfiguration(tenantId)

    if (!config || config.provider.type !== 'meta') {
      return null
    }

    const credentials = config.credentials as MetaCredentials

    if (mode === 'subscribe' && token === credentials.verifyToken) {
      return challenge
    }

    return null
  }

  // Rate limiting configuration
  getRateLimits(tenantId?: string): {
    messagesPerSecond: number
    messagesPerDay: number
    templatesPerSecond: number
  } {
    // Different providers have different rate limits
    const config = this.getConfiguration(tenantId)

    if (!config) {
      return {
        messagesPerSecond: 0,
        messagesPerDay: 0,
        templatesPerSecond: 0,
      }
    }

    switch (config.provider.type) {
      case 'twilio':
        return {
          messagesPerSecond: 1,
          messagesPerDay: 1000,
          templatesPerSecond: 1,
        }
      case 'meta':
        return {
          messagesPerSecond: 80,
          messagesPerDay: 250000,
          templatesPerSecond: 20,
        }
      default:
        return {
          messagesPerSecond: 10,
          messagesPerDay: 10000,
          templatesPerSecond: 5,
        }
    }
  }
}
