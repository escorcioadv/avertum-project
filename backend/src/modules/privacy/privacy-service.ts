/**
 * Serviço de Privacidade e LGPD
 * Implementa funcionalidades de compliance com a Lei Geral de Proteção de Dados
 */

import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { Consent, ExportRequest, PrismaClient, RetentionPolicy } from '../../generated/prisma'
import type {
  AnonymizationResult,
  AnonymizeDataRequest,
  BulkAnonymizationRequest,
  ComplianceReport,
  ConsentResponse,
  CreateConsentRequest,
  CreateExportRequestData,
  CreateRetentionPolicyRequest,
  ExportRequestResponse,
  ProcessExportRequest,
  RetentionPolicyResponse,
  RevokeConsentRequest,
} from './privacy-types'

export class PrivacyService {
  constructor(private prisma: PrismaClient) {}

  // ================================
  // CONSENT MANAGEMENT
  // ================================

  /**
   * Registra um novo consentimento
   */
  async createConsent(
    tenantId: string,
    userId: string | null,
    data: CreateConsentRequest,
    ipAddress?: string,
    userAgent?: string
  ): Promise<ConsentResponse> {
    const consent = await this.prisma.privacyConsent.create({
      data: {
        tenantId,
        userId,
        consentType: data.consentType,
        accepted: data.accepted,
        version: data.version || '1.0',
        dataSubjectName: data.dataSubjectName,
        dataSubjectEmail: data.dataSubjectEmail,
        ipAddress,
        userAgent,
      },
    })

    return this.formatConsentResponse(consent)
  }

  /**
   * Revoga um consentimento existente
   */
  async revokeConsent(
    tenantId: string,
    userId: string,
    data: RevokeConsentRequest
  ): Promise<ConsentResponse> {
    const consent = await this.prisma.privacyConsent.findFirst({
      where: {
        id: data.consentId,
        tenantId,
        userId,
        revokedAt: null,
      },
    })

    if (!consent) {
      throw new Error('Consentimento não encontrado ou já revogado')
    }

    const updatedConsent = await this.prisma.privacyConsent.update({
      where: { id: consent.id },
      data: { revokedAt: new Date() },
    })

    return this.formatConsentResponse(updatedConsent)
  }

  /**
   * Lista consentimentos de um usuário
   */
  async getUserConsents(tenantId: string, userId: string): Promise<ConsentResponse[]> {
    const consents = await this.prisma.privacyConsent.findMany({
      where: { tenantId, userId },
      orderBy: { createdAt: 'desc' },
    })

    return consents.map(this.formatConsentResponse)
  }

  // ================================
  // DATA RETENTION POLICIES
  // ================================

  /**
   * Cria uma política de retenção de dados
   */
  async createRetentionPolicy(
    tenantId: string | null,
    data: CreateRetentionPolicyRequest
  ): Promise<RetentionPolicyResponse> {
    const policy = await this.prisma.dataRetentionPolicy.create({
      data: {
        tenantId,
        dataType: data.dataType,
        retentionDays: data.retentionDays,
        actionAfterRetention: data.actionAfterRetention,
        gracePeriodDays: data.gracePeriodDays || 30,
        notifyBeforeDays: data.notifyBeforeDays || [30, 15, 7],
      },
    })

    return this.formatRetentionPolicyResponse(policy)
  }

  /**
   * Lista políticas de retenção
   */
  async getRetentionPolicies(tenantId: string | null): Promise<RetentionPolicyResponse[]> {
    const policies = await this.prisma.dataRetentionPolicy.findMany({
      where: { tenantId, isActive: true },
      orderBy: { createdAt: 'desc' },
    })

    return policies.map(this.formatRetentionPolicyResponse)
  }

  /**
   * Executa políticas de retenção
   */
  async executeRetentionPolicies(tenantId?: string): Promise<void> {
    const policies = await this.prisma.dataRetentionPolicy.findMany({
      where: {
        tenantId: tenantId || null,
        isActive: true,
      },
    })

    for (const policy of policies) {
      await this.executeRetentionPolicy(policy.id)
    }
  }

