export interface SignatureProvider {
  name: string
  type: 'docusign' | 'clicksign' | 'zapsign'
}

export interface SignatureConfiguration {
  provider: SignatureProvider
  credentials: DocuSignCredentials | ClickSignCredentials | ZapSignCredentials
  webhookUrl?: string
  callbackUrl?: string
}

export interface DocuSignCredentials {
  integrationKey: string
  userId: string
  accountId: string
  privateKey: string
  baseUrl: string // sandbox or production
}

export interface ClickSignCredentials {
  accessToken: string
  baseUrl: string // sandbox or production
}

export interface ZapSignCredentials {
  apiToken: string
  baseUrl?: string
}

export interface SignatureDocument {
  id: string
  tenantId: string
  name: string
  content: Buffer | string // PDF content
  contentType: string
  size: number
  checksum?: string
  createdAt: Date
}

export interface Signer {
  id?: string
  name: string
  email: string
  phone?: string
  cpf?: string // For Brazilian services
  order?: number // Signing order
  hostEmail?: string // For embedded signing
  clientUserId?: string // For embedded signing
  tabs?: SignerTab[]
  authenticationMethod?: 'email' | 'sms' | 'phone' | 'knowledge' | 'identity'
}

export interface SignerTab {
  type: 'signature' | 'initial' | 'date' | 'text' | 'checkbox' | 'radio'
  pageNumber: number
  xPosition: number
  yPosition: number
  width?: number
  height?: number
  required?: boolean
  value?: string
  label?: string
  groupName?: string // For radio buttons
}

export interface SignatureEnvelope {
  id: string
  tenantId: string
  providerId: string // ID from the signature provider
  name: string
  subject: string
  message?: string
  documents: SignatureDocument[]
  signers: Signer[]
  status: EnvelopeStatus
  createdAt: Date
  sentAt?: Date
  completedAt?: Date
  voidedAt?: Date
  expiresAt?: Date
  metadata?: Record<string, unknown>
  webhookData?: Record<string, unknown>
}

export type EnvelopeStatus =
  | 'created'
  | 'sent'
  | 'delivered'
  | 'signed'
  | 'completed'
  | 'declined'
  | 'voided'
  | 'expired'

export interface SigningSession {
  id: string
  envelopeId: string
  signerId: string
  signerEmail: string
  url: string
  returnUrl?: string
  createdAt: Date
  expiresAt: Date
  status: 'created' | 'active' | 'completed' | 'expired'
}

export interface SignatureEvent {
  id: string
  envelopeId: string
  type: SignatureEventType
  timestamp: Date
  data: Record<string, unknown>
  source: 'webhook' | 'api' | 'manual'
}

export type SignatureEventType =
  | 'envelope_sent'
  | 'envelope_delivered'
  | 'envelope_viewed'
  | 'envelope_signed'
  | 'envelope_completed'
  | 'envelope_declined'
  | 'envelope_voided'
  | 'envelope_expired'
  | 'recipient_delivery_failed'
  | 'recipient_authentication_failed'

export interface CreateEnvelopeRequest {
  name: string
  subject: string
  message?: string
  documents: {
    name: string
    content: Buffer | string
    contentType: string
  }[]
  signers: Omit<Signer, 'id'>[]
  sendNow?: boolean
  expirationDays?: number
  reminderEnabled?: boolean
  reminderDelay?: number
  reminderFrequency?: number
  metadata?: Record<string, unknown>
}

export interface SendEnvelopeRequest {
  envelopeId: string
  message?: string
}

export interface CreateSigningSessionRequest {
  envelopeId: string
  signerEmail: string
  returnUrl?: string
  frameAncestors?: string[]
  messageOrigins?: string[]
}

export interface WebhookEvent {
  event: string
  envelopeId: string
  timestamp: string
  data: Record<string, unknown>
  signature?: string
}

export interface SignatureStats {
  totalEnvelopes: number
  sentEnvelopes: number
  completedEnvelopes: number
  pendingEnvelopes: number
  declinedEnvelopes: number
  voidedEnvelopes: number
  completionRate: number
  averageSigningTime: number // in minutes
}

export interface DownloadDocumentRequest {
  envelopeId: string
  documentId?: string
  includeSigningCertificate?: boolean
  watermark?: boolean
}

export interface DocumentDownloadResult {
  content: Buffer
  filename: string
  contentType: string
  size: number
  checksum: string
}

export interface SignatureTemplateField {
  name: string
  type: 'text' | 'signature' | 'initial' | 'date' | 'checkbox'
  required: boolean
  pageNumber: number
  x: number
  y: number
  width?: number
  height?: number
}

export interface SignatureTemplate {
  id: string
  tenantId: string
  name: string
  description?: string
  documentTemplate: Buffer
  fields: SignatureTemplateField[]
  defaultSigners?: Partial<Signer>[]
  createdAt: Date
  updatedAt: Date
  isActive: boolean
}

export interface CreateTemplateRequest {
  name: string
  description?: string
  documentContent: Buffer
  fields: Omit<SignatureTemplateField, 'name'>[]
  defaultSigners?: Partial<Signer>[]
}

export interface BulkSendRequest {
  templateId: string
  subject: string
  message?: string
  recipients: {
    name: string
    email: string
    customFields?: Record<string, string>
  }[]
  sendNow?: boolean
}

export interface SignatureIntegrationLog {
  id: string
  tenantId: string
  envelopeId: string
  operation: string
  provider: string
  request: Record<string, unknown>
  response: Record<string, unknown>
  success: boolean
  error?: string
  timestamp: Date
  duration: number // in milliseconds
}
