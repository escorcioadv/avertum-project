/**
 * Serviço de API para Privacidade e LGPD - Frontend
 */

import { apiClient } from '../../../services/api'
import type {
  AnonymizationRequest,
  AnonymizationResult,
  BulkAnonymizationRequest,
  ComplianceReport,
  Consent,
  ConsentRequest,
  ExportRequest,
  ExportRequestResponse,
  PrivacyApiResponse,
  RetentionPolicy,
  RetentionPolicyRequest,
  RevokeConsentData,
} from '../types'

const BASE_PATH = '/privacy'

// ================================
// CONSENT ENDPOINTS
// ================================

/**
 * Registra um novo consentimento
 */
export async function createConsent(data: ConsentRequest): Promise<Consent> {
  const response = await apiClient.post<PrivacyApiResponse<Consent>>(`${BASE_PATH}/consent`, data)

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao registrar consentimento')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Revoga um consentimento
 */
export async function revokeConsent(data: RevokeConsentData): Promise<Consent> {
  const response = await apiClient.post<PrivacyApiResponse<Consent>>(
    `${BASE_PATH}/consent/revoke`,
    data
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao revogar consentimento')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Lista consentimentos do usuário
 */
export async function getUserConsents(): Promise<Consent[]> {
  const response = await apiClient.get<PrivacyApiResponse<Consent[]>>(`${BASE_PATH}/consents`)

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao carregar consentimentos')
  }

  return response.data.data || []
}

/**
 * Registra consentimento público (sem autenticação)
 */
export async function createPublicConsent(
  tenantId: string,
  data: ConsentRequest
): Promise<Consent> {
  const response = await apiClient.post<PrivacyApiResponse<Consent>>(
    `${BASE_PATH}/public/consent`,
    { ...data, tenantId }
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao registrar consentimento')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

// ================================
// DATA RETENTION ENDPOINTS
// ================================

/**
 * Cria uma política de retenção
 */
export async function createRetentionPolicy(
  data: RetentionPolicyRequest
): Promise<RetentionPolicy> {
  const response = await apiClient.post<PrivacyApiResponse<RetentionPolicy>>(
    `${BASE_PATH}/retention-policies`,
    data
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao criar política de retenção')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Lista políticas de retenção
 */
export async function getRetentionPolicies(): Promise<RetentionPolicy[]> {
  const response = await apiClient.get<PrivacyApiResponse<RetentionPolicy[]>>(
    `${BASE_PATH}/retention-policies`
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao carregar políticas de retenção')
  }

  return response.data.data || []
}

/**
 * Executa políticas de retenção
 */
export async function executeRetentionPolicies(): Promise<void> {
  const response = await apiClient.post<PrivacyApiResponse>(
    `${BASE_PATH}/retention-policies/execute`
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao executar políticas de retenção')
  }
}

// ================================
// DATA EXPORT ENDPOINTS
// ================================

/**
 * Cria solicitação de exportação de dados
 */
export async function createExportRequest(data: ExportRequest): Promise<ExportRequestResponse> {
  const response = await apiClient.post<PrivacyApiResponse<ExportRequestResponse>>(
    `${BASE_PATH}/export-request`,
    data
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao criar solicitação de exportação')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Lista solicitações de exportação
 */
export async function getExportRequests(): Promise<ExportRequestResponse[]> {
  const response = await apiClient.get<PrivacyApiResponse<ExportRequestResponse[]>>(
    `${BASE_PATH}/export-requests`
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao carregar solicitações de exportação')
  }

  return response.data.data || []
}

/**
 * Processa uma solicitação de exportação
 */
export async function processExportRequest(
  requestId: string,
  options: {
    includeCategories: string[]
    excludeCategories?: string[]
    format?: 'json' | 'csv' | 'pdf'
  }
): Promise<ExportRequestResponse> {
  const response = await apiClient.post<PrivacyApiResponse<ExportRequestResponse>>(
    `${BASE_PATH}/export-request/${requestId}/process`,
    options
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao processar solicitação de exportação')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Cria solicitação pública de exportação
 */
export async function createPublicExportRequest(
  tenantId: string,
  data: ExportRequest
): Promise<ExportRequestResponse> {
  const response = await apiClient.post<PrivacyApiResponse<ExportRequestResponse>>(
    `${BASE_PATH}/public/export-request`,
    { ...data, tenantId }
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao criar solicitação de exportação')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

// ================================
// ANONYMIZATION ENDPOINTS
// ================================

/**
 * Anonimiza dados específicos
 */
export async function anonymizeData(data: AnonymizationRequest): Promise<AnonymizationResult> {
  const response = await apiClient.post<PrivacyApiResponse<AnonymizationResult>>(
    `${BASE_PATH}/anonymize`,
    data
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao anonimizar dados')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

/**
 * Anonimização em lote
 */
export async function bulkAnonymizeData(
  data: BulkAnonymizationRequest
): Promise<AnonymizationResult[]> {
  const response = await apiClient.post<PrivacyApiResponse<AnonymizationResult[]>>(
    `${BASE_PATH}/anonymize/bulk`,
    data
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro na anonimização em lote')
  }

  return response.data.data || []
}

/**
 * Anonimiza todos os dados do tenant
 */
export async function anonymizeTenantData(
  options: { preserveStats?: boolean; reason?: string } = {}
): Promise<AnonymizationResult[]> {
  const response = await apiClient.post<PrivacyApiResponse<AnonymizationResult[]>>(
    `${BASE_PATH}/anonymize/tenant`,
    options
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao anonimizar dados do tenant')
  }

  return response.data.data || []
}

// ================================
// COMPLIANCE ENDPOINTS
// ================================

/**
 * Gera relatório de compliance
 */
export async function getComplianceReport(): Promise<ComplianceReport> {
  const response = await apiClient.get<PrivacyApiResponse<ComplianceReport>>(
    `${BASE_PATH}/compliance/report`
  )

  if (!response.data.success) {
    throw new Error(response.data.error || 'Erro ao gerar relatório de compliance')
  }

  if (!response.data.data) {
    throw new Error('Dados não encontrados na resposta')
  }
  return response.data.data
}

// ================================
// UTILITY METHODS
// ================================

/**
 * Download de arquivo de exportação
 */
export async function downloadExportFile(fileUrl: string, filename: string): Promise<void> {
  try {
    const response = await fetch(fileUrl)

    if (!response.ok) {
      throw new Error('Erro ao baixar arquivo')
    }

    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()

    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  } catch (error) {
    throw new Error(`Erro ao baixar arquivo: ${(error as Error).message}`)
  }
}

/**
 * Verifica status de uma solicitação de exportação
 */
export async function checkExportStatus(requestId: string): Promise<ExportRequestResponse> {
  const requests = await getExportRequests()
  const request = requests.find((r) => r.request.id === requestId)

  if (!request) {
    throw new Error('Solicitação não encontrada')
  }

  return request
}

/**
 * Calcula score de compliance baseado no relatório
 */
export function calculateComplianceScore(report: ComplianceReport): number {
  let score = 100

  // Penaliza por exportações pendentes há muito tempo
  if (report.exportRequests.pending > 5) {
    score -= 10
  }

  // Penaliza por falta de consentimentos ativos
  const consentRatio = report.activeConsents / (report.totalConsents || 1)
  if (consentRatio < 0.8) {
    score -= 15
  }

  // Penaliza por políticas inativas
  const policyRatio = report.retentionPolicies.active / (report.retentionPolicies.total || 1)
  if (policyRatio < 0.9) {
    score -= 10
  }

  // Bonus por anonimizações recentes
  if (report.anonymizationLogs.lastMonth > 0) {
    score += 5
  }

  return Math.max(0, Math.min(100, score))
}

/**
 * Formata tamanho de arquivo
 */
export function formatFileSize(bytes?: number): string {
  if (!bytes) return 'N/A'

  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(1024))

  return `${Math.round((bytes / 1024 ** i) * 100) / 100} ${sizes[i]}`
}

/**
 * Formata data relativa
 */
export function formatRelativeDate(date: Date | string): string {
  const now = new Date()
  const targetDate = new Date(date)
  const diffInHours = (now.getTime() - targetDate.getTime()) / (1000 * 60 * 60)

  if (diffInHours < 1) {
    return 'Há poucos minutos'
  } else if (diffInHours < 24) {
    return `Há ${Math.floor(diffInHours)} horas`
  } else if (diffInHours < 24 * 7) {
    return `Há ${Math.floor(diffInHours / 24)} dias`
  } else {
    return targetDate.toLocaleDateString('pt-BR')
  }
}

/**
 * Valida email
 */
export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * Valida CPF
 */
export function validateCPF(cpf: string): boolean {
  const cleanCPF = cpf.replace(/\D/g, '')

  if (cleanCPF.length !== 11) return false
  if (/^(\d)\1{10}$/.test(cleanCPF)) return false

  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleanCPF.charAt(i), 10) * (10 - i)
  }

  let remainder = 11 - (sum % 11)
  if (remainder === 10 || remainder === 11) remainder = 0
  if (remainder !== parseInt(cleanCPF.charAt(9), 10)) return false

  sum = 0
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cleanCPF.charAt(i), 10) * (11 - i)
  }

  remainder = 11 - (sum % 11)
  if (remainder === 10 || remainder === 11) remainder = 0
  if (remainder !== parseInt(cleanCPF.charAt(10), 10)) return false

  return true
}

/**
 * Gera resumo de atividades recentes de privacidade
 */
export async function getPrivacyActivitySummary(): Promise<{
  consents: number
  exports: number
  anonymizations: number
  lastWeek: boolean
}> {
  try {
    const [consents, exports, report] = await Promise.all([
      getUserConsents(),
      getExportRequests(),
      getComplianceReport(),
    ])

    const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

    const recentConsents = consents.filter((c) => c.grantedAt && new Date(c.grantedAt) > lastWeek).length

    const recentExports = exports.filter((e) => new Date(e.request.requestedAt) > lastWeek).length

    return {
      consents: recentConsents,
      exports: recentExports,
      anonymizations: report.anonymizationLogs.lastMonth,
      lastWeek: true,
    }
  } catch (error) {
    console.error('Erro ao carregar resumo de atividades:', error)
    return {
      consents: 0,
      exports: 0,
      anonymizations: 0,
      lastWeek: false,
    }
  }
}

// Export all functions as a namespace for compatibility
export const PrivacyApiService = {
  createConsent,
  revokeConsent,
  getUserConsents,
  createPublicConsent,
  createRetentionPolicy,
  getRetentionPolicies,
  executeRetentionPolicies,
  createExportRequest,
  getExportRequests,
  processExportRequest,
  createPublicExportRequest,
  anonymizeData,
  bulkAnonymizeData,
  anonymizeTenantData,
  getComplianceReport,
  downloadExportFile,
  checkExportStatus,
  calculateComplianceScore,
  formatFileSize,
  formatRelativeDate,
  validateCPF,
  getPrivacyActivitySummary,
}