  private async executeRetentionPolicy(policyId: string): Promise<void> {
    const policy = await this.prisma.dataRetentionPolicy.findUnique({
      where: { id: policyId },
    })

    if (!policy) return

    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - policy.retentionDays)

    // Implementar lógica específica para cada tipo de dado
    switch (policy.dataType) {
      case 'COMPLAINT_DATA':
        await this.retainComplaintData(policy.tenantId, cutoffDate, policy)
        break
      case 'PERSONAL_DATA':
        await this.retainPersonalData(policy.tenantId, cutoffDate, policy)
        break
      // Adicionar outros tipos conforme necessário
    }
  }

  // ================================
  // DATA EXPORT REQUESTS
  // ================================

  /**
   * Cria uma solicitação de exportação de dados
   */
  async createExportRequest(
    tenantId: string,
    userId: string | null,
    data: CreateExportRequestData
  ): Promise<ExportRequestResponse> {
    const request = await this.prisma.dataExportRequest.create({
      data: {
        tenantId,
        userId,
        requesterName: data.requesterName,
        requesterEmail: data.requesterEmail,
        requesterType: data.requesterType,
        requestType: data.requestType,
        dataCategories: data.dataCategories,
        dateRange: data.dateRange,
        reason: data.reason,
        status: 'PENDING',
      },
    })

    // Agendar processamento em background
    // this.scheduleExportProcessing(request.id);

    return this.formatExportRequestResponse(request)
  }

  /**
   * Processa uma solicitação de exportação
   */
  async processExportRequest(
    requestId: string,
    options: ProcessExportRequest
  ): Promise<ExportRequestResponse> {
    const request = await this.prisma.dataExportRequest.findUnique({
      where: { id: requestId },
    })

    if (!request || request.status !== 'PENDING') {
      throw new Error('Solicitação não encontrada ou já processada')
    }

    await this.prisma.dataExportRequest.update({
      where: { id: requestId },
      data: { status: 'PROCESSING' },
    })

    try {
      const exportData = await this.generateExportData(request, options)
      const fileInfo = await this.createExportFile(exportData, options.format || 'json')

      const updatedRequest = await this.prisma.dataExportRequest.update({
        where: { id: requestId },
        data: {
          status: 'COMPLETED',
          fileUrl: fileInfo.url,
          fileSize: fileInfo.size,
          sha256Hash: fileInfo.hash,
          processedAt: new Date(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
        },
      })

      return this.formatExportRequestResponse(updatedRequest)
    } catch (error) {
      await this.prisma.dataExportRequest.update({
        where: { id: requestId },
        data: { status: 'FAILED' },
      })
      throw error
    }
  }

  /**
   * Lista solicitações de exportação
   */
  async getExportRequests(tenantId: string, userId?: string): Promise<ExportRequestResponse[]> {
    const requests = await this.prisma.dataExportRequest.findMany({
      where: {
        tenantId,
        ...(userId && { userId }),
      },
      orderBy: { createdAt: 'desc' },
    })

    return requests.map(this.formatExportRequestResponse)
  }

  // ================================
  // DATA ANONYMIZATION
  // ================================

  /**
   * Anonimiza dados específicos
   */
  async anonymizeData(
    tenantId: string,
    request: AnonymizeDataRequest,
    executedBy?: string
  ): Promise<AnonymizationResult> {
    const result = await this.performAnonymization(tenantId, request)

    // Registrar log de anonimização
    await this.prisma.anonymizationLog.create({
      data: {
        tenantId,
        tableName: request.tableName,
        recordsAffected: result.recordsAffected,
        operation: request.operation,
        reason: request.reason,
        fieldsAnonymized: request.fieldsToAnonymize,
        preserveStats: request.preserveStats || true,
        executedBy,
      },
    })

    return result
  }

  /**
   * Anonimização em lote
   */
  async bulkAnonymizeData(
    request: BulkAnonymizationRequest,
    executedBy?: string
  ): Promise<AnonymizationResult[]> {
    const results: AnonymizationResult[] = []

    for (const operation of request.operations) {
      const result = await this.anonymizeData(request.tenantId, operation, executedBy)
      results.push(result)
    }

    return results
  }

  /**
   * Anonimiza todos os dados de um tenant
   */
  async anonymizeTenantData(
    tenantId: string,
    preserveStats: boolean = true,
    executedBy?: string
  ): Promise<AnonymizationResult[]> {
    const operations: AnonymizeDataRequest[] = [
      {
        tableName: 'complaints',
        operation: 'PARTIAL_ANONYMIZATION',
        fieldsToAnonymize: ['patientName', 'patientEmail', 'patientPhone', 'description'],
        preserveStats,
        reason: 'Tenant data anonymization',
      },
      {
        tableName: 'nps_responses',
        operation: 'PARTIAL_ANONYMIZATION',
        fieldsToAnonymize: ['patientName', 'patientEmail', 'comment'],
        preserveStats,
        reason: 'Tenant data anonymization',
      },
      {
        tableName: 'users',
        operation: 'PARTIAL_ANONYMIZATION',
        fieldsToAnonymize: ['email', 'name', 'phone'],
        preserveStats,
        reason: 'Tenant data anonymization',
      },
    ]

    return this.bulkAnonymizeData(
      {
        tenantId,
        operations,
        reason: 'Complete tenant anonymization',
      },
      executedBy
    )
  }

  // ================================
  // COMPLIANCE REPORTS
  // ================================

  /**
   * Gera relatório de compliance
   */
  async generateComplianceReport(tenantId: string): Promise<ComplianceReport> {
    const [
      consentsData,
      exportRequestsData,
      retentionPoliciesData,
      anonymizationData,
      usersCount,
      complaintsCount,
    ] = await Promise.all([
      this.getConsentsStats(tenantId),
      this.getExportRequestsStats(tenantId),
      this.getRetentionPoliciesStats(tenantId),
      this.getAnonymizationStats(tenantId),
      this.prisma.user.count({ where: { tenantId } }),
      this.prisma.complaint.count({ where: { tenantId } }),
    ])

    return {
      tenantId,
      reportDate: new Date(),
      totalConsents: consentsData.total,
      activeConsents: consentsData.active,
      revokedConsents: consentsData.revoked,
      exportRequests: exportRequestsData,
      retentionPolicies: retentionPoliciesData,
      anonymizationLogs: anonymizationData,
      dataSubjects: {
        totalUsers: usersCount,
        totalPatients: complaintsCount, // Aproximação baseada em reclamações
      },
    }
  }

  // ================================
  // HELPER METHODS
  // ================================

  private formatConsentResponse(consent: Consent): ConsentResponse {
    return {
      id: consent.id,
      consentType: consent.consentType,
      accepted: consent.accepted,
      version: consent.version,
      createdAt: consent.createdAt,
      revokedAt: consent.revokedAt,
      dataSubjectName: consent.dataSubjectName,
      dataSubjectEmail: consent.dataSubjectEmail,
    }
  }

  private formatRetentionPolicyResponse(policy: RetentionPolicy): RetentionPolicyResponse {
    return {
      id: policy.id,
      dataType: policy.dataType,
      retentionDays: policy.retentionDays,
      actionAfterRetention: policy.actionAfterRetention,
      gracePeriodDays: policy.gracePeriodDays,
      notifyBeforeDays: policy.notifyBeforeDays,
      isActive: policy.isActive,
      createdAt: policy.createdAt,
      updatedAt: policy.updatedAt,
    }
  }

  private formatExportRequestResponse(request: ExportRequest): ExportRequestResponse {
    return {
      id: request.id,
      requesterName: request.requesterName,
      requesterEmail: request.requesterEmail,
      requesterType: request.requesterType,
      requestType: request.requestType,
      dataCategories: request.dataCategories,
      status: request.status,
      reason: request.reason,
      fileUrl: request.fileUrl,
      fileSize: request.fileSize ? Number(request.fileSize) : undefined,
      sha256Hash: request.sha256Hash,
      createdAt: request.createdAt,
      processedAt: request.processedAt,
      expiresAt: request.expiresAt,
    }
  }

  private async performAnonymization(
    tenantId: string,
    request: AnonymizeDataRequest
  ): Promise<AnonymizationResult> {
    // Implementação básica - seria expandida para cada tabela específica
    let recordsAffected = 0

    switch (request.tableName) {
      case 'complaints':
        recordsAffected = await this.anonymizeComplaints(tenantId, request)
        break
      case 'users':
        recordsAffected = await this.anonymizeUsers(tenantId, request)
        break
      case 'nps_responses':
        recordsAffected = await this.anonymizeNPSResponses(tenantId, request)
        break
      default:
        throw new Error(`Anonimização não implementada para tabela: ${request.tableName}`)
    }

    return {
      tableName: request.tableName,
      recordsAffected,
      operation: request.operation,
      fieldsAnonymized: request.fieldsToAnonymize,
      preserveStats: request.preserveStats || true,
      executedAt: new Date(),
      logId: '', // Será preenchido após criação do log
    }
  }

  private async anonymizeComplaints(
    tenantId: string,
    request: AnonymizeDataRequest
  ): Promise<number> {
    const anonymizedData: Record<string, string | null> = {}

    if (request.fieldsToAnonymize.includes('patientName')) {
      anonymizedData.patientName = 'Paciente Anônimo'
    }
    if (request.fieldsToAnonymize.includes('patientEmail')) {
      anonymizedData.patientEmail = null
    }
    if (request.fieldsToAnonymize.includes('patientPhone')) {
      anonymizedData.patientPhone = null
    }
    if (request.fieldsToAnonymize.includes('description')) {
      anonymizedData.description = '[Conteúdo anonimizado]'
    }

    const result = await this.prisma.complaint.updateMany({
      where: {
        tenantId,
        ...request.whereConditions,
      },
      data: anonymizedData,
    })

    return result.count
  }

  private async anonymizeUsers(tenantId: string, request: AnonymizeDataRequest): Promise<number> {
    const anonymizedData: Record<string, string | null> = {}

    if (request.fieldsToAnonymize.includes('name')) {
      anonymizedData.name = 'Usuário Anônimo'
    }
    if (request.fieldsToAnonymize.includes('email')) {
      anonymizedData.email = `anonimo${Date.now()}@anonimo.com`
    }
    if (request.fieldsToAnonymize.includes('phone')) {
      anonymizedData.phone = null
    }

    const result = await this.prisma.user.updateMany({
      where: {
        tenantId,
        ...request.whereConditions,
      },
      data: anonymizedData,
    })

    return result.count
  }

  private async anonymizeNPSResponses(
    tenantId: string,
    request: AnonymizeDataRequest
  ): Promise<number> {
    const anonymizedData: Record<string, string | null> = {}

    if (request.fieldsToAnonymize.includes('patientName')) {
      anonymizedData.patientName = null
    }
    if (request.fieldsToAnonymize.includes('patientEmail')) {
      anonymizedData.patientEmail = null
    }
    if (request.fieldsToAnonymize.includes('comment')) {
      anonymizedData.comment = '[Comentário anonimizado]'
    }

    const result = await this.prisma.nPSResponse.updateMany({
      where: {
        tenantId,
        ...request.whereConditions,
      },
      data: anonymizedData,
    })

    return result.count
  }

  private async generateExportData(request: ExportRequestResponse, options: ProcessExportRequest) {
    const data: unknown = {}

    // Implementar coleta de dados baseada nas categorias solicitadas
    for (const category of options.includeCategories) {
      switch (category) {
        case 'personal_data':
          data.personalData = await this.collectPersonalData(request.tenantId, request.userId)
          break
        case 'complaints':
          data.complaints = await this.collectComplaintData(request.tenantId, request.userId)
          break
        case 'nps_responses':
          data.npsResponses = await this.collectNPSData(request.tenantId, request.userId)
          break
      }
    }

    return data
  }

  private async createExportFile(data: unknown, format: string) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `export-${timestamp}.${format}`
    const filepath = path.join('/tmp', filename)

    let content: string
    switch (format) {
      case 'json':
        content = JSON.stringify(data, null, 2)
        break
      case 'csv':
        content = this.convertToCSV(data)
        break
      default:
        throw new Error(`Formato não suportado: ${format}`)
    }

    await fs.writeFile(filepath, content)
    const stats = await fs.stat(filepath)
    const hash = crypto.createHash('sha256').update(content).digest('hex')

    return {
      url: filepath, // Em produção, seria URL de cloud storage
      size: stats.size,
      hash,
    }
  }

  private convertToCSV(data: unknown): string {
    // Implementação básica de conversão JSON para CSV
    return JSON.stringify(data) // Placeholder
  }

  private async collectPersonalData(tenantId: string, userId?: string) {
    if (userId) {
      return this.prisma.user.findFirst({
        where: { tenantId, id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          createdAt: true,
          lastLoginAt: true,
        },
      })
    }
    return null
  }

  private async collectComplaintData(tenantId: string, userId?: string) {
    return this.prisma.complaint.findMany({
      where: {
        tenantId,
        ...(userId && { assigneeId: userId }),
      },
      select: {
        id: true,
        protocol: true,
        patientName: true,
        patientEmail: true,
        type: true,
        description: true,
        status: true,
        createdAt: true,
      },
    })
  }

  private async collectNPSData(tenantId: string, _userId?: string) {
    return this.prisma.nPSResponse.findMany({
      where: { tenantId },
      select: {
        id: true,
        score: true,
        comment: true,
        createdAt: true,
      },
    })
  }

  // Métodos auxiliares para estatísticas
  private async getConsentsStats(tenantId: string) {
    const total = await this.prisma.privacyConsent.count({ where: { tenantId } })
    const active = await this.prisma.privacyConsent.count({
      where: { tenantId, revokedAt: null },
    })
    const revoked = total - active

    return { total, active, revoked }
  }

  private async getExportRequestsStats(tenantId: string) {
    const total = await this.prisma.dataExportRequest.count({ where: { tenantId } })
    const pending = await this.prisma.dataExportRequest.count({
      where: { tenantId, status: 'PENDING' },
    })
    const completed = await this.prisma.dataExportRequest.count({
      where: { tenantId, status: 'COMPLETED' },
    })
    const failed = await this.prisma.dataExportRequest.count({
      where: { tenantId, status: 'FAILED' },
    })

    return { total, pending, completed, failed }
  }

  private async getRetentionPoliciesStats(tenantId: string) {
    const total = await this.prisma.dataRetentionPolicy.count({
      where: { tenantId },
    })
    const active = await this.prisma.dataRetentionPolicy.count({
      where: { tenantId, isActive: true },
    })
    const inactive = total - active

    return { total, active, inactive }
  }

  private async getAnonymizationStats(tenantId: string) {
    const total = await this.prisma.anonymizationLog.count({ where: { tenantId } })
    const lastMonth = await this.prisma.anonymizationLog.count({
      where: {
        tenantId,
        executedAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
      },
    })

    return { total, lastMonth }
  }

  // Métodos para retenção específica (a serem implementados)
  private async retainComplaintData(
    _tenantId: string | null,
    _cutoffDate: Date,
    _policy: RetentionPolicyResponse
  ) {
    // Implementar lógica específica para reclamações
  }

  private async retainPersonalData(
    _tenantId: string | null,
    _cutoffDate: Date,
    _policy: RetentionPolicyResponse
  ) {
    // Implementar lógica específica para dados pessoais
  }
}
