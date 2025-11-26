export interface EmailProvider {
  name: string
  type: 'smtp' | 'sendgrid' | 'aws_ses'
}

export interface EmailConfiguration {
  provider: EmailProvider
  credentials: SMTPCredentials | SendGridCredentials | AWSCredentials
  defaultFrom: string
  defaultFromName: string
}

export interface SMTPCredentials {
  host: string
  port: number
  secure: boolean
  user?: string
  pass?: string
}

export interface SendGridCredentials {
  apiKey: string
}

export interface AWSCredentials {
  accessKeyId: string
  secretAccessKey: string
  region: string
}

export interface EmailTemplate {
  id: string
  name: string
  subject: string
  htmlContent: string
  textContent?: string
  variables: string[]
  category: 'complaint' | 'nps' | 'document' | 'auth' | 'system'
}

export interface EmailData {
  to: string | string[]
  cc?: string | string[]
  bcc?: string | string[]
  subject: string
  html?: string
  text?: string
  attachments?: EmailAttachment[]
  templateId?: string
  templateData?: Record<string, unknown>
  priority?: 'high' | 'normal' | 'low'
  tags?: string[]
  metadata?: Record<string, unknown>
}

export interface EmailAttachment {
  filename: string
  content: Buffer | string
  contentType?: string
  encoding?: string
  cid?: string
}

export interface EmailSendResult {
  messageId: string
  accepted: string[]
  rejected: string[]
  pending?: string[]
  response?: string
  error?: string
}

export interface EmailQueueJob {
  id: string
  tenantId: string
  emailData: EmailData
  attempts: number
  maxAttempts: number
  scheduledAt?: Date
  createdAt: Date
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled'
  lastError?: string
}

export interface EmailLog {
  id: string
  tenantId: string
  messageId: string
  to: string[]
  subject: string
  status: 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained' | 'failed'
  provider: string
  sentAt: Date
  deliveredAt?: Date
  openedAt?: Date
  clickedAt?: Date
  error?: string
  metadata?: Record<string, unknown>
}

export interface EmailBounce {
  id: string
  messageId: string
  email: string
  type: 'hard' | 'soft'
  subType: string
  reason: string
  timestamp: Date
  metadata?: Record<string, unknown>
}

export interface EmailStats {
  sent: number
  delivered: number
  opened: number
  clicked: number
  bounced: number
  complained: number
  failed: number
  deliveryRate: number
  openRate: number
  clickRate: number
  bounceRate: number
}

export interface EmailTemplateData {
  // Common template variables
  recipientName?: string
  companyName?: string

  // Complaint related
  protocol?: string
  complaintTitle?: string
  complaintStatus?: string
  slaDeadline?: string

  // NPS related
  npsLink?: string
  clinicName?: string

  // Document related
  documentName?: string
  documentLink?: string
  signerName?: string

  // Auth related
  resetLink?: string
  verificationLink?: string

  // Custom variables
  [key: string]: unknown
}
