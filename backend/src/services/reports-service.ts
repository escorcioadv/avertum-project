import { PrismaClient } from '@/generated/prisma'
import { FastifyInstance } from 'fastify'
import PDFDocument from 'pdfkit'
import ExcelJS from 'exceljs'
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays, subMonths, subYears } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export interface ReportFilters {
  startDate?: Date
  endDate?: Date
  tenantId: string
  userId?: string
  status?: string[]
  type?: string[]
  priority?: string[]
  category?: string[]
}

export interface ReportConfig {
  title: string
  subtitle?: string
  format: 'pdf' | 'excel' | 'csv'
  type: 'complaints' | 'documents' | 'nps' | 'education' | 'analytics' | 'audit'
  template?: 'detailed' | 'summary' | 'executive'
  includeCharts?: boolean
  groupBy?: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'status' | 'type' | 'priority'
  aggregations?: string[]
}

export interface ReportData {
  metadata: {
    title: string
    subtitle?: string
    generatedAt: Date
    generatedBy: string
    tenant: string
    period: string
    totalRecords: number
  }
  data: any[]
  summary: Record<string, any>
  charts?: Array<{
    type: 'bar' | 'line' | 'pie' | 'area'
    title: string
    data: any[]
  }>
}

export class ReportsService {
  private prisma: PrismaClient
  private app: FastifyInstance

  constructor(app: FastifyInstance, prisma: PrismaClient) {
    this.app = app
    this.prisma = prisma
  }

  async generateReport(config: ReportConfig, filters: ReportFilters, userId: string): Promise<{ buffer: Buffer; isEmpty: boolean }> {
    try {
      this.app.log.info('[generateReport] Starting report generation', { type: config.type, format: config.format })

      // Validate user permissions
      await this.validateReportPermissions(userId, config.type, filters.tenantId)
      this.app.log.info('[generateReport] Permissions validated')

      // Get report data
      const reportData = await this.getReportData(config, filters)
      this.app.log.info('[generateReport] Report data retrieved', { recordCount: reportData.metadata.totalRecords })

      // Check if report is empty
      const isEmpty = reportData.metadata.totalRecords === 0

      // Generate report based on format
      let buffer: Buffer
      switch (config.format) {
        case 'pdf':
          this.app.log.info('[generateReport] Generating PDF')
          buffer = await this.generatePDFReport(config, reportData)
          break
        case 'excel':
          this.app.log.info('[generateReport] Generating Excel')
          buffer = await this.generateExcelReport(config, reportData)
          break
        case 'csv':
          this.app.log.info('[generateReport] Generating CSV')
          buffer = await this.generateCSVReport(config, reportData)
          break
        default:
          throw new Error(`Unsupported report format: ${config.format}`)
      }

      this.app.log.info('[generateReport] Report generated successfully', { bufferSize: buffer.length, isEmpty })
      return { buffer, isEmpty }
    } catch (error: any) {
      this.app.log.error('[generateReport] Error:', {
        message: error?.message || 'No message',
        stack: error?.stack || 'No stack',
        name: error?.name || 'No name',
        error: error
      })
      throw error
    }
  }

