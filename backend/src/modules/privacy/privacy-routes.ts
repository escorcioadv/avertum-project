/**
 * Rotas para o módulo de Privacidade e LGPD
 */

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { PrivacyService } from './privacy-service'
import type {
  AnonymizeDataRequest,
  BulkAnonymizationRequest,
  CreateConsentRequest,
  CreateExportRequestData,
  CreateRetentionPolicyRequest,
  ProcessExportRequest,
  RevokeConsentRequest,
} from './privacy-types'

// Schemas para validação
const createConsentSchema = {
  type: 'object',
  required: ['consentType', 'accepted'],
  properties: {
    consentType: {
      type: 'string',
      enum: ['TERMS_OF_USE', 'PRIVACY_POLICY', 'DATA_PROCESSING', 'MARKETING', 'COOKIES'],
    },
    accepted: { type: 'boolean' },
    dataSubjectName: { type: 'string' },
    dataSubjectEmail: { type: 'string', format: 'email' },
    version: { type: 'string' },
  },
}

const revokeConsentSchema = {
  type: 'object',
  required: ['consentId'],
  properties: {
    consentId: { type: 'string' },
    reason: { type: 'string' },
  },
}

const createRetentionPolicySchema = {
  type: 'object',
  required: ['dataType', 'retentionDays', 'actionAfterRetention'],
  properties: {
    dataType: {
      type: 'string',
      enum: [
        'PERSONAL_DATA',
        'SENSITIVE_DATA',
        'COMPLAINT_DATA',
        'DOCUMENT_DATA',
        'NPS_DATA',
        'EDUCATION_DATA',
        'AUDIT_LOGS',
      ],
    },
    retentionDays: { type: 'integer', minimum: 1 },
    actionAfterRetention: {
      type: 'string',
      enum: ['DELETE', 'ANONYMIZE', 'ARCHIVE', 'NOTIFY_ADMIN'],
    },
    gracePeriodDays: { type: 'integer', minimum: 0 },
    notifyBeforeDays: {
      type: 'array',
      items: { type: 'integer', minimum: 1 },
    },
  },
}

const createExportRequestSchema = {
  type: 'object',
  required: ['requesterName', 'requesterEmail', 'requesterType', 'requestType', 'dataCategories'],
  properties: {
    requesterName: { type: 'string', minLength: 1 },
    requesterEmail: { type: 'string', format: 'email' },
    requesterType: {
      type: 'string',
      enum: ['USER', 'PATIENT', 'LEGAL_REPRESENTATIVE'],
    },
    requestType: {
      type: 'string',
      enum: ['FULL_DATA', 'PERSONAL_DATA_ONLY', 'SPECIFIC_CATEGORIES', 'AUDIT_TRAIL'],
    },
    dataCategories: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
    },
    dateRange: {
      type: 'object',
      properties: {
        from: { type: 'string', format: 'date' },
        to: { type: 'string', format: 'date' },
      },
    },
    reason: { type: 'string' },
  },
}

const anonymizeDataSchema = {
  type: 'object',
  required: ['tableName', 'operation', 'fieldsToAnonymize'],
  properties: {
    tableName: { type: 'string' },
    operation: {
      type: 'string',
      enum: ['FULL_ANONYMIZATION', 'PARTIAL_ANONYMIZATION', 'PSEUDONYMIZATION', 'DATA_DELETION'],
    },
    fieldsToAnonymize: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
    },
    preserveStats: { type: 'boolean' },
    whereConditions: { type: 'object' },
    reason: { type: 'string' },
  },
}

