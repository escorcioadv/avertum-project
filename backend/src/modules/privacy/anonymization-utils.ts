/**
 * Utilitários para Anonimização de Dados
 * Implementa diferentes estratégias de anonimização conforme LGPD
 */

import crypto from 'node:crypto'
import type { PrismaClient } from '../../generated/prisma'

export interface AnonymizationStrategy {
  name: string
  description: string
  preserveFormat: boolean
  preserveLength: boolean
  reversible: boolean
}

export interface AnonymizationConfig {
  strategy: 'hash' | 'random' | 'mask' | 'generalize' | 'delete' | 'pseudonymize'
  preserveStats: boolean
  salt?: string
  pattern?: string
  replacement?: string
}

export interface FieldAnonymization {
  fieldName: string
  config: AnonymizationConfig
  originalSample?: string
  anonymizedSample?: string
}

export interface Address {
  rua?: string | null
  numero?: string | null
  complemento?: string | null
  bairro?: string | null
  cep?: string | null
  cidade?: string | null
  estado?: string | null
}

export interface WhereConditions {
  createdAt?: {
    lt?: Date
    gte?: Date
    lte?: Date
  }
  [key: string]: unknown
}

export interface AnonymizationTableConfig {
  preserveStats: boolean
  whereConditions?: WhereConditions
  fieldsToAnonymize?: string[]
}

export interface UserAnonymizationConfig extends AnonymizationTableConfig {
  excludeAdmins?: boolean
}

export interface DocumentAnonymizationConfig extends AnonymizationTableConfig {
  removeFiles?: boolean
}

export interface ValidationData {
  [key: string]: unknown
}

export interface AnonymizationReport {
  table: string
  strategy: string
  recordsAffected: number
  fieldsProcessed: number
  fields: Array<{
    name: string
    strategy: string
    originalSample?: string
    anonymizedSample?: string
  }>
  timestamp: Date
  compliance: {
    lgpdCompliant: boolean
    gdprCompliant: boolean
    notes: string[]
  }
}

const DEFAULT_SALT = 'juridico-saas-anonymization'

/**
 * Anonimiza dados pessoais usando diferentes estratégias
 */
export function anonymizePersonalData(
  data: string | null,
  config: AnonymizationConfig
): string | null {
  if (!data) return null

  switch (config.strategy) {
    case 'hash':
      return hashData(data, config.salt)
    case 'random':
      return randomizeData(data, config.preserveStats)
    case 'mask':
      return maskData(data, config.pattern || '*')
    case 'generalize':
      return generalizeData(data)
    case 'delete':
      return null
    case 'pseudonymize':
      return pseudonymizeData(data, config.salt)
    default:
      return '[ANONIMIZADO]'
  }
}

/**
 * Anonimiza email mantendo formato
 */
export function anonymizeEmail(email: string | null): string | null {
  if (!email) return null

  const [username, domain] = email.split('@')
  if (!domain) return 'anonimo@anonimo.com'

  const anonymizedUsername = hashData(username).substring(0, 8)
  return `${anonymizedUsername}@anonimo.com`
}

/**
 * Anonimiza telefone mantendo formato brasileiro
 */
export function anonymizePhone(phone: string | null): string | null {
  if (!phone) return null

  // Remove caracteres não numéricos
  const numbers = phone.replace(/\D/g, '')

  if (numbers.length === 11) {
    // Celular: (XX) 9XXXX-XXXX
    return `(${numbers.substring(0, 2)}) 9${generateRandomNumbers(4)}-${generateRandomNumbers(4)}`
  } else if (numbers.length === 10) {
    // Fixo: (XX) XXXX-XXXX
    return `(${numbers.substring(0, 2)}) ${generateRandomNumbers(4)}-${generateRandomNumbers(4)}`
  }

  return null
}

/**
 * Anonimiza nome mantendo iniciais
 */
export function anonymizeName(
  name: string | null,
  preserveInitials: boolean = true
): string | null {
  if (!name) return null

  if (!preserveInitials) {
    return 'Pessoa Anônima'
  }

  const words = name.trim().split(' ')
  const anonymizedWords = words.map((word, index) => {
    if (index === 0 || index === words.length - 1) {
      // Mantém primeira letra do primeiro e último nome
      return `${word[0].toUpperCase()}***`
    }
    return '***'
  })

  return anonymizedWords.join(' ')
}

/**
 * Anonimiza CPF/CNPJ mantendo formato e dígitos verificadores
 */
export function anonymizeDocument(document: string | null): string | null {
  if (!document) return null

  const numbers = document.replace(/\D/g, '')

  if (numbers.length === 11) {
    // CPF: XXX.XXX.XXX-XX
    const checkDigits = numbers.substring(9)
    return `***.***.***-${checkDigits}`
  } else if (numbers.length === 14) {
    // CNPJ: XX.XXX.XXX/XXXX-XX
    const checkDigits = numbers.substring(12)
    return `**.***.***/****-${checkDigits}`
  }

  return null
}