  private async validateReportPermissions(userId: string, reportType: string, tenantId: string): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        status: 'ACTIVE'
      }
    })

    if (!user) {
      throw new Error('User not found or access denied')
    }

    // Check role-based permissions
    const adminRoles = ['ADMIN', 'SUPER_ADMIN']
    const managerRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER']

    switch (reportType) {
      case 'audit':
        if (!adminRoles.includes(user.role)) {
          throw new Error('Insufficient permissions for audit reports')
        }
        break
      case 'analytics':
        if (!managerRoles.includes(user.role)) {
          throw new Error('Insufficient permissions for analytics reports')
        }
        break
      // Other report types can be accessed by all authenticated users
    }
  }

  private async getReportData(config: ReportConfig, filters: ReportFilters): Promise<ReportData> {
    try {
      this.app.log.info('[getReportData] Starting', { type: config.type })

      const tenant = await this.prisma.tenant.findUnique({
        where: { id: filters.tenantId },
        select: { name: true }
      })
      this.app.log.info('[getReportData] Tenant fetched', { tenantName: tenant?.name })

      const user = await this.prisma.user.findUnique({
        where: { id: filters.userId || '' },
        select: { name: true }
      })
      this.app.log.info('[getReportData] User fetched', { userName: user?.name })

      const period = this.formatPeriod(filters.startDate, filters.endDate)

      let data: any[] = []
      let summary: Record<string, any> = {}

      this.app.log.info('[getReportData] Fetching data for type:', config.type)

      switch (config.type) {
        case 'complaints':
          data = await this.getComplaintsData(filters)
          summary = await this.getComplaintsSummary(filters)
          break
        case 'documents':
          data = await this.getDocumentsData(filters)
          summary = await this.getDocumentsSummary(filters)
          break
        case 'nps':
          data = await this.getNPSData(filters)
          summary = await this.getNPSSummary(filters)
          break
        case 'education':
          data = await this.getEducationData(filters)
          summary = await this.getEducationSummary(filters)
          break
        case 'analytics':
          data = await this.getAnalyticsData(filters)
          summary = await this.getAnalyticsSummary(filters)
          break
        case 'audit':
          data = await this.getAuditData(filters)
          summary = await this.getAuditSummary(filters)
          break
      }

      // Generate charts if requested
      let charts: any[] | undefined
      if (config.includeCharts) {
        this.app.log.info('[getReportData] Generating charts')
        charts = await this.generateChartData(config, data, summary)
      }

      this.app.log.info('[getReportData] Completed successfully', { dataCount: data.length })

      return {
        metadata: {
          title: config.title,
          subtitle: config.subtitle,
          generatedAt: new Date(),
          generatedBy: user?.name || 'Sistema',
          tenant: tenant?.name || 'Desconhecido',
          period,
          totalRecords: data.length
        },
        data,
        summary,
        charts
      }
    } catch (error: any) {
      this.app.log.error('[getReportData] Error:', {
        message: error?.message,
        stack: error?.stack,
        type: config.type
      })
      throw error
    }
  }

  private async getComplaintsData(filters: ReportFilters): Promise<any[]> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      }),
      ...(filters.status && filters.status.length > 0 && {
        status: { in: filters.status }
      }),
      ...(filters.type && filters.type.length > 0 && {
        type: { in: filters.type }
      }),
      ...(filters.priority && filters.priority.length > 0 && {
        priority: { in: filters.priority }
      })
    }

    return await this.prisma.complaint.findMany({
      where: whereClause,
      include: {
        assignee: {
          select: { name: true }
        },
        actions: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          select: { type: true, createdAt: true }
        },
        _count: {
          select: { actions: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  private async getComplaintsSummary(filters: ReportFilters): Promise<Record<string, any>> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const [
      total,
      statusCounts,
      typeCounts,
      priorityCounts,
      avgResolutionTime,
      slaViolations
    ] = await Promise.all([
      this.prisma.complaint.count({ where: whereClause }),
      this.prisma.complaint.groupBy({
        by: ['status'],
        where: whereClause,
        _count: true
      }),
      this.prisma.complaint.groupBy({
        by: ['type'],
        where: whereClause,
        _count: true
      }),
      this.prisma.complaint.groupBy({
        by: ['priority'],
        where: whereClause,
        _count: true
      }),
      this.calculateAvgResolutionTime(whereClause),
      this.prisma.complaint.count({
        where: { ...whereClause, slaViolated: true }
      })
    ])

    return {
      total,
      byStatus: statusCounts.reduce((acc, item) => {
        acc[item.status] = item._count
        return acc
      }, {} as Record<string, number>),
      byType: typeCounts.reduce((acc, item) => {
        acc[item.type] = item._count
        return acc
      }, {} as Record<string, number>),
      byPriority: priorityCounts.reduce((acc, item) => {
        acc[item.priority] = item._count
        return acc
      }, {} as Record<string, number>),
      avgResolutionTimeHours: avgResolutionTime,
      slaViolationRate: total > 0 ? (slaViolations / total * 100).toFixed(2) : 0
    }
  }

  private async getDocumentsData(filters: ReportFilters): Promise<any[]> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    return await this.prisma.document.findMany({
      where: whereClause,
      include: {
        submission: {
          select: {
            id: true,
            status: true,
            createdAt: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  private async getDocumentsSummary(filters: ReportFilters): Promise<Record<string, any>> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const submissionWhereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const [
      totalDocuments,
      totalSubmissions,
      statusCounts,
      typeCounts
    ] = await Promise.all([
      this.prisma.document.count({ where: whereClause }),
      this.prisma.documentSubmission.count({
        where: submissionWhereClause
      }),
      this.prisma.documentSubmission.groupBy({
        by: ['status'],
        where: submissionWhereClause,
        _count: true
      }),
      this.prisma.document.groupBy({
        by: ['type'],
        where: whereClause,
        _count: true
      })
    ])

    return {
      totalDocuments,
      totalSubmissions,
      submissionsByStatus: statusCounts.reduce((acc, item) => {
        acc[item.status] = item._count
        return acc
      }, {} as Record<string, number>),
      documentsByType: typeCounts.reduce((acc, item) => {
        acc[item.type] = item._count
        return acc
      }, {} as Record<string, number>),
      avgSubmissionsPerDocument: totalDocuments > 0 ? (totalSubmissions / totalDocuments).toFixed(2) : 0
    }
  }

  private async getNPSData(filters: ReportFilters): Promise<any[]> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    return await this.prisma.nPSResponse.findMany({
      where: whereClause,
      include: {
        survey: {
          select: { name: true, description: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  private async getNPSSummary(filters: ReportFilters): Promise<Record<string, any>> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const responses = await this.prisma.nPSResponse.findMany({
      where: whereClause,
      select: { score: true }
    })

    if (responses.length === 0) {
      return {
        totalResponses: 0,
        averageScore: 0,
        npsScore: 0,
        promoters: 0,
        passives: 0,
        detractors: 0
      }
    }

    const scores = responses.map(r => r.score)
    const promoters = scores.filter(s => s >= 9).length
    const passives = scores.filter(s => s >= 7 && s <= 8).length
    const detractors = scores.filter(s => s <= 6).length
    const npsScore = ((promoters - detractors) / responses.length * 100)

    return {
      totalResponses: responses.length,
      averageScore: (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      npsScore: npsScore.toFixed(2),
      promoters,
      passives,
      detractors,
      promotersPercentage: ((promoters / responses.length) * 100).toFixed(2),
      passivesPercentage: ((passives / responses.length) * 100).toFixed(2),
      detractorsPercentage: ((detractors / responses.length) * 100).toFixed(2)
    }
  }

  private async getEducationData(filters: ReportFilters): Promise<any[]> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    return await this.prisma.enrollment.findMany({
      where: whereClause,
      include: {
        course: {
          select: { name: true, description: true, duration: true }
        },
        user: {
          select: { name: true, email: true }
        },
        certificate: {
          select: { issuedAt: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    })
  }

  private async getEducationSummary(filters: ReportFilters): Promise<Record<string, any>> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        createdAt: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const [
      totalEnrollments,
      completedEnrollments,
      certificatesIssued,
      avgProgress
    ] = await Promise.all([
      this.prisma.enrollment.count({ where: whereClause }),
      this.prisma.enrollment.count({
        where: { ...whereClause, progress: 100 }
      }),
      this.prisma.certificate.count({
        where: {
          tenantId: filters.tenantId,
          ...(filters.startDate && filters.endDate && {
            issuedAt: {
              gte: filters.startDate,
              lte: filters.endDate
            }
          })
        }
      }),
      this.prisma.enrollment.aggregate({
        where: whereClause,
        _avg: { progress: true }
      })
    ])

    return {
      totalEnrollments,
      completedEnrollments,
      completionRate: totalEnrollments > 0 ? ((completedEnrollments / totalEnrollments) * 100).toFixed(2) : 0,
      certificatesIssued,
      averageProgress: avgProgress._avg.progress?.toFixed(2) || 0
    }
  }

  private async getAnalyticsData(filters: ReportFilters): Promise<any[]> {
    // This would aggregate various metrics across the platform
    const metrics = await Promise.all([
      this.getComplaintsSummary(filters),
      this.getDocumentsSummary(filters),
      this.getNPSSummary(filters),
      this.getEducationSummary(filters)
    ])

    return [{
      complaints: metrics[0],
      documents: metrics[1],
      nps: metrics[2],
      education: metrics[3],
      timestamp: new Date()
    }]
  }

  private async getAnalyticsSummary(filters: ReportFilters): Promise<Record<string, any>> {
    // High-level analytics summary
    return {
      reportType: 'analytics',
      period: this.formatPeriod(filters.startDate, filters.endDate),
      generatedModules: ['complaints', 'documents', 'nps', 'education']
    }
  }

  private async getAuditData(filters: ReportFilters): Promise<any[]> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        timestamp: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    return await this.prisma.auditLog.findMany({
      where: whereClause,
      include: {
        user: {
          select: { name: true, email: true }
        }
      },
      orderBy: { timestamp: 'desc' }
    })
  }

  private async getAuditSummary(filters: ReportFilters): Promise<Record<string, any>> {
    const whereClause: any = {
      tenantId: filters.tenantId,
      ...(filters.startDate && filters.endDate && {
        timestamp: {
          gte: filters.startDate,
          lte: filters.endDate
        }
      })
    }

    const [
      totalEvents,
      actionCounts,
      userCounts
    ] = await Promise.all([
      this.prisma.auditLog.count({ where: whereClause }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where: whereClause,
        _count: true
      }),
      this.prisma.auditLog.groupBy({
        by: ['userId'],
        where: whereClause,
        _count: true
      })
    ])

    return {
      totalEvents,
      uniqueUsers: userCounts.length,
      topActions: actionCounts
        .sort((a, b) => b._count - a._count)
        .slice(0, 10)
        .reduce((acc, item) => {
          acc[item.action] = item._count
          return acc
        }, {} as Record<string, number>)
    }
  }

  private async generatePDFReport(config: ReportConfig, reportData: ReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50 })
        const chunks: Uint8Array[] = []

        doc.on('data', chunk => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))

        // Header
        doc.fontSize(20).text(reportData.metadata.title, { align: 'center' })
        if (reportData.metadata.subtitle) {
          doc.fontSize(14).text(reportData.metadata.subtitle, { align: 'center' })
        }

        doc.moveDown()

        // Metadata
        doc.fontSize(12)
        doc.text(`Gerado em: ${format(reportData.metadata.generatedAt, 'dd/MM/yyyy HH:mm', { locale: ptBR })}`)
        doc.text(`Gerado por: ${reportData.metadata.generatedBy}`)
        doc.text(`Período: ${reportData.metadata.period}`)
        doc.text(`Total de registros: ${reportData.metadata.totalRecords}`)

        doc.moveDown()

        // Summary
        if (Object.keys(reportData.summary).length > 0) {
          doc.fontSize(16).text('Resumo Executivo', { underline: true })
          doc.moveDown(0.5)

          doc.fontSize(12)
          Object.entries(reportData.summary).forEach(([key, value]) => {
            if (typeof value === 'object') {
              doc.text(`${this.formatLabel(key)}:`, { continued: false })
              Object.entries(value).forEach(([subKey, subValue]) => {
                doc.text(`  ${this.formatLabel(subKey)}: ${subValue}`)
              })
            } else {
              doc.text(`${this.formatLabel(key)}: ${value}`)
            }
          })

          doc.moveDown()
        }

        // Data table (simplified)
        if (config.template !== 'summary') {
          doc.fontSize(16).text('Dados Detalhados', { underline: true })
          doc.moveDown(0.5)

          if (reportData.data.length > 0) {
            // Simple table representation
            doc.fontSize(10)
            reportData.data.slice(0, 50).forEach((item, index) => {
              if (index % 30 === 0 && index > 0) {
                doc.addPage()
              }

              const line = this.formatDataItem(item, config.type)
              doc.text(line)
            })

            if (reportData.data.length > 50) {
              doc.text(`... e mais ${reportData.data.length - 50} registros`)
            }
          } else {
            // No data available
            doc.fontSize(11)
              .fillColor('#666666')
              .text('Nenhum dado disponível para o período selecionado.', { align: 'center' })
              .fillColor('#000000')
          }
        }

        doc.end()
      } catch (error) {
        reject(error)
      }
    })
  }

  private async generateExcelReport(config: ReportConfig, reportData: ReportData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook()

    // Metadata sheet
    const metadataSheet = workbook.addWorksheet('Informações')
    metadataSheet.addRow(['Título', reportData.metadata.title])
    metadataSheet.addRow(['Gerado em', reportData.metadata.generatedAt])
    metadataSheet.addRow(['Gerado por', reportData.metadata.generatedBy])
    metadataSheet.addRow(['Período', reportData.metadata.period])
    metadataSheet.addRow(['Total de registros', reportData.metadata.totalRecords])

    // Summary sheet - always create even if empty
    const summarySheet = workbook.addWorksheet('Resumo')
    if (Object.keys(reportData.summary).length > 0) {
      this.addSummaryToExcel(summarySheet, reportData.summary)
    } else {
      summarySheet.addRow(['Nenhum dado de resumo disponível para o período selecionado.'])
      summarySheet.getCell('A1').font = { italic: true, color: { argb: 'FF666666' } }
    }

    // Data sheet
    const dataSheet = workbook.addWorksheet('Dados')
    if (reportData.data.length > 0) {
      this.addDataToExcel(dataSheet, reportData.data, config.type)
    } else {
      // Add headers and empty data message
      const headers = this.getCSVHeaders(config.type)
      dataSheet.addRow(headers)
      dataSheet.addRow([])
      dataSheet.addRow(['Nenhum dado disponível para o período selecionado.'])
      // Style
      dataSheet.getRow(1).font = { bold: true }
      dataSheet.getCell('A3').font = { italic: true, color: { argb: 'FF666666' } }
    }

    // Charts sheet
    if (reportData.charts && reportData.charts.length > 0) {
      const chartsSheet = workbook.addWorksheet('Gráficos')
      this.addChartsToExcel(chartsSheet, reportData.charts)
    }

    return await workbook.xlsx.writeBuffer() as Buffer
  }

  private async generateCSVReport(config: ReportConfig, reportData: ReportData): Promise<Buffer> {
    const lines: string[] = []

    // Header
    lines.push(`# ${reportData.metadata.title}`)
    lines.push(`# Gerado em: ${reportData.metadata.generatedAt}`)
    lines.push(`# Período: ${reportData.metadata.period}`)
    lines.push('')

    // Data
    if (reportData.data.length > 0) {
      const headers = this.getCSVHeaders(config.type)
      lines.push(headers.join(','))

      reportData.data.forEach(item => {
        const row = this.formatCSVRow(item, config.type)
        lines.push(row.join(','))
      })
    }

    return Buffer.from(lines.join('\n'), 'utf-8')
  }

  // Helper methods
  private formatPeriod(startDate?: Date, endDate?: Date): string {
    if (!startDate || !endDate) return 'Todos os períodos'

    return `${format(startDate, 'dd/MM/yyyy', { locale: ptBR })} a ${format(endDate, 'dd/MM/yyyy', { locale: ptBR })}`
  }

  private formatLabel(key: string): string {
    const labels: Record<string, string> = {
      total: 'Total',
      byStatus: 'Por Status',
      byType: 'Por Tipo',
      byPriority: 'Por Prioridade',
      avgResolutionTimeHours: 'Tempo Médio de Resolução (horas)',
      slaViolationRate: 'Taxa de Violação SLA (%)',
      totalResponses: 'Total de Respostas',
      npsScore: 'Score NPS',
      promoters: 'Promotores',
      passives: 'Neutros',
      detractors: 'Detratores'
    }

    return labels[key] || key
  }

  private formatDataItem(item: any, type: string): string {
    switch (type) {
      case 'complaints':
        return `${item.protocol} | ${item.patientName} | ${item.status} | ${item.type}`
      case 'documents':
        return `${item.id} | ${item.type || 'N/A'} | ${item.status || 'N/A'} | ${item.name}`
      case 'nps':
        return `Score: ${item.score} | ${item.survey?.name || 'N/A'} | ${format(item.createdAt, 'dd/MM/yyyy')}`
      case 'analytics':
        return `Analytics Data | Timestamp: ${format(item.timestamp || new Date(), 'dd/MM/yyyy HH:mm')}`
      case 'education':
        return `${item.course?.name || 'N/A'} | ${item.user?.name || 'N/A'} | Progresso: ${item.progress || 0}%`
      case 'audit':
        return `${item.action} | ${item.user?.name || 'N/A'} | ${format(item.timestamp, 'dd/MM/yyyy HH:mm')}`
      default:
        return `Data | ${new Date().toISOString()}`
    }
  }

  private getCSVHeaders(type: string): string[] {
    switch (type) {
      case 'complaints':
        return ['Protocolo', 'Paciente', 'Status', 'Tipo', 'Prioridade', 'Data Criação']
      case 'documents':
        return ['ID', 'Nome', 'Tipo', 'Status', 'Data Criação']
      case 'nps':
        return ['Score', 'Pesquisa', 'Data Submissão', 'Comentário']
      case 'analytics':
        return ['Módulo', 'Métrica', 'Valor', 'Timestamp']
      case 'education':
        return ['Curso', 'Usuário', 'Progresso', 'Status', 'Data Inscrição']
      case 'audit':
        return ['Ação', 'Usuário', 'Recurso', 'IP', 'Timestamp']
      default:
        return ['ID', 'Data', 'Descrição']
    }
  }

  private formatCSVRow(item: any, type: string): string[] {
    switch (type) {
      case 'complaints':
        return [
          item.protocol,
          item.patientName,
          item.status,
          item.type,
          item.priority,
          format(item.createdAt, 'dd/MM/yyyy')
        ]
      case 'documents':
        return [
          item.id,
          item.name || 'N/A',
          item.type || 'N/A',
          item.status || 'N/A',
          format(item.createdAt, 'dd/MM/yyyy')
        ]
      case 'nps':
        return [
          item.score.toString(),
          item.survey?.name || 'N/A',
          format(item.createdAt, 'dd/MM/yyyy'),
          (item.comment || '').replace(/,/g, ';')
        ]
      case 'analytics':
        return [
          'Performance',
          'Agregado',
          'Ver resumo',
          format(item.timestamp || new Date(), 'dd/MM/yyyy HH:mm')
        ]
      case 'education':
        return [
          item.course?.name || 'N/A',
          item.user?.name || 'N/A',
          `${item.progress || 0}%`,
          item.progress === 100 ? 'Concluído' : 'Em Progresso',
          format(item.createdAt, 'dd/MM/yyyy')
        ]
      case 'audit':
        return [
          item.action,
          item.user?.name || 'N/A',
          item.resource || 'N/A',
          item.ipAddress || 'N/A',
          format(item.timestamp, 'dd/MM/yyyy HH:mm')
        ]
      default:
        return [item.id?.toString() || 'N/A', new Date().toISOString(), 'N/A']
    }
  }

  private addSummaryToExcel(sheet: ExcelJS.Worksheet, summary: Record<string, any>) {
    Object.entries(summary).forEach(([key, value], index) => {
      if (typeof value === 'object') {
        sheet.addRow([this.formatLabel(key), ''])
        Object.entries(value).forEach(([subKey, subValue]) => {
          sheet.addRow(['  ' + this.formatLabel(subKey), subValue])
        })
      } else {
        sheet.addRow([this.formatLabel(key), value])
      }
    })
  }

  private addDataToExcel(sheet: ExcelJS.Worksheet, data: any[], type: string) {
    const headers = this.getCSVHeaders(type)
    sheet.addRow(headers)

    data.forEach(item => {
      const row = this.formatCSVRow(item, type)
      sheet.addRow(row)
    })

    // Style the header
    sheet.getRow(1).font = { bold: true }
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    }
  }

  private addChartsToExcel(sheet: ExcelJS.Worksheet, charts: any[]) {
    charts.forEach((chart, index) => {
      sheet.addRow([`Gráfico ${index + 1}: ${chart.title}`])
      sheet.addRow(['Dados:'])

      if (chart.data && Array.isArray(chart.data)) {
        chart.data.forEach((dataPoint: any) => {
          sheet.addRow([dataPoint.label || 'N/A', dataPoint.value || 0])
        })
      }

      sheet.addRow(['']) // Empty row between charts
    })
  }

  private async generateChartData(config: ReportConfig, data: any[], summary: Record<string, any>): Promise<any[]> {
    const charts: any[] = []

    // Generate different charts based on report type
    switch (config.type) {
      case 'complaints':
        if (summary.byStatus) {
          charts.push({
            type: 'pie',
            title: 'Distribuição por Status',
            data: Object.entries(summary.byStatus).map(([label, value]) => ({ label, value }))
          })
        }

        if (summary.byType) {
          charts.push({
            type: 'bar',
            title: 'Reclamações por Tipo',
            data: Object.entries(summary.byType).map(([label, value]) => ({ label, value }))
          })
        }
        break

      case 'nps':
        if (summary.promoters !== undefined) {
          charts.push({
            type: 'pie',
            title: 'Distribuição NPS',
            data: [
              { label: 'Promotores', value: summary.promoters },
              { label: 'Neutros', value: summary.passives },
              { label: 'Detratores', value: summary.detractors }
            ]
          })
        }
        break
    }

    return charts
  }

  private async calculateAvgResolutionTime(whereClause: any): Promise<number> {
    const resolvedComplaints = await this.prisma.complaint.findMany({
      where: {
        ...whereClause,
        status: 'RESOLVIDA'
      },
      select: {
        createdAt: true,
        updatedAt: true
      }
    })

    if (resolvedComplaints.length === 0) return 0

    const totalHours = resolvedComplaints.reduce((sum, complaint) => {
      const diff = complaint.updatedAt.getTime() - complaint.createdAt.getTime()
      return sum + (diff / (1000 * 60 * 60)) // Convert to hours
    }, 0)

    return Math.round(totalHours / resolvedComplaints.length)
  }

  /**
   * Get dashboard statistics for reports page
   */
  async getDashboardStats(
    tenantId: string,
    dateRange?: { startDate?: Date; endDate?: Date }
  ): Promise<{
    totalComplaints: number
    resolvedComplaints: number
    avgResolutionTimeDays: number
    averageNPS: number
    complaintsByCategory: Array<{
      category: string
      count: number
      percentage: number
    }>
    resolutionTimeByMonth: Array<{
      month: string
      avgTime: number
      color: string
    }>
  }> {
    try {
      this.app.log.info('[getDashboardStats] Starting...')

      // Define where clause for complaints
      const whereClause: any = { tenantId }
      if (dateRange?.startDate && dateRange?.endDate) {
        whereClause.createdAt = {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        }
      }

      this.app.log.info('[getDashboardStats] 1. Counting total complaints...')
      // 1. Total de Reclamações
      const totalComplaints = await this.prisma.complaint.count({
        where: whereClause
      })
      this.app.log.info(`[getDashboardStats] Total complaints: ${totalComplaints}`)

      this.app.log.info('[getDashboardStats] 2. Counting resolved complaints...')
      // 2. Casos Resolvidos
      const resolvedComplaints = await this.prisma.complaint.count({
        where: {
          ...whereClause,
          status: 'RESOLVIDA'
        }
      })
      this.app.log.info(`[getDashboardStats] Resolved complaints: ${resolvedComplaints}`)

      this.app.log.info('[getDashboardStats] 3. Calculating avg resolution time...')
      // 3. Tempo Médio de Resolução (em dias)
      const avgResolutionTimeHours = await this.calculateAvgResolutionTime(whereClause)
      const avgResolutionTimeDays = Number((avgResolutionTimeHours / 24).toFixed(1))
      this.app.log.info(`[getDashboardStats] Avg resolution time: ${avgResolutionTimeDays} days`)

      this.app.log.info('[getDashboardStats] 4. Fetching NPS responses...')
      // 4. NPS Médio
      const npsResponses = await this.prisma.nPSResponse.findMany({
        where: {
          tenantId,
          ...(dateRange?.startDate && dateRange?.endDate && {
            createdAt: {
              gte: dateRange.startDate,
              lte: dateRange.endDate
            }
          })
        },
        select: { score: true }
      })
      this.app.log.info(`[getDashboardStats] NPS responses: ${npsResponses.length}`)

      const averageNPS = npsResponses.length > 0
        ? Number((npsResponses.reduce((sum, r) => sum + r.score, 0) / npsResponses.length).toFixed(1))
        : 0
      this.app.log.info(`[getDashboardStats] Average NPS: ${averageNPS}`)

      this.app.log.info('[getDashboardStats] 5. Grouping complaints by type...')
      // 5. Reclamações por Categoria
      const complaintsByType = await this.prisma.complaint.groupBy({
        by: ['type'],
        where: whereClause,
        _count: true
      })
      this.app.log.info(`[getDashboardStats] Complaints grouped: ${complaintsByType.length} types`)

      const categoryMap: Record<string, string> = {
        'ATENDIMENTO': 'Atendimento ao Cliente',
        'FINANCEIRO': 'Questões Financeiras',
        'CONTRATO': 'Problemas Contratuais',
        'SERVICO': 'Serviços Jurídicos',
        'OUTRO': 'Outros'
      }

      const complaintsByCategory = complaintsByType.map(item => ({
        category: categoryMap[item.type] || item.type,
        count: item._count,
        percentage: totalComplaints > 0 ? Math.round((item._count / totalComplaints) * 100) : 0
      }))

      this.app.log.info('[getDashboardStats] 6. Fetching resolved complaints by month...')
      // 6. Tempo de Resolução por Mês (últimos 6 meses)
      const sixMonthsAgo = new Date()
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

      const resolvedComplaintsByMonth = await this.prisma.complaint.findMany({
        where: {
          tenantId,
          status: 'RESOLVIDA',
          createdAt: {
            gte: sixMonthsAgo
          }
        },
        select: {
          createdAt: true,
          updatedAt: true
        }
      })
      this.app.log.info(`[getDashboardStats] Resolved complaints by month: ${resolvedComplaintsByMonth.length}`)

      // Group by month and calculate avg resolution time
      const monthlyData: Record<string, { total: number; totalHours: number }> = {}

      resolvedComplaintsByMonth.forEach(complaint => {
        const monthKey = format(complaint.createdAt, 'MMMM', { locale: ptBR })
        const resolutionHours = (complaint.updatedAt.getTime() - complaint.createdAt.getTime()) / (1000 * 60 * 60)
        const resolutionDays = resolutionHours / 24

        if (!monthlyData[monthKey]) {
          monthlyData[monthKey] = { total: 0, totalHours: 0 }
        }

        monthlyData[monthKey].total++
        monthlyData[monthKey].totalHours += resolutionDays
      })

      const resolutionTimeByMonth = Object.entries(monthlyData).map(([month, data]) => {
        const avgTime = Number((data.totalHours / data.total).toFixed(1))

        // Definir cor baseada no tempo médio
        let color = 'bg-green-500' // < 4 dias
        if (avgTime >= 6) {
          color = 'bg-red-400'
        } else if (avgTime >= 5) {
          color = 'bg-orange-400'
        } else if (avgTime >= 4) {
          color = 'bg-yellow-400'
        }

        return {
          month,
          avgTime,
          color
        }
      })

      this.app.log.info('[getDashboardStats] ✅ Completed successfully')

      return {
        totalComplaints,
        resolvedComplaints,
        avgResolutionTimeDays,
        averageNPS,
        complaintsByCategory,
        resolutionTimeByMonth
      }
    } catch (error) {
      this.app.log.error({ error }, '[getDashboardStats] ❌ Error')
      throw error
    }
  }
}

// Singleton instance
let reportsServiceInstance: ReportsService | null = null

export function createReportsService(app: FastifyInstance, prisma: PrismaClient): ReportsService {
  if (!reportsServiceInstance) {
    reportsServiceInstance = new ReportsService(app, prisma)
  }
  return reportsServiceInstance
}

export function getReportsService(): ReportsService | null {
  return reportsServiceInstance
}