import sgMail from '@sendgrid/mail'
import nodemailer from 'nodemailer'
import type {
  AWSCredentials,
  EmailConfiguration,
  EmailData,
  EmailSendResult,
  EmailTemplate,
  EmailTemplateData,
  SendGridCredentials,
  SMTPCredentials,
} from '../types'

export class EmailService {
  private configuration: EmailConfiguration
  private transporter?: nodemailer.Transporter

  constructor(configuration: EmailConfiguration) {
    this.configuration = configuration
    this.initialize()
  }

  private async initialize(): Promise<void> {
    switch (this.configuration.provider.type) {
      case 'smtp':
        await this.initializeSMTP()
        break
      case 'sendgrid':
        this.initializeSendGrid()
        break
      case 'aws_ses':
        await this.initializeAWSSES()
        break
      default:
        throw new Error(`Unsupported email provider: ${this.configuration.provider.type}`)
    }
  }

  private async initializeSMTP(): Promise<void> {
    const credentials = this.configuration.credentials as SMTPCredentials

    this.transporter = nodemailer.createTransporter({
      host: credentials.host,
      port: credentials.port,
      secure: credentials.secure,
      auth:
        credentials.user && credentials.pass
          ? {
              user: credentials.user,
              pass: credentials.pass,
            }
          : undefined,
    })

    // Verify connection
    try {
      await this.transporter.verify()
      console.log('SMTP connection verified')
    } catch (error) {
      console.error('SMTP connection failed:', error)
      throw error
    }
  }

  private initializeSendGrid(): void {
    const credentials = this.configuration.credentials as SendGridCredentials
    sgMail.setApiKey(credentials.apiKey)
  }

  private async initializeAWSSES(): Promise<void> {
    const AWS = require('aws-sdk')
    const credentials = this.configuration.credentials as AWSCredentials

    AWS.config.update({
      accessKeyId: credentials.accessKeyId,
      secretAccessKey: credentials.secretAccessKey,
      region: credentials.region,
    })

    this.transporter = nodemailer.createTransporter({
      SES: new AWS.SES({
        apiVersion: '2010-12-01',
      }),
    })
  }

  async sendEmail(emailData: EmailData): Promise<EmailSendResult> {
    try {
      switch (this.configuration.provider.type) {
        case 'smtp':
        case 'aws_ses':
          return await this.sendWithNodemailer(emailData)
        case 'sendgrid':
          return await this.sendWithSendGrid(emailData)
        default:
          throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
      }
    } catch (error) {
      console.error('Email send failed:', error)
      throw error
    }
  }

  private async sendWithNodemailer(emailData: EmailData): Promise<EmailSendResult> {
    if (!this.transporter) {
      throw new Error('Email transporter not initialized')
    }

    const mailOptions = {
      from: `${this.configuration.defaultFromName} <${this.configuration.defaultFrom}>`,
      to: Array.isArray(emailData.to) ? emailData.to.join(',') : emailData.to,
      cc: emailData.cc
        ? Array.isArray(emailData.cc)
          ? emailData.cc.join(',')
          : emailData.cc
        : undefined,
      bcc: emailData.bcc
        ? Array.isArray(emailData.bcc)
          ? emailData.bcc.join(',')
          : emailData.bcc
        : undefined,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
      attachments: emailData.attachments?.map((att) => ({
        filename: att.filename,
        content: att.content,
        contentType: att.contentType,
        encoding: att.encoding,
        cid: att.cid,
      })),
      priority: emailData.priority === 'high' ? 'high' : 'normal',
    }

    const result = await this.transporter.sendMail(mailOptions)

    return {
      messageId: result.messageId,
      accepted: result.accepted || [],
      rejected: result.rejected || [],
      response: result.response,
    }
  }

  private async sendWithSendGrid(emailData: EmailData): Promise<EmailSendResult> {
    const msg = {
      to: emailData.to,
      cc: emailData.cc,
      bcc: emailData.bcc,
      from: {
        email: this.configuration.defaultFrom,
        name: this.configuration.defaultFromName,
      },
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text,
      attachments: emailData.attachments?.map((att) => ({
        filename: att.filename,
        content: typeof att.content === 'string' ? att.content : att.content.toString('base64'),
        type: att.contentType,
        disposition: 'attachment',
        contentId: att.cid,
      })),
      categories: emailData.tags,
      customArgs: emailData.metadata,
    }

    const result = await sgMail.send(msg)

    return {
      messageId: result[0].headers['x-message-id'] || 'unknown',
      accepted: Array.isArray(emailData.to) ? emailData.to : [emailData.to],
      rejected: [],
      response: 'SendGrid: Message sent successfully',
    }
  }

