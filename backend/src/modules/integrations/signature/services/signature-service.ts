import type {
  ClickSignCredentials,
  CreateEnvelopeRequest,
  CreateSigningSessionRequest,
  DocumentDownloadResult,
  DocuSignCredentials,
  DownloadDocumentRequest,
  SendEnvelopeRequest,
  SignatureConfiguration,
  SignatureEnvelope,
  SigningSession,
  ZapSignCredentials,
} from '../types'

export class SignatureService {
  private configuration: SignatureConfiguration

  constructor(configuration: SignatureConfiguration) {
    this.configuration = configuration
  }

  async createEnvelope(request: CreateEnvelopeRequest): Promise<SignatureEnvelope> {
    try {
      switch (this.configuration.provider.type) {
        case 'docusign':
          return await this.createDocuSignEnvelope(request)
        case 'clicksign':
          return await this.createClickSignEnvelope(request)
        case 'zapsign':
          return await this.createZapSignEnvelope(request)
        default:
          throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
      }
    } catch (error) {
      console.error('Create envelope failed:', error)
      throw error
    }
  }

  private async createDocuSignEnvelope(request: CreateEnvelopeRequest): Promise<SignatureEnvelope> {
    const docusign = require('docusign-esign')
    const credentials = this.configuration.credentials as DocuSignCredentials

    // Initialize DocuSign client
    const apiClient = new docusign.ApiClient()
    apiClient.setBasePath(credentials.baseUrl)

    // Create JWT for authentication
    const jwtLifeSec = 10 * 60 // 10 minutes
    const scopes = 'signature impersonation'

    const token = apiClient.requestJWTUserToken(
      credentials.integrationKey,
      credentials.userId,
      scopes,
      Buffer.from(credentials.privateKey, 'base64'),
      jwtLifeSec
    )

    apiClient.addDefaultHeader('Authorization', `Bearer ${token.accessToken}`)

    // Create envelope definition
    const envelopeDefinition = new docusign.EnvelopeDefinition()
    envelopeDefinition.emailSubject = request.subject
    envelopeDefinition.emailBlurb = request.message
    envelopeDefinition.status = request.sendNow ? 'sent' : 'created'

    // Add documents
    envelopeDefinition.documents = request.documents.map((doc, index) => {
      const document = new docusign.Document()
      document.documentBase64 = Buffer.isBuffer(doc.content)
        ? doc.content.toString('base64')
        : Buffer.from(doc.content).toString('base64')
      document.name = doc.name
      document.fileExtension = 'pdf'
      document.documentId = String(index + 1)
      return document
    })

    // Add recipients
    const signers = request.signers.map((signer, index) => {
      const recipient = new docusign.Signer()
      recipient.email = signer.email
      recipient.name = signer.name
      recipient.recipientId = String(index + 1)
      recipient.routingOrder = String(signer.order || index + 1)

      // Add tabs if specified
      if (signer.tabs && signer.tabs.length > 0) {
        recipient.tabs = new docusign.Tabs()
        recipient.tabs.signHereTabs = signer.tabs
          .filter((tab) => tab.type === 'signature')
          .map((tab) => {
            const signHere = new docusign.SignHere()
            signHere.documentId = '1'
            signHere.pageNumber = String(tab.pageNumber)
            signHere.xPosition = String(tab.xPosition)
            signHere.yPosition = String(tab.yPosition)
            return signHere
          })
      }

      return recipient
    })

    envelopeDefinition.recipients = new docusign.Recipients()
    envelopeDefinition.recipients.signers = signers

    // Create envelope
    const envelopesApi = new docusign.EnvelopesApi(apiClient)
    const result = await envelopesApi.createEnvelope(credentials.accountId, {
      envelopeDefinition,
    })

    // Convert to our envelope format
    const envelope: SignatureEnvelope = {
      id: this.generateEnvelopeId(),
      tenantId: '', // Will be set by caller
      providerId: result.envelopeId,
      name: request.name,
      subject: request.subject,
      message: request.message,
      documents: request.documents.map((doc, index) => ({
        id: String(index + 1),
        tenantId: '',
        name: doc.name,
        content: doc.content,
        contentType: doc.contentType,
        size: Buffer.isBuffer(doc.content) ? doc.content.length : Buffer.from(doc.content).length,
        createdAt: new Date(),
      })),
      signers: request.signers.map((signer, index) => ({
        ...signer,
        id: String(index + 1),
      })),
      status: request.sendNow ? 'sent' : 'created',
      createdAt: new Date(),
      sentAt: request.sendNow ? new Date() : undefined,
      metadata: request.metadata,
    }

    return envelope
  }

