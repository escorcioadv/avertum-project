import type {
  AWSCredentials,
  EmailConfiguration,
  EmailProvider,
  SendGridCredentials,
  SMTPCredentials,
} from '../types'

export class EmailConfigService {
  private defaultConfig: EmailConfiguration
  private tenantConfigs: Map<string, EmailConfiguration> = new Map()

  constructor() {
    this.defaultConfig = this.loadDefaultConfiguration()
  }

  private loadDefaultConfiguration(): EmailConfiguration {
    const emailProvider = process.env.EMAIL_PROVIDER || 'smtp'

    switch (emailProvider) {
      case 'sendgrid':
        return {
          provider: { name: 'SendGrid', type: 'sendgrid' },
          credentials: {
            apiKey: process.env.SENDGRID_API_KEY || '',
          } as SendGridCredentials,
          defaultFrom: process.env.EMAIL_FROM || 'noreply@juridicosaas.com',
          defaultFromName: process.env.EMAIL_FROM_NAME || 'Juridico SaaS',
        }

      case 'aws_ses':
        return {
          provider: { name: 'AWS SES', type: 'aws_ses' },
          credentials: {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
            region: process.env.AWS_REGION || 'us-east-1',
          } as AWSCredentials,
          defaultFrom: process.env.EMAIL_FROM || 'noreply@juridicosaas.com',
          defaultFromName: process.env.EMAIL_FROM_NAME || 'Juridico SaaS',
        }

      default: // smtp
        return {
          provider: { name: 'SMTP', type: 'smtp' },
          credentials: {
            host: process.env.EMAIL_SMTP_HOST || 'localhost',
            port: parseInt(process.env.EMAIL_SMTP_PORT || '1025', 10),
            secure: process.env.EMAIL_SMTP_SECURE === 'true',
            user: process.env.EMAIL_SMTP_USER,
            pass: process.env.EMAIL_SMTP_PASS,
          } as SMTPCredentials,
          defaultFrom: process.env.EMAIL_FROM || 'noreply@juridicosaas.com',
          defaultFromName: process.env.EMAIL_FROM_NAME || 'Juridico SaaS',
        }
    }
  }

  getConfiguration(tenantId?: string): EmailConfiguration {
    if (tenantId && this.tenantConfigs.has(tenantId)) {
      const config = this.tenantConfigs.get(tenantId)
      if (config) {
        return config
      }
    }

    return this.defaultConfig
  }

  async setTenantConfiguration(tenantId: string, config: EmailConfiguration): Promise<void> {
    // Validate configuration
    await this.validateConfiguration(config)

    this.tenantConfigs.set(tenantId, config)

    // TODO: Save to database
    console.log(`Email configuration updated for tenant ${tenantId}`)
  }

  async removeTenantConfiguration(tenantId: string): Promise<void> {
    this.tenantConfigs.delete(tenantId)

    // TODO: Remove from database
    console.log(`Email configuration removed for tenant ${tenantId}`)
  }

  private async validateConfiguration(config: EmailConfiguration): Promise<void> {
    // Validate required fields
    if (!config.provider || !config.provider.type) {
      throw new Error('Provider type is required')
    }

    if (!config.defaultFrom) {
      throw new Error('Default from email is required')
    }

    if (!config.defaultFromName) {
      throw new Error('Default from name is required')
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(config.defaultFrom)) {
      throw new Error('Invalid default from email format')
    }

    // Validate provider-specific credentials
    switch (config.provider.type) {
      case 'smtp':
        this.validateSMTPCredentials(config.credentials as SMTPCredentials)
        break
      case 'sendgrid':
        this.validateSendGridCredentials(config.credentials as SendGridCredentials)
        break
      case 'aws_ses':
        this.validateAWSCredentials(config.credentials as AWSCredentials)
        break
      default:
        throw new Error(`Unsupported provider type: ${config.provider.type}`)
    }
  }