  async sendFromTemplate(
    templateId: string,
    templateData: EmailTemplateData,
    recipient: string | string[],
    options?: {
      cc?: string | string[]
      bcc?: string | string[]
      attachments?: EmailData['attachments']
      priority?: EmailData['priority']
      tags?: string[]
      metadata?: Record<string, unknown>
    }
  ): Promise<EmailSendResult> {
    // This would typically fetch the template from database
    // For now, we'll use predefined templates
    const template = await this.getTemplate(templateId)

    if (!template) {
      throw new Error(`Template not found: ${templateId}`)
    }

    const compiledSubject = this.compileTemplate(template.subject, templateData)
    const compiledHtml = this.compileTemplate(template.htmlContent, templateData)
    const compiledText = template.textContent
      ? this.compileTemplate(template.textContent, templateData)
      : undefined

    const emailData: EmailData = {
      to: recipient,
      cc: options?.cc,
      bcc: options?.bcc,
      subject: compiledSubject,
      html: compiledHtml,
      text: compiledText,
      attachments: options?.attachments,
      priority: options?.priority,
      tags: options?.tags,
      metadata: options?.metadata,
    }

    return await this.sendEmail(emailData)
  }

  private compileTemplate(template: string, data: EmailTemplateData): string {
    let compiled = template

    // Replace variables in format {{variableName}}
    Object.entries(data).forEach(([key, value]) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g')
      compiled = compiled.replace(regex, String(value || ''))
    })

