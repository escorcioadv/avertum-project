import crypto from 'node:crypto'
import type {
  ClickSignCredentials,
  DocuSignCredentials,
  SignatureConfiguration,
  SignatureEvent,
  SignatureEventType,
  ZapSignCredentials,
} from '../types'

export class SignatureWebhookHandler {
  private configuration: SignatureConfiguration

  constructor(configuration: SignatureConfiguration) {
    this.configuration = configuration
  }

  async processWebhook(
    body: Record<string, unknown>,
    headers: Record<string, string>,
    signature?: string
  ): Promise<SignatureEvent[]> {
    // Verify webhook signature first
    if (!this.verifyWebhookSignature(body, headers, signature)) {
      throw new Error('Invalid webhook signature')
    }

    switch (this.configuration.provider.type) {
      case 'docusign':
        return await this.processDocuSignWebhook(body)
      case 'clicksign':
        return await this.processClickSignWebhook(body)
      case 'zapsign':
        return await this.processZapSignWebhook(body)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private verifyWebhookSignature(
    body: Record<string, unknown>,
    headers: Record<string, string>,
    signature?: string
  ): boolean {
    switch (this.configuration.provider.type) {
      case 'docusign':
        return this.verifyDocuSignSignature(body, headers)
      case 'clicksign':
        return this.verifyClickSignSignature(body, headers)
      case 'zapsign':
        return this.verifyZapSignSignature(body, headers, signature)
      default:
        return false
    }
  }

  private verifyDocuSignSignature(
    body: Record<string, unknown>,
    headers: Record<string, string>
  ): boolean {
    // DocuSign webhook verification
    // Implementation depends on DocuSign's webhook signing mechanism
    const hmacHeader = headers['x-docusign-signature-1']
    if (!hmacHeader) {
      return false
    }

    try {
      const _credentials = this.configuration.credentials as DocuSignCredentials
      // DocuSign uses the webhook secret key for HMAC
      // This would need to be configured in the DocuSign account
      const webhookSecret = process.env.DOCUSIGN_WEBHOOK_SECRET || ''

      const payload = JSON.stringify(body)
      const hmac = crypto.createHmac('sha256', webhookSecret)
      hmac.update(payload)
      const computedSignature = hmac.digest('base64')

      return hmacHeader === computedSignature
    } catch (error) {
      console.error('DocuSign signature verification failed:', error)
      return false
    }
  }

  private verifyClickSignSignature(
    body: Record<string, unknown>,
    headers: Record<string, string>
  ): boolean {
    // ClickSign webhook verification
    const signature = headers['clicksign-signature']
    if (!signature) {
      return false
    }

    try {
      const credentials = this.configuration.credentials as ClickSignCredentials
      const payload = JSON.stringify(body)
      const hmac = crypto.createHmac('sha256', credentials.accessToken)
      hmac.update(payload)
      const computedSignature = hmac.digest('hex')

      return signature === computedSignature
    } catch (error) {
      console.error('ClickSign signature verification failed:', error)
      return false
    }
  }

  private verifyZapSignSignature(
    body: Record<string, unknown>,
    _headers: Record<string, string>,
    signature?: string
  ): boolean {
    // ZapSign webhook verification
    if (!signature) {
      return false
    }

    try {
      const credentials = this.configuration.credentials as ZapSignCredentials
      const payload = JSON.stringify(body)
      const hmac = crypto.createHmac('sha256', credentials.apiToken)
      hmac.update(payload)
      const computedSignature = hmac.digest('hex')

      return signature === computedSignature
    } catch (error) {
      console.error('ZapSign signature verification failed:', error)
      return false
    }
  }

  private async processDocuSignWebhook(body: Record<string, unknown>): Promise<SignatureEvent[]> {
    const events: SignatureEvent[] = []

    try {
      // DocuSign webhook structure
      const envelopeId = body.data?.envelopeId
      const eventType = body.event

      if (!envelopeId) {
        console.warn('DocuSign webhook missing envelope ID')
        return events
      }

      const mappedEventType = this.mapDocuSignEventType(eventType)
      if (!mappedEventType) {
        console.warn(`Unknown DocuSign event type: ${eventType}`)
        return events
      }

      const event: SignatureEvent = {
        id: this.generateEventId(),
        envelopeId,
        type: mappedEventType,
        timestamp: new Date(),
        data: body.data || {},
        source: 'webhook',
      }

      events.push(event)

      // Process recipient-specific events
      if (body.data?.recipients) {
        for (const recipient of body.data.recipients) {
          if (recipient.status && recipient.status !== 'created') {
            const recipientEvent: SignatureEvent = {
              id: this.generateEventId(),
              envelopeId,
              type: this.mapDocuSignRecipientStatus(recipient.status),
              timestamp: new Date(recipient.statusDateTime || new Date()),
              data: {
                recipientId: recipient.recipientId,
                email: recipient.email,
                name: recipient.name,
                status: recipient.status,
                declineReason: recipient.declineReason,
              },
              source: 'webhook',
            }

            events.push(recipientEvent)
          }
        }
      }
    } catch (error) {
      console.error('Error processing DocuSign webhook:', error)
    }

    return events
  }

  private async processClickSignWebhook(body: Record<string, unknown>): Promise<SignatureEvent[]> {
    const events: SignatureEvent[] = []

    try {
      const event = body.event
      const document = event?.data?.document

      if (!document?.key) {
        console.warn('ClickSign webhook missing document key')
        return events
      }

      const mappedEventType = this.mapClickSignEventType(event.name)
      if (!mappedEventType) {
        console.warn(`Unknown ClickSign event type: ${event.name}`)
        return events
      }

      const signatureEvent: SignatureEvent = {
        id: this.generateEventId(),
        envelopeId: document.key,
        type: mappedEventType,
        timestamp: new Date(event.occurred_at || new Date()),
        data: {
          documentKey: document.key,
          documentName: document.original_name,
          status: document.status,
          downloads: document.downloads,
          signers: document.list || [],
        },
        source: 'webhook',
      }

      events.push(signatureEvent)
    } catch (error) {
      console.error('Error processing ClickSign webhook:', error)
    }

    return events
  }

  private async processZapSignWebhook(body: Record<string, unknown>): Promise<SignatureEvent[]> {
    const events: SignatureEvent[] = []

    try {
      const eventType = body.event_type
      const documentToken = body.document_token

      if (!documentToken) {
        console.warn('ZapSign webhook missing document token')
        return events
      }

      const mappedEventType = this.mapZapSignEventType(eventType)
      if (!mappedEventType) {
        console.warn(`Unknown ZapSign event type: ${eventType}`)
        return events
      }

      const event: SignatureEvent = {
        id: this.generateEventId(),
        envelopeId: documentToken,
        type: mappedEventType,
        timestamp: new Date(),
        data: body,
        source: 'webhook',
      }

      events.push(event)
    } catch (error) {
      console.error('Error processing ZapSign webhook:', error)
    }

    return events
  }

  private mapDocuSignEventType(eventType: string): SignatureEventType | null {
    const eventMap: Record<string, SignatureEventType> = {
      'envelope-sent': 'envelope_sent',
      'envelope-delivered': 'envelope_delivered',
      'envelope-completed': 'envelope_completed',
      'envelope-declined': 'envelope_declined',
      'envelope-voided': 'envelope_voided',
      'recipient-authentication-failure': 'recipient_authentication_failed',
      'recipient-delivery-failure': 'recipient_delivery_failed',
    }

    return eventMap[eventType] || null
  }

  private mapDocuSignRecipientStatus(status: string): SignatureEventType {
    const statusMap: Record<string, SignatureEventType> = {
      sent: 'envelope_sent',
      delivered: 'envelope_delivered',
      signed: 'envelope_signed',
      completed: 'envelope_completed',
      declined: 'envelope_declined',
      authentication_failed: 'recipient_authentication_failed',
      delivery_failed: 'recipient_delivery_failed',
    }

    return statusMap[status] || 'envelope_viewed'
  }

  private mapClickSignEventType(eventType: string): SignatureEventType | null {
    const eventMap: Record<string, SignatureEventType> = {
      sign: 'envelope_signed',
      sign_all: 'envelope_completed',
      decline: 'envelope_declined',
      remind: 'envelope_delivered',
      sent_to_sign: 'envelope_sent',
      cancel: 'envelope_voided',
    }

    return eventMap[eventType] || null
  }

  private mapZapSignEventType(eventType: string): SignatureEventType | null {
    const eventMap: Record<string, SignatureEventType> = {
      doc_signed: 'envelope_signed',
      doc_completed: 'envelope_completed',
      doc_declined: 'envelope_declined',
      doc_expired: 'envelope_expired',
      doc_viewed: 'envelope_viewed',
    }

    return eventMap[eventType] || null
  }

  async handleSignatureEvent(event: SignatureEvent): Promise<void> {
    console.log(`Processing signature event: ${event.type} for envelope ${event.envelopeId}`)

    try {
      // Update envelope status in database
      await this.updateEnvelopeStatus(event)

      // Send notifications based on event type
      await this.sendEventNotifications(event)

      // Trigger any business logic
      await this.triggerBusinessLogic(event)

      console.log(`Signature event processed successfully: ${event.id}`)
    } catch (error) {
      console.error(`Error handling signature event ${event.id}:`, error)
      throw error
    }
  }

  private async updateEnvelopeStatus(event: SignatureEvent): Promise<void> {
    // TODO: Update envelope status in database based on event type
    switch (event.type) {
      case 'envelope_sent':
        // Update status to 'sent', set sentAt timestamp
        break
      case 'envelope_completed':
        // Update status to 'completed', set completedAt timestamp
        break
      case 'envelope_declined':
        // Update status to 'declined'
        break
      case 'envelope_voided':
        // Update status to 'voided', set voidedAt timestamp
        break
      case 'envelope_expired':
        // Update status to 'expired'
        break
    }

    console.log(`Envelope status updated: ${event.envelopeId} -> ${event.type}`)
  }

  private async sendEventNotifications(event: SignatureEvent): Promise<void> {
    // TODO: Send notifications (email, WhatsApp, etc.) based on event type
    switch (event.type) {
      case 'envelope_sent':
        // Notify document was sent to signers
        break
      case 'envelope_signed':
        // Notify a signer has signed
        break
      case 'envelope_completed':
        // Notify all signers have completed signing
        break
      case 'envelope_declined':
        // Notify document was declined
        break
    }

    console.log(`Event notifications sent for: ${event.id}`)
  }

  private async triggerBusinessLogic(event: SignatureEvent): Promise<void> {
    // TODO: Trigger business logic based on event type
    switch (event.type) {
      case 'envelope_completed':
        // Trigger document archival, invoice generation, etc.
        break
      case 'envelope_declined':
        // Trigger escalation workflow
        break
      case 'envelope_expired':
        // Trigger reminder workflow
        break
    }

    console.log(`Business logic triggered for: ${event.id}`)
  }

  // Utility methods
  getWebhookUrl(): string {
    return this.configuration.webhookUrl || ''
  }

  private generateEventId(): string {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  // Statistics and monitoring
  async getWebhookStats(_timeRange?: { start: Date; end: Date }): Promise<{
    totalEvents: number
    eventsByType: Record<SignatureEventType, number>
    errorRate: number
  }> {
    // TODO: Implement webhook statistics from database
    return {
      totalEvents: 0,
      eventsByType: {} as Record<SignatureEventType, number>,
      errorRate: 0,
    }
  }

  // Test webhook functionality
  async sendTestWebhook(envelopeId: string): Promise<boolean> {
    // TODO: Send a test webhook to verify configuration
    console.log(`Sending test webhook for envelope: ${envelopeId}`)
    return true
  }
}
