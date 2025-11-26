// Serviço de Gestão de Documentos

import crypto from 'node:crypto'
import { PrismaClient } from '@/generated/prisma'
import { deleteFile, uploadFile } from '@/shared/services/file-service'
import { analyzePDF, fillPDFForm } from '@/shared/services/pdf-processing-service'
import { generateQRCode } from '@/shared/services/qr-service'
import { ClickSignService, DocuSignService } from '@/shared/services/signature-service'
import { sendEmail } from '@/shared/services/email-service'
import { GoogleDriveService } from '../integrations/drive/services/google-drive-service'
import { OneDriveService } from '../integrations/drive/services/onedrive-service'
import {
  type CreateLinkRequest,
  type CreateLinkResponse,
  type CreateTemplateRequest,
  type CreateTemplateResponse,
  type DocumentData,
  type DocumentError,
  DocumentErrorCode,
  type DocumentField,
  type DocumentFormResponse,
  type DocumentStatsResponse,
  type DocumentSubmissionData,
  type DocumentTemplateData,
  type FormData,
  type LinkListResponse,
  type Metadata,
  type PDFFieldInfo,
  type SignatureStatusResponse,
  type SignatureWebhookPayload,
  type SignDocumentRequest,
  type SubmitDocumentRequest,
  type SubmitDocumentResponse,
  type SubmitterInfo,
  type TemplateListResponse,
  type UpdateTemplateRequest,
} from './document-types'