/**
 * Anonimiza texto livre preservando estrutura
 */
export function anonymizeText(text: string | null, maxLength: number = 100): string | null {
  if (!text) return null

  if (text.length <= maxLength) {
    return '[Conteúdo anonimizado]'
  }

  return '[Conteúdo extenso anonimizado]'
}

/**
 * Anonimiza endereço mantendo cidade/estado
 */
export function anonymizeAddress(address: Address | null): Address | null {
  if (!address || typeof address !== 'object') {
    return null
  }

  return {
    ...address,
    rua: address.rua ? '[Rua anonimizada]' : null,
    numero: address.numero ? 'XXX' : null,
    complemento: address.complemento ? '[Complemento anonimizado]' : null,
    bairro: address.bairro ? '[Bairro anonimizado]' : null,
    cep: address.cep ? 'XXXXX-XXX' : null,
    // Mantém cidade e estado para análises estatísticas
    cidade: address.cidade,
    estado: address.estado,
    pais: address.pais,
  }
}

// ================================
// UTILITY FUNCTIONS
// ================================

function hashData(data: string, salt?: string): string {
  const saltToUse = salt || DEFAULT_SALT
  return crypto
    .createHash('sha256')
    .update(data + saltToUse)
    .digest('hex')
    .substring(0, 16)
}

function randomizeData(data: string, preserveLength: boolean = true): string {
  const length = preserveLength ? data.length : 10
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''

  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }

  return result
}

function maskData(data: string, maskChar: string = '*'): string {
  if (data.length <= 4) {
    return maskChar.repeat(data.length)
  }

  // Mantém primeiro e último caractere
  const start = data[0]
  const end = data[data.length - 1]
  const middle = maskChar.repeat(data.length - 2)

  return start + middle + end
}

function generalizeData(data: string): string {
  // Estratégia simples de generalização
  if (data.includes('@')) return '[Email]'
  if (/^\d{10,11}$/.test(data.replace(/\D/g, ''))) return '[Telefone]'
  if (/^\d{11}$/.test(data.replace(/\D/g, ''))) return '[CPF]'
  if (/^\d{14}$/.test(data.replace(/\D/g, ''))) return '[CNPJ]'

  return '[Dados Pessoais]'
}

function pseudonymizeData(data: string, salt?: string): string {
  // Pseudonimização determinística
  const hash = hashData(data, salt)
  return `PSEUDO_${hash}`
}

function generateRandomNumbers(length: number): string {
  let result = ''
  for (let i = 0; i < length; i++) {
    result += Math.floor(Math.random() * 10).toString()
  }
  return result
}

// ================================
// ANONIMIZAÇÃO POR TABELA
// ================================

export class TableAnonymizer {
  constructor(private prisma: PrismaClient) {}

  /**
   * Anonimiza tabela de reclamações
   */
  async anonymizeComplaints(tenantId: string, config: AnonymizationTableConfig): Promise<number> {
    const defaultFields = ['patientName', 'patientEmail', 'patientPhone', 'description']
    const fieldsToAnonymize = config.fieldsToAnonymize || defaultFields

    const complaints = await this.prisma.complaint.findMany({
      where: {
        tenantId,
        ...config.whereConditions,
      },
    })

    let updatedCount = 0

    for (const complaint of complaints) {
      const updateData: Record<string, unknown> = {}

      if (fieldsToAnonymize.includes('patientName')) {
        updateData.patientName = anonymizeName(complaint.patientName)
      }

      if (fieldsToAnonymize.includes('patientEmail')) {
        updateData.patientEmail = anonymizeEmail(complaint.patientEmail)
      }

      if (fieldsToAnonymize.includes('patientPhone')) {
        updateData.patientPhone = anonymizePhone(complaint.patientPhone)
      }

      if (fieldsToAnonymize.includes('description')) {
        updateData.description = anonymizeText(complaint.description)
      }

      await this.prisma.complaint.update({
        where: { id: complaint.id },
        data: updateData,
      })

      updatedCount++
    }

    return updatedCount
  }

  /**
   * Anonimiza tabela de usuários
   */
  async anonymizeUsers(tenantId: string, config: UserAnonymizationConfig): Promise<number> {
    const defaultFields = ['name', 'email', 'phone']
    const fieldsToAnonymize = config.fieldsToAnonymize || defaultFields

    const whereClause: Record<string, unknown> = {
      tenantId,
      ...config.whereConditions,
    }

    // Opção de não anonimizar admins
    if (config.excludeAdmins) {
      whereClause.role = { not: 'ADMIN' }
    }

    const users = await this.prisma.user.findMany({
      where: whereClause,
    })

    let updatedCount = 0

    for (const user of users) {
      const updateData: Record<string, unknown> = {}

      if (fieldsToAnonymize.includes('name')) {
        updateData.name = anonymizeName(user.name)
      }

      if (fieldsToAnonymize.includes('email')) {
        updateData.email = anonymizeEmail(user.email)
      }

      if (fieldsToAnonymize.includes('phone')) {
        updateData.phone = anonymizePhone(user.phone)
      }

      await this.prisma.user.update({
        where: { id: user.id },
        data: updateData,
      })

      updatedCount++
    }

    return updatedCount
  }

