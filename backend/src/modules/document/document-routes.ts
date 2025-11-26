// Rotas para Gestão de Documentos

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { checkPlanFeature, PlanFeature, requireTenant } from '@/plugins/tenant-plugin'
import { SignatureWebhookHandler } from '@/shared/services/signature-service'
import { Permission } from '@/shared/types/auth'
import { documentService } from './document-service'
import { normalizeDocumentFields } from './document-helpers'
import { pdfFilledService } from '@/shared/services/pdf-filled-service'
import type {
  CreateLinkRequest,
  CreateTemplateRequest,
  SignDocumentRequest,
  SubmitDocumentRequest,
  UpdateTemplateRequest,
} from './document-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreateTemplateRequestInterface extends FastifyRequest {
  body: Omit<CreateTemplateRequest, 'pdfFile'>
}

interface UpdateTemplateRequestInterface extends FastifyRequest {
  params: { templateId: string }
  body: UpdateTemplateRequest
}

interface GetTemplateRequestInterface extends FastifyRequest {
  params: { templateId: string }
}

interface ListTemplatesRequestInterface extends FastifyRequest {
  query: {
    page?: number
    limit?: number
    category?: string
    active?: boolean
  }
}

interface CreateLinkRequestInterface extends FastifyRequest {
  params: { templateId: string }
  body: CreateLinkRequest
}

interface GetLinkRequestInterface extends FastifyRequest {
  params: { linkId: string }
}

interface ListLinksRequestInterface extends FastifyRequest {
  query: {
    page?: number
    limit?: number
    templateId?: string
    active?: boolean
  }
}

interface GetDocumentFormRequestInterface extends FastifyRequest {
  params: { token: string }
}

interface SubmitDocumentRequestInterface extends FastifyRequest {
  params: { token: string }
  body: SubmitDocumentRequest
}

interface ListDocumentsRequestInterface extends FastifyRequest {
  query: {
    page?: number
    limit?: number
    status?: string
    submissionId?: string
  }
}

interface GetDocumentRequestInterface extends FastifyRequest {
  params: { documentId: string }
}

interface SignDocumentRequestInterface extends FastifyRequest {
  params: { documentId: string }
  body: SignDocumentRequest
}

interface WebhookRequestInterface extends FastifyRequest {
  params: { provider: 'docusign' | 'clicksign' }
  body: SignatureWebhookPayload
  headers: { 'x-signature'?: string }
}

interface FillTemplateRequestInterface extends FastifyRequest {
  params: { templateId: string }
  body: { formData: Record<string, any> }
}

// ================================
// ROUTE SCHEMAS
// ================================