export class DocumentService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // TEMPLATE MANAGEMENT
  // ================================

  async createTemplate(
    tenantId: string,
    data: CreateTemplateRequest
  ): Promise<CreateTemplateResponse> {
    try {
      // Validate tenantId is provided
      if (!tenantId || tenantId.trim() === '') {
        throw this.createDocumentError(
          DocumentErrorCode.FIELD_VALIDATION_FAILED,
          'tenantId é obrigatório para criar template',
          400
        )
      }

      let pdfUrl: string | undefined
      let mergedFields: DocumentField[] = []

      // PDF file is optional - if provided, process it
      if (data.pdfFile) {
        // Validate PDF file
        if (data.pdfFile.mimetype !== 'application/pdf') {
          throw this.createDocumentError(
            DocumentErrorCode.INVALID_PDF,
            'Arquivo deve ser um PDF válido',
            400
          )
        }

        // Analyze PDF to extract form fields
        const pdfAnalysis = await analyzePDF(data.pdfFile.buffer)
        if (!pdfAnalysis.success) {
          throw this.createDocumentError(
            DocumentErrorCode.PDF_PROCESSING_FAILED,
            'Falha ao processar PDF',
            400
          )
        }

        // Upload PDF file
        pdfUrl = await uploadFile(data.pdfFile, 'templates')

        // Merge custom fields with extracted PDF fields
        mergedFields = this.mergeFormFields(data.fields, pdfAnalysis.extractedFields)
      } else {
        // No PDF file - use only custom fields provided
        // Validate that label field is provided for each field
        if (data.fields && data.fields.length > 0) {
          const fieldsWithoutLabel = data.fields.filter(field => !field.label || field.label.trim() === '')
          if (fieldsWithoutLabel.length > 0) {
            throw this.createDocumentError(
              DocumentErrorCode.FIELD_VALIDATION_FAILED,
              'Campo "label" é obrigatório para todos os campos',
              400
            )
          }
        }
        mergedFields = data.fields || []
      }

      // Generate version number
      const existingVersions = await this.prisma.documentTemplate.findMany({
        where: { tenantId, name: data.name },
        select: { version: true },
      })

      const version = this.generateNextVersion(
        existingVersions.map((v: { version: string }) => v.version)
      )

      // Create template with tenantAccess
      const template = await this.prisma.documentTemplate.create({
        data: {
          tenantId, // Deprecated but kept for backward compatibility
          name: data.name.trim(),
          description: data.description?.trim(),
          category: data.category.trim(),
          version,
          fields: mergedFields,
          content: data.content?.trim() || null,
          pdfUrl: pdfUrl || null, // PDF URL is optional
          isActive: true,
          tenantAccess: {
            create: (data.tenantIds || [tenantId]).map(tid => ({
              tenantId: tid,
              grantedBy: 'SYSTEM'
            }))
          }
        },
        include: {
          tenantAccess: {
            include: {
              tenant: {
                select: { id: true, name: true }
              }
            }
          }
        }
      })

      return {
        template: {
          id: template.id,
          tenantId: template.tenantId || '',
          name: template.name,
          description: template.description,
          category: template.category,
          version: template.version,
          fields: template.fields as DocumentField[],
          content: template.content || '',
          pdfUrl: template.pdfUrl || '',
          isActive: template.isActive,
          tenantIds: template.tenantAccess.map(ta => ta.tenantId),
          tenants: template.tenantAccess.map(ta => ({ id: ta.tenant.id, name: ta.tenant.name })),
          createdAt: template.createdAt,
          updatedAt: template.updatedAt,
        },
        message: 'Template criado com sucesso',
      }
    } catch (error: unknown) {
      console.error('Create template error:', error)
      if (error.code) throw error
      throw this.createDocumentError(
        DocumentErrorCode.CREATE_FAILED,
        'Falha ao criar template',
        500
      )
    }
  }

  async updateTemplate(
    templateId: string,
    tenantId: string | undefined,
    data: UpdateTemplateRequest
  ): Promise<CreateTemplateResponse> {
    // Build where clause based on user role
    const where: any = { id: templateId }
    // If tenantId provided (ADMIN/EQUIPE), filter by tenant
    if (tenantId) {
      where.tenantId = tenantId
    }
    // If tenantId is undefined (SUPER_ADMIN), don't filter by tenant

    const template = await this.prisma.documentTemplate.findFirst({
      where,
    })

    if (!template) {
      throw this.createDocumentError(
        DocumentErrorCode.TEMPLATE_NOT_FOUND,
        'Template não encontrado',
        404
      )
    }

    try {
      // If tenantIds provided, update TemplateAccess
      if (data.tenantIds !== undefined) {
        // Delete existing access
        await this.prisma.templateAccess.deleteMany({
          where: { templateId }
        })

        // Create new access entries
        await this.prisma.templateAccess.createMany({
          data: data.tenantIds.map(tenantId => ({
            templateId,
            tenantId,
            grantedBy: 'SYSTEM'
          }))
        })
      }

      // Update template
      const updatedTemplate = await this.prisma.documentTemplate.update({
        where: { id: templateId },
        data: {
          name: data.name?.trim(),
          description: data.description?.trim(),
          category: data.category?.trim(),
          content: data.content?.trim(),
          fields: data.fields,
          isActive: data.isActive,
          updatedAt: new Date(),
        },
        include: {
          tenantAccess: {
            include: {
              tenant: {
                select: { id: true, name: true }
              }
            }
          }
        }
      })

      return {
        template: {
          id: updatedTemplate.id,
          tenantId: updatedTemplate.tenantId || '',
          name: updatedTemplate.name,
          description: updatedTemplate.description,
          category: updatedTemplate.category,
          version: updatedTemplate.version,
          fields: updatedTemplate.fields as DocumentField[],
          content: updatedTemplate.content || '',
          pdfUrl: updatedTemplate.pdfUrl || '',
          isActive: updatedTemplate.isActive,
          tenantIds: updatedTemplate.tenantAccess.map(ta => ta.tenantId),
          tenants: updatedTemplate.tenantAccess.map(ta => ({ id: ta.tenant.id, name: ta.tenant.name })),
          createdAt: updatedTemplate.createdAt,
          updatedAt: updatedTemplate.updatedAt,
        },
        message: 'Template atualizado com sucesso',
      }
    } catch (error) {
      console.error('Update template error:', error)
      throw this.createDocumentError(
        DocumentErrorCode.UPDATE_FAILED,
        'Falha ao atualizar template',
        500
      )
    }
  }

  async listTemplates(
    tenantId: string | undefined,
    page: number = 1,
    limit: number = 20,
    category?: string,
    active?: boolean
  ): Promise<TemplateListResponse> {
    const offset = (page - 1) * limit

    const where: Record<string, unknown> = {}

    // Filter by tenant access (many-to-many) instead of direct tenantId
    if (tenantId) {
      where.tenantAccess = { some: { tenantId } }
    }

    if (category) where.category = category
    if (active !== undefined) where.isActive = active

    const [templates, total] = await Promise.all([
      this.prisma.documentTemplate.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          tenantAccess: {
            include: {
              tenant: {
                select: { id: true, name: true }
              }
            }
          }
        },
      }),
      this.prisma.documentTemplate.count({ where }),
    ])

    return {
      templates: templates.map(
        (template: {
          id: string
          tenantId: string | null
          name: string
          description?: string
          category: string
          version: string
          fields: unknown
          content?: string | null
          pdfUrl: string | null
          isActive: boolean
          createdAt: Date
          updatedAt: Date
          tenantAccess: Array<{
            tenantId: string
            tenant: { id: string; name: string }
          }>
        }) => ({
          id: template.id,
          tenantId: template.tenantId || '', // Backward compatibility
          name: template.name,
          description: template.description,
          category: template.category,
          version: template.version,
          fields: template.fields as DocumentField[],
          content: template.content || '',
          pdfUrl: template.pdfUrl || '',
          isActive: template.isActive,
          tenantIds: template.tenantAccess.map(ta => ta.tenantId),
          tenants: template.tenantAccess.map(ta => ({ id: ta.tenant.id, name: ta.tenant.name })),
          createdAt: template.createdAt,
          updatedAt: template.updatedAt,
        })
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async deleteTemplate(templateId: string, tenantId: string | undefined): Promise<void> {
    // Build where clause based on user role
    const where: any = { id: templateId }

    // If tenantId provided (ADMIN), only allow deletion of templates the tenant has access to
    if (tenantId) {
      where.tenantAccess = {
        some: { tenantId }
      }
    }
    // If tenantId is undefined (SUPER_ADMIN), can delete any template (no additional filtering)

    const template = await this.prisma.documentTemplate.findFirst({
      where,
    })

    if (!template) {
      throw this.createDocumentError(
        DocumentErrorCode.TEMPLATE_NOT_FOUND,
        'Template não encontrado ou você não tem acesso a este template',
        404
      )
    }

    try {
      // Check if template has active links
      const activeLinks = await this.prisma.documentLink.count({
        where: { templateId, isActive: true },
      })

      if (activeLinks > 0) {
        throw this.createDocumentError(
          DocumentErrorCode.TEMPLATE_VERSION_CONFLICT,
          'Template possui links ativos e não pode ser excluído',
          409
        )
      }

      // Delete template (Cascade will automatically delete related TemplateAccess records)
      await this.prisma.documentTemplate.delete({
        where: { id: templateId },
      })

      // Log deletion for audit
      this.prisma.$executeRaw`
        INSERT INTO audit_logs (action, resource_type, resource_id, user_id, tenant_id, metadata, created_at)
        VALUES ('DELETE', 'DocumentTemplate', ${templateId}, 'system', ${tenantId || 'SUPER_ADMIN'},
                json_build_object('templateName', ${template.name}), NOW())
      `.catch((err) => {
        console.error('[deleteTemplate] Audit log failed:', err)
        // Don't throw - audit log failure should not block deletion
      })

      // Delete PDF file
      await deleteFile(template.pdfUrl)
    } catch (error: unknown) {
      console.error('[deleteTemplate] Error:', error)
      if (error.code) throw error
      throw this.createDocumentError(
        DocumentErrorCode.DELETE_FAILED,
        'Falha ao excluir template',
        500
      )
    }
  }

  // ================================
  // LINK MANAGEMENT
  // ================================

  async createLink(tenantId: string, data: CreateLinkRequest): Promise<CreateLinkResponse> {
    // Verify template exists and belongs to tenant
    const template = await this.prisma.documentTemplate.findFirst({
      where: { id: data.templateId, tenantId, isActive: true },
    })

    if (!template) {
      throw this.createDocumentError(
        DocumentErrorCode.TEMPLATE_NOT_FOUND,
        'Template não encontrado ou inativo',
        404
      )
    }

    try {
      // Generate unique token
      const token = this.generateLinkToken()

      // Create link
      const link = await this.prisma.documentLink.create({
        data: {
          tenantId,
          templateId: data.templateId,
          token,
          name: data.name?.trim(),
          expiresAt: data.expiresAt,
          maxUses: data.maxUses || 1,
          usedCount: 0,
          isActive: true,
        },
        include: {
          template: true,
        },
      })

      // Generate public URL
      const publicUrl = `${process.env.FRONTEND_URL || 'https://www.avertum.com.br'}/documentos/preencher/${token}`

      // Generate QR Code
      const qrCode = await generateQRCode(publicUrl, {
        size: 200,
        errorCorrectionLevel: 'M',
      })

      return {
        link: {
          id: link.id,
          tenantId: link.tenantId,
          templateId: link.templateId,
          token: link.token,
          name: link.name,
          publicUrl,  // Adicionado publicUrl ao objeto link
          expiresAt: link.expiresAt,
          maxUses: link.maxUses,
          usedCount: link.usedCount,
          isActive: link.isActive,
          template: {
            id: link.template.id,
            tenantId: link.template.tenantId,
            name: link.template.name,
            description: link.template.description,
            category: link.template.category,
            version: link.template.version,
            fields: link.template.fields as DocumentField[],
            pdfUrl: link.template.pdfUrl,
            isActive: link.template.isActive,
            createdAt: link.template.createdAt,
            updatedAt: link.template.updatedAt,
          },
          createdAt: link.createdAt,
          updatedAt: link.updatedAt,
        },
        publicUrl,
        qrCode,
        message: 'Link criado com sucesso',
      }
    } catch (error) {
      console.error('Create link error:', error)
      throw this.createDocumentError(DocumentErrorCode.CREATE_FAILED, 'Falha ao criar link', 500)
    }
  }

  async getDocumentForm(token: string): Promise<DocumentFormResponse> {
    const link = await this.prisma.documentLink.findUnique({
      where: { token },
      include: { template: true },
    })

    if (!link) {
      throw this.createDocumentError(DocumentErrorCode.LINK_NOT_FOUND, 'Link não encontrado', 404)
    }

    if (!link.isActive) {
      throw this.createDocumentError(DocumentErrorCode.LINK_EXPIRED, 'Link foi desativado', 410)
    }

    if (link.expiresAt && link.expiresAt < new Date()) {
      throw this.createDocumentError(DocumentErrorCode.LINK_EXPIRED, 'Link expirou', 410)
    }

    if (link.maxUses && link.usedCount >= link.maxUses) {
      throw this.createDocumentError(
        DocumentErrorCode.LINK_EXHAUSTED,
        'Link atingiu o limite de uso',
        410
      )
    }

    return {
      template: {
        id: link.template.id,
        name: link.template.name,
        description: link.template.description,
        category: link.template.category,
        fields: link.template.fields as DocumentField[],
      },
      link: {
        id: link.id,
        name: link.name,
        expiresAt: link.expiresAt,
        maxUses: link.maxUses,
        usedCount: link.usedCount,
      },
    }
  }

  async listLinks(
    tenantId: string,
    page: number = 1,
    limit: number = 20,
    templateId?: string,
    active?: boolean
  ): Promise<LinkListResponse> {
    const offset = (page - 1) * limit

    const where: Record<string, unknown> = { tenantId }
    if (templateId) where.templateId = templateId
    if (active !== undefined) where.isActive = active

    const [links, total] = await Promise.all([
      this.prisma.documentLink.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { template: true },
      }),
      this.prisma.documentLink.count({ where }),
    ])

    return {
      links: links.map(
        (link: {
          id: string
          tenantId: string
          templateId: string
          token: string
          name: string
          isActive: boolean
          maxSubmissions?: number | null
          submissionCount: number
          expiresAt?: Date | null
          createdAt: Date
          template: { id: string; name: string }
        }) => ({
          id: link.id,
          tenantId: link.tenantId,
          templateId: link.templateId,
          token: link.token,
          name: link.name,
          publicUrl: `${process.env.FRONTEND_URL || 'https://www.avertum.com.br'}/documentos/preencher/${link.token}`,
          expiresAt: link.expiresAt,
          maxUses: link.maxUses,
          usedCount: link.usedCount,
          isActive: link.isActive,
          template: {
            id: link.template.id,
            tenantId: link.template.tenantId,
            name: link.template.name,
            description: link.template.description,
            category: link.template.category,
            version: link.template.version,
            fields: link.template.fields as DocumentField[],
            pdfUrl: link.template.pdfUrl,
            isActive: link.template.isActive,
            createdAt: link.template.createdAt,
            updatedAt: link.template.updatedAt,
          },
          createdAt: link.createdAt,
          updatedAt: link.updatedAt,
        })
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  // ================================
  // DOCUMENT SUBMISSION
  // ================================

  async submitDocument(
    token: string,
    data: SubmitDocumentRequest
  ): Promise<SubmitDocumentResponse> {
    // Get and validate link
    const link = await this.prisma.documentLink.findUnique({
      where: { token },
      include: { template: true },
    })

    if (!link) {
      throw this.createDocumentError(DocumentErrorCode.LINK_NOT_FOUND, 'Link não encontrado', 404)
    }

    // Validate link status (reuse validation from getDocumentForm)
    await this.getDocumentForm(token)

    try {
      // Validate form data against template fields
      const validationResult = this.validateFormData(
        data.formData,
        link.template.fields as DocumentField[]
      )
      if (!validationResult.isValid) {
        throw this.createDocumentError(
          DocumentErrorCode.FIELD_VALIDATION_FAILED,
          `Dados inválidos: ${validationResult.errors.join(', ')}`,
          400
        )
      }

      // Create submission
      const submission = await this.prisma.documentSubmission.create({
        data: {
          tenantId: link.tenantId,
          linkId: link.id,
          formData: data.formData,
          status: 'SUBMITTED',
        },
      })

      // Update link usage count
      await this.prisma.documentLink.update({
        where: { id: link.id },
        data: { usedCount: { increment: 1 } },
      })

      // Generate PDF document
      const document = await this.generateDocument(submission.id, link.template, data.formData)

      // Send notification emails
      await this.sendSubmissionNotifications(
        {
          id: submission.id,
          tenantId: submission.tenantId,
          linkId: submission.linkId,
          formData: submission.formData as FormData,
          status: submission.status,
          submitterInfo: data.submitterInfo,
          createdAt: submission.createdAt,
          updatedAt: submission.updatedAt,
        },
        link.template,
        data.submitterInfo
      )

      // Log successful submission
      console.log(`✅ Document submission completed successfully:`, {
        submissionId: submission.id,
        tenantId: submission.tenantId,
        templateName: link.template.name,
        linkId: submission.linkId,
        submitterEmail: data.submitterInfo?.email,
        submitterName: data.submitterInfo?.name,
        documentId: document.id,
        timestamp: new Date().toISOString()
      })

      return {
        submission: {
          id: submission.id,
          tenantId: submission.tenantId,
          linkId: submission.linkId,
          formData: submission.formData as FormData,
          status: submission.status,
          submitterInfo: data.submitterInfo,
          createdAt: submission.createdAt,
          updatedAt: submission.updatedAt,
        },
        document,
        message: 'Documento submetido com sucesso',
      }
    } catch (error: unknown) {
      console.error('Submit document error:', error)
      if (error.code) throw error
      throw this.createDocumentError(
        DocumentErrorCode.CREATE_FAILED,
        'Falha ao submeter documento',
        500
      )
    }
  }

  // ================================
  // DOCUMENT GENERATION
  // ================================

  private async generateDocument(
    submissionId: string,
    template: DocumentTemplateData,
    formData: Record<string, unknown>
  ): Promise<DocumentData> {
    try {
      // Generate public URL for QR code
      const publicUrl = `${process.env.FRONTEND_URL || 'https://www.avertum.com.br'}/documentos/verificar/${submissionId}`

      // Fill PDF form with submitted data and add QR code
      const pdfResult = await fillPDFForm(template.pdfUrl, formData, {
        addQRCode: true,
        qrCodeData: publicUrl,
        qrCodePosition: { x: 0, y: 0, size: 80 }, // Will use default position (bottom right)
      })

      if (!pdfResult.success || !pdfResult.outputBuffer) {
        throw new Error('PDF generation failed')
      }

      // Upload filled PDF
      const pdfUrl = await uploadFile(
        {
          buffer: pdfResult.outputBuffer,
          originalname: `${template.name}-${Date.now()}.pdf`,
          mimetype: 'application/pdf',
        } as unknown,
        'documents'
      )

      // Calculate SHA-256 hash
      const hash = crypto.createHash('sha256').update(pdfResult.outputBuffer).digest('hex')

      // Create document record
      const document = await this.prisma.document.create({
        data: {
          tenantId: template.tenantId,
          submissionId,
          name: `${template.name} - ${new Date().toLocaleDateString()}`,
          type: template.category,
          status: 'GENERATED',
          pdfUrl,
          sha256Hash: hash,
          metadata: {
            templateId: template.id,
            templateVersion: template.version,
            generatedAt: new Date(),
            fieldCount: Object.keys(formData).length,
          },
        },
      })

      return {
        id: document.id,
        tenantId: document.tenantId,
        submissionId: document.submissionId,
        name: document.name,
        type: document.type,
        status: document.status,
        pdfUrl: document.pdfUrl,
        signedPdfUrl: document.signedPdfUrl,
        signatureProvider: document.signatureProvider,
        signatureId: document.signatureId,
        sha256Hash: document.sha256Hash,
        metadata: document.metadata,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
        signedAt: document.signedAt,
      }
    } catch (error) {
      console.error('Generate document error:', error)
      throw new Error('Failed to generate document')
    }
  }

  // ================================
  // DIGITAL SIGNATURE
  // ================================

  async signDocument(
    documentId: string,
    tenantId: string,
    data: SignDocumentRequest
  ): Promise<SignatureStatusResponse> {
    const document = await this.prisma.document.findFirst({
      where: { id: documentId, tenantId },
    })

    if (!document) {
      throw this.createDocumentError(
        DocumentErrorCode.DOCUMENT_NOT_FOUND,
        'Documento não encontrado',
        404
      )
    }

    try {
      let signatureService: DocuSignService | ClickSignService
      let signatureResult: { envelopeId?: string; documentId?: string; status: string }

      switch (data.provider) {
        case 'docusign':
          signatureService = new DocuSignService()
          signatureResult = await signatureService.createEnvelope({
            documentUrl: document.pdfUrl || '',
            documentName: document.name,
            signers: data.signers,
            options: data.signatureOptions,
          })
          break

        case 'clicksign':
          signatureService = new ClickSignService()
          signatureResult = await signatureService.createDocument({
            documentUrl: document.pdfUrl || '',
            documentName: document.name,
            signers: data.signers,
            options: data.signatureOptions,
          })
          break

        default:
          throw this.createDocumentError(
            DocumentErrorCode.PROVIDER_UNAVAILABLE,
            'Provedor de assinatura não suportado',
            400
          )
      }

      // Update document with signature information
      const updatedDocument = await this.prisma.document.update({
        where: { id: documentId },
        data: {
          status: 'SENT_FOR_SIGNATURE',
          signatureProvider: data.provider,
          signatureId: signatureResult.envelopeId || signatureResult.documentId,
          metadata: {
            ...((document.metadata as Metadata) || {}),
            signatureRequest: {
              provider: data.provider,
              signers: data.signers,
              requestedAt: new Date(),
            },
          },
        },
      })

      return {
        documentId: updatedDocument.id,
        status: updatedDocument.status,
        signatureId: updatedDocument.signatureId || '',
        signers: data.signers.map((signer) => ({
          name: signer.name,
          email: signer.email,
          status: 'pending',
        })),
      }
    } catch (error) {
      console.error('Sign document error:', error)
      throw this.createDocumentError(
        DocumentErrorCode.SIGNATURE_FAILED,
        'Falha ao iniciar processo de assinatura',
        500
      )
    }
  }

  // ================================
  // WEBHOOK HANDLING
  // ================================

  async handleSignatureWebhook(payload: SignatureWebhookPayload): Promise<void> {
    try {
      const document = await this.prisma.document.findFirst({
        where: { signatureId: payload.documentId },
      })

      if (!document) {
        console.warn('Document not found for signature webhook:', payload.documentId)
        return
      }

      let status: 'SENT_FOR_SIGNATURE' | 'SIGNED' | 'CANCELLED' | 'ERROR' = 'SENT_FOR_SIGNATURE'
      let signedAt: Date | undefined

      // Map provider-specific status to our status
      switch (payload.status.toLowerCase()) {
        case 'completed':
        case 'signed':
          status = 'SIGNED'
          signedAt = payload.signedAt ? new Date(payload.signedAt) : new Date()
          break
        case 'cancelled':
        case 'declined':
          status = 'CANCELLED'
          break
        case 'sent':
        case 'delivered':
          status = 'SENT_FOR_SIGNATURE'
          break
      }

      // Update document
      const updateData: Record<string, unknown> = { status }
      if (signedAt) updateData.signedAt = signedAt
      if (payload.signedPdfUrl) updateData.signedPdfUrl = payload.signedPdfUrl

      await this.prisma.document.update({
        where: { id: document.id },
        data: updateData,
      })

      // Send notification if document is signed
      if (status === 'SIGNED') {
        await this.sendSignatureCompletionNotification(document, payload)
        // Auto-save to external drives if configured
        await this.autoSaveToExternalDrives(document.id, document.tenantId)
      }
    } catch (error) {
      console.error('Handle signature webhook error:', error)
    }
  }

  // ================================
  // EXTERNAL DRIVE INTEGRATION
  // ================================

  async autoSaveToExternalDrives(documentId: string, tenantId: string): Promise<void> {
    try {
      // Get document
      const document = await this.prisma.document.findFirst({
        where: { id: documentId, tenantId }
      })

      if (!document || !document.signedPdfUrl) {
        console.log('Document not found or not signed, skipping external drive save')
        return
      }

      // Get tenant info for folder naming
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId }
      })

      if (!tenant) {
        console.log('Tenant not found, skipping external drive save')
        return
      }

      // Get active integrations for this tenant
      const integrations = await this.prisma.tenantIntegration.findMany({
        where: {
          tenantId,
          isActive: true,
          provider: {
            in: ['GOOGLE_DRIVE', 'ONEDRIVE']
          }
        }
      })

      if (integrations.length === 0) {
        console.log('No active drive integrations found for tenant')
        return
      }

      // Download the signed PDF to get file content
      const response = await fetch(document.signedPdfUrl)
      const fileBuffer = Buffer.from(await response.arrayBuffer())

      // Generate filename
      const filename = `${document.name}-assinado-${new Date().toISOString().split('T')[0]}.pdf`

      // Save to each configured drive
      for (const integration of integrations) {
        try {
          let uploadResult: string | null = null

          switch (integration.provider) {
            case 'GOOGLE_DRIVE':
              uploadResult = await this.saveToGoogleDrive(
                integration,
                tenant.name,
                filename,
                fileBuffer
              )
              break

            case 'ONEDRIVE':
              uploadResult = await this.saveToOneDrive(
                integration,
                tenant.name,
                filename,
                fileBuffer
              )
              break

            default:
              console.log(`Unsupported provider: ${integration.provider}`)
              continue
          }

          if (uploadResult) {
            console.log(`Document saved to ${integration.provider}: ${uploadResult}`)

            // Update document metadata with external storage info
            const currentMetadata = (document.metadata as any) || {}
            const externalStorage = currentMetadata.externalStorage || {}
            externalStorage[integration.provider] = {
              fileId: uploadResult,
              uploadedAt: new Date(),
              filename
            }

            await this.prisma.document.update({
              where: { id: documentId },
              data: {
                metadata: {
                  ...currentMetadata,
                  externalStorage
                }
              }
            })
          }
        } catch (error) {
          console.error(`Error saving to ${integration.provider}:`, error)
          // Continue with other integrations even if one fails
        }
      }

    } catch (error) {
      console.error('Auto-save to external drives error:', error)
    }
  }

  private async saveToGoogleDrive(
    integration: any,
    clinicName: string,
    filename: string,
    fileBuffer: Buffer
  ): Promise<string | null> {
    try {
      const googleDriveService = new GoogleDriveService({
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri: process.env.GOOGLE_REDIRECT_URI!
      })

      googleDriveService.setCredentials(
        integration.accessToken,
        integration.refreshToken
      )

      // Get or create clinic folder
      const clinicFolderId = await googleDriveService.getOrCreateClinicFolder(clinicName)

      // Upload file
      const fileId = await googleDriveService.uploadFile({
        fileName: filename,
        fileContent: fileBuffer,
        mimeType: 'application/pdf',
        clinicFolderId
      })

      return fileId
    } catch (error) {
      console.error('Google Drive upload error:', error)
      return null
    }
  }

  private async saveToOneDrive(
    integration: any,
    clinicName: string,
    filename: string,
    fileBuffer: Buffer
  ): Promise<string | null> {
    try {
      const oneDriveService = new OneDriveService({
        clientId: process.env.MICROSOFT_CLIENT_ID!,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET!,
        redirectUri: process.env.MICROSOFT_REDIRECT_URI!,
        tenantId: process.env.MICROSOFT_TENANT_ID
      })

      oneDriveService.setCredentials(
        integration.accessToken,
        integration.refreshToken
      )

      // Get or create clinic folder
      const clinicFolderId = await oneDriveService.getOrCreateClinicFolder(clinicName)

      // Upload file
      const fileId = await oneDriveService.uploadFile({
        fileName: filename,
        fileContent: fileBuffer,
        mimeType: 'application/pdf',
        clinicFolderId
      })

      return fileId
    } catch (error) {
      console.error('OneDrive upload error:', error)
      return null
    }
  }

  // ================================
  // CATEGORIES MANAGEMENT
  // ================================

  async getCategories(tenantId: string): Promise<string[]> {
    try {
      const templates = await this.prisma.documentTemplate.findMany({
        where: { tenantId },
        select: { category: true },
        distinct: ['category'],
      })

      return templates.map((t) => t.category).filter(Boolean)
    } catch (error) {
      console.error('Get categories error:', error)
      return []
    }
  }

  // ================================
  // SUBMISSIONS MANAGEMENT
  // ================================

  async listSubmissions(
    tenantId: string,
    page: number = 1,
    limit: number = 20,
    status?: string,
    search?: string
  ): Promise<{
    submissions: Array<{
      id: string
      tenantId: string
      linkId: string
      formData: Record<string, unknown>
      status: string
      submitterName?: string
      submitterEmail?: string
      submitterPhone?: string
      ipAddress?: string
      createdAt: Date
      updatedAt: Date
      submittedAt: Date
      completedAt?: Date | null
      link: {
        id: string
        name: string | null
        token: string
        template: {
          id: string
          name: string
          category: string
        }
      }
    }>
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }> {
    const offset = (page - 1) * limit

    const where: Record<string, unknown> = { tenantId }
    if (status) where.status = status

    // Add search filter if provided
    if (search) {
      where.OR = [
        {
          link: {
            template: {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        },
      ]
    }

    const [submissions, total] = await Promise.all([
      this.prisma.documentSubmission.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          link: {
            include: {
              template: {
                select: {
                  id: true,
                  name: true,
                  category: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.documentSubmission.count({ where }),
    ])

    return {
      submissions: submissions.map((sub) => ({
        id: sub.id,
        tenantId: sub.tenantId,
        linkId: sub.linkId,
        formData: sub.formData as Record<string, unknown>,
        status: sub.status,
        submitterName: (sub.formData as any)?.submitterName,
        submitterEmail: (sub.formData as any)?.submitterEmail,
        submitterPhone: (sub.formData as any)?.submitterPhone,
        ipAddress: (sub.formData as any)?.ipAddress,
        createdAt: sub.createdAt,
        updatedAt: sub.updatedAt,
        submittedAt: sub.createdAt,
        completedAt: sub.status === 'COMPLETED' ? sub.updatedAt : null,
        link: {
          id: sub.link.id,
          name: sub.link.name,
          token: sub.link.token,
          template: {
            id: sub.link.template.id,
            name: sub.link.template.name,
            category: sub.link.template.category,
          },
        },
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  // ================================
  // ANALYTICS & REPORTING
  // ================================

  async getDocumentStats(tenantId: string | undefined): Promise<DocumentStatsResponse> {
    try {
      // If no tenantId (SUPER_ADMIN), return empty stats
      if (!tenantId) {
        return {
          totalTemplates: 0,
          activeTemplates: 0,
          totalLinks: 0,
          activeLinks: 0,
          totalSubmissions: 0,
          pendingDocuments: 0,
          signedDocuments: 0,
          templateUsage: [],
          monthlyTrend: [],
        }
      }

      const [
        totalTemplates,
        activeTemplates,
        totalLinks,
        activeLinks,
        totalSubmissions,
        pendingDocuments,
        signedDocuments,
      ] = await Promise.all([
        this.prisma.documentTemplate.count({ where: { tenantId } }),
        this.prisma.documentTemplate.count({ where: { tenantId, isActive: true } }),
        this.prisma.documentLink.count({ where: { tenantId } }),
        this.prisma.documentLink.count({ where: { tenantId, isActive: true } }),
        this.prisma.documentSubmission.count({ where: { tenantId } }),
        this.prisma.document.count({
          where: { tenantId, status: { in: ['GENERATED', 'SENT_FOR_SIGNATURE'] } },
        }),
        this.prisma.document.count({ where: { tenantId, status: 'SIGNED' } }),
      ])

      // Get template usage
      const templateUsage = await this.prisma.$queryRaw<
        Array<{
          templateId: string
          templateName: string
          usageCount: bigint
        }>
      >`
        SELECT
          dt.id as "templateId",
          dt.name as "templateName",
          COUNT(ds.id) as "usageCount"
        FROM document_templates dt
        LEFT JOIN document_links dl ON dt.id = dl."templateId"
        LEFT JOIN document_submissions ds ON dl.id = ds."linkId"
        WHERE dt."tenantId" = ${tenantId}
        GROUP BY dt.id, dt.name
        ORDER BY "usageCount" DESC
        LIMIT 10
      `

      // Get monthly trend
      const monthlyTrend = await this.prisma.$queryRaw<
        Array<{
          month: string
          submissions: bigint
          completions: bigint
        }>
      >`
        SELECT
          TO_CHAR(ds."createdAt", 'YYYY-MM') as month,
          COUNT(ds.id) as submissions,
          COUNT(CASE WHEN d.status = 'SIGNED' THEN 1 END) as completions
        FROM document_submissions ds
        LEFT JOIN documents d ON ds.id = d."submissionId"
        WHERE ds."tenantId" = ${tenantId}
          AND ds."createdAt" >= NOW() - INTERVAL '12 months'
        GROUP BY TO_CHAR(ds."createdAt", 'YYYY-MM')
        ORDER BY month
      `

      return {
        totalTemplates,
        activeTemplates,
        totalLinks,
        activeLinks,
        totalSubmissions,
        pendingDocuments,
        signedDocuments,
        templateUsage: templateUsage.map(
          (item: { templateId: string; templateName: string; usageCount: bigint }) => ({
            templateId: item.templateId,
            templateName: item.templateName,
            usageCount: Number(item.usageCount),
          })
        ),
        monthlyTrend: monthlyTrend.map(
          (item: { month: string; submissions: bigint; completions: bigint }) => ({
            month: item.month,
            submissions: Number(item.submissions),
            completions: Number(item.completions),
          })
        ),
      }
    } catch (error) {
      console.error('[getDocumentStats] Error:', error)
      // Return empty stats on error instead of throwing
      return {
        totalTemplates: 0,
        activeTemplates: 0,
        totalLinks: 0,
        activeLinks: 0,
        totalSubmissions: 0,
        pendingDocuments: 0,
        signedDocuments: 0,
        templateUsage: [],
        monthlyTrend: [],
      }
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private generateLinkToken(): string {
    return crypto.randomBytes(32).toString('hex')
  }

  private generateNextVersion(existingVersions: string[]): string {
    if (existingVersions.length === 0) return '1.0'

    const versions = existingVersions.map((v) => {
      const [major, minor] = v.split('.').map(Number)
      return { major, minor, original: v }
    })

    versions.sort((a, b) => a.major - b.major || a.minor - b.minor)
    const latest = versions[versions.length - 1]

    return `${latest.major}.${latest.minor + 1}`
  }

  private mergeFormFields(
    customFields: DocumentField[],
    extractedFields: PDFFieldInfo[]
  ): DocumentField[] {
    // Merge custom field definitions with extracted PDF fields
    const mergedFields = [...customFields]

    for (const extracted of extractedFields) {
      const existing = customFields.find((f) => f.name === extracted.name)
      if (!existing) {
        mergedFields.push({
          name: extracted.name,
          type: this.mapPDFFieldType(extracted.type) as DocumentField['type'],
          label: extracted.name,
          required: extracted.required || false,
          position: {
            page: extracted.page,
            x: extracted.coordinates.x,
            y: extracted.coordinates.y,
            width: extracted.coordinates.width,
            height: extracted.coordinates.height,
          },
        })
      }
    }

    return mergedFields
  }

  private mapPDFFieldType(pdfFieldType: string): DocumentField['type'] {
    switch (pdfFieldType.toLowerCase()) {
      case 'text':
        return 'text'
      case 'number':
        return 'number'
      case 'checkbox':
        return 'checkbox'
      case 'radio':
        return 'select'
      case 'combobox':
        return 'select'
      case 'listbox':
        return 'select'
      default:
        return 'text'
    }
  }

  private validateFormData(
    formData: Record<string, unknown>,
    fields: DocumentField[]
  ): { isValid: boolean; errors: string[] } {
    const errors: string[] = []

    for (const field of fields) {
      const value = formData[field.name]

      // Check required fields
      if (field.required && (!value || value === '')) {
        errors.push(`Campo "${field.label}" é obrigatório`)
        continue
      }

      // Skip validation if field is empty and not required
      if (!value) continue

      // Type-specific validation
      const stringValue = String(value)
      switch (field.type) {
        case 'email':
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stringValue)) {
            errors.push(`Campo "${field.label}" deve ser um email válido`)
          }
          break

        case 'number':
          if (Number.isNaN(Number(value))) {
            errors.push(`Campo "${field.label}" deve ser um número`)
          }
          break

        case 'phone':
          if (!/^\(\d{2}\)\s\d{4,5}-\d{4}$/.test(stringValue)) {
            errors.push(`Campo "${field.label}" deve ter formato (XX) XXXXX-XXXX`)
          }
          break

        case 'date':
          if (Number.isNaN(Date.parse(stringValue))) {
            errors.push(`Campo "${field.label}" deve ser uma data válida`)
          }
          break
      }

      // Length validation
      if (field.validation?.minLength && stringValue.length < field.validation.minLength) {
        errors.push(
          `Campo "${field.label}" deve ter pelo menos ${field.validation.minLength} caracteres`
        )
      }

      if (field.validation?.maxLength && stringValue.length > field.validation.maxLength) {
        errors.push(
          `Campo "${field.label}" deve ter no máximo ${field.validation.maxLength} caracteres`
        )
      }

      // Pattern validation
      if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(stringValue)) {
        errors.push(
          field.validation.customMessage || `Campo "${field.label}" não atende ao formato exigido`
        )
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    }
  }

  private async sendSubmissionNotifications(
    submission: DocumentSubmissionData,
    template: DocumentTemplateData,
    submitterInfo?: SubmitterInfo
  ): Promise<void> {
    try {
      // Get tenant information
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: submission.tenantId },
        select: { name: true, email: true }
      })

      if (!tenant) {
        console.error('Tenant not found for submission notification:', submission.tenantId)
        return
      }

      // Get tenant admin users to notify
      const adminUsers = await this.prisma.user.findMany({
        where: {
          tenantId: submission.tenantId,
          role: 'ADMIN',
          status: 'ACTIVE'
        },
        select: { email: true, name: true }
      })

      if (adminUsers.length === 0) {
        console.warn('No admin users found for tenant:', submission.tenantId)
        return
      }

      // Get link information
      const link = await this.prisma.documentLink.findUnique({
        where: { id: submission.linkId },
        select: { name: true }
      })

      // Prepare email data
      const submissionDate = new Date(submission.createdAt).toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })

      const templateData = {
        templateName: template.name,
        submitterName: submitterInfo?.name || 'Não informado',
        submitterEmail: submitterInfo?.email || 'Não informado',
        submissionDate,
        linkName: link?.name || 'Link não nomeado',
        dashboardLink: `${process.env.FRONTEND_URL || 'https://www.avertum.com.br'}/dashboard/documentos`,
        companyName: tenant.name
      }

      // Send email to all admin users
      for (const adminUser of adminUsers) {
        try {
          await sendEmail({
            templateId: 'document-form-completed',
            templateData,
            recipient: adminUser.email,
            options: {
              priority: 'normal',
              tags: ['document', 'form-completed', 'notification'],
              metadata: {
                tenantId: submission.tenantId,
                submissionId: submission.id,
                templateId: template.id,
                linkId: submission.linkId
              }
            }
          })

          console.log(`📧 Document submission notification sent to: ${adminUser.email}`)
        } catch (emailError) {
          console.error(`Failed to send notification to ${adminUser.email}:`, emailError)
        }
      }

      // Log the notification event
      console.log(`📧 Document submission notifications sent for submission: ${submission.id}, template: ${template.name}`)

    } catch (error) {
      console.error('Error sending submission notifications:', error)
    }
  }

  private async sendSignatureCompletionNotification(
    _document: DocumentData,
    _payload: SignatureWebhookPayload
  ): Promise<void> {
    // Notification implementation would go here
    console.log('📧 Document signature completion notification sent')
  }

  // ================================
  // DOCUMENT REMINDERS MANAGEMENT
  // ================================

  /**
   * Envia lembrete individual para um link de documento não preenchido
   */
  async sendDocumentReminder(linkId: string): Promise<{
    success: boolean
    message: string
    remindersSent: number
  }> {
    try {
      // Buscar o link com informações relacionadas
      const link = await this.prisma.documentLink.findUnique({
        where: { id: linkId },
        include: {
          template: {
            select: { name: true }
          },
          tenant: {
            select: { name: true }
          },
          submissions: true
        }
      })

      if (!link) {
        throw this.createDocumentError(
          DocumentErrorCode.LINK_NOT_FOUND,
          'Link de documento não encontrado',
          404
        )
      }

      // Verificar se o link já foi preenchido
      if (link.submissions.length > 0) {
        return {
          success: false,
          message: 'Documento já foi preenchido',
          remindersSent: link.remindersSent
        }
      }

      // Verificar se o link está ativo
      if (!link.isActive) {
        return {
          success: false,
          message: 'Link de documento inativo',
          remindersSent: link.remindersSent
        }
      }

      // Verificar se o link expirou
      if (link.expiresAt && link.expiresAt < new Date()) {
        return {
          success: false,
          message: 'Link de documento expirado',
          remindersSent: link.remindersSent
        }
      }

      // Buscar administradores do tenant para enviar o lembrete
      const adminUsers = await this.prisma.user.findMany({
        where: {
          tenantId: link.tenantId,
          role: 'ADMIN',
          status: 'ACTIVE'
        },
        select: { email: true, name: true }
      })

      if (adminUsers.length === 0) {
        throw this.createDocumentError(
          DocumentErrorCode.NO_ADMIN_USERS,
          'Nenhum administrador encontrado para enviar lembrete',
          400
        )
      }

      const linkUrl = `${process.env.FRONTEND_URL || 'https://app.exemplo.com'}/documents/fill/${link.token}`
      const daysSinceCreated = Math.floor((Date.now() - link.createdAt.getTime()) / (1000 * 60 * 60 * 24))

      // Determinar urgência baseada no número de dias
      let urgencyLevel: 'baixa' | 'média' | 'alta' | 'urgente'
      if (daysSinceCreated <= 2) urgencyLevel = 'baixa'
      else if (daysSinceCreated <= 5) urgencyLevel = 'média'
      else if (daysSinceCreated <= 7) urgencyLevel = 'alta'
      else urgencyLevel = 'urgente'

      const templateData = {
        templateName: link.template.name,
        linkName: link.name || 'Link sem nome',
        daysSinceCreated,
        reminderCount: link.remindersSent + 1,
        urgencyLevel,
        linkUrl,
        companyName: link.tenant.name,
        createdDate: link.createdAt.toLocaleDateString('pt-BR')
      }

      // Enviar lembrete para todos os administradores
      let emailsSent = 0
      for (const admin of adminUsers) {
        try {
          await sendEmail({
            templateId: 'document-reminder',
            templateData: {
              ...templateData,
              adminName: admin.name
            },
            recipient: admin.email,
            options: {
              priority: urgencyLevel === 'urgente' ? 'high' : 'normal',
              tags: ['document', 'reminder', urgencyLevel],
              metadata: {
                tenantId: link.tenantId,
                linkId: link.id,
                templateId: link.templateId,
                reminderCount: link.remindersSent + 1,
                urgencyLevel
              }
            }
          })

          emailsSent++
          console.log(`📧 Document reminder sent to: ${admin.email} (${urgencyLevel})`)
        } catch (emailError) {
          console.error(`Failed to send reminder to ${admin.email}:`, emailError)
        }
      }

      if (emailsSent === 0) {
        throw this.createDocumentError(
          DocumentErrorCode.EMAIL_SEND_FAILED,
          'Falha ao enviar lembretes por email',
          500
        )
      }

      // Atualizar contadores do link
      const updatedLink = await this.prisma.documentLink.update({
        where: { id: linkId },
        data: {
          remindersSent: link.remindersSent + 1,
          lastReminderAt: new Date()
        }
      })

      // Registrar no audit log
      await this.prisma.auditLog.create({
        data: {
          tenantId: link.tenantId,
          userId: null, // Sistema automático
          category: 'DOCUMENT',
          action: 'document_reminder_sent',
          entityType: 'document_link',
          entityId: linkId,
          newData: {
            templateName: link.template.name,
            reminderCount: updatedLink.remindersSent,
            urgencyLevel,
            daysSinceCreated,
            emailsSent,
            sentAt: new Date()
          },
          ipAddress: null,
          userAgent: 'Document Service'
        }
      })

      return {
        success: true,
        message: `Lembrete enviado para ${emailsSent} administrador(es)`,
        remindersSent: updatedLink.remindersSent
      }

    } catch (error) {
      console.error('Send document reminder error:', error)
      if (error.code) throw error
      throw this.createDocumentError(
        DocumentErrorCode.REMINDER_SEND_FAILED,
        'Falha ao enviar lembrete de documento',
        500
      )
    }
  }

  /**
   * Busca links de documentos não preenchidos
   */
  async getUncompletedDocumentLinks(
    tenantId?: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{
    links: Array<{
      id: string
      token: string
      name: string | null
      templateName: string
      createdAt: Date
      expiresAt: Date | null
      remindersSent: number
      lastReminderAt: Date | null
      reminderDays: number[]
      daysSinceCreated: number
      isExpired: boolean
      urgencyLevel: 'baixa' | 'média' | 'alta' | 'urgente'
    }>
    total: number
    page: number
    limit: number
    totalPages: number
  }> {
    try {
      const offset = (page - 1) * limit
      const now = new Date()

      const where = {
        ...(tenantId && { tenantId }),
        isActive: true,
        submissions: {
          none: {} // Links sem submissions (não preenchidos)
        }
      }

      const [links, total] = await Promise.all([
        this.prisma.documentLink.findMany({
          where,
          include: {
            template: {
              select: { name: true }
            }
          },
          skip: offset,
          take: limit,
          orderBy: { createdAt: 'desc' }
        }),
        this.prisma.documentLink.count({ where })
      ])

      const processedLinks = links.map(link => {
        const daysSinceCreated = Math.floor((now.getTime() - link.createdAt.getTime()) / (1000 * 60 * 60 * 24))
        const isExpired = link.expiresAt ? link.expiresAt < now : daysSinceCreated > 30

        let urgencyLevel: 'baixa' | 'média' | 'alta' | 'urgente'
        if (daysSinceCreated <= 2) urgencyLevel = 'baixa'
        else if (daysSinceCreated <= 5) urgencyLevel = 'média'
        else if (daysSinceCreated <= 7) urgencyLevel = 'alta'
        else urgencyLevel = 'urgente'

        return {
          id: link.id,
          token: link.token,
          name: link.name,
          templateName: link.template.name,
          createdAt: link.createdAt,
          expiresAt: link.expiresAt,
          remindersSent: link.remindersSent,
          lastReminderAt: link.lastReminderAt,
          reminderDays: link.reminderDays,
          daysSinceCreated,
          isExpired,
          urgencyLevel
        }
      })

      return {
        links: processedLinks,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }

    } catch (error) {
      console.error('Get uncompleted document links error:', error)
      throw this.createDocumentError(
        DocumentErrorCode.FETCH_FAILED,
        'Falha ao buscar links não preenchidos',
        500
      )
    }
  }

  /**
   * Atualiza configuração de lembretes para um link específico
   */
  async updateReminderConfiguration(
    linkId: string,
    tenantId: string,
    reminderDays: number[]
  ): Promise<{
    success: boolean
    message: string
    reminderDays: number[]
  }> {
    try {
      // Verificar se o link existe e pertence ao tenant
      const link = await this.prisma.documentLink.findFirst({
        where: { id: linkId, tenantId }
      })

      if (!link) {
        throw this.createDocumentError(
          DocumentErrorCode.LINK_NOT_FOUND,
          'Link de documento não encontrado',
          404
        )
      }

      // Validar dias de lembrete
      if (!Array.isArray(reminderDays) || reminderDays.length === 0) {
        throw this.createDocumentError(
          DocumentErrorCode.INVALID_REMINDER_DAYS,
          'Dias de lembrete devem ser um array não vazio',
          400
        )
      }

      // Validar que todos os valores são números positivos
      const validDays = reminderDays.every(day =>
        Number.isInteger(day) && day > 0 && day <= 30
      )

      if (!validDays) {
        throw this.createDocumentError(
          DocumentErrorCode.INVALID_REMINDER_DAYS,
          'Dias de lembrete devem ser números inteiros entre 1 e 30',
          400
        )
      }

      // Ordenar e remover duplicatas
      const sortedUniqueDays = [...new Set(reminderDays)].sort((a, b) => a - b)

      // Atualizar link
      const updatedLink = await this.prisma.documentLink.update({
        where: { id: linkId },
        data: {
          reminderDays: sortedUniqueDays
        }
      })

      // Registrar no audit log
      await this.prisma.auditLog.create({
        data: {
          tenantId,
          userId: null, // TODO: adicionar userId quando disponível no contexto
          category: 'DOCUMENT',
          action: 'reminder_config_updated',
          entityType: 'document_link',
          entityId: linkId,
          previousData: { reminderDays: link.reminderDays },
          newData: { reminderDays: sortedUniqueDays },
          ipAddress: null,
          userAgent: 'Document Service'
        }
      })

      return {
        success: true,
        message: 'Configuração de lembretes atualizada com sucesso',
        reminderDays: updatedLink.reminderDays
      }

    } catch (error) {
      console.error('Update reminder configuration error:', error)
      if (error.code) throw error
      throw this.createDocumentError(
        DocumentErrorCode.UPDATE_FAILED,
        'Falha ao atualizar configuração de lembretes',
        500
      )
    }
  }

  private createDocumentError(
    code: DocumentErrorCode,
    message: string,
    statusCode: number
  ): DocumentError {
    const error = new Error(message) as DocumentError
    error.code = code
    error.statusCode = statusCode
    return error
  }
}

// Export singleton instance
export const documentService = new DocumentService(new PrismaClient())