  private validateSMTPCredentials(credentials: SMTPCredentials): void {
    if (!credentials.host) {
      throw new Error('SMTP host is required')
    }

    if (!credentials.port || credentials.port < 1 || credentials.port > 65535) {
      throw new Error('Valid SMTP port is required')
    }

    // If auth is used, both user and pass are required
    if (credentials.user && !credentials.pass) {
      throw new Error('SMTP password is required when username is provided')
    }

    if (!credentials.user && credentials.pass) {
      throw new Error('SMTP username is required when password is provided')
    }
  }

  private validateSendGridCredentials(credentials: SendGridCredentials): void {
    if (!credentials.apiKey) {
      throw new Error('SendGrid API key is required')
    }

    if (!credentials.apiKey.startsWith('SG.')) {
      throw new Error('Invalid SendGrid API key format')
    }
  }

  private validateAWSCredentials(credentials: AWSCredentials): void {
    if (!credentials.accessKeyId) {
      throw new Error('AWS access key ID is required')
    }

    if (!credentials.secretAccessKey) {
      throw new Error('AWS secret access key is required')
    }

    if (!credentials.region) {
      throw new Error('AWS region is required')
    }

    // Basic validation for AWS region format
    const regionRegex = /^[a-z0-9-]+$/
    if (!regionRegex.test(credentials.region)) {
      throw new Error('Invalid AWS region format')
    }
  }

  getTenantProviders(): { tenantId: string; provider: EmailProvider }[] {
    return Array.from(this.tenantConfigs.entries()).map(([tenantId, config]) => ({
      tenantId,
      provider: config.provider,
    }))
  }

  getDefaultProvider(): EmailProvider {
    return this.defaultConfig.provider
  }

  async testConfiguration(config: EmailConfiguration): Promise<boolean> {
    try {
      // Create a temporary EmailService to test the configuration
      const { EmailService } = await import('./email-service')
      const emailService = new EmailService(config)

      return await emailService.testConnection()
    } catch (error) {
      console.error('Configuration test failed:', error)
      return false
    }
  }

  // Helper methods to create configurations for different providers
  static createSMTPConfig(
    host: string,
    port: number,
    secure: boolean,
    user?: string,
    pass?: string,
    fromEmail?: string,
    fromName?: string
  ): EmailConfiguration {
    return {
      provider: { name: 'SMTP', type: 'smtp' },
      credentials: {
        host,
        port,
        secure,
        user,
        pass,
      } as SMTPCredentials,
      defaultFrom: fromEmail || 'noreply@example.com',
      defaultFromName: fromName || 'System',
    }
  }

  static createSendGridConfig(
    apiKey: string,
    fromEmail?: string,
    fromName?: string
  ): EmailConfiguration {
    return {
      provider: { name: 'SendGrid', type: 'sendgrid' },
      credentials: {
        apiKey,
      } as SendGridCredentials,
      defaultFrom: fromEmail || 'noreply@example.com',
      defaultFromName: fromName || 'System',
    }
  }

  static createAWSConfig(
    accessKeyId: string,
    secretAccessKey: string,
    region: string,
    fromEmail?: string,
    fromName?: string
  ): EmailConfiguration {
    return {
      provider: { name: 'AWS SES', type: 'aws_ses' },
      credentials: {
        accessKeyId,
        secretAccessKey,
        region,
      } as AWSCredentials,
      defaultFrom: fromEmail || 'noreply@example.com',
      defaultFromName: fromName || 'System',
    }
  }

  // Method to get configuration for white-label setups
  async getWhiteLabelConfig(tenantId: string, domain: string): Promise<EmailConfiguration | null> {
    // This would typically fetch white-label email settings from database
    // For now, we'll return null to use default configuration

    const config = this.getConfiguration(tenantId)

    // If tenant has custom domain, update the from email
    if (domain && config) {
      return {
        ...config,
        defaultFrom: `noreply@${domain}`,
        defaultFromName: config.defaultFromName,
      }
    }

    return config
  }
}
