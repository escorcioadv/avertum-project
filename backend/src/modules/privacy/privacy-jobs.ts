/**
 * Jobs de Background para LGPD e Privacidade
 * Executa tarefas automáticas de compliance, retenção e anonimização
 */

import cron from 'node-cron'
import type { PrismaClient } from '../../generated/prisma'
import { TableAnonymizer } from './anonymization-utils'
import { PrivacyService } from './privacy-service'

export interface JobResult {
  jobName: string
  success: boolean
  recordsProcessed: number
  errors: string[]
  executionTime: number
  timestamp: Date
}

export class PrivacyJobScheduler {
  private privacyService: PrivacyService
  private tableAnonymizer: TableAnonymizer
  private jobs: Map<string, cron.ScheduledTask> = new Map()

  constructor(private prisma: PrismaClient) {
    this.privacyService = new PrivacyService(prisma)
    this.tableAnonymizer = new TableAnonymizer(prisma)
  }

  /**
   * Inicia todos os jobs programados
   */
  startAllJobs(): void {
    this.scheduleRetentionPolicyJob()
    this.scheduleDataExportCleanupJob()
    this.scheduleComplianceReportJob()
    this.scheduleAnonymizationValidationJob()

    console.log('✅ Jobs de privacidade iniciados')
  }

  /**
   * Para todos os jobs
   */
  stopAllJobs(): void {
    this.jobs.forEach((job, name) => {
      job.stop()
      console.log(`🛑 Job ${name} parado`)
    })

    this.jobs.clear()
    console.log('✅ Todos os jobs de privacidade foram parados')
  }

  // ================================
  // RETENTION POLICY JOBS
  // ================================

  /**
   * Job que executa políticas de retenção diariamente
   */
  private scheduleRetentionPolicyJob(): void {
    const job = cron.schedule(
      '0 2 * * *',
      async () => {
        console.log('🔄 Executando job de políticas de retenção...')

        try {
          const result = await this.executeRetentionPoliciesJob()
          console.log('✅ Políticas de retenção executadas:', result)
        } catch (error) {
          console.error('❌ Erro na execução das políticas de retenção:', error)
        }
      },
      {
        scheduled: false,
        timezone: 'America/Sao_Paulo',
      }
    )

    this.jobs.set('retention-policy', job)
    job.start()
  }