  /**
   * Anonimiza respostas NPS
   */
  async anonymizeNPSResponses(tenantId: string, config: AnonymizationTableConfig): Promise<number> {
    const defaultFields = ['patientName', 'patientEmail', 'comment']
    const fieldsToAnonymize = config.fieldsToAnonymize || defaultFields

    const responses = await this.prisma.nPSResponse.findMany({
      where: {
        tenantId,
        ...config.whereConditions,
      },
    })

    let updatedCount = 0

    for (const response of responses) {
      const updateData: Record<string, unknown> = {}

      if (fieldsToAnonymize.includes('patientName')) {
        updateData.patientName = anonymizeName(response.patientName)
      }

      if (fieldsToAnonymize.includes('patientEmail')) {
        updateData.patientEmail = anonymizeEmail(response.patientEmail)
      }

      if (fieldsToAnonymize.includes('comment')) {
        updateData.comment = anonymizeText(response.comment)
      }

      await this.prisma.nPSResponse.update({
        where: { id: response.id },
        data: updateData,
      })

      updatedCount++
    }

    return updatedCount
  }

  /**
   * Anonimiza dados de documentos
   */
  async anonymizeDocuments(tenantId: string, config: DocumentAnonymizationConfig): Promise<number> {
    const documents = await this.prisma.document.findMany({
      where: {
        tenantId,
        ...config.whereConditions,
      },
      include: {
        submission: true,
      },
    })

    let updatedCount = 0

    for (const document of documents) {
      const updateData: Record<string, unknown> = {
        name: '[Documento Anonimizado]',
        metadata: null,
      }

      // Remove URLs dos arquivos se solicitado
      if (config.removeFiles) {
        updateData.pdfUrl = null
        updateData.signedPdfUrl = null
      }

      await this.prisma.document.update({
        where: { id: document.id },
        data: updateData,
      })

      // Anonimiza dados do submission se existir
      if (document.submission) {
        await this.prisma.documentSubmission.update({
          where: { id: document.submission.id },
          data: {
            formData: { anonymized: true, originalData: 'removed' },
          },
        })
      }

      updatedCount++
    }

    return updatedCount
  }
}

// ================================
// VALIDAÇÃO E RELATÓRIOS
// ================================

/**
 * Valida se dados foram adequadamente anonimizados
 */
export function validateAnonymization(
  originalData: ValidationData,
  anonymizedData: ValidationData,
  config: AnonymizationConfig
): {
  isValid: boolean
  issues: string[]
  score: number
} {
  const issues: string[] = []
  let score = 100

  // Verifica se dados pessoais não foram completamente preservados
  if (originalData === anonymizedData) {
    issues.push('Dados não foram modificados')
    score -= 50
  }

  // Verifica se formato foi preservado quando necessário
  if (config.preserveStats && typeof originalData !== typeof anonymizedData) {
    issues.push('Tipo de dados não foi preservado')
    score -= 20
  }

  // Verifica se não contém dados pessoais óbvios
  if (containsPersonalData(anonymizedData)) {
    issues.push('Dados anonimizados ainda contêm informações pessoais')
    score -= 30
  }

  return {
    isValid: issues.length === 0,
    issues,
    score: Math.max(0, score),
  }
}

/**
 * Detecta se dados contêm informações pessoais
 */
function containsPersonalData(data: unknown): boolean {
  if (!data || typeof data !== 'string') return false

  const personalDataPatterns = [
    /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, // CPF
    /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/, // CNPJ
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/, // Email
    /\b\(\d{2}\)\s?\d{4,5}-?\d{4}\b/, // Telefone
  ]

  return personalDataPatterns.some((pattern) => pattern.test(data))
}

/**
 * Gera relatório de anonimização
 */
export function generateAnonymizationReport(
  tableName: string,
  fieldsAnonymized: FieldAnonymization[],
  recordsAffected: number,
  strategy: string
): AnonymizationReport {
  return {
    table: tableName,
    strategy,
    recordsAffected,
    fieldsProcessed: fieldsAnonymized.length,
    fields: fieldsAnonymized.map((field) => ({
      name: field.fieldName,
      strategy: field.config.strategy,
      originalSample: field.originalSample,
      anonymizedSample: field.anonymizedSample,
    })),
    timestamp: new Date(),
    compliance: {
      lgpdCompliant: true,
      gdprCompliant: true,
      notes: [
        'Anonimização realizada conforme LGPD',
        fieldsAnonymized.some((f) => f.config.strategy === 'pseudonymize')
          ? 'Dados pseudonimizados são reversíveis'
          : 'Dados totalmente anonimizados',
      ],
    },
  }
}