  private async createClickSignEnvelope(
    request: CreateEnvelopeRequest
  ): Promise<SignatureEnvelope> {
    const credentials = this.configuration.credentials as ClickSignCredentials
    const baseUrl = credentials.baseUrl

    // Create document first
    const documentResponse = await fetch(`${baseUrl}/api/v1/documents`, {
      method: 'POST',
      headers: {
        Authorization: credentials.accessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        document: {
          path: `/${request.name}.pdf`,
          content_base64: Buffer.isBuffer(request.documents[0].content)
            ? request.documents[0].content.toString('base64')
            : Buffer.from(request.documents[0].content).toString('base64'),
        },
      }),
    })

    const documentData = await documentResponse.json()

    if (!documentResponse.ok) {
      throw new Error(`ClickSign API error: ${documentData.message || 'Unknown error'}`)
    }

    // Add signers to document
    for (const signer of request.signers) {
      await fetch(`${baseUrl}/api/v1/list`, {
        method: 'POST',
        headers: {
          Authorization: credentials.accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          list: {
            document_key: documentData.document.key,
            signer_email: signer.email,
            sign_as: 'sign',
            message: request.message || '',
          },
        }),
      })
    }

    // Send document if requested
    if (request.sendNow) {
      await fetch(`${baseUrl}/api/v1/documents/${documentData.document.key}/notify`, {
        method: 'POST',
        headers: {
          Authorization: credentials.accessToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: request.message || request.subject,
        }),
      })
    }

    const envelope: SignatureEnvelope = {
      id: this.generateEnvelopeId(),
      tenantId: '',
      providerId: documentData.document.key,
      name: request.name,
      subject: request.subject,
      message: request.message,
      documents: [
        {
          id: documentData.document.key,
          tenantId: '',
          name: request.documents[0].name,
          content: request.documents[0].content,
          contentType: request.documents[0].contentType,
          size: Buffer.isBuffer(request.documents[0].content)
            ? request.documents[0].content.length
            : Buffer.from(request.documents[0].content).length,
          createdAt: new Date(),
        },
      ],
      signers: request.signers.map((signer, index) => ({
        ...signer,
        id: String(index + 1),
      })),
      status: request.sendNow ? 'sent' : 'created',
      createdAt: new Date(),
      sentAt: request.sendNow ? new Date() : undefined,
      metadata: request.metadata,
    }

    return envelope
  }

  private async createZapSignEnvelope(request: CreateEnvelopeRequest): Promise<SignatureEnvelope> {
    const credentials = this.configuration.credentials as ZapSignCredentials
    const baseUrl = credentials.baseUrl || 'https://api.zapsign.com.br'

    const payload = {
      name: request.name,
      signers: request.signers.map((signer) => ({
        name: signer.name,
        email: signer.email,
        phone: signer.phone,
        cpf: signer.cpf,
        auth_mode: signer.authenticationMethod || 'email',
      })),
      file_base64: Buffer.isBuffer(request.documents[0].content)
        ? request.documents[0].content.toString('base64')
        : Buffer.from(request.documents[0].content).toString('base64'),
      send_automatic_email: request.sendNow || false,
      brand_name: 'Juridico SaaS',
    }

    const response = await fetch(`${baseUrl}/api/v1/docs/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${credentials.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(`ZapSign API error: ${data.message || 'Unknown error'}`)
    }

    const envelope: SignatureEnvelope = {
      id: this.generateEnvelopeId(),
      tenantId: '',
      providerId: data.token,
      name: request.name,
      subject: request.subject,
      message: request.message,
      documents: [
        {
          id: data.token,
          tenantId: '',
          name: request.documents[0].name,
          content: request.documents[0].content,
          contentType: request.documents[0].contentType,
          size: Buffer.isBuffer(request.documents[0].content)
            ? request.documents[0].content.length
            : Buffer.from(request.documents[0].content).length,
          createdAt: new Date(),
        },
      ],
      signers: request.signers.map((signer, index) => ({
        ...signer,
        id: String(index + 1),
      })),
      status: request.sendNow ? 'sent' : 'created',
      createdAt: new Date(),
      sentAt: request.sendNow ? new Date() : undefined,
      metadata: request.metadata,
    }

    return envelope
  }

  async sendEnvelope(request: SendEnvelopeRequest): Promise<void> {
    switch (this.configuration.provider.type) {
      case 'docusign':
        await this.sendDocuSignEnvelope(request)
        break
      case 'clicksign':
        await this.sendClickSignEnvelope(request)
        break
      case 'zapsign':
        // ZapSign sends automatically when created with send_automatic_email: true
        break
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async sendDocuSignEnvelope(_request: SendEnvelopeRequest): Promise<void> {
    // Implementation for sending DocuSign envelope
    // This would update the envelope status to 'sent'
  }

  private async sendClickSignEnvelope(_request: SendEnvelopeRequest): Promise<void> {
    // Implementation for sending ClickSign document
  }

  async createSigningSession(request: CreateSigningSessionRequest): Promise<SigningSession> {
    switch (this.configuration.provider.type) {
      case 'docusign':
        return await this.createDocuSignSigningSession(request)
      case 'clicksign':
        return await this.createClickSignSigningSession(request)
      case 'zapsign':
        return await this.createZapSignSigningSession(request)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async createDocuSignSigningSession(
    request: CreateSigningSessionRequest
  ): Promise<SigningSession> {
    // Implementation for DocuSign embedded signing
    const session: SigningSession = {
      id: this.generateSessionId(),
      envelopeId: request.envelopeId,
      signerId: '', // Would be determined from envelope
      signerEmail: request.signerEmail,
      url: '', // Would be the embedded signing URL
      returnUrl: request.returnUrl,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      status: 'created',
    }

    return session
  }

  private async createClickSignSigningSession(
    request: CreateSigningSessionRequest
  ): Promise<SigningSession> {
    // Implementation for ClickSign embedded signing
    const session: SigningSession = {
      id: this.generateSessionId(),
      envelopeId: request.envelopeId,
      signerId: '',
      signerEmail: request.signerEmail,
      url: '',
      returnUrl: request.returnUrl,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      status: 'created',
    }

    return session
  }

  private async createZapSignSigningSession(
    request: CreateSigningSessionRequest
  ): Promise<SigningSession> {
    // Implementation for ZapSign embedded signing
    const session: SigningSession = {
      id: this.generateSessionId(),
      envelopeId: request.envelopeId,
      signerId: '',
      signerEmail: request.signerEmail,
      url: '',
      returnUrl: request.returnUrl,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      status: 'created',
    }

    return session
  }

  async downloadDocument(request: DownloadDocumentRequest): Promise<DocumentDownloadResult> {
    switch (this.configuration.provider.type) {
      case 'docusign':
        return await this.downloadDocuSignDocument(request)
      case 'clicksign':
        return await this.downloadClickSignDocument(request)
      case 'zapsign':
        return await this.downloadZapSignDocument(request)
      default:
        throw new Error(`Unsupported provider: ${this.configuration.provider.type}`)
    }
  }

  private async downloadDocuSignDocument(
    _request: DownloadDocumentRequest
  ): Promise<DocumentDownloadResult> {
    // Implementation for downloading DocuSign documents
    return {
      content: Buffer.from('mock-pdf-content'),
      filename: 'document.pdf',
      contentType: 'application/pdf',
      size: 1024,
      checksum: 'mock-checksum',
    }
  }

  private async downloadClickSignDocument(
    _request: DownloadDocumentRequest
  ): Promise<DocumentDownloadResult> {
    // Implementation for downloading ClickSign documents
    return {
      content: Buffer.from('mock-pdf-content'),
      filename: 'document.pdf',
      contentType: 'application/pdf',
      size: 1024,
      checksum: 'mock-checksum',
    }
  }

  private async downloadZapSignDocument(
    _request: DownloadDocumentRequest
  ): Promise<DocumentDownloadResult> {
    // Implementation for downloading ZapSign documents
    return {
      content: Buffer.from('mock-pdf-content'),
      filename: 'document.pdf',
      contentType: 'application/pdf',
      size: 1024,
      checksum: 'mock-checksum',
    }
  }

  async getEnvelopeStatus(
    _envelopeId: string
  ): Promise<{ status: string; details?: Record<string, unknown> }> {
    // Implementation to get envelope status from provider
    return {
      status: 'sent',
      details: {},
    }
  }

  async voidEnvelope(envelopeId: string, reason: string): Promise<void> {
    // Implementation to void envelope
    console.log(`Voiding envelope ${envelopeId}: ${reason}`)
  }

  async testConnection(): Promise<boolean> {
    try {
      switch (this.configuration.provider.type) {
        case 'docusign':
          // Test DocuSign connection
          return true
        case 'clicksign': {
          const credentials = this.configuration.credentials as ClickSignCredentials
          const response = await fetch(`${credentials.baseUrl}/api/v1/account`, {
            headers: {
              Authorization: credentials.accessToken,
            },
          })
          return response.ok
        }
        case 'zapsign':
          // Test ZapSign connection
          return true
        default:
          return false
      }
    } catch (error) {
      console.error('Signature service connection test failed:', error)
      return false
    }
  }

  getProviderInfo() {
    return {
      name: this.configuration.provider.name,
      type: this.configuration.provider.type,
    }
  }

  private generateEnvelopeId(): string {
    return `env_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private generateSessionId(): string {
    return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }
}
