// Serviço de Email

import { PrismaClient } from '@prisma/client'
import { ConfigService } from '@/services/config-service'

interface EmailConfig {
  provider: 'sendgrid' | 'smtp' | 'mock'
  apiKey?: string
  smtpHost?: string
  smtpPort?: number
  smtpUser?: string
  smtpPassword?: string
  fromEmail: string
  fromName: string
}

interface EmailData {
  to: string
  subject: string
  template: string
  data: Record<string, unknown>
  cc?: string[]
  bcc?: string[]
  attachments?: Array<{
    filename: string
    content: Buffer
    contentType: string
  }>
}

interface EmailResult {
  success: boolean
  messageId?: string
  error?: string
}

// Default configuration
const DEFAULT_CONFIG: EmailConfig = {
  provider: (process.env.EMAIL_PROVIDER as unknown) || 'mock',
  apiKey: process.env.SENDGRID_API_KEY,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpUser: process.env.SMTP_USER,
  smtpPassword: process.env.SMTP_PASSWORD,
  fromEmail: process.env.FROM_EMAIL || 'no-reply@juridico-saas.com',
  fromName: process.env.FROM_NAME || 'Jurídico SaaS',
}

// Email templates
const EMAIL_TEMPLATES = {
  'welcome': {
    subject: 'Bem-vindo ao {{clinicName}} - Sua conta foi criada',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Bem-vindo ao {{clinicName}}!</h2>

      <p>Olá <strong>{{userName}}</strong>,</p>

      <p>Sua conta foi criada com sucesso na plataforma <strong>{{clinicName}}</strong>.</p>

      <div style="background: #eff6ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin: 0; color: #1e40af;">Dados de acesso:</h3>
        <p style="margin: 10px 0 0 0;"><strong>Email:</strong> {{userEmail}}</p>
        <p style="margin: 5px 0 0 0;"><strong>Role:</strong> {{userRole}}</p>
      </div>

      <p>
        <a href="{{loginUrl}}" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Acessar Plataforma
        </a>
      </p>

      <p>Se você tiver alguma dúvida, nossa equipe está pronta para ajudar.</p>

      <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        Jurídico SaaS - Plataforma de Gestão Jurídica Preventiva
      </p>
    </div>
    `,
  },

  'password-reset': {
    subject: 'Redefinição de senha - {{clinicName}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc2626;">Redefinição de Senha</h2>

      <p>Olá <strong>{{userName}}</strong>,</p>

      <p>Recebemos uma solicitação para redefinir a senha da sua conta.</p>

      <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 20px; margin: 20px 0;">
        <p style="margin: 0;"><strong>⚠️ Importante:</strong> Se você não fez esta solicitação, ignore este email.</p>
      </div>

      <p>Para redefinir sua senha, clique no botão abaixo:</p>

      <p>
        <a href="{{resetUrl}}" style="background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Redefinir Senha
        </a>
      </p>

      <p style="color: #6b7280; font-size: 14px;">
        Este link expira em 1 hora por segurança.<br>
        Se o botão não funcionar, copie e cole este link no seu navegador: {{resetUrl}}
      </p>

      <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        Por segurança, não compartilhe este email com ninguém.
      </p>
    </div>
    `,
  },

  'nps-survey': {
    subject: 'Avalie nosso atendimento - {{clinicName}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #059669;">Como foi sua experiência?</h2>

      <p>Olá <strong>{{patientName}}</strong>,</p>

      <p>Esperamos que você tenha tido uma boa experiência com nossos serviços na <strong>{{clinicName}}</strong>.</p>

      <div style="background: #f0fdf4; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
        <h3 style="margin: 0 0 15px 0; color: #065f46;">Em uma escala de 0 a 10, o quanto você recomendaria nossos serviços?</h3>
        <p style="margin: 0; color: #6b7280;">Sua opinião é muito importante para nós!</p>
      </div>

      <div style="text-align: center; margin: 30px 0;">
        <a href="{{surveyUrl}}" style="background: #059669; color: white; padding: 15px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-size: 16px;">
          Avaliar Agora
        </a>
      </div>

      <p style="color: #6b7280; font-size: 14px;">
        A pesquisa leva apenas 2 minutos e nos ajuda a melhorar continuamente nossos serviços.
      </p>

      <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        {{clinicName}} - Cuidando da sua saúde com excelência
      </p>
    </div>
    `,
  },

  'notification-general': {
    subject: 'Notificação - {{clinicName}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #7c3aed;">{{title}}</h2>

      <p>Olá <strong>{{userName}}</strong>,</p>

      <div style="background: #faf5ff; border-left: 4px solid #7c3aed; padding: 20px; margin: 20px 0;">
        <p style="margin: 0;">{{message}}</p>
      </div>

      {{#actionUrl}}
      <p>
        <a href="{{actionUrl}}" style="background: #7c3aed; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          {{actionText}}
        </a>
      </p>
      {{/actionUrl}}

      <p>{{additionalInfo}}</p>

      <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        Esta é uma notificação automática do sistema {{clinicName}}.
      </p>
    </div>
    `,
  },

  'complaint-confirmation': {
    subject: 'Reclamação registrada - Protocolo {{protocol}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Reclamação Registrada</h2>

      <p>Olá <strong>{{patientName}}</strong>,</p>

      <p>Sua reclamação foi registrada com sucesso na <strong>{{clinicName}}</strong>.</p>

      <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin: 0; color: #1f2937;">Protocolo: {{protocol}}</h3>
        <p style="margin: 10px 0 0 0; color: #6b7280;">
          Use este protocolo para acompanhar o andamento da sua reclamação.
        </p>
      </div>

      <p>
        <a href="{{trackingUrl}}" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Acompanhar Reclamação
        </a>
      </p>

      <p>Responderemos em breve.</p>

      <hr style="margin: 30px 0; border: none; border-top: 1px solid #e5e7eb;">
      <p style="color: #6b7280; font-size: 14px;">
        Este é um email automático. Para entrar em contato, responda a este email ou use nossos canais oficiais.
      </p>
    </div>
    `,
  },

  'complaint-notification': {
    subject: 'Nova reclamação - Protocolo {{protocol}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc2626;">Nova Reclamação Recebida</h2>

      <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 20px; margin: 20px 0;">
        <h3 style="margin: 0; color: #991b1b;">Protocolo: {{protocol}}</h3>
        <p style="margin: 10px 0 0 0;"><strong>Paciente:</strong> {{patientName}}</p>
        <p style="margin: 5px 0 0 0;"><strong>Tipo:</strong> {{type}}</p>
      </div>

      <div style="background: #f9fafb; padding: 20px; border-radius: 8px;">
        <h4 style="margin: 0 0 10px 0;">Descrição:</h4>
        <p style="margin: 0;">{{description}}</p>
      </div>

      <p style="margin: 30px 0;">
        <a href="{{dashboardUrl}}" style="background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Ver no Dashboard
        </a>
      </p>

      <p><strong>Ação necessária:</strong> Uma nova reclamação foi registrada e requer sua atenção.</p>
    </div>
    `,
  },

  'complaint-update': {
    subject: 'Atualização da reclamação - Protocolo {{protocol}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #2563eb;">Atualização da Reclamação</h2>

      <p>Olá <strong>{{patientName}}</strong>,</p>

      <p>Há uma nova atualização sobre sua reclamação <strong>{{protocol}}</strong> na {{clinicName}}:</p>

      <div style="background: #eff6ff; border-left: 4px solid #2563eb; padding: 20px; margin: 20px 0;">
        <p style="margin: 0; font-style: italic;">"{{message}}"</p>
      </div>

      <p>
        <a href="{{trackingUrl}}" style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Ver Detalhes Completos
        </a>
      </p>

      <p>Agradecemos sua paciência enquanto trabalhamos para resolver sua questão.</p>
    </div>
    `,
  },

  'sla-violation': {
    subject: 'ALERTA: SLA violado - Protocolo {{protocol}}',
    html: `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #dc2626;">⚠️ ALERTA DE SLA</h2>

      <div style="background: #fef2f2; border: 2px solid #dc2626; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin: 0; color: #991b1b;">SLA Violado</h3>
        <p style="margin: 10px 0 0 0;"><strong>Protocolo:</strong> {{protocol}}</p>
        <p style="margin: 5px 0 0 0;"><strong>Paciente:</strong> {{patientName}}</p>
        <p style="margin: 5px 0 0 0;"><strong>Prazo SLA:</strong> {{slaDeadline}}</p>
      </div>

      <p><strong>AÇÃO URGENTE NECESSÁRIA:</strong> Esta reclamação excedeu o prazo de resposta estabelecido pelo SLA.</p>

      <p>
        <a href="{{dashboardUrl}}" style="background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
          Responder Agora
        </a>
      </p>

      <p>Por favor, tome ação imediata para responder a esta reclamação.</p>
    </div>
    `,
  },

  'chat-message': {
    subject: 'Nova mensagem no chat - {{protocol}}',
    html: `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
      <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">

        <!-- Header -->
        <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 30px 20px; text-align: center;">
          <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">
            💬 Nova Mensagem no Chat
          </h1>
        </div>

        <!-- Content -->
        <div style="padding: 30px 20px;">
          <p style="margin: 0 0 20px 0; color: #374151; font-size: 16px; line-height: 1.5;">
            Olá <strong>{{recipientName}}</strong>,
          </p>

          <p style="margin: 0 0 25px 0; color: #6b7280; font-size: 15px; line-height: 1.5;">
            Você recebeu uma nova mensagem sobre a reclamação <strong style="color: #2563eb;">{{protocol}}</strong>:
          </p>

          <!-- Message Bubble -->
          <div style="background-color: #f3f4f6; border-left: 4px solid #2563eb; padding: 20px; margin: 0 0 25px 0; border-radius: 8px;">
            <div style="margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between;">
              <span style="color: #1f2937; font-weight: 600; font-size: 14px;">{{senderName}}</span>
              <span style="color: #9ca3af; font-size: 12px;">{{timestamp}}</span>
            </div>
            <p style="margin: 0; color: #374151; font-size: 15px; line-height: 1.6; white-space: pre-wrap; word-wrap: break-word;">{{message}}</p>
          </div>

          <!-- CTA Button -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{chatUrl}}" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; box-shadow: 0 2px 4px rgba(37, 99, 235, 0.2);">
              Ver Conversa Completa →
            </a>
          </div>

          <p style="margin: 25px 0 0 0; color: #6b7280; font-size: 13px; line-height: 1.5;">
            <strong>Dica:</strong> Você pode responder diretamente acessando a conversa pelo link acima.
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color: #f9fafb; padding: 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 12px; text-align: center;">
            Esta é uma notificação automática do sistema <strong>{{clinicName}}</strong>
          </p>
          <p style="margin: 0; color: #9ca3af; font-size: 11px; text-align: center;">
            Para parar de receber estas notificações, entre em contato com a clínica.
          </p>
        </div>

      </div>
    </body>
    </html>
    `,
    text: `
Nova Mensagem no Chat

Olá {{recipientName}},

Você recebeu uma nova mensagem sobre a reclamação {{protocol}}:

De: {{senderName}}
Enviado em: {{timestamp}}

"{{message}}"

Para ver a conversa completa e responder, acesse:
{{chatUrl}}

---
Esta é uma notificação automática do sistema {{clinicName}}.
    `.trim()
  },
}

class EmailService {
  private config: EmailConfig

  constructor(config: Partial<EmailConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Send email using configured provider
   */
  async sendEmail(data: EmailData): Promise<EmailResult> {
    try {
      // Get template
      const template = EMAIL_TEMPLATES[data.template]
      if (!template) {
        throw new Error(`Email template not found: ${data.template}`)
      }

      // Render template
      const renderedSubject = this.renderTemplate(template.subject, data.data)
      const renderedHtml = this.renderTemplate(template.html, data.data)

      // Send based on provider
      switch (this.config.provider) {
        case 'sendgrid':
          return this.sendWithSendGrid({
            ...data,
            subject: renderedSubject,
            html: renderedHtml,
          })

        case 'smtp':
          return this.sendWithSMTP({
            ...data,
            subject: renderedSubject,
            html: renderedHtml,
          })
        default:
          return this.sendWithMock({
            ...data,
            subject: renderedSubject,
            html: renderedHtml,
          })
      }
    } catch (error) {
      console.error('Email send error:', error)
      return {
        success: false,
        error: error.message,
      }
    }
  }

  /**
   * Send bulk emails
   */
  async sendBulkEmails(emails: EmailData[]): Promise<EmailResult[]> {
    const results = await Promise.allSettled(emails.map((email) => this.sendEmail(email)))

    return results.map((result) =>
      result.status === 'fulfilled'
        ? result.value
        : { success: false, error: result.reason?.message || 'Unknown error' }
    )
  }

  /**
   * Busca configuração do SendGrid do banco de dados
   */
  private async getSendGridConfig(): Promise<{ apiKey: string; fromEmail: string } | null> {
    try {
      const prisma = new PrismaClient()
      const configService = new ConfigService(prisma)

      const configs = await configService.getMultipleConfigs([
        'SENDGRID_API_KEY',
        'SENDGRID_VERIFIED_SENDER'
      ])

      await prisma.$disconnect()

      if (!configs.SENDGRID_API_KEY || !configs.SENDGRID_VERIFIED_SENDER) {
        console.warn('[getSendGridConfig] SendGrid not configured in database')
        return null
      }

      console.log('[getSendGridConfig] SendGrid config loaded from database')
      return {
        apiKey: configs.SENDGRID_API_KEY,
        fromEmail: configs.SENDGRID_VERIFIED_SENDER
      }
    } catch (error) {
      console.error('[getSendGridConfig] Error fetching SendGrid config:', error)
      return null
    }
  }

  /**
   * Send with SendGrid
   */
  private async sendWithSendGrid(data: EmailData & { html: string }): Promise<EmailResult> {
    try {
      let apiKey = this.config.apiKey
      let fromEmail = this.config.fromEmail

      // Se API key não está em variável de ambiente, buscar do banco
      if (!apiKey) {
        console.log('[SendGrid] API key not in env, fetching from database...')
        const dbConfig = await this.getSendGridConfig()

        if (!dbConfig) {
          throw new Error('SendGrid not configured (neither in env nor database)')
        }

        apiKey = dbConfig.apiKey
        fromEmail = dbConfig.fromEmail

        console.log('[SendGrid] Using config from database')
      }

      if (!apiKey) {
        throw new Error('SendGrid API key not configured')
      }

      const sgMail = require('@sendgrid/mail')
      sgMail.setApiKey(apiKey)

      const msg = {
        to: data.to,
        from: {
          email: fromEmail,
          name: this.config.fromName,
        },
        subject: data.subject,
        html: data.html,
        cc: data.cc,
        bcc: data.bcc,
        attachments: data.attachments?.map(att => ({
          content: att.content.toString('base64'),
          filename: att.filename,
          type: att.contentType,
          disposition: 'attachment',
        })),
      }

      console.log('📧 [SendGrid] Sending email to:', data.to)
      console.log('📧 [SendGrid] From:', fromEmail)
      const result = await sgMail.send(msg)

      console.log('✅ [SendGrid] Email sent successfully to:', data.to)

      return {
        success: true,
        messageId: result[0]?.headers?.['x-message-id'] || `sendgrid_${Date.now()}`,
      }
    } catch (error) {
      console.error('❌ [SendGrid] Error:', error.response?.body || error.message)
      return {
        success: false,
        error: error.message || 'SendGrid send failed',
      }
    }
  }

  /**
   * Send with SMTP
   */
  private async sendWithSMTP(data: EmailData & { html: string }): Promise<EmailResult> {
    try {
      if (!this.config.smtpHost || !this.config.smtpPort) {
        throw new Error('SMTP configuration incomplete')
      }

      const nodemailer = require('nodemailer')

      const transporter = nodemailer.createTransporter({
        host: this.config.smtpHost,
        port: this.config.smtpPort,
        secure: this.config.smtpPort === 465, // true for 465, false for other ports
        auth: this.config.smtpUser && this.config.smtpPassword ? {
          user: this.config.smtpUser,
          pass: this.config.smtpPassword,
        } : undefined,
        tls: {
          rejectUnauthorized: false, // Allow self-signed certificates for development
        },
      })

      const mailOptions = {
        from: `${this.config.fromName} <${this.config.fromEmail}>`,
        to: data.to,
        cc: data.cc,
        bcc: data.bcc,
        subject: data.subject,
        html: data.html,
        attachments: data.attachments?.map(att => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
        })),
      }

      console.log('📧 [SMTP] Sending email to:', data.to)
      const result = await transporter.sendMail(mailOptions)

      return {
        success: true,
        messageId: result.messageId || `smtp_${Date.now()}`,
      }
    } catch (error) {
      console.error('SMTP error:', error)
      return {
        success: false,
        error: error.message || 'SMTP send failed',
      }
    }
  }

  /**
   * Mock email sending (for development)
   */
  private async sendWithMock(data: EmailData & { html: string }): Promise<EmailResult> {
    console.log('📧 [MOCK] Email would be sent:')
    console.log('To:', data.to)
    console.log('Subject:', data.subject)
    console.log('From:', `${this.config.fromName} <${this.config.fromEmail}>`)
    console.log('---')

    // Simulate delay
    await new Promise((resolve) => setTimeout(resolve, 100))

    return {
      success: true,
      messageId: `mock_${Date.now()}`,
    }
  }

  /**
   * Render template with data
   */
  private renderTemplate(template: string, data: Record<string, unknown>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      const value = data[key]
      return value !== undefined ? String(value) : match
    })
  }

  /**
   * Validate email address
   */
  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  /**
   * Create unsubscribe link
   */
  createUnsubscribeLink(email: string, type: string = 'all'): string {
    const token = Buffer.from(`${email}:${type}:${Date.now()}`).toString('base64')
    return `${process.env.FRONTEND_URL}/unsubscribe?token=${token}`
  }

  /**
   * Queue email for later sending
   */
  async queueEmail(data: EmailData, delay?: number): Promise<string> {
    // TODO: Implement with job queue (Bull, Agenda, etc.)
    const jobId = `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    console.log(`📥 Email queued [${jobId}]:`, {
      to: data.to,
      subject: data.subject,
      delay: delay ? `${delay}ms` : 'immediate',
    })

    // For now, just send immediately
    if (!delay) {
      setTimeout(() => this.sendEmail(data), 0)
    } else {
      setTimeout(() => this.sendEmail(data), delay)
    }

    return jobId
  }
}

// Export singleton instance and functions
const emailService = new EmailService()

export const sendEmail = (data: EmailData) => emailService.sendEmail(data)
export const sendBulkEmails = (emails: EmailData[]) => emailService.sendBulkEmails(emails)
export const queueEmail = (data: EmailData, delay?: number) => emailService.queueEmail(data, delay)
export const validateEmail = (email: string) => emailService.validateEmail(email)

export { emailService, EmailService }
export type { EmailData, EmailResult, EmailConfig }
