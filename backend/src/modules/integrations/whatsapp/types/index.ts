export interface WhatsAppProvider {
  name: string
  type: 'twilio' | 'meta' | '360dialog' | 'zenvia'
}

export interface WhatsAppConfiguration {
  provider: WhatsAppProvider
  credentials: TwilioCredentials | MetaCredentials | Dialog360Credentials | ZenviaCredentials
  fromNumber: string
  webhookUrl?: string
  verifyToken?: string
}

export interface TwilioCredentials {
  accountSid: string
  authToken: string
  fromNumber: string // whatsapp:+1234567890
}

export interface MetaCredentials {
  accessToken: string
  phoneNumberId: string
  appId?: string
  appSecret?: string
  verifyToken: string
}

export interface Dialog360Credentials {
  apiKey: string
  clientId: string
  channelId: string
}

export interface ZenviaCredentials {
  apiKey: string
  from: string
}

export interface WhatsAppMessage {
  to: string
  type: 'text' | 'template' | 'media' | 'interactive'
  content:
    | WhatsAppTextMessage
    | WhatsAppTemplateMessage
    | WhatsAppMediaMessage
    | WhatsAppInteractiveMessage
  metadata?: Record<string, unknown>
}

export interface WhatsAppTextMessage {
  body: string
  previewUrl?: boolean
}

export interface WhatsAppTemplateMessage {
  name: string
  language: string
  components?: WhatsAppTemplateComponent[]
}

export interface WhatsAppTemplateComponent {
  type: 'header' | 'body' | 'footer' | 'button'
  parameters?: WhatsAppTemplateParameter[]
  sub_type?: 'quick_reply' | 'url'
  index?: number
}

export interface WhatsAppTemplateParameter {
  type: 'text' | 'currency' | 'date_time' | 'image' | 'document' | 'video'
  text?: string
  currency?: {
    fallback_value: string
    code: string
    amount_1000: number
  }
  date_time?: {
    fallback_value: string
  }
  image?: {
    link: string
  }
  document?: {
    link: string
    filename?: string
  }
  video?: {
    link: string
  }
}

export interface WhatsAppMediaMessage {
  mediaType: 'image' | 'document' | 'audio' | 'video'
  mediaUrl: string
  caption?: string
  filename?: string
}

export interface WhatsAppInteractiveMessage {
  type: 'button' | 'list'
  header?: {
    type: 'text' | 'image' | 'document' | 'video'
    text?: string
    image?: { link: string }
    document?: { link: string; filename?: string }
    video?: { link: string }
  }
  body: {
    text: string
  }
  footer?: {
    text: string
  }
  action: WhatsAppButtonAction | WhatsAppListAction
}

export interface WhatsAppButtonAction {
  buttons: {
    type: 'reply'
    reply: {
      id: string
      title: string
    }
  }[]
}

export interface WhatsAppListAction {
  button: string
  sections: {
    title?: string
    rows: {
      id: string
      title: string
      description?: string
    }[]
  }[]
}

export interface WhatsAppSendResult {
  messageId: string
  status: 'sent' | 'failed'
  timestamp: Date
  error?: string
  providerResponse?: unknown
}

export interface WhatsAppTemplate {
  id: string
  name: string
  language: string
  status: 'pending' | 'approved' | 'rejected'
  category: 'marketing' | 'utility' | 'authentication'
  components: WhatsAppTemplateComponent[]
  variables: string[]
  createdAt: Date
  approvedAt?: Date
  rejectedReason?: string
}

export interface WhatsAppQueueJob {
  id: string
  tenantId: string
  message: WhatsAppMessage
  attempts: number
  maxAttempts: number
  scheduledAt?: Date
  createdAt: Date
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled'
  lastError?: string
}

export interface WhatsAppLog {
  id: string
  tenantId: string
  messageId: string
  to: string
  type: string
  status: 'sent' | 'delivered' | 'read' | 'failed'
  provider: string
  sentAt: Date
  deliveredAt?: Date
  readAt?: Date
  error?: string
  metadata?: Record<string, unknown>
}

export interface WhatsAppWebhookEvent {
  messageId?: string
  from: string
  to: string
  timestamp: string
  type: 'message' | 'delivery' | 'read' | 'status'
  content?: {
    type: 'text' | 'image' | 'document' | 'audio' | 'video' | 'location' | 'contacts'
    text?: { body: string }
    image?: { id: string; mime_type: string; sha256: string; caption?: string }
    document?: {
      id: string
      mime_type: string
      sha256: string
      filename?: string
      caption?: string
    }
    audio?: { id: string; mime_type: string; sha256: string }
    video?: { id: string; mime_type: string; sha256: string; caption?: string }
    location?: { latitude: number; longitude: number; name?: string; address?: string }
    contacts?: Array<{
      name: { formatted_name: string; first_name?: string; last_name?: string }
      phones?: Array<{ phone: string; type?: string; wa_id?: string }>
    }>
  }
  context?: {
    forwarded?: boolean
    frequently_forwarded?: boolean
    from?: string
    id?: string
  }
  status?: {
    status: 'sent' | 'delivered' | 'read' | 'failed'
    timestamp: string
    recipientId: string
    errors?: Array<{
      code: number
      title: string
      details?: string
    }>
  }
}

export interface WhatsAppStats {
  sent: number
  delivered: number
  read: number
  failed: number
  deliveryRate: number
  readRate: number
  templates: {
    active: number
    pending: number
    rejected: number
  }
}

export interface WhatsAppTemplateData {
  // Common variables
  recipientName?: string
  companyName?: string

  // Complaint related
  protocol?: string
  complaintTitle?: string
  complaintStatus?: string
  trackingUrl?: string

  // NPS related
  npsLink?: string
  clinicName?: string

  // Document related
  documentName?: string
  documentLink?: string
  signerName?: string

  // Custom variables
  [key: string]: unknown
}