export async function privacyRoutes(fastify: FastifyInstance) {
  const privacyService = new PrivacyService(fastify.prisma)

  // ================================
  // CONSENT ENDPOINTS
  // ================================

  /**
   * POST /api/privacy/consent
   * Registra um novo consentimento
   */
  fastify.post<{
    Body: CreateConsentRequest
  }>(
    '/consent',
    {
      schema: {
        body: createConsentSchema,
        response: {
          201: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: { type: 'object' },
              message: { type: 'string' },
            },
          },
        },
      },
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest<{ Body: CreateConsentRequest }>, reply: FastifyReply) => {
      try {
        const { tenantId, userId } = request.user
        const ipAddress = request.ip
        const userAgent = request.headers['user-agent']

        const consent = await privacyService.createConsent(
          tenantId,
          userId,
          request.body,
          ipAddress,
          userAgent
        )

        return reply.code(201).send({
          success: true,
          data: consent,
          message: 'Consentimento registrado com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/consent/revoke
   * Revoga um consentimento
   */
  fastify.post<{
    Body: RevokeConsentRequest
  }>(
    '/consent/revoke',
    {
      schema: {
        body: revokeConsentSchema,
      },
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest<{ Body: RevokeConsentRequest }>, reply: FastifyReply) => {
      try {
        const { tenantId, userId } = request.user

        const consent = await privacyService.revokeConsent(tenantId, userId, request.body)

        return reply.send({
          success: true,
          data: consent,
          message: 'Consentimento revogado com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * GET /api/privacy/consents
   * Lista consentimentos do usuário
   */
  fastify.get(
    '/consents',
    {
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { tenantId, userId } = request.user

        const consents = await privacyService.getUserConsents(tenantId, userId)

        return reply.send({
          success: true,
          data: consents,
        })
      } catch (error) {
        return reply.code(500).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  // ================================
  // DATA RETENTION ENDPOINTS
  // ================================

  /**
   * POST /api/privacy/retention-policies
   * Cria uma política de retenção (apenas admins)
   */
  fastify.post<{
    Body: CreateRetentionPolicyRequest
  }>(
    '/retention-policies',
    {
      schema: {
        body: createRetentionPolicySchema,
      },
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (
      request: FastifyRequest<{ Body: CreateRetentionPolicyRequest }>,
      reply: FastifyReply
    ) => {
      try {
        const { tenantId } = request.user

        const policy = await privacyService.createRetentionPolicy(tenantId, request.body)

        return reply.code(201).send({
          success: true,
          data: policy,
          message: 'Política de retenção criada com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * GET /api/privacy/retention-policies
   * Lista políticas de retenção
   */
  fastify.get(
    '/retention-policies',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.user

        const policies = await privacyService.getRetentionPolicies(tenantId)

        return reply.send({
          success: true,
          data: policies,
        })
      } catch (error) {
        return reply.code(500).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/retention-policies/execute
   * Executa políticas de retenção
   */
  fastify.post(
    '/retention-policies/execute',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.user

        await privacyService.executeRetentionPolicies(tenantId)

        return reply.send({
          success: true,
          message: 'Políticas de retenção executadas com sucesso',
        })
      } catch (error) {
        return reply.code(500).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  // ================================
  // DATA EXPORT ENDPOINTS
  // ================================

  /**
   * POST /api/privacy/export-request
   * Cria solicitação de exportação de dados
   */
  fastify.post<{
    Body: CreateExportRequestData
  }>(
    '/export-request',
    {
      schema: {
        body: createExportRequestSchema,
      },
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest<{ Body: CreateExportRequestData }>, reply: FastifyReply) => {
      try {
        const { tenantId, userId } = request.user

        const exportRequest = await privacyService.createExportRequest(
          tenantId,
          userId,
          request.body
        )

        return reply.code(201).send({
          success: true,
          data: exportRequest,
          message: 'Solicitação de exportação criada com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * GET /api/privacy/export-requests
   * Lista solicitações de exportação
   */
  fastify.get(
    '/export-requests',
    {
      preHandler: [fastify.authenticate],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { tenantId, userId, role } = request.user

        // Admin vê todas as solicitações do tenant, usuário comum vê apenas as suas
        const userIdFilter = role === 'ADMIN' ? undefined : userId

        const requests = await privacyService.getExportRequests(tenantId, userIdFilter)

        return reply.send({
          success: true,
          data: requests,
        })
      } catch (error) {
        return reply.code(500).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/export-request/:id/process
   * Processa uma solicitação de exportação
   */
  fastify.post<{
    Params: { id: string }
    Body: ProcessExportRequest
  }>(
    '/export-request/:id/process',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: ProcessExportRequest }>,
      reply: FastifyReply
    ) => {
      try {
        const { id } = request.params
        const options = request.body

        const result = await privacyService.processExportRequest(id, options)

        return reply.send({
          success: true,
          data: result,
          message: 'Solicitação processada com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  // ================================
  // ANONYMIZATION ENDPOINTS
  // ================================

  /**
   * POST /api/privacy/anonymize
   * Anonimiza dados específicos
   */
  fastify.post<{
    Body: AnonymizeDataRequest
  }>(
    '/anonymize',
    {
      schema: {
        body: anonymizeDataSchema,
      },
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (request: FastifyRequest<{ Body: AnonymizeDataRequest }>, reply: FastifyReply) => {
      try {
        const { tenantId, userId } = request.user

        const result = await privacyService.anonymizeData(tenantId, request.body, userId)

        return reply.send({
          success: true,
          data: result,
          message: 'Dados anonimizados com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/anonymize/bulk
   * Anonimização em lote
   */
  fastify.post<{
    Body: BulkAnonymizationRequest
  }>(
    '/anonymize/bulk',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (request: FastifyRequest<{ Body: BulkAnonymizationRequest }>, reply: FastifyReply) => {
      try {
        const { userId } = request.user

        const results = await privacyService.bulkAnonymizeData(request.body, userId)

        return reply.send({
          success: true,
          data: results,
          message: `${results.length} operações de anonimização executadas com sucesso`,
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/anonymize/tenant
   * Anonimiza todos os dados do tenant
   */
  fastify.post<{
    Body: { preserveStats?: boolean; reason?: string }
  }>(
    '/anonymize/tenant',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (
      request: FastifyRequest<{ Body: { preserveStats?: boolean; reason?: string } }>,
      reply: FastifyReply
    ) => {
      try {
        const { tenantId, userId } = request.user
        const { preserveStats = true } = request.body

        const results = await privacyService.anonymizeTenantData(tenantId, preserveStats, userId)

        return reply.send({
          success: true,
          data: results,
          message: 'Todos os dados do tenant foram anonimizados com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  // ================================
  // COMPLIANCE ENDPOINTS
  // ================================

  /**
   * GET /api/privacy/compliance/report
   * Gera relatório de compliance
   */
  fastify.get(
    '/compliance/report',
    {
      preHandler: [fastify.authenticate, fastify.requireAdmin],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const { tenantId } = request.user

        const report = await privacyService.generateComplianceReport(tenantId)

        return reply.send({
          success: true,
          data: report,
        })
      } catch (error) {
        return reply.code(500).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  // ================================
  // PUBLIC ENDPOINTS (sem autenticação)
  // ================================

  /**
   * POST /api/privacy/public/consent
   * Registra consentimento público (pacientes)
   */
  fastify.post<{
    Body: CreateConsentRequest & { tenantId: string }
  }>(
    '/public/consent',
    {
      schema: {
        body: {
          ...createConsentSchema,
          properties: {
            ...createConsentSchema.properties,
            tenantId: { type: 'string' },
          },
          required: [...createConsentSchema.required, 'tenantId'],
        },
      },
    },
    async (
      request: FastifyRequest<{ Body: CreateConsentRequest & { tenantId: string } }>,
      reply: FastifyReply
    ) => {
      try {
        const { tenantId, ...consentData } = request.body
        const ipAddress = request.ip
        const userAgent = request.headers['user-agent']

        const consent = await privacyService.createConsent(
          tenantId,
          null, // usuário público
          consentData,
          ipAddress,
          userAgent
        )

        return reply.code(201).send({
          success: true,
          data: consent,
          message: 'Consentimento registrado com sucesso',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )

  /**
   * POST /api/privacy/public/export-request
   * Solicitação pública de exportação de dados
   */
  fastify.post<{
    Body: CreateExportRequestData & { tenantId: string }
  }>(
    '/public/export-request',
    {
      schema: {
        body: {
          ...createExportRequestSchema,
          properties: {
            ...createExportRequestSchema.properties,
            tenantId: { type: 'string' },
          },
          required: [...createExportRequestSchema.required, 'tenantId'],
        },
      },
    },
    async (
      request: FastifyRequest<{ Body: CreateExportRequestData & { tenantId: string } }>,
      reply: FastifyReply
    ) => {
      try {
        const { tenantId, ...exportData } = request.body

        const exportRequest = await privacyService.createExportRequest(
          tenantId,
          null, // usuário público
          exportData
        )

        return reply.code(201).send({
          success: true,
          data: exportRequest,
          message:
            'Solicitação de exportação criada com sucesso. Você receberá um email quando estiver pronta.',
        })
      } catch (error) {
        return reply.code(400).send({
          success: false,
          error: (error as Error).message,
        })
      }
    }
  )
}
