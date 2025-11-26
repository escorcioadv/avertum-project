import { apiClient } from './api'

// ================================
// TYPES
// ================================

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

export interface ReportFilters {
  startDate?: Date
  endDate?: Date
  userId?: string
  status?: string[]
  type?: string[]
  priority?: string[]
  category?: string[]
}

export interface ReportType {
  type: string
  title: string
  description: string
  icon: string
  color: string
  permissions: string[]
  formats: string[]
  templates: string[]
  category: string
}

export interface ReportCategory {
  id: string
  name: string
  description: string
}

export interface ReportTypesResponse {
  reportTypes: ReportType[]
  categories: ReportCategory[]
}

export interface ReportHistory {
  id: string
  type: string
  title: string
  format: string
  status: string
  generatedAt: string
  generatedBy: {
    id: string
    name: string
    email: string
  }
  fileSize?: number
  downloadUrl?: string
}

export interface ReportHistoryResponse {
  reports: ReportHistory[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface GenerateReportRequest {
  config: ReportConfig
  filters: ReportFilters
}

// ================================
// SERVICE
// ================================

export class ReportsService {
  /**
   * Generate a report
   */
  async generateReport(request: GenerateReportRequest): Promise<{ blob: Blob; isEmpty: boolean }> {
    const response = await apiClient.post('/reports/generate', request, {
      responseType: 'blob'
    })

    // Check if the blob is actually an error response (JSON)
    const blob = response.data as Blob
    if (blob.type === 'application/json') {
      // This is an error response, parse it
      const text = await blob.text()
      const errorData = JSON.parse(text)
      throw new Error(errorData.error || 'Erro ao gerar relatório')
    }

    // Check if report is empty from header
    const isEmpty = response.headers['x-report-empty'] === 'true'

    return {
      blob,
      isEmpty
    }
  }

  /**
   * Get available report types
   */
  async getReportTypes(category?: string): Promise<ReportTypesResponse> {
    const params = category ? { category } : {}
    const response = await apiClient.get('/reports/types', { params })
    return response.data as ReportTypesResponse
  }

  /**
   * Get report generation history
   */
  async getReportHistory(params: {
    page?: number
    limit?: number
    type?: string
    startDate?: string
    endDate?: string
  } = {}): Promise<ReportHistoryResponse> {
    const response = await apiClient.get('/reports/history', { params })
    return response.data as ReportHistoryResponse
  }

  /**
   * Download generated report file
   */
  async downloadReport(fileName: string, blob: Blob): Promise<void> {
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  }

  /**
   * Generate and download report in one action
   */
  async generateAndDownloadReport(
    config: ReportConfig,
    filters: ReportFilters
  ): Promise<{ isEmpty: boolean }> {
    try {
      const { blob, isEmpty } = await this.generateReport({ config, filters })

      // Generate filename
      const timestamp = new Date().toISOString().split('T')[0]
      const sanitizedTitle = config.title.replace(/[^a-zA-Z0-9]/g, '_')
      const extension = config.format === 'excel' ? 'xlsx' : config.format
      const fileName = `${sanitizedTitle}_${timestamp}.${extension}`

      await this.downloadReport(fileName, blob)

      return { isEmpty }
    } catch (error) {
      console.error('Error generating report:', error)
      throw error
    }
  }

  /**
   * Get dashboard statistics for reports page
   */
  async getReportStats(filters?: {
    startDate?: string
    endDate?: string
    period?: '7d' | '30d' | '90d' | 'custom'
  }): Promise<{
    totalComplaints: number
    resolvedComplaints: number
    avgResolutionTime: number
    averageNPS: number
    complaintsByCategory: Array<{
      category: string
      count: number
      percentage: number
    }>
    resolutionTimeByMonth: Array<{
      month: string
      avgTime: number
      color?: string
    }>
    satisfactionTrend: Array<{
      month: string
      score: number
      surveys: number
    }>
    documentStats: {
      totalDocuments: number
      templatesUsed: number
      averageCompletionTime: number
      completionRate: number
    }
  }> {
    const response = await apiClient.get('/reports/stats', {
      params: filters
    })
    return response.data as {
      totalComplaints: number
      resolvedComplaints: number
      avgResolutionTime: number
      averageNPS: number
      complaintsByCategory: Array<{ category: string; count: number; percentage: number }>
      resolutionTimeByMonth: Array<{ month: string; avgTime: number; color?: string }>
      satisfactionTrend: Array<{ month: string; score: number; surveys: number }>
      documentStats: { totalDocuments: number; templatesUsed: number; averageCompletionTime: number; completionRate: number }
    }
  }

  /**
   * Get complaints data for charts
   */
  async getComplaintsData(filters?: ReportFilters) {
    const response = await apiClient.get('/reports/data/complaints', {
      params: filters
    })
    return response.data
  }

  /**
   * Get documents data for charts
   */
  async getDocumentsData(filters?: ReportFilters) {
    const response = await apiClient.get('/reports/data/documents', {
      params: filters
    })
    return response.data
  }

  /**
   * Get NPS data for charts
   */
  async getNPSData(filters?: ReportFilters) {
    const response = await apiClient.get('/reports/data/nps', {
      params: filters
    })
    return response.data
  }

  /**
   * Get education data for charts
   */
  async getEducationData(filters?: ReportFilters) {
    const response = await apiClient.get('/reports/data/education', {
      params: filters
    })
    return response.data
  }

  /**
   * Schedule automated report
   */
  async scheduleReport(config: {
    title: string
    type: string
    frequency: 'daily' | 'weekly' | 'monthly'
    recipients: string[]
    format: string
    filters: ReportFilters
    isActive: boolean
  }) {
    const response = await apiClient.post('/reports/schedule', config)
    return response.data
  }

  /**
   * Get scheduled reports
   */
  async getScheduledReports() {
    const response = await apiClient.get('/reports/scheduled')
    return response.data
  }

  /**
   * Update scheduled report
   */
  async updateScheduledReport(reportId: string, updates: any) {
    const response = await apiClient.patch(`/reports/scheduled/${reportId}`, updates)
    return response.data
  }

  /**
   * Cancel scheduled report
   */
  async cancelScheduledReport(reportId: string): Promise<void> {
    await apiClient.delete(`/reports/scheduled/${reportId}`)
  }

  /**
   * Preview report data without generating file
   */
  async previewReport(config: ReportConfig, filters: ReportFilters) {
    const response = await apiClient.post('/reports/preview', {
      config,
      filters
    })
    return response.data
  }

  /**
   * Export custom data
   */
  async exportCustomData(config: {
    type: 'complaints' | 'documents' | 'nps' | 'education'
    format: 'csv' | 'excel'
    filters: ReportFilters
    fields: string[]
  }): Promise<Blob> {
    const response = await apiClient.post('/reports/export-custom', config, {
      responseType: 'blob'
    })
    return response.data as Blob
  }

  /**
   * Validate report configuration
   */
  async validateReportConfig(config: ReportConfig, filters: ReportFilters): Promise<{
    isValid: boolean
    errors: string[]
    warnings: string[]
    estimatedSize: string
    estimatedTime: string
  }> {
    const response = await apiClient.post('/reports/validate', {
      config,
      filters
    })
    return response.data as { isValid: boolean; errors: string[]; warnings: string[]; estimatedSize: string; estimatedTime: string }
  }

  /**
   * Get predefined report templates
   */
  getReportTemplates(): Record<string, Partial<ReportConfig>> {
    return {
      complaints_summary: {
        title: 'Resumo de Reclamações',
        type: 'complaints',
        format: 'pdf',
        template: 'summary',
        includeCharts: true,
        groupBy: 'status'
      },
      complaints_detailed: {
        title: 'Relatório Detalhado de Reclamações',
        type: 'complaints',
        format: 'excel',
        template: 'detailed',
        includeCharts: true,
        groupBy: 'month'
      },
      nps_analysis: {
        title: 'Análise de Satisfação (NPS)',
        type: 'nps',
        format: 'pdf',
        template: 'summary',
        includeCharts: true,
        groupBy: 'month'
      },
      documents_status: {
        title: 'Status dos Documentos',
        type: 'documents',
        format: 'excel',
        template: 'detailed',
        includeCharts: false
      },
      education_progress: {
        title: 'Progresso Educacional',
        type: 'education',
        format: 'pdf',
        template: 'summary',
        includeCharts: true
      },
      analytics_executive: {
        title: 'Relatório Executivo',
        type: 'analytics',
        format: 'pdf',
        template: 'executive',
        includeCharts: true,
        groupBy: 'month'
      }
    }
  }
}

// Export singleton instance
export const reportsService = new ReportsService()