const createTemplateSchema = {
  body: {
    type: 'object',
    required: ['name', 'category'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      description: { type: 'string', maxLength: 500 },
      category: { type: 'string', minLength: 2, maxLength: 50 },
      content: { type: 'string' }, // HTML template content
      fields: {
        type: 'array',
        items: {
          type: 'object',
          required: ['name', 'type', 'label'],
          properties: {
            name: { type: 'string' },
            type: {
              type: 'string',
              enum: ['text', 'number', 'email', 'phone', 'date', 'select', 'checkbox', 'textarea'],
            },
            label: { type: 'string' },
            required: { type: 'boolean' },
            placeholder: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      tenantIds: { type: 'array', items: { type: 'string' } }, // For multi-tenant access
    },
  },
}

const updateTemplateSchema = {
  params: {
    type: 'object',
    required: ['templateId'],
    properties: {
      templateId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      description: { type: 'string', maxLength: 500 },
      category: { type: 'string', minLength: 2, maxLength: 50 },
      content: { type: 'string' }, // HTML template content
      fields: {
        type: 'array',
        items: {
          type: 'object',
          required: ['name', 'type', 'label'],
          properties: {
            name: { type: 'string' },
            type: {
              type: 'string',
              enum: ['text', 'number', 'email', 'phone', 'date', 'select', 'checkbox', 'textarea'],
            },
            label: { type: 'string' },
            required: { type: 'boolean' },
            placeholder: { type: 'string' },
            options: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      tenantIds: { type: 'array', items: { type: 'string' } }, // For multi-tenant access
      isActive: { type: 'boolean' },
    },
  },
}

const createLinkSchema = {
  params: {
    type: 'object',
    required: ['templateId'],
    properties: {
      templateId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', maxLength: 100 },
      expiresAt: { type: 'string', format: 'date-time' },
      maxUses: { type: 'integer', minimum: 1, maximum: 1000 },
    },
  },
}

const submitDocumentSchema = {
  params: {
    type: 'object',
    required: ['token'],
    properties: {
      token: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['formData'],
    properties: {
      formData: { type: 'object' },
      submitterInfo: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string' },
        },
      },
    },
  },
}

const signDocumentSchema = {
  params: {
    type: 'object',
    required: ['documentId'],
    properties: {
      documentId: { type: 'string' },
    },
  },
  body: {
    type: 'object',
    required: ['provider', 'signers'],
    properties: {
      provider: { type: 'string', enum: ['docusign', 'clicksign'] },
      signers: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['name', 'email'],
          properties: {
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string' },
            order: { type: 'integer', minimum: 1 },
          },
        },
      },
      signatureOptions: {
        type: 'object',
        properties: {
          redirectUrl: { type: 'string', format: 'uri' },
          callbackUrl: { type: 'string', format: 'uri' },
          expirationDays: { type: 'integer', minimum: 1, maximum: 365 },
          message: { type: 'string', maxLength: 1000 },
        },
      },
    },
  },
}

export default async function documentRoutes(fastify: FastifyInstance) {
  // ================================
  // TEMPLATE MANAGEMENT ROUTES
  // ================================

  // Create new template
  fastify.post<CreateTemplateRequestInterface>(
    '/api/documents/templates',
    {
      schema: createTemplateSchema,
      preHandler: [
        requireAuth(),
        requirePermission(Permission.DOCUMENT_CREATE),
        requireTenant(),
        checkPlanFeature(PlanFeature.DOCUMENTS, 1),
      ],
    },
    async (request, reply) => {
      try {
        let templateRequest: CreateTemplateRequest

        // Handle multipart form data (with PDF file)
        if (request.isMultipart()) {
          const data = await request.file()
          if (!data) {
            await reply.status(400).send({
              error: 'PDF file is required when using multipart/form-data',
            })
            return
          }

          const formData = Object.fromEntries(
            Object.entries(request.body || {}).map(([key, value]) => [
              key,
              typeof value === 'string' ? JSON.parse(value) : value,
            ])
          )

          templateRequest = {
            ...formData,
            pdfFile: {
              buffer: await data.toBuffer(),
              originalname: data.filename,
              mimetype: data.mimetype,
              size: 0,
            } as Express.Multer.File,
          }
        } else {
          // Handle JSON body (content-based template without file)
          templateRequest = request.body as CreateTemplateRequest
        }

        // Determine tenantId: use user's tenantId, or first from tenantIds array (SUPER_ADMIN case)
        let tenantId = request.user?.tenantId

        // If user has no tenantId (SUPER_ADMIN), use first from provided tenantIds
        if (!tenantId && templateRequest.tenantIds && templateRequest.tenantIds.length > 0) {
          tenantId = templateRequest.tenantIds[0]
        }

        // Validate that tenantId is provided
        if (!tenantId) {
          await reply.status(400).send({
            error: 'SUPER_ADMIN deve selecionar pelo menos uma clínica para o template',
          })
          return
        }

        const result = await documentService.createTemplate(tenantId, templateRequest)

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Create template error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List templates
  fastify.get<ListTemplatesRequestInterface>(
    '/api/documents/templates',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 1000, default: 20 },
            category: { type: 'string' },
            active: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ)],
    },
    async (request, reply) => {
      try {
        const isSuperAdmin = request.user?.role === 'SUPER_ADMIN'

        // SUPER_ADMIN can view all templates (tenantId = undefined)
        // ADMIN can view only templates from their tenant
        const tenantId = isSuperAdmin ? undefined : request.user?.tenantId

        if (!tenantId && !isSuperAdmin) {
          await reply.status(403).send({
            error: 'Tenant ID not found',
          })
          return
        }

        const { page = 1, limit = 20, category, active } = request.query

        fastify.log.info(`[List Templates] User: ${request.user?.id}, Role: ${request.user?.role}, TenantId: ${tenantId}`)

        const result = await documentService.listTemplates(
          tenantId,
          page,
          limit,
          category,
          active
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List templates error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get template details
  fastify.get<GetTemplateRequestInterface>(
    '/api/documents/templates/:templateId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['templateId'],
          properties: {
            templateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can view any template (tenantId = undefined)
        // ADMIN can view only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        // Find template to get its details
        const templates = await documentService.listTemplates(tenantId, 1, 1000)

        const template = templates.templates.find((t) => t.id === request.params.templateId)

        if (!template) {
          await reply.status(404).send({
            error: 'Template não encontrado',
          })
          return
        }

        await reply.send({ template })
      } catch (error) {
        fastify.log.error('Get template error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Update template
  fastify.put<UpdateTemplateRequestInterface>(
    '/api/documents/templates/:templateId',
    {
      schema: updateTemplateSchema,
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_UPDATE)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can update any template (tenantId = undefined)
        // ADMIN can update only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        fastify.log.info(`[Update Template] User: ${request.user?.id}, Role: ${request.user?.role}, TenantId: ${tenantId}, TemplateId: ${request.params.templateId}`)

        const result = await documentService.updateTemplate(
          request.params.templateId,
          tenantId,
          request.body
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Update template error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Update template (PATCH - same as PUT for compatibility)
  fastify.patch<UpdateTemplateRequestInterface>(
    '/api/documents/templates/:templateId',
    {
      schema: updateTemplateSchema,
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_UPDATE)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can update any template (tenantId = undefined)
        // ADMIN can update only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        fastify.log.info(`[Update Template PATCH] User: ${request.user?.id}, Role: ${request.user?.role}, TenantId: ${tenantId}, TemplateId: ${request.params.templateId}`)

        const result = await documentService.updateTemplate(
          request.params.templateId,
          tenantId,
          request.body
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Update template error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Delete template
  fastify.delete<GetTemplateRequestInterface>(
    '/api/documents/templates/:templateId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['templateId'],
          properties: {
            templateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_DELETE)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can delete any template (tenantId = undefined)
        // ADMIN can delete only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        fastify.log.info(`[Delete Template] User: ${request.user?.id}, Role: ${request.user?.role}, TenantId: ${tenantId}, TemplateId: ${request.params.templateId}`)

        await documentService.deleteTemplate(request.params.templateId, tenantId)

        await reply.status(204).send()
      } catch (error) {
        fastify.log.error('Delete template error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Download template as Word document
  fastify.get<GetTemplateRequestInterface>(
    '/api/documents/templates/:templateId/download/word',
    {
      schema: {
        params: {
          type: 'object',
          required: ['templateId'],
          properties: {
            templateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ)],
    },
    async (request, reply) => {
      try {
        // Import word generator service
        const { wordGeneratorService } = await import('@/shared/services/word-generator-service')

        // SUPER_ADMIN can download any template (tenantId = undefined)
        // ADMIN can download only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        // Find template
        const templates = await documentService.listTemplates(tenantId, 1, 1000)
        const template = templates.templates.find((t) => t.id === request.params.templateId)

        if (!template) {
          await reply.status(404).send({
            error: 'Template não encontrado',
          })
          return
        }

        // Generate Word document
        const wordBuffer = await wordGeneratorService.generateWordFromTemplate({
          id: template.id,
          name: template.name,
          description: template.description,
          category: template.category,
          fields: template.fields,
          version: template.version,
        })

        // Set headers for Word download
        const fileName = `${template.name.replace(/[^a-zA-Z0-9]/g, '_')}_${template.id.substring(0, 8)}.docx`
        await reply
          .header('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
          .header('Content-Disposition', `attachment; filename="${fileName}"`)
          .header('Content-Length', wordBuffer.length)
          .send(wordBuffer)
      } catch (error) {
        fastify.log.error('Download template as Word error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro ao gerar documento Word',
          })
        }
      }
    }
  )

  // Download template as Professional PDF
  fastify.get<GetTemplateRequestInterface>(
    '/api/documents/templates/:templateId/download/pdf',
    {
      schema: {
        params: {
          type: 'object',
          required: ['templateId'],
          properties: {
            templateId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ)],
    },
    async (request, reply) => {
      try {
        // Import PDF professional service
        const { pdfProfessionalService } = await import('@/shared/services/pdf-professional-service')

        // SUPER_ADMIN can download any template (tenantId = undefined)
        // ADMIN can download only templates from their tenant
        const tenantId = request.user?.role === 'SUPER_ADMIN' ? undefined : request.user?.tenantId

        // Find template
        const templates = await documentService.listTemplates(tenantId, 1, 1000)
        const template = templates.templates.find((t) => t.id === request.params.templateId)

        if (!template) {
          await reply.status(404).send({
            error: 'Template não encontrado',
          })
          return
        }

        // Get tenant name for the PDF header
        let clinicName = 'Clínica Odontológica'
        if (template.tenantId) {
          const tenant = await fastify.prisma.tenant.findUnique({
            where: { id: template.tenantId },
            select: { name: true },
          })
          if (tenant) {
            clinicName = tenant.name
          }
        }

        // Generate Professional PDF document
        const pdfBuffer = await pdfProfessionalService.generateProfessionalPDF(
          {
            id: template.id,
            name: template.name,
            description: template.description,
            category: template.category,
            version: template.version,
            fields: template.fields,
            content: (template as any).content,
            createdAt: new Date(template.createdAt),
            updatedAt: new Date(template.updatedAt),
          },
          clinicName
        )

        // Set headers for PDF viewing in browser (inline)
        const fileName = `${template.name.replace(/[^a-zA-Z0-9]/g, '_')}_profissional.pdf`
        await reply
          .header('Content-Type', 'application/pdf')
          .header('Content-Disposition', `inline; filename="${fileName}"`)
          .header('Content-Length', pdfBuffer.length)
          .send(pdfBuffer)
      } catch (error) {
        fastify.log.error('Download template as PDF error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro ao gerar documento PDF',
          })
        }
      }
    }
  )

  // Fill template with data and generate filled PDF (and save to database)
  fastify.post<FillTemplateRequestInterface>(
    '/api/documents/templates/:templateId/fill',
    {
      schema: {
        params: {
          type: 'object',
          required: ['templateId'],
          properties: {
            templateId: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['formData'],
          properties: {
            formData: { type: 'object' },
            saveToDatabase: { type: 'boolean' }, // Optional: save document to database
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        // Only ADMIN and EQUIPE can fill templates, not SUPER_ADMIN
        if (request.user?.role === 'SUPER_ADMIN') {
          await reply.status(403).send({
            error: 'SUPER_ADMIN não pode preencher templates. Apenas ADMIN e EQUIPE.',
          })
          return
        }

        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(403).send({
            error: 'Usuário deve pertencer a uma clínica para preencher templates',
          })
          return
        }

        // Find template (only from user's tenant)
        const templates = await documentService.listTemplates(tenantId, 1, 1000)
        const template = templates.templates.find((t) => t.id === request.params.templateId)

        if (!template) {
          await reply.status(404).send({
            error: 'Template não encontrado ou não pertence à sua clínica',
          })
          return
        }

        if (!template.isActive) {
          await reply.status(400).send({
            error: 'Template está inativo e não pode ser preenchido',
          })
          return
        }

        // Get clinic name from tenant
        const tenant = await fastify.prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true },
        })

        const clinicName = tenant?.name || 'Clínica Odontológica'

        // CRITICAL: Normalize fields to array format BEFORE using them
        // Use centralized helper to ensure consistency across the application
        const fieldsArray = normalizeDocumentFields(template.fields)

        // Validate required fields (now using normalized fieldsArray)
        const formData = request.body.formData
        const missingFields: string[] = []

        for (const field of fieldsArray) {
          if (field.required) {
            const value = formData[field.name]
            if (value === null || value === undefined || value === '') {
              missingFields.push(field.label)
            }
          }
        }

        if (missingFields.length > 0) {
          await reply.status(400).send({
            error: 'Campos obrigatórios não preenchidos',
            missingFields,
          })
          return
        }

        // Generate filled PDF
        const pdfBuffer = await pdfFilledService.generateFilledPDF(
          {
            id: template.id,
            name: template.name,
            description: template.description,
            category: template.category,
            version: template.version,
            fields: fieldsArray,
          },
          formData,
          clinicName
        )

        // Save to database if requested (default: true)
        const saveToDatabase = request.body.saveToDatabase !== false
        let documentId: string | null = null

        if (saveToDatabase) {
          // Upload PDF file to storage
          const { uploadFile } = await import('@/shared/services/file-service')
          const pdfUrl = await uploadFile(
            {
              buffer: pdfBuffer,
              originalname: `${template.name}-${Date.now()}.pdf`,
              mimetype: 'application/pdf',
              size: pdfBuffer.length,
            } as Express.Multer.File,
            'filled-documents'
          )

          // Create document record
          const document = await fastify.prisma.document.create({
            data: {
              tenantId,
              name: `${template.name} - ${new Date().toLocaleDateString('pt-BR')}`,
              type: template.category,
              category: template.category,
              status: 'GENERATED',
              pdfUrl,
              fileSize: BigInt(pdfBuffer.length),
              metadata: {
                templateId: template.id,
                templateName: template.name,
                templateVersion: template.version,
                filledData: formData,
                filledAt: new Date().toISOString(),
                filledBy: request.user?.id,
              },
            },
          })

          documentId = document.id

          fastify.log.info(`Document filled and saved: ${documentId}`)
        }

        // Return PDF inline for printing + document ID
        const fileName = `${template.name.replace(/[^a-zA-Z0-9]/g, '_')}_preenchido.pdf`
        await reply
          .header('Content-Type', 'application/pdf')
          .header('Content-Disposition', `inline; filename="${fileName}"`)
          .header('Content-Length', pdfBuffer.length)
          .header('X-Document-Id', documentId || '')
          .send(pdfBuffer)
      } catch (error: any) {
        // Capture comprehensive error context for debugging
        const errorContext = {
          // Error details
          errorName: error?.name || 'UnknownError',
          errorMessage: error?.message || String(error),
          errorStack: error?.stack,
          errorCode: error?.code,
          errorStatusCode: error?.statusCode,
          errorCause: error?.cause,
          // Operation context
          operation: 'fill_template',
          templateId: request.params.templateId,
          tenantId: request.user?.tenantId,
          userId: request.user?.id,
          userRole: request.user?.role,
          // Data structure context (helps identify format issues)
          hasFormData: !!request.body?.formData,
          formDataKeys: request.body?.formData ? Object.keys(request.body.formData) : [],
          timestamp: new Date().toISOString(),
        }

        fastify.log.error('[Fill Template] Error with full context:', errorContext)

        // Return appropriate error response
        const statusCode = error?.statusCode || 500
        const isDevelopment = process.env.NODE_ENV === 'development'

        await reply.status(statusCode).send({
          error: error?.message || 'Erro ao gerar documento PDF preenchido',
          code: error?.code,
          // Include context only in development for security
          ...(isDevelopment && { context: errorContext }),
        })
      }
    }
  )

  // ================================
  // LINK GENERATION ROUTES
  // ================================

  // Create document link
  fastify.post<CreateLinkRequestInterface>(
    '/api/documents/templates/:templateId/links',
    {
      schema: createLinkSchema,
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_CREATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const linkRequest: CreateLinkRequest = {
          templateId: request.params.templateId,
          ...request.body,
        }

        if (linkRequest.expiresAt) {
          linkRequest.expiresAt = new Date(linkRequest.expiresAt)
        }

        const result = await documentService.createLink(request.user?.tenantId, linkRequest)

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Create link error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Create document link (alternative route with templateId in body)
  // Esta rota é usada pelo frontend - mantém compatibilidade com documentação do README
  fastify.post(
    '/api/documents/links',
    {
      schema: {
        body: {
          type: 'object',
          required: ['templateId', 'name'],
          properties: {
            templateId: { type: 'string' },
            name: { type: 'string', maxLength: 100 },
            description: { type: 'string', maxLength: 500 },
            expiresAt: { type: 'string' },
            maxSubmissions: { type: 'integer', minimum: 1, maximum: 1000 },
            requiresSignature: { type: 'boolean' },
            signatories: { type: 'array' },
            settings: { type: 'object' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_CREATE), requireTenant()],
    },
    async (request, reply) => {
      try {
        const linkRequest: CreateLinkRequest = request.body as CreateLinkRequest

        if (linkRequest.expiresAt) {
          linkRequest.expiresAt = new Date(linkRequest.expiresAt)
        }

        const result = await documentService.createLink(request.user?.tenantId, linkRequest)

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Create link error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // List document links
  fastify.get<ListLinksRequestInterface>(
    '/api/documents/links',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 1000, default: 20 },
            templateId: { type: 'string' },
            active: { type: 'boolean' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, templateId, active } = request.query

        const result = await documentService.listLinks(
          request.user?.tenantId,
          page,
          limit,
          templateId,
          active
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List links error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get link details
  fastify.get<GetLinkRequestInterface>(
    '/api/documents/links/:linkId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['linkId'],
          properties: {
            linkId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        // Get link from list to verify access
        const links = await documentService.listLinks(request.user?.tenantId, 1, 1000)

        const link = links.links.find((l) => l.id === request.params.linkId)

        if (!link) {
          await reply.status(404).send({
            error: 'Link não encontrado',
          })
          return
        }

        await reply.send({ link })
      } catch (error) {
        fastify.log.error('Get link error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // PUBLIC DOCUMENT FORMS
  // ================================

  // Get document form (public access)
  fastify.get<GetDocumentFormRequestInterface>(
    '/public/documents/fill/:token',
    {
      schema: {
        params: {
          type: 'object',
          required: ['token'],
          properties: {
            token: { type: 'string' },
          },
        },
      },
      config: {
        rateLimit: {
          max: 20, // 20 requests per minute
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await documentService.getDocumentForm(request.params.token)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Get document form error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Submit document form (public access)
  fastify.post<SubmitDocumentRequestInterface>(
    '/public/documents/fill/:token',
    {
      schema: submitDocumentSchema,
      config: {
        rateLimit: {
          max: 5, // 5 submissions per minute
          timeWindow: '1 minute',
        },
      },
    },
    async (request, reply) => {
      try {
        // Add IP address to submitter info
        const submitRequest: SubmitDocumentRequest = {
          ...request.body,
          submitterInfo: {
            ...request.body.submitterInfo,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          },
        }

        const result = await documentService.submitDocument(request.params.token, submitRequest)

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Submit document error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // ================================
  // DOCUMENT MANAGEMENT ROUTES
  // ================================

  // List filled documents (for ADMIN)
  fastify.get<ListDocumentsRequestInterface>(
    '/api/documents',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 1000, default: 20 },
            status: {
              type: 'string',
              enum: ['GENERATED', 'SENT_FOR_SIGNATURE', 'SIGNED', 'COMPLETED', 'CANCELLED'],
            },
            category: { type: 'string' },
            search: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const tenantId = request.user?.tenantId

        if (!tenantId) {
          await reply.status(403).send({
            error: 'Usuário deve pertencer a uma clínica para visualizar documentos',
          })
          return
        }

        const { page = 1, limit = 20, status, category, search } = request.query

        const offset = (page - 1) * limit

        // Build where clause
        const where: Record<string, any> = {
          tenantId,
        }

        if (status) {
          where.status = status
        }

        if (category) {
          where.category = category
        }

        // Search in name or metadata
        if (search) {
          where.OR = [
            {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          ]
        }

        // Get documents
        const [documents, total] = await Promise.all([
          fastify.prisma.document.findMany({
            where,
            skip: offset,
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              type: true,
              category: true,
              status: true,
              pdfUrl: true,
              fileSize: true,
              metadata: true,
              createdAt: true,
              updatedAt: true,
            },
          }),
          fastify.prisma.document.count({ where }),
        ])

        await reply.send({
          documents: documents.map((doc) => ({
            id: doc.id,
            name: doc.name,
            type: doc.type,
            category: doc.category || 'Geral',
            status: doc.status,
            pdfUrl: doc.pdfUrl,
            fileSize: doc.fileSize ? Number(doc.fileSize) : null,
            fileSizeMB: doc.fileSize ? (Number(doc.fileSize) / 1024 / 1024).toFixed(2) : null,
            templateName: (doc.metadata as any)?.templateName || null,
            filledAt: (doc.metadata as any)?.filledAt || doc.createdAt.toISOString(),
            createdAt: doc.createdAt.toISOString(),
            updatedAt: doc.updatedAt.toISOString(),
          })),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        })
      } catch (error) {
        fastify.log.error('List documents error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get document details
  fastify.get<GetDocumentRequestInterface>(
    '/api/documents/:documentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['documentId'],
          properties: {
            documentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        // Mock implementation
        await reply.send({
          document: {
            id: request.params.documentId,
            name: 'Mock Document',
            status: 'GENERATED',
          },
        })
      } catch (error) {
        fastify.log.error('Get document error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // DIGITAL SIGNATURE ROUTES
  // ================================

  // Send document for signature
  fastify.post<SignDocumentRequestInterface>(
    '/api/documents/:documentId/sign',
    {
      schema: signDocumentSchema,
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_SIGN), requireTenant()],
    },
    async (request, reply) => {
      try {
        const result = await documentService.signDocument(
          request.params.documentId,
          request.user?.tenantId,
          request.body
        )

        await reply.status(201).send(result)
      } catch (error) {
        fastify.log.error('Sign document error:', error)

        if (error.statusCode) {
          await reply.status(error.statusCode).send({
            error: error.message,
          })
        } else {
          await reply.status(500).send({
            error: 'Erro interno do servidor',
          })
        }
      }
    }
  )

  // Get signature status
  fastify.get<GetDocumentRequestInterface>(
    '/api/documents/:documentId/signature-status',
    {
      schema: {
        params: {
          type: 'object',
          required: ['documentId'],
          properties: {
            documentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        // Mock implementation
        await reply.send({
          documentId: request.params.documentId,
          status: 'SENT_FOR_SIGNATURE',
          signers: [
            {
              name: 'João Silva',
              email: 'joao@example.com',
              status: 'pending',
            },
          ],
        })
      } catch (error) {
        fastify.log.error('Get signature status error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // WEBHOOK ROUTES
  // ================================

  // Handle signature provider webhooks
  fastify.post<WebhookRequestInterface>(
    '/api/documents/webhooks/:provider',
    {
      schema: {
        params: {
          type: 'object',
          required: ['provider'],
          properties: {
            provider: { type: 'string', enum: ['docusign', 'clicksign'] },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const { provider } = request.params
        const signature = request.headers['x-signature']

        console.log(`📝 Webhook received from ${provider}:`, {
          body: request.body,
          signature: signature ? '***' : 'none',
        })

        // Process webhook
        const webhookData = await SignatureWebhookHandler.handleWebhook(
          provider,
          request.body,
          signature
        )

        // Update document status in database
        await documentService.handleSignatureWebhook({
          event: 'document.status_changed',
          documentId: webhookData.documentId,
          status: webhookData.status,
          signers: webhookData.signers,
          metadata: request.body,
        })

        await reply.status(200).send({ received: true })
      } catch (error) {
        fastify.log.error('Webhook processing error:', error)
        await reply.status(500).send({
          error: 'Webhook processing failed',
        })
      }
    }
  )

  // ================================
  // ANALYTICS & REPORTING ROUTES
  // ================================

  // Get document statistics
  fastify.get(
    '/api/documents/stats',
    {
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ)],
    },
    async (request, reply) => {
      try {
        // SUPER_ADMIN can view stats without tenantId
        const tenantId = request.user?.tenantId || request.tenant?.id
        const result = await documentService.getDocumentStats(tenantId)

        await reply.send(result)
      } catch (error) {
        fastify.log.error('Get document stats error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // MY DOCUMENTS (PATIENT PORTAL)
  // ================================

  // List my documents (for logged-in patients)
  fastify.get(
    '/api/my/documents',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            type: { type: 'string' },
            category: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, type, category } = request.query as {
          page?: number
          limit?: number
          type?: string
          category?: string
        }

        const userEmail = request.user?.email
        const userId = request.user?.id

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        // Build where clause - match by email OR userId
        const where: Record<string, unknown> = {
          OR: [
            { patientEmail: userEmail },
            { patientUserId: userId },
          ],
        }

        if (type) {
          where.type = type
        }

        if (category) {
          where.category = category
        }

        // Count total
        const total = await fastify.prisma.document.count({ where })

        // Get documents
        const documents = await fastify.prisma.document.findMany({
          where,
          select: {
            id: true,
            name: true,
            type: true,
            category: true,
            fileSize: true,
            pdfUrl: true,
            signedPdfUrl: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        })

        // Transform documents to include downloadUrl
        const transformedDocuments = documents.map((doc) => ({
          id: doc.id,
          name: doc.name,
          type: doc.type,
          category: doc.category || 'Geral',
          size: doc.fileSize ? `${(Number(doc.fileSize) / 1024 / 1024).toFixed(2)} MB` : 'N/A',
          format: 'PDF' as const,
          createdAt: doc.createdAt.toISOString(),
          downloadUrl: `/api/my/documents/${doc.id}/download`,
          status: doc.status,
        }))

        await reply.send({
          documents: transformedDocuments,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        })
      } catch (error) {
        fastify.log.error('List my documents error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Get my document details (for logged-in patients)
  fastify.get(
    '/api/my/documents/:documentId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['documentId'],
          properties: {
            documentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const userEmail = request.user?.email
        const userId = request.user?.id

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const document = await fastify.prisma.document.findFirst({
          where: {
            id: (request.params as { documentId: string }).documentId,
            OR: [
              { patientEmail: userEmail },
              { patientUserId: userId },
            ],
          },
        })

        if (!document) {
          await reply.status(404).send({
            error: 'Documento não encontrado',
          })
          return
        }

        await reply.send({
          document: {
            id: document.id,
            name: document.name,
            type: document.type,
            category: document.category || 'Geral',
            size: document.fileSize ? `${(Number(document.fileSize) / 1024 / 1024).toFixed(2)} MB` : 'N/A',
            format: 'PDF',
            createdAt: document.createdAt.toISOString(),
            downloadUrl: `/api/my/documents/${document.id}/download`,
            status: document.status,
          },
        })
      } catch (error) {
        fastify.log.error('Get my document error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // Download my document (for logged-in patients)
  fastify.get(
    '/api/my/documents/:documentId/download',
    {
      schema: {
        params: {
          type: 'object',
          required: ['documentId'],
          properties: {
            documentId: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth()],
    },
    async (request, reply) => {
      try {
        const userEmail = request.user?.email
        const userId = request.user?.id

        if (!userEmail) {
          await reply.status(401).send({
            error: 'Usuário não autenticado',
          })
          return
        }

        const document = await fastify.prisma.document.findFirst({
          where: {
            id: (request.params as { documentId: string }).documentId,
            OR: [
              { patientEmail: userEmail },
              { patientUserId: userId },
            ],
          },
        })

        if (!document) {
          await reply.status(404).send({
            error: 'Documento não encontrado',
          })
          return
        }

        // Check if document has a PDF URL
        const fileUrl = document.signedPdfUrl || document.pdfUrl

        if (!fileUrl) {
          await reply.status(404).send({
            error: 'Arquivo do documento não disponível',
          })
          return
        }

        // If it's a local file path (starts with /uploads)
        if (fileUrl.startsWith('/uploads')) {
          const path = await import('path')
          const fs = await import('fs')
          const filePath = path.join(__dirname, '..', '..', '..', fileUrl)

          if (!fs.existsSync(filePath)) {
            await reply.status(404).send({
              error: 'Arquivo não encontrado no servidor',
            })
            return
          }

          // Send file as download
          const fileName = document.name.endsWith('.pdf') ? document.name : `${document.name}.pdf`
          await reply.header('Content-Disposition', `attachment; filename="${fileName}"`)
          await reply.type('application/pdf')
          await reply.send(fs.createReadStream(filePath))
        } else {
          // If it's an external URL, redirect to it
          await reply.redirect(302, fileUrl)
        }
      } catch (error) {
        fastify.log.error('Download my document error:', error)
        await reply.status(500).send({
          error: 'Erro ao fazer download do documento',
        })
      }
    }
  )

  // ================================
  // CATEGORIES ROUTES
  // ================================

  // Get available categories
  fastify.get(
    '/api/documents/categories',
    {
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const categories = await documentService.getCategories(request.user?.tenantId)
        await reply.send(categories)
      } catch (error) {
        fastify.log.error('Get categories error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )

  // ================================
  // SUBMISSIONS ROUTES
  // ================================

  // List submissions
  fastify.get(
    '/api/documents/submissions',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 1000, default: 20 },
            status: { type: 'string' },
            search: { type: 'string' },
          },
        },
      },
      preHandler: [requireAuth(), requirePermission(Permission.DOCUMENT_READ), requireTenant()],
    },
    async (request, reply) => {
      try {
        const { page = 1, limit = 20, status, search } = request.query as Record<string, unknown>

        const result = await documentService.listSubmissions(
          request.user?.tenantId,
          Number(page),
          Number(limit),
          status as string | undefined,
          search as string | undefined
        )

        await reply.send(result)
      } catch (error) {
        fastify.log.error('List submissions error:', error)
        await reply.status(500).send({
          error: 'Erro interno do servidor',
        })
      }
    }
  )
}