  /**
   * Executa políticas de retenção para todos os tenants
   */
  async executeRetentionPoliciesJob(): Promise<JobResult> {
    const startTime = Date.now()
    const errors: string[] = []
    let recordsProcessed = 0

    try {
      // Busca políticas ativas
      const activePolicies = await this.prisma.dataRetentionPolicy.findMany({
        where: { isActive: true },
        include: { tenant: true },
      })

      for (const policy of activePolicies) {
        try {
          const cutoffDate = new Date()
          cutoffDate.setDate(cutoffDate.getDate() - policy.retentionDays)

          // Verifica se é hora de executar a política
          const recordsToProcess = await this.countRecordsForRetention(
            policy.tenantId,
            policy.dataType,
            cutoffDate
          )

          if (recordsToProcess > 0) {
            // Notifica antes da execução se configurado
            if (policy.notifyBeforeDays) {
              await this.sendRetentionNotifications(policy.id, recordsToProcess)
            }

            // Aguarda período de graça
            const graceCutoffDate = new Date(cutoffDate)
            graceCutoffDate.setDate(graceCutoffDate.getDate() - policy.gracePeriodDays)

            // Executa ação baseada na política
            const processed = await this.executeRetentionAction(
              policy.tenantId,
              policy.dataType,
              policy.actionAfterRetention,
              graceCutoffDate
            )

            recordsProcessed += processed

            // Log da execução
            await this.prisma.anonymizationLog.create({
              data: {
                tenantId: policy.tenantId || 'global',
                tableName: this.getTableNameFromDataType(policy.dataType),
                recordsAffected: processed,
                operation: this.getOperationFromAction(policy.actionAfterRetention),
                reason: `Política de retenção automática - ${policy.retentionDays} dias`,
                fieldsAnonymized: ['*'],
                preserveStats: true,
                automatedTrigger: 'retention_policy',
              },
            })
          }
        } catch (error) {
          const errorMsg = `Erro na política ${policy.id}: ${(error as Error).message}`
          errors.push(errorMsg)
          console.error(errorMsg)
        }
      }

      return {
        jobName: 'retention-policy',
        success: errors.length === 0,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    } catch (error) {
      errors.push((error as Error).message)
      return {
        jobName: 'retention-policy',
        success: false,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    }
  }

  // ================================
  // DATA EXPORT CLEANUP JOBS
  // ================================

  /**
   * Job que remove arquivos de exportação expirados
   */
  private scheduleDataExportCleanupJob(): void {
    const job = cron.schedule(
      '0 3 * * *',
      async () => {
        console.log('🔄 Executando limpeza de exportações expiradas...')

        try {
          const result = await this.cleanupExpiredExports()
          console.log('✅ Limpeza de exportações concluída:', result)
        } catch (error) {
          console.error('❌ Erro na limpeza de exportações:', error)
        }
      },
      {
        scheduled: false,
        timezone: 'America/Sao_Paulo',
      }
    )

    this.jobs.set('export-cleanup', job)
    job.start()
  }

  /**
   * Remove arquivos de exportação expirados
   */
  async cleanupExpiredExports(): Promise<JobResult> {
    const startTime = Date.now()
    const errors: string[] = []
    let recordsProcessed = 0

    try {
      const expiredExports = await this.prisma.dataExportRequest.findMany({
        where: {
          status: 'COMPLETED',
          expiresAt: {
            lt: new Date(),
          },
        },
      })

      for (const exportRequest of expiredExports) {
        try {
          // Remove arquivo físico se existir
          if (exportRequest.fileUrl) {
            // Em produção, implementar remoção do storage (S3, etc.)
            console.log(`Removendo arquivo: ${exportRequest.fileUrl}`)
          }

          // Atualiza status no banco
          await this.prisma.dataExportRequest.update({
            where: { id: exportRequest.id },
            data: {
              status: 'EXPIRED',
              fileUrl: null,
              fileSize: null,
            },
          })

          recordsProcessed++
        } catch (error) {
          errors.push(`Erro ao limpar exportação ${exportRequest.id}: ${(error as Error).message}`)
        }
      }

      return {
        jobName: 'export-cleanup',
        success: errors.length === 0,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    } catch (error) {
      errors.push((error as Error).message)
      return {
        jobName: 'export-cleanup',
        success: false,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    }
  }

  // ================================
  // COMPLIANCE MONITORING JOBS
  // ================================

  /**
   * Job que gera relatórios de compliance semanalmente
   */
  private scheduleComplianceReportJob(): void {
    const job = cron.schedule(
      '0 6 * * 1',
      async () => {
        console.log('🔄 Gerando relatórios de compliance...')

        try {
          const result = await this.generateComplianceReports()
          console.log('✅ Relatórios de compliance gerados:', result)
        } catch (error) {
          console.error('❌ Erro na geração de relatórios:', error)
        }
      },
      {
        scheduled: false,
        timezone: 'America/Sao_Paulo',
      }
    )

    this.jobs.set('compliance-report', job)
    job.start()
  }

  /**
   * Gera relatórios de compliance para todos os tenants
   */
  async generateComplianceReports(): Promise<JobResult> {
    const startTime = Date.now()
    const errors: string[] = []
    let recordsProcessed = 0

    try {
      const tenants = await this.prisma.tenant.findMany({
        where: { status: 'ACTIVE' },
      })

      for (const tenant of tenants) {
        try {
          const report = await this.privacyService.generateComplianceReport(tenant.id)

          // Salva relatório (implementar tabela de relatórios se necessário)
          console.log(`Relatório gerado para tenant ${tenant.id}:`, {
            consents: report.totalConsents,
            exports: report.exportRequests.total,
            anonymizations: report.anonymizationLogs.total,
          })

          recordsProcessed++
        } catch (error) {
          errors.push(`Erro no relatório do tenant ${tenant.id}: ${(error as Error).message}`)
        }
      }

      return {
        jobName: 'compliance-report',
        success: errors.length === 0,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    } catch (error) {
      errors.push((error as Error).message)
      return {
        jobName: 'compliance-report',
        success: false,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    }
  }

  // ================================
  // ANONYMIZATION VALIDATION JOBS
  // ================================

  /**
   * Job que valida qualidade da anonimização
   */
  private scheduleAnonymizationValidationJob(): void {
    const job = cron.schedule(
      '0 4 * * 0',
      async () => {
        console.log('🔄 Validando qualidade da anonimização...')

        try {
          const result = await this.validateAnonymizationQuality()
          console.log('✅ Validação de anonimização concluída:', result)
        } catch (error) {
          console.error('❌ Erro na validação de anonimização:', error)
        }
      },
      {
        scheduled: false,
        timezone: 'America/Sao_Paulo',
      }
    )

    this.jobs.set('anonymization-validation', job)
    job.start()
  }

  /**
   * Valida qualidade dos dados anonimizados
   */
  async validateAnonymizationQuality(): Promise<JobResult> {
    const startTime = Date.now()
    const errors: string[] = []
    let recordsProcessed = 0

    try {
      // Verifica registros anonimizados recentemente
      const recentLogs = await this.prisma.anonymizationLog.findMany({
        where: {
          executedAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Última semana
          },
        },
        take: 100,
      })

      for (const log of recentLogs) {
        try {
          // Implementar validação específica por tabela
          const issues = await this.validateTableAnonymization(
            log.tableName,
            log.tenantId,
            log.fieldsAnonymized as string[]
          )

          if (issues.length > 0) {
            console.warn(`Problemas na anonimização da tabela ${log.tableName}:`, issues)
            errors.push(`${log.tableName}: ${issues.join(', ')}`)
          }

          recordsProcessed++
        } catch (error) {
          errors.push(`Erro na validação do log ${log.id}: ${(error as Error).message}`)
        }
      }

      return {
        jobName: 'anonymization-validation',
        success: errors.length === 0,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    } catch (error) {
      errors.push((error as Error).message)
      return {
        jobName: 'anonymization-validation',
        success: false,
        recordsProcessed,
        errors,
        executionTime: Date.now() - startTime,
        timestamp: new Date(),
      }
    }
  }

  // ================================
  // HELPER METHODS
  // ================================

  private async countRecordsForRetention(
    tenantId: string | null,
    dataType: string,
    cutoffDate: Date
  ): Promise<number> {
    const whereClause: Record<string, unknown> = {
      createdAt: { lt: cutoffDate },
    }

    if (tenantId) {
      whereClause.tenantId = tenantId
    }

    switch (dataType) {
      case 'COMPLAINT_DATA':
        return this.prisma.complaint.count({ where: whereClause })
      case 'NPS_DATA':
        return this.prisma.nPSResponse.count({ where: whereClause })
      case 'DOCUMENT_DATA':
        return this.prisma.document.count({ where: whereClause })
      case 'PERSONAL_DATA':
        return this.prisma.user.count({ where: whereClause })
      default:
        return 0
    }
  }

  private async executeRetentionAction(
    tenantId: string | null,
    dataType: string,
    action: string,
    cutoffDate: Date
  ): Promise<number> {
    switch (action) {
      case 'ANONYMIZE':
        return this.executeAnonymization(tenantId, dataType, cutoffDate)
      case 'DELETE':
        return this.executeDataDeletion(tenantId, dataType, cutoffDate)
      case 'ARCHIVE':
        return this.executeDataArchiving(tenantId, dataType, cutoffDate)
      case 'NOTIFY_ADMIN':
        await this.sendRetentionNotification(tenantId, dataType, cutoffDate)
        return 0
      default:
        return 0
    }
  }

  private async executeAnonymization(
    tenantId: string | null,
    dataType: string,
    cutoffDate: Date
  ): Promise<number> {
    if (!tenantId) {
      console.warn('Cannot execute anonymization: tenantId is null')
      return 0
    }

    const whereConditions = {
      createdAt: { lt: cutoffDate },
    }

    switch (dataType) {
      case 'COMPLAINT_DATA':
        return this.tableAnonymizer.anonymizeComplaints(tenantId, {
          preserveStats: true,
          whereConditions,
        })
      case 'NPS_DATA':
        return this.tableAnonymizer.anonymizeNPSResponses(tenantId, {
          preserveStats: true,
          whereConditions,
        })
      default:
        return 0
    }
  }

  private async executeDataDeletion(
    tenantId: string | null,
    dataType: string,
    cutoffDate: Date
  ): Promise<number> {
    const whereClause: Record<string, unknown> = {
      createdAt: { lt: cutoffDate },
    }

    if (tenantId) {
      whereClause.tenantId = tenantId
    }

    switch (dataType) {
      case 'AUDIT_LOGS': {
        const auditResult = await this.prisma.anonymizationLog.deleteMany({
          where: whereClause,
        })
        return auditResult.count
      }
      default:
        return 0
    }
  }

  private async executeDataArchiving(
    _tenantId: string | null,
    dataType: string,
    cutoffDate: Date
  ): Promise<number> {
    // Implementar arquivamento (mover para storage frio, etc.)
    console.log(`Arquivando dados do tipo ${dataType} anteriores a ${cutoffDate}`)
    return 0
  }

  private async sendRetentionNotifications(policyId: string, recordCount: number): Promise<void> {
    // Implementar envio de notificações
    console.log(`Notificação: Política ${policyId} afetará ${recordCount} registros`)
  }

  private async sendRetentionNotification(
    tenantId: string | null,
    dataType: string,
    cutoffDate: Date
  ): Promise<void> {
    // Implementar notificação específica
    console.log(
      `Notificação para tenant ${tenantId}: dados ${dataType} de ${cutoffDate} precisam de atenção`
    )
  }

  private async validateTableAnonymization(
    _tableName: string,
    _tenantId: string,
    _fieldsAnonymized: string[]
  ): Promise<string[]> {
    const issues: string[] = []

    // Implementar validação específica por tabela
    // Exemplo: verificar se ainda existem dados pessoais não anonimizados

    return issues
  }

  private getTableNameFromDataType(dataType: string): string {
    const mapping: Record<string, string> = {
      COMPLAINT_DATA: 'complaints',
      NPS_DATA: 'nps_responses',
      DOCUMENT_DATA: 'documents',
      PERSONAL_DATA: 'users',
      AUDIT_LOGS: 'anonymization_logs',
    }

    return mapping[dataType] || 'unknown'
  }

  private getOperationFromAction(action: string): string {
    const mapping: Record<string, unknown> = {
      ANONYMIZE: 'PARTIAL_ANONYMIZATION',
      DELETE: 'DATA_DELETION',
      ARCHIVE: 'FULL_ANONYMIZATION',
    }

    return mapping[action] || 'PARTIAL_ANONYMIZATION'
  }
}