    return compiled
  }

  private async getTemplate(templateId: string): Promise<EmailTemplate | null> {
    // This should fetch from database
    // For now, return predefined templates
    const templates: Record<string, EmailTemplate> = {
      'new-complaint': {
        id: 'new-complaint',
        name: 'Nova Reclamação',
        subject: 'Nova reclamação #{{protocol}} registrada',
        htmlContent: `
          <h2>Nova Reclamação Registrada</h2>
          <p>Olá {{recipientName}},</p>
          <p>Uma nova reclamação foi registrada com o protocolo <strong>#{{protocol}}</strong>.</p>
          <p><strong>Título:</strong> {{complaintTitle}}</p>
          <p>Acesse o sistema para visualizar os detalhes e tomar as ações necessárias.</p>
          <p>Atenciosamente,<br>{{companyName}}</p>
        `,
        textContent: 'Nova reclamação #{{protocol}} registrada. Título: {{complaintTitle}}',
        variables: ['recipientName', 'protocol', 'complaintTitle', 'companyName'],
        category: 'complaint',
      },
      'sla-alert': {
        id: 'sla-alert',
        name: 'Alerta de SLA',
        subject: 'ALERTA: Reclamação #{{protocol}} vence em breve',
        htmlContent: `
          <h2 style="color: #ff6b35;">⚠️ Alerta de SLA</h2>
          <p>Olá {{recipientName}},</p>
          <p>A reclamação <strong>#{{protocol}}</strong> está próxima do vencimento do SLA.</p>
          <p><strong>Prazo:</strong> {{slaDeadline}}</p>
          <p>Acesse o sistema imediatamente para responder à reclamação.</p>
          <p style="color: #d32f2f;"><strong>Ação urgente necessária!</strong></p>
          <p>Atenciosamente,<br>{{companyName}}</p>
        `,
        textContent:
          'ALERTA: Reclamação #{{protocol}} vence em {{slaDeadline}}. Ação urgente necessária!',
        variables: ['recipientName', 'protocol', 'slaDeadline', 'companyName'],
        category: 'complaint',
      },
      'nps-survey': {
        id: 'nps-survey',
        name: 'Pesquisa NPS',
        subject: 'Como foi sua experiência na {{clinicName}}?',
        htmlContent: `
          <h2>Como foi sua experiência?</h2>
          <p>Olá {{recipientName}},</p>
          <p>Gostaríamos de saber como foi sua experiência em nosso atendimento na {{clinicName}}.</p>
          <p>Sua opinião é muito importante para nós!</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{npsLink}}" style="background-color: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
              Avaliar Atendimento
            </a>
          </div>
          <p>A pesquisa leva apenas 1 minuto para ser respondida.</p>
          <p>Obrigado pelo seu tempo!</p>
          <p>Atenciosamente,<br>{{clinicName}}</p>
        `,
        textContent: 'Como foi sua experiência na {{clinicName}}? Avalie em: {{npsLink}}',
        variables: ['recipientName', 'clinicName', 'npsLink'],
        category: 'nps',
      },
      'document-ready': {
        id: 'document-ready',
        name: 'Documento Pronto',
        subject: 'Documento {{documentName}} pronto para assinatura',
        htmlContent: `
          <h2>Documento Pronto para Assinatura</h2>
          <p>Olá {{signerName}},</p>
          <p>O documento <strong>{{documentName}}</strong> está pronto para sua assinatura.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{documentLink}}" style="background-color: #2196F3; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
              Assinar Documento
            </a>
          </div>
          <p>Clique no link acima para acessar e assinar o documento.</p>
          <p>Atenciosamente,<br>{{companyName}}</p>
        `,
        textContent: 'Documento {{documentName}} pronto para assinatura. Acesse: {{documentLink}}',
        variables: ['signerName', 'documentName', 'documentLink', 'companyName'],
        category: 'document',
      },
      'document-form-completed': {
        id: 'document-form-completed',
        name: 'Formulário de Documento Preenchido',
        subject: 'Formulário {{templateName}} foi preenchido por {{submitterName}}',
        htmlContent: `
          <h2>📋 Novo Formulário Preenchido</h2>
          <p>Olá,</p>
          <p>Um novo formulário foi preenchido através do sistema.</p>

          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #333;">Detalhes do Preenchimento:</h3>
            <p><strong>Template:</strong> {{templateName}}</p>
            <p><strong>Preenchido por:</strong> {{submitterName}}</p>
            <p><strong>Email:</strong> {{submitterEmail}}</p>
            <p><strong>Data/Hora:</strong> {{submissionDate}}</p>
            <p><strong>Link ID:</strong> {{linkName}}</p>
          </div>

          <div style="text-align: center; margin: 30px 0;">
            <a href="{{dashboardLink}}" style="background-color: #4CAF50; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
              Ver no Dashboard
            </a>
          </div>

          <p><strong>Ações recomendadas:</strong></p>
          <ul>
            <li>Verificar os dados preenchidos</li>
            <li>Processar o documento se necessário</li>
            <li>Entrar em contato com o paciente se houver dúvidas</li>
          </ul>

          <p>Acesse o dashboard para visualizar todos os detalhes do formulário preenchido.</p>
          <p>Atenciosamente,<br>{{companyName}}</p>
        `,
        textContent: `Formulário {{templateName}} foi preenchido por {{submitterName}} ({{submitterEmail}}) em {{submissionDate}}. Link: {{linkName}}. Acesse o dashboard: {{dashboardLink}}`,
        variables: ['templateName', 'submitterName', 'submitterEmail', 'submissionDate', 'linkName', 'dashboardLink', 'companyName'],
        category: 'document',
      },
    }

    return templates[templateId] || null
  }

  async testConnection(): Promise<boolean> {
    try {
      switch (this.configuration.provider.type) {
        case 'smtp':
        case 'aws_ses':
          if (!this.transporter) return false
          await this.transporter.verify()
          return true
        case 'sendgrid': {
          // SendGrid doesn't have a simple test method, so we'll assume it's working if API key is set
          const credentials = this.configuration.credentials as SendGridCredentials
          return !!credentials.apiKey
        }
        default:
          return false
      }
    } catch (error) {
      console.error('Email connection test failed:', error)
      return false
    }
  }

  getProviderInfo() {
    return {
      name: this.configuration.provider.name,
      type: this.configuration.provider.type,
      defaultFrom: this.configuration.defaultFrom,
      defaultFromName: this.configuration.defaultFromName,
    }
  }
}
