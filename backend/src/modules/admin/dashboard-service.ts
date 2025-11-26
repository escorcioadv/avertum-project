// Serviço de Dashboard Administrativo

import type { PrismaClient } from '@/generated/prisma'
import type {
  AlertsRequest,
  DashboardAnalytics,
  DashboardOverview,
  DashboardRequest,
  DashboardResponse,
  FinancialMetrics,
  OperationalMetrics,
  PlanMetrics,
  RealTimeMetrics,
  SystemAlert,
  TopPerformers,
  TopPerformersRequest,
} from './dashboard-types'

export class DashboardService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // DASHBOARD PRINCIPAL
  // ================================

  async getDashboardData(options?: {
    request?: DashboardRequest
    tenantId?: string
    isGlobalAdmin?: boolean
  }): Promise<DashboardResponse> {
    const request = options?.request || {}
    const tenantId = options?.tenantId
    const isGlobalAdmin = options?.isGlobalAdmin || false

    const timeframe = request.timeframe || 'month'
    const endDate = request.endDate || new Date()
    const startDate = request.startDate || this.getStartDate(timeframe, endDate)

    const [overview, realTime, analytics, topPerformers, financial, operational] =
      await Promise.all([
        this.getOverview(startDate, endDate, tenantId, isGlobalAdmin),
        this.getRealTimeMetrics(tenantId, isGlobalAdmin),
        this.getAnalytics(timeframe, startDate, endDate, tenantId, isGlobalAdmin),
        this.getTopPerformers({ metric: 'revenue', limit: 10 }, tenantId, isGlobalAdmin),
        this.getFinancialMetrics(startDate, endDate, tenantId),
        this.getOperationalMetrics(startDate, endDate, tenantId),
      ])

    return {
      overview,
      realTime,
      analytics,
      topPerformers,
      financial,
      operational,
      lastUpdated: new Date(),
    }
  }

  // ================================
  // VISÃO GERAL
  // ================================

  async getOverview(
    startDate: Date,
    endDate: Date,
    tenantId?: string,
    isGlobalAdmin?: boolean
  ): Promise<DashboardOverview> {
    const now = new Date()
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)

    // Where clause for tenant isolation
    const whereClause = isGlobalAdmin ? {} : (tenantId ? { tenantId } : {})

    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      cancelledTenants,
      trialTenants,
      newTenantsThisMonth,
      tenantsLastMonth,
      totalUsers,
      totalComplaints,
      totalDocuments,
      totalNpsSurveys,
      activeTenantsToday,
    ] = await Promise.all([
      isGlobalAdmin ? this.prisma.tenant.count() : (tenantId ? 1 : 0),
      isGlobalAdmin ? this.prisma.tenant.count({ where: { status: 'ACTIVE' } }) : (tenantId ? 1 : 0),
      isGlobalAdmin ? this.prisma.tenant.count({ where: { status: 'SUSPENDED' } }) : 0,
      isGlobalAdmin ? this.prisma.tenant.count({ where: { status: 'CANCELLED' } }) : 0,
      isGlobalAdmin ? this.prisma.tenant.count({ where: { status: 'TRIAL' } }) : 0,
      isGlobalAdmin ? this.prisma.tenant.count({
        where: { createdAt: { gte: thisMonth } },
      }) : 0,
      isGlobalAdmin ? this.prisma.tenant.count({
        where: { createdAt: { gte: lastMonth, lt: thisMonth } },
      }) : 0,
      this.prisma.user.count({ where: { status: 'ACTIVE', ...whereClause } }),
      this.prisma.complaint.count({
        where: { createdAt: { gte: startDate, lte: endDate }, ...whereClause },
      }),
      this.prisma.document.count({
        where: { createdAt: { gte: startDate, lte: endDate }, ...whereClause },
      }),
      this.prisma.nPSSurvey.count({
        where: { createdAt: { gte: startDate, lte: endDate }, ...whereClause },
      }),
      this.getActiveTenantsToday(tenantId, isGlobalAdmin),
    ])

    // Calcular taxa de churn
    const churnRate =
      tenantsLastMonth > 0 ? ((tenantsLastMonth - activeTenants) / tenantsLastMonth) * 100 : 0

    // Calcular métricas de receita
    const revenue = await this.calculateRevenueMetrics(tenantId, isGlobalAdmin)

    return {
      tenants: {
        total: totalTenants,
        active: activeTenants,
        suspended: suspendedTenants,
        cancelled: cancelledTenants,
        trial: trialTenants,
        newThisMonth: newTenantsThisMonth,
        churnRate: Math.round(churnRate * 100) / 100,
      },
      revenue,
      usage: {
        totalUsers,
        totalComplaints,
        totalDocuments,
        totalNpsSurveys,
        totalStorageGB: 0, // TODO: Implementar cálculo de storage
      },
      activity: {
        activeTenantsToday,
        totalActionsToday: await this.getTotalActionsToday(),
        avgDailyActions: await this.getAvgDailyActions(),
        peakUsageHour: await this.getPeakUsageHour(),
      },
    }
  }

  // ================================
  // MÉTRICAS EM TEMPO REAL
  // ================================

  async getRealTimeMetrics(tenantId?: string, isGlobalAdmin?: boolean): Promise<RealTimeMetrics> {
    // Where clause for tenant isolation
    const whereClause = isGlobalAdmin ? {} : (tenantId ? { tenantId } : {})

    const activeUsers = await this.prisma.user.count({
      where: {
        status: 'ACTIVE',
        lastLoginAt: {
          gte: new Date(Date.now() - 15 * 60 * 1000), // Últimos 15 minutos
        },
        ...whereClause
      },
    })

    const activeTenantsNow = await this.getActiveTenantsToday(tenantId, isGlobalAdmin)

    const alerts = await this.getSystemAlerts({}, tenantId, isGlobalAdmin)

    return {
      timestamp: new Date(),
      activeUsers,
      activeTenantsNow,
      queueSizes: {
        emails: 0, // TODO: Implementar com sistema de filas
        notifications: 0,
        pdfGeneration: 0,
        dataExport: 0,
      },
      systemHealth: {
        cpu: 45, // TODO: Implementar métricas reais do sistema
        memory: 60,
        disk: 30,
        database: {
          connections: 12,
          avgQueryTime: 15,
        },
      },
      alerts,
    }
  }

  // ================================
  // ANALYTICS
  // ================================

  async getAnalytics(
    timeframe: 'hour' | 'day' | 'week' | 'month' | 'year',
    startDate: Date,
    endDate: Date,
    tenantId?: string,
    isGlobalAdmin?: boolean
  ): Promise<DashboardAnalytics> {
    // Implementação simplificada - em produção, usar agregações mais sofisticadas
    const data = []
    const interval = this.getInterval(timeframe)

    // Where clause for tenant isolation
    const whereClause = isGlobalAdmin ? {} : (tenantId ? { tenantId } : {})

    let currentDate = new Date(startDate)
    while (currentDate <= endDate) {
      const nextDate = new Date(currentDate.getTime() + interval)

      const [newTenants, complaints, documents, nps] = await Promise.all([
        isGlobalAdmin ? this.prisma.tenant.count({
          where: {
            createdAt: { gte: currentDate, lt: nextDate },
          },
        }) : 0,
        this.prisma.complaint.count({
          where: {
            createdAt: { gte: currentDate, lt: nextDate },
            ...whereClause
          },
        }),
        this.prisma.document.count({
          where: {
            createdAt: { gte: currentDate, lt: nextDate },
            ...whereClause
          },
        }),
        this.prisma.nPSSurvey.count({
          where: {
            createdAt: { gte: currentDate, lt: nextDate },
            ...whereClause
          },
        }),
      ])

      data.push({
        timestamp: new Date(currentDate),
        tenants: {
          new: newTenants,
          cancelled: 0, // TODO: Implementar
          upgraded: 0, // TODO: Implementar
          downgraded: 0, // TODO: Implementar
        },
        revenue: {
          amount: 0, // TODO: Implementar
          growth: 0, // TODO: Implementar
        },
        usage: {
          complaints,
          documents,
          nps,
          activeUsers: 0, // TODO: Implementar
        },
        performance: {
          avgResponseTime: 150, // TODO: Implementar métricas reais
          errorRate: 0.02,
          uptime: 99.9,
        },
      })

      currentDate = nextDate
    }

    return {
      timeframe,
      data,
    }
  }

  // ================================
  // TOP PERFORMERS
  // ================================

  async getTopPerformers(
    request: TopPerformersRequest,
    tenantId?: string,
    isGlobalAdmin?: boolean
  ): Promise<TopPerformers> {
    const limit = request.limit || 10

    // If not SUPER_ADMIN, return limited data
    if (!isGlobalAdmin) {
      return {
        tenants: {
          byRevenue: [],
          byUsage: [],
          byGrowth: []
        },
        plans: {
          byRevenue: [],
          byAdoption: [],
          byRetention: []
        }
      }
    }

    // Top tenants por receita (simulado)
    const tenantsByRevenue = await this.prisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      take: limit,
      orderBy: { createdAt: 'desc' }, // TODO: Ordenar por receita real
    })

    // Top tenants por uso
    const tenantsByUsage = await this.prisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      include: {
        _count: {
          select: {
            complaints: true,
            users: true,
          },
        },
      },
      take: limit,
      orderBy: {
        complaints: {
          _count: 'desc',
        },
      },
    })

    // Métricas de planos
    const plans = await this.prisma.plan.findMany({
      where: { active: true },
    })

    const planMetrics: PlanMetrics[] = []
    for (const plan of plans) {
      const tenants = await this.prisma.tenant.findMany({
        where: { plan: plan.name },
        include: {
          _count: {
            select: {
              users: true,
              complaints: true,
              documents: true,
            },
          },
        },
      })

      const totalTenants = tenants.length
      const activeTenants = tenants.filter((t) => t.status === 'ACTIVE').length
      const trialTenants = tenants.filter((t) => t.status === 'TRIAL').length

      planMetrics.push({
        planName: plan.name,
        totalTenants,
        activeTenants,
        trialTenants,
        monthlyRevenue: activeTenants * Number(plan.monthlyPrice),
        averageUsage: {
          users: tenants.reduce((sum, t) => sum + t._count.users, 0) / totalTenants || 0,
          complaints: tenants.reduce((sum, t) => sum + t._count.complaints, 0) / totalTenants || 0,
          documents: tenants.reduce((sum, t) => sum + t._count.documents, 0) / totalTenants || 0,
          storage: 0, // TODO: Implementar
        },
        utilizationRate: 0, // TODO: Implementar
        churnRate: 0, // TODO: Implementar
        conversionRate: 0, // TODO: Implementar
      })
    }

    return {
      tenants: {
        byRevenue: tenantsByRevenue.map((t) => ({
          tenantId: t.id,
          tenantName: t.name,
          monthlyRevenue: 0, // TODO: Calcular receita real
          plan: t.plan || 'N/A',
        })),
        byUsage: tenantsByUsage.map((t) => ({
          tenantId: t.id,
          tenantName: t.name,
          totalActions: t._count.complaints,
          activeUsers: t._count.users,
        })),
        byGrowth: [], // TODO: Implementar
      },
      plans: {
        byRevenue: planMetrics.sort((a, b) => b.monthlyRevenue - a.monthlyRevenue),
        byAdoption: planMetrics.sort((a, b) => b.totalTenants - a.totalTenants),
        byRetention: planMetrics.sort((a, b) => b.churnRate - a.churnRate),
      },
    }
  }

  // ================================
  // MÉTRICAS FINANCEIRAS
  // ================================

  async getFinancialMetrics(
    _startDate: Date,
    _endDate: Date,
    tenantId?: string
  ): Promise<FinancialMetrics> {
    const plans = await this.prisma.plan.findMany()
    const planMap = new Map(plans.map((p) => [p.name, p]))

    // Where clause for tenant isolation
    const whereClause = tenantId ? { id: tenantId, status: 'ACTIVE' as const } : { status: 'ACTIVE' as const }

    const activeTenantsWithPlans = await this.prisma.tenant.findMany({
      where: whereClause,
      select: {
        plan: true
      },
    })

    // Calcular MRR atual
    const currentMonthlyRevenue = activeTenantsWithPlans.reduce((sum, tenant) => {
      const plan = tenant.plan ? planMap.get(tenant.plan) : null
      return sum + (plan ? Number(plan.monthlyPrice) : 0)
    }, 0)

    const currentQuarterlyRevenue = currentMonthlyRevenue * 3
    const currentYearlyRevenue = currentMonthlyRevenue * 12

    return {
      revenue: {
        current: {
          monthly: currentMonthlyRevenue,
          quarterly: currentQuarterlyRevenue,
          yearly: currentYearlyRevenue,
        },
        projected: {
          monthly: currentMonthlyRevenue * 1.1, // Crescimento projetado de 10%
          quarterly: currentQuarterlyRevenue * 1.1,
          yearly: currentYearlyRevenue * 1.1,
        },
        growth: {
          mom: 5.5, // TODO: Calcular crescimento real
          qoq: 12.3,
          yoy: 35.7,
        },
      },
      churn: {
        rate: 2.5, // TODO: Calcular taxa real de churn
        value: currentMonthlyRevenue * 0.025,
        reasons: [
          { reason: 'Preço', count: 5, revenueImpact: 500 },
          { reason: 'Funcionalidade', count: 3, revenueImpact: 300 },
          { reason: 'Suporte', count: 2, revenueImpact: 200 },
        ],
      },
      ltv: {
        average: 2400, // TODO: Calcular LTV real
        byPlan: {
          basic: 1200,
          standard: 2400,
          premium: 4800,
          enterprise: 9600,
        },
        trend: [], // TODO: Implementar tendência
      },
      cac: {
        average: 150, // TODO: Calcular CAC real
        byChannel: {
          organic: 50,
          paid: 200,
          referral: 75,
        },
        trend: [], // TODO: Implementar tendência
      },
    }
  }

  // ================================
  // MÉTRICAS OPERACIONAIS
  // ================================

  async getOperationalMetrics(
    _startDate: Date,
    _endDate: Date,
    tenantId?: string
  ): Promise<OperationalMetrics> {
    // Where clause for tenant isolation
    const whereClause = tenantId ? { tenantId } : {}

    return {
      support: {
        totalTickets: 0, // TODO: Implementar sistema de tickets
        openTickets: 0,
        avgResolutionTime: 0,
        satisfactionScore: 0,
        ticketsByPriority: {},
      },
      system: {
        uptime: 99.9,
        avgResponseTime: 150,
        errorRate: 0.02,
        throughput: 250,
        concurrentUsers: await this.prisma.user.count({
          where: {
            status: 'ACTIVE',
            lastLoginAt: {
              gte: new Date(Date.now() - 15 * 60 * 1000),
            },
            ...whereClause
          },
        }),
      },
      features: {
        adoption: [], // TODO: Implementar métricas de features
        popular: [],
      },
    }
  }

  // ================================
  // ALERTAS DO SISTEMA
  // ================================

  async getSystemAlerts(
    request: AlertsRequest = {},
    tenantId?: string,
    isGlobalAdmin?: boolean
  ): Promise<SystemAlert[]> {
    // Implementação simplificada - em produção, ter sistema real de alertas
    const alerts: SystemAlert[] = []

    // Only SUPER_ADMIN can see global alerts
    if (!isGlobalAdmin) {
      return []
    }

    // Verificar tenants com problemas
    const suspendedCount = await this.prisma.tenant.count({
      where: { status: 'SUSPENDED' },
    })

    if (suspendedCount > 0) {
      alerts.push({
        id: 'suspended-tenants',
        type: 'WARNING',
        severity: 'MEDIUM',
        title: 'Tenants Suspensos',
        message: `${suspendedCount} tenant(s) estão suspensos`,
        source: 'tenant-monitor',
        createdAt: new Date(),
        acknowledged: false,
      })
    }

    // Verificar crescimento anormal
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const newTenantsToday = await this.prisma.tenant.count({
      where: { createdAt: { gte: today } },
    })

    if (newTenantsToday > 10) {
      alerts.push({
        id: 'high-signup',
        type: 'INFO',
        severity: 'LOW',
        title: 'Alto Crescimento',
        message: `${newTenantsToday} novos tenants hoje`,
        source: 'growth-monitor',
        createdAt: new Date(),
        acknowledged: false,
      })
    }

    return alerts.slice(0, request.limit || 10)
  }

  // ================================
  // MÉTODOS AUXILIARES
  // ================================

  private async calculateRevenueMetrics(
    tenantId?: string,
    isGlobalAdmin?: boolean
  ): Promise<DashboardOverview['revenue']> {
    const plans = await this.prisma.plan.findMany()
    const planMap = new Map(plans.map((p) => [p.name, p]))

    // Where clause for tenant isolation
    const whereClause = isGlobalAdmin ? { status: 'ACTIVE' as const } : (tenantId ? { id: tenantId, status: 'ACTIVE' as const } : { status: 'ACTIVE' as const })

    const activeTenantsWithPlans = await this.prisma.tenant.findMany({
      where: whereClause,
      select: {
        plan: true
      },
    })

    const mrr = activeTenantsWithPlans.reduce((sum, tenant) => {
      const plan = tenant.plan ? planMap.get(tenant.plan) : null
      return sum + (plan ? Number(plan.monthlyPrice) : 0)
    }, 0)

    const totalTenants = activeTenantsWithPlans.length
    const avgRevenuePerTenant = totalTenants > 0 ? mrr / totalTenants : 0

    return {
      mrr,
      arr: mrr * 12,
      totalRevenue: mrr, // TODO: Implementar receita total acumulada
      avgRevenuePerTenant,
      revenueGrowth: 5.5, // TODO: Calcular crescimento real
    }
  }

  private async getActiveTenantsToday(tenantId?: string, isGlobalAdmin?: boolean): Promise<number> {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    // If not SUPER_ADMIN, return 1 if they have activity, 0 otherwise
    if (!isGlobalAdmin && tenantId) {
      const hasActivity = await this.prisma.tenant.count({
        where: {
          id: tenantId,
          OR: [
            { complaints: { some: { createdAt: { gte: today } } } },
            { documents: { some: { createdAt: { gte: today } } } },
            { npsSurveys: { some: { createdAt: { gte: today } } } },
          ],
        },
      })
      return hasActivity > 0 ? 1 : 0
    }

    // SUPER_ADMIN - count all active tenants today
    const activeToday = await this.prisma.tenant.count({
      where: {
        OR: [
          { complaints: { some: { createdAt: { gte: today } } } },
          { documents: { some: { createdAt: { gte: today } } } },
          { npsSurveys: { some: { createdAt: { gte: today } } } },
        ],
      },
    })

    return activeToday
  }

  private async getTotalActionsToday(): Promise<number> {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    return await this.prisma.auditLog.count({
      where: { timestamp: { gte: today } },
    })
  }

  private async getAvgDailyActions(): Promise<number> {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const totalActions = await this.prisma.auditLog.count({
      where: { timestamp: { gte: thirtyDaysAgo } },
    })

    return Math.round(totalActions / 30)
  }

  private async getPeakUsageHour(): Promise<number> {
    // Implementação simplificada - retorna hora do pico baseado em estatísticas gerais
    return 14 // 14h (2PM) é geralmente o pico
  }

  private getStartDate(timeframe: string, endDate: Date): Date {
    const date = new Date(endDate)
    switch (timeframe) {
      case 'hour':
        date.setHours(date.getHours() - 24)
        break
      case 'day':
        date.setDate(date.getDate() - 7)
        break
      case 'week':
        date.setDate(date.getDate() - 30)
        break
      case 'month':
        date.setMonth(date.getMonth() - 12)
        break
      case 'year':
        date.setFullYear(date.getFullYear() - 5)
        break
    }
    return date
  }

  private getInterval(timeframe: string): number {
    switch (timeframe) {
      case 'hour':
        return 60 * 60 * 1000 // 1 hora
      case 'day':
        return 24 * 60 * 60 * 1000 // 1 dia
      case 'week':
        return 7 * 24 * 60 * 60 * 1000 // 1 semana
      case 'month':
        return 30 * 24 * 60 * 60 * 1000 // 1 mês (aproximado)
      case 'year':
        return 365 * 24 * 60 * 60 * 1000 // 1 ano
      default:
        return 24 * 60 * 60 * 1000 // Padrão: 1 dia
    }
  }
}
