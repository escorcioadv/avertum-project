import { apiClient } from './api'

export interface DashboardStats {
  complaints: {
    total: number
    open: number
    resolved: number
    overdue: number
    thisMonth: string
  }
  documents: {
    total: number
    templates: number
    generated: number
    signed: number
    thisMonth: string
  }
  nps: {
    score: number
    responses: number
    promoters: number
    detractors: number
    thisMonth: string
  }
  clients: {
    total: number
    active: number
    newThisMonth: number
    retention: number
    thisMonth: string
  }
  users: {
    total: number
    active: number
    newThisMonth: number
  }
}

export interface AdminDashboardStats {
  totalTenants: number
  activeTenants: number
  mrr: number
  churnRate: number
  newTenantsThisMonth: number
  totalUsers: number
  totalComplaints: number
  totalDocuments: number
  totalRevenue: number
  activeUsers: number
  resolvedComplaints: number
  pendingDocuments: number
  averageNPS: number
}

export interface DashboardAnalytics {
  timeframe: 'hour' | 'day' | 'week' | 'month' | 'year'
  data: Array<{
    timestamp: string
    tenants: {
      new: number
      cancelled: number
      upgraded: number
      downgraded: number
    }
    revenue: {
      amount: number
      growth: number
    }
    usage: {
      complaints: number
      documents: number
      nps: number
      activeUsers: number
    }
    performance: {
      avgResponseTime: number
      errorRate: number
      uptime: number
    }
  }>
}

class DashboardService {
  // Estatísticas para tenant específico (dashboard principal das clínicas)
  async getTenantStats(): Promise<DashboardStats> {
    try {
      // Primeiro vou tentar buscar dados específicos por módulo
      const [complaints, documents, nps] = await Promise.allSettled([
        this.getComplaintStats(),
        this.getDocumentStats(),
        this.getNPSStats(),
      ])

      const complaintData = complaints.status === 'fulfilled' ? complaints.value : this.getDefaultComplaintStats()
      const documentData = documents.status === 'fulfilled' ? documents.value : this.getDefaultDocumentStats()
      const npsData = nps.status === 'fulfilled' ? nps.value : this.getDefaultNPSStats()

      return {
        complaints: complaintData,
        documents: documentData,
        nps: npsData,
        clients: this.getDefaultClientStats(),
        users: this.getDefaultUserStats(),
      }
    } catch (error) {
      console.error('Erro ao buscar estatísticas do tenant:', error)
      // Retorna dados padrão em caso de erro
      return this.getDefaultStats()
    }
  }

  // Estatísticas para super admin (visão global do sistema)
  async getAdminStats(): Promise<AdminDashboardStats> {
    try {
      const response = await apiClient.get<{ success: boolean; data: AdminDashboardStats }>('/admin/dashboard/stats')
      return response.data.data
    } catch (error) {
      console.error('Erro ao buscar estatísticas do admin:', error)
      // Retorna dados padrão em caso de erro
      return {
        totalTenants: 0,
        activeTenants: 0,
        mrr: 0,
        churnRate: 0,
        newTenantsThisMonth: 0,
        totalUsers: 0,
        totalComplaints: 0,
        totalDocuments: 0,
        totalRevenue: 0,
        activeUsers: 0,
        resolvedComplaints: 0,
        pendingDocuments: 0,
        averageNPS: 0,
      }
    }
  }

  // Analytics temporais
  async getAnalytics(timeframe: 'hour' | 'day' | 'week' | 'month' | 'year' = 'month'): Promise<DashboardAnalytics> {
    try {
      const response = await apiClient.get<{ success: boolean; data: DashboardAnalytics }>(`/admin/dashboard/analytics?timeframe=${timeframe}`)
      return response.data.data
    } catch (error) {
      console.error('Erro ao buscar analytics:', error)
      return {
        timeframe,
        data: [],
      }
    }
  }

  // Buscar estatísticas de reclamações
  private async getComplaintStats() {
    try {
      const response = await apiClient.get<{ success: boolean; data: any }>('/complaints/stats')
      const data = response.data.data

      return {
        total: data.total || 0,
        open: data.open || 0,
        resolved: data.resolved || 0,
        overdue: data.overdue || 0,
        thisMonth: data.thisMonth || '+0%',
      }
    } catch (error) {
      throw error
    }
  }

  // Buscar estatísticas de documentos
  private async getDocumentStats() {
    try {
      const response = await apiClient.get<{ success: boolean; data: any }>('/documents/stats')
      const data = response.data.data

      return {
        total: data.total || 0,
        templates: data.templates || 0,
        generated: data.generated || 0,
        signed: data.signed || 0,
        thisMonth: data.thisMonth || '+0%',
      }
    } catch (error) {
      throw error
    }
  }

  // Buscar estatísticas de NPS
  private async getNPSStats() {
    try {
      const response = await apiClient.get<{ success: boolean; data: any }>('/nps/stats')
      const data = response.data.data

      return {
        score: data.score || 0,
        responses: data.responses || 0,
        promoters: data.promoters || 0,
        detractors: data.detractors || 0,
        thisMonth: data.thisMonth || '+0',
      }
    } catch (error) {
      throw error
    }
  }

  // Dados padrão para reclamações
  private getDefaultComplaintStats() {
    return {
      total: 0,
      open: 0,
      resolved: 0,
      overdue: 0,
      thisMonth: '+0%',
    }
  }

  // Dados padrão para documentos
  private getDefaultDocumentStats() {
    return {
      total: 0,
      templates: 0,
      generated: 0,
      signed: 0,
      thisMonth: '+0%',
    }
  }

  // Dados padrão para NPS
  private getDefaultNPSStats() {
    return {
      score: 0,
      responses: 0,
      promoters: 0,
      detractors: 0,
      thisMonth: '+0',
    }
  }

  // Dados padrão para clientes (por enquanto)
  private getDefaultClientStats() {
    return {
      total: 0,
      active: 0,
      newThisMonth: 0,
      retention: 0,
      thisMonth: '+0%',
    }
  }

  // Dados padrão para usuários (por enquanto)
  private getDefaultUserStats() {
    return {
      total: 0,
      active: 0,
      newThisMonth: 0,
    }
  }

  // Todos os dados padrão
  private getDefaultStats(): DashboardStats {
    return {
      complaints: this.getDefaultComplaintStats(),
      documents: this.getDefaultDocumentStats(),
      nps: this.getDefaultNPSStats(),
      clients: this.getDefaultClientStats(),
      users: this.getDefaultUserStats(),
    }
  }
}

export const dashboardService = new DashboardService()