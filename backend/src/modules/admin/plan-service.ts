// Serviço de Gestão de Planos

import type { Plan, PrismaClient } from '@/generated/prisma'
import {
  type CreatePlanRequest,
  type CreatePlanResponse,
  type DowngradeTenantRequest,
  type DowngradeTenantResponse,
  type PlanAnalytics,
  type PlanComparison,
  type PlanData,
  type PlanDetailResponse,
  type PlanError,
  PlanErrorCode,
  type PlanListResponse,
  type TenantPlanCompatibility,
  type UpdatePlanRequest,
  type UpdatePlanResponse,
  type UpgradeAnalysisResponse,
  type UpgradeTenantRequest,
  type UpgradeTenantResponse,
} from './plan-types'

export class PlanService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // CRUD DE PLANOS
  // ================================

  async getAllPlans(activeOnly: boolean = false): Promise<PlanListResponse> {
    const where = activeOnly ? { active: true } : {}

    const plans = await this.prisma.plan.findMany({
      where,
      orderBy: [{ popular: 'desc' }, { price: 'asc' }],
    })

    return {
      plans: plans.map((plan) => this.mapToPlanData(plan)),
    }
  }

  async getPlanById(planId: string): Promise<PlanDetailResponse> {
    const plan = await this.prisma.plan.findUnique({
      where: { id: planId },
    })

    if (!plan) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Plan not found', 404)
    }

    // Buscar quantos tenants usam este plano
    const tenantCount = await this.prisma.tenant.count({
      where: { plan: plan.name },
    })

    // Calcular receita estimada
    const revenue = {
      total: tenantCount * Number(plan.price),
    }

    return {
      plan: this.mapToPlanData(plan),
      tenantCount,
      revenue,
    }
  }

  async getPlanByName(planName: string): Promise<PlanData> {
    const plan = await this.prisma.plan.findUnique({
      where: { name: planName },
    })

    if (!plan) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Plan not found', 404)
    }

    return this.mapToPlanData(plan)
  }

  async createPlan(data: CreatePlanRequest, adminUserId: string): Promise<CreatePlanResponse> {
    // Verificar se o nome do plano já existe
    const existingPlan = await this.prisma.plan.findUnique({
      where: { name: data.name },
    })

    if (existingPlan) {
      throw this.createPlanError(
        PlanErrorCode.PLAN_NAME_EXISTS,
        'A plan with this name already exists',
        409
      )
    }

    try {
      const plan = await this.prisma.plan.create({
        data: {
          name: data.name,
          displayName: data.displayName,
          description: data.description,
          price: data.price,
          billingCycle: data.billingCycle,
          currency: data.currency || 'BRL',
          maxUsers: data.maxUsers,
          maxComplaints: data.maxComplaints,
          maxDocuments: data.maxDocuments,
          maxNpsSurveys: data.maxNpsSurveys,
          maxStorageGB: data.maxStorageGB,
          maxWhatsappSends: data.maxWhatsappSends,
          maxActiveCourses: data.maxActiveCourses,
          features: data.features,
          trialDays: data.trialDays || 30,
          popular: data.popular || false,
          enterprise: data.enterprise || false,
          active: data.active !== false,
        },
      })

      // Log da ação
      await this.logAuditAction('PLAN', 'create', 'plan', plan.id, adminUserId, null, plan)

      return {
        plan: this.mapToPlanData(plan),
        message: 'Plan created successfully',
      }
    } catch (error) {
      console.error('Create plan error:', error)
      throw this.createPlanError(PlanErrorCode.INVALID_PLAN_DATA, 'Failed to create plan', 500)
    }
  }

  async updatePlan(
    planId: string,
    data: UpdatePlanRequest,
    adminUserId: string
  ): Promise<UpdatePlanResponse> {
    const existingPlan = await this.prisma.plan.findUnique({
      where: { id: planId },
    })

    if (!existingPlan) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Plan not found', 404)
    }

    try {
      const updatedPlan = await this.prisma.plan.update({
        where: { id: planId },
        data: {
          displayName: data.displayName,
          description: data.description,
          price: data.price,
          billingCycle: data.billingCycle,
          currency: data.currency,
          maxUsers: data.maxUsers,
          maxComplaints: data.maxComplaints,
          maxDocuments: data.maxDocuments,
          maxNpsSurveys: data.maxNpsSurveys,
          maxStorageGB: data.maxStorageGB,
          maxWhatsappSends: data.maxWhatsappSends,
          maxActiveCourses: data.maxActiveCourses,
          features: data.features,
          trialDays: data.trialDays,
          popular: data.popular,
          enterprise: data.enterprise,
          active: data.active,
        },
      })

      // Log da ação
      await this.logAuditAction(
        'PLAN',
        'update',
        'plan',
        planId,
        adminUserId,
        existingPlan,
        updatedPlan
      )

      return {
        plan: this.mapToPlanData(updatedPlan),
        message: 'Plan updated successfully',
      }
    } catch (error) {
      console.error('Update plan error:', error)
      throw this.createPlanError(PlanErrorCode.INVALID_PLAN_DATA, 'Failed to update plan', 500)
    }
  }

  async deletePlan(planId: string, adminUserId: string): Promise<void> {
    const plan = await this.prisma.plan.findUnique({
      where: { id: planId },
    })

    if (!plan) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Plan not found', 404)
    }

    // Verificar se há tenants usando este plano
    const tenantCount = await this.prisma.tenant.count({
      where: { plan: plan.name },
    })

    if (tenantCount > 0) {
      throw this.createPlanError(
        PlanErrorCode.PLAN_IN_USE,
        `Cannot delete plan. ${tenantCount} tenants are currently using this plan`,
        400
      )
    }

    try {
      await this.prisma.plan.delete({
        where: { id: planId },
      })

      // Log da ação
      await this.logAuditAction('PLAN', 'delete', 'plan', planId, adminUserId, plan, null)
    } catch (error) {
      console.error('Delete plan error:', error)
      throw this.createPlanError(PlanErrorCode.INVALID_PLAN_DATA, 'Failed to delete plan', 500)
    }
  }

  // ================================
  // UPGRADE/DOWNGRADE DE TENANTS
  // ================================

  async upgradeTenant(
    tenantId: string,
    data: UpgradeTenantRequest,
    adminUserId: string
  ): Promise<UpgradeTenantResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Tenant not found', 404)
    }

    const newPlan = await this.getPlanByName(data.newPlan)
    const currentPlan = await this.getPlanByName(tenant.plan)

    // Verificar se é realmente um upgrade (preço maior)
    if (newPlan.monthlyPrice <= currentPlan.monthlyPrice) {
      throw this.createPlanError(
        PlanErrorCode.DOWNGRADE_NOT_ALLOWED,
        'Target plan is not an upgrade',
        400
      )
    }

    try {
      const updatedTenant = await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          plan: data.newPlan,
          planLimits: {
            usuarios: newPlan.maxUsers,
            reclamacoes_mes: newPlan.maxComplaints,
            documentos_mes: newPlan.maxDocuments,
            nps_mes: newPlan.maxNpsSurveys,
            armazenamento_gb: newPlan.maxStorageGB,
            whatsapp_envios: newPlan.maxWhatsappSends,
            cursos_ativos: newPlan.maxActiveCourses,
          },
        },
      })

      // Log da ação
      await this.logAuditAction(
        'TENANT',
        'upgrade',
        'tenant',
        tenantId,
        adminUserId,
        { plan: tenant.plan },
        { plan: data.newPlan }
      )

      return {
        tenant: updatedTenant,
        previousPlan: currentPlan,
        newPlan: newPlan,
        message: 'Tenant upgraded successfully',
      }
    } catch (error) {
      console.error('Upgrade tenant error:', error)
      throw this.createPlanError(PlanErrorCode.UPGRADE_FAILED, 'Failed to upgrade tenant', 500)
    }
  }

  async downgradeTenant(
    tenantId: string,
    data: DowngradeTenantRequest,
    adminUserId: string
  ): Promise<DowngradeTenantResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Tenant not found', 404)
    }

    const newPlan = await this.getPlanByName(data.newPlan)
    const currentPlan = await this.getPlanByName(tenant.plan)

    // Verificar compatibilidade com o uso atual
    const compatibility = await this.checkTenantPlanCompatibility(tenantId, data.newPlan)
    if (!compatibility.compatible) {
      throw this.createPlanError(
        PlanErrorCode.DOWNGRADE_NOT_ALLOWED,
        `Downgrade not allowed: ${compatibility.issues.exceedsLimits}`,
        400
      )
    }

    try {
      const updatedTenant = await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          plan: data.newPlan,
          planLimits: {
            usuarios: newPlan.maxUsers,
            reclamacoes_mes: newPlan.maxComplaints,
            documentos_mes: newPlan.maxDocuments,
            nps_mes: newPlan.maxNpsSurveys,
            armazenamento_gb: newPlan.maxStorageGB,
            whatsapp_envios: newPlan.maxWhatsappSends,
            cursos_ativos: newPlan.maxActiveCourses,
          },
        },
      })

      // Log da ação
      await this.logAuditAction(
        'TENANT',
        'downgrade',
        'tenant',
        tenantId,
        adminUserId,
        { plan: tenant.plan, reason: data.reason },
        { plan: data.newPlan }
      )

      return {
        tenant: updatedTenant,
        previousPlan: currentPlan,
        newPlan: newPlan,
        reason: data.reason,
        message: 'Tenant downgraded successfully',
      }
    } catch (error) {
      console.error('Downgrade tenant error:', error)
      throw this.createPlanError(PlanErrorCode.UPGRADE_FAILED, 'Failed to downgrade tenant', 500)
    }
  }

  // ================================
  // ANÁLISES E RELATÓRIOS
  // ================================

  async getUpgradeAnalysis(
    tenantId: string,
    targetPlanName: string
  ): Promise<UpgradeAnalysisResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createPlanError(PlanErrorCode.PLAN_NOT_FOUND, 'Tenant not found', 404)
    }

    const currentPlan = await this.getPlanByName(tenant.plan)
    const targetPlan = await this.getPlanByName(targetPlanName)

    const priceDifference = {
      monthly: targetPlan.monthlyPrice - currentPlan.monthlyPrice,
      yearly: targetPlan.yearlyPrice - currentPlan.yearlyPrice,
    }

    const featureComparison = {
      added: targetPlan.features.filter((f) => !currentPlan.features.includes(f)),
      removed: currentPlan.features.filter((f) => !targetPlan.features.includes(f)),
    }

    const limitComparison = {
      increased: {} as Record<string, { from: number; to: number }>,
      decreased: {} as Record<string, { from: number; to: number }>,
    }

    // Comparar limites
    const limits = [
      { key: 'users', current: currentPlan.maxUsers, target: targetPlan.maxUsers },
      { key: 'complaints', current: currentPlan.maxComplaints, target: targetPlan.maxComplaints },
      { key: 'documents', current: currentPlan.maxDocuments, target: targetPlan.maxDocuments },
      { key: 'storage', current: currentPlan.maxStorageGB, target: targetPlan.maxStorageGB },
    ]

    for (const limit of limits) {
      if (limit.target > limit.current) {
        limitComparison.increased[limit.key] = { from: limit.current, to: limit.target }
      } else if (limit.target < limit.current) {
        limitComparison.decreased[limit.key] = { from: limit.current, to: limit.target }
      }
    }

    const recommended = targetPlan.monthlyPrice > currentPlan.monthlyPrice
    const warnings: string[] = []

    if (Object.keys(limitComparison.decreased).length > 0) {
      warnings.push('Some limits will be decreased with this plan change')
    }

    return {
      currentPlan,
      targetPlan,
      priceDifference,
      featureComparison,
      limitComparison,
      recommended,
      warnings,
    }
  }

  async getPlanAnalytics(planName?: string): Promise<PlanAnalytics[]> {
    const where = planName ? { name: planName } : {}

    const plans = await this.prisma.plan.findMany({
      where,
      include: {
        _count: {
          select: {
            // Note: This would need a relation in the schema
            // For now, we'll calculate separately
          },
        },
      },
    })

    const analytics: PlanAnalytics[] = []

    for (const plan of plans) {
      const tenants = await this.prisma.tenant.findMany({
        where: { plan: plan.name },
        include: {
          _count: {
            select: {
              users: true,
              complaints: true,
              documents: true,
              npsSurveys: true,
            },
          },
        },
      })

      const totalTenants = tenants.length
      const activeTenants = tenants.filter((t) => t.status === 'ACTIVE').length
      const trialTenants = tenants.filter((t) => t.status === 'TRIAL').length

      const revenue = {
        monthly: activeTenants * Number(plan.monthlyPrice),
        yearly: activeTenants * Number(plan.yearlyPrice),
        total: activeTenants * Number(plan.monthlyPrice) * 12, // Assuming monthly billing
      }

      const averageUsage = {
        users: tenants.reduce((sum, t) => sum + t._count.users, 0) / totalTenants || 0,
        complaints: tenants.reduce((sum, t) => sum + t._count.complaints, 0) / totalTenants || 0,
        documents: tenants.reduce((sum, t) => sum + t._count.documents, 0) / totalTenants || 0,
        nps: tenants.reduce((sum, t) => sum + t._count.npsSurveys, 0) / totalTenants || 0,
        storage: 0, // TODO: Implement storage calculation
      }

      const utilizationRate = {
        users: (averageUsage.users / plan.maxUsers) * 100,
        complaints: (averageUsage.complaints / plan.maxComplaints) * 100,
        documents: (averageUsage.documents / plan.maxDocuments) * 100,
        nps: (averageUsage.nps / plan.maxNpsSurveys) * 100,
        storage: 0, // TODO: Implement storage calculation
      }

      analytics.push({
        planName: plan.name,
        totalTenants,
        activeTenants,
        trialTenants,
        revenue,
        averageUsage,
        utilizationRate,
        churnRate: 0, // TODO: Calculate churn rate
        conversionRate: 0, // TODO: Calculate conversion rate
      })
    }

    return analytics
  }

  async getPlanComparison(): Promise<PlanComparison> {
    const plans = await this.getAllPlans(true)

    const comparison = [
      {
        feature: 'Usuários',
        values: plans.plans.reduce(
          (acc, plan) => {
            acc[plan.name] = plan.maxUsers
            return acc
          },
          {} as Record<string, number>
        ),
      },
      {
        feature: 'Reclamações/mês',
        values: plans.plans.reduce(
          (acc, plan) => {
            acc[plan.name] = plan.maxComplaints
            return acc
          },
          {} as Record<string, number>
        ),
      },
      {
        feature: 'Documentos/mês',
        values: plans.plans.reduce(
          (acc, plan) => {
            acc[plan.name] = plan.maxDocuments
            return acc
          },
          {} as Record<string, number>
        ),
      },
      {
        feature: 'Armazenamento (GB)',
        values: plans.plans.reduce(
          (acc, plan) => {
            acc[plan.name] = plan.maxStorageGB
            return acc
          },
          {} as Record<string, number>
        ),
      },
    ]

    const recommendations = {
      mostPopular: plans.plans.find((p) => p.popular)?.name || '',
      bestValue:
        plans.plans.sort((a, b) => a.monthlyPrice / a.maxUsers - b.monthlyPrice / b.maxUsers)[0]
          ?.name || '',
      enterprise: plans.plans.find((p) => p.enterprise)?.name || '',
    }

    return {
      plans: plans.plans,
      comparison,
      recommendations,
    }
  }

  // ================================
  // MÉTODOS AUXILIARES
  // ================================

  private async checkTenantPlanCompatibility(
    tenantId: string,
    planName: string
  ): Promise<TenantPlanCompatibility> {
    const plan = await this.getPlanByName(planName)

    const [usersCount, _complaintsCount, _documentsCount, _npsCount] = await Promise.all([
      this.prisma.user.count({ where: { tenantId, status: 'ACTIVE' } }),
      this.prisma.complaint.count({ where: { tenantId } }),
      this.prisma.document.count({ where: { tenantId } }),
      this.prisma.nPSSurvey.count({ where: { tenantId } }),
    ])

    const issues = {
      exceedsLimits: {} as unknown,
      missingFeatures: [] as string[],
    }

    let compatible = true

    // Verificar limites
    if (usersCount > plan.maxUsers) {
      issues.exceedsLimits.users = usersCount
      compatible = false
    }

    // Para reclamações, verificar apenas do mês atual
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const complaintsThisMonth = await this.prisma.complaint.count({
      where: {
        tenantId,
        createdAt: { gte: startOfMonth },
      },
    })

    if (complaintsThisMonth > plan.maxComplaints) {
      issues.exceedsLimits.complaints = complaintsThisMonth
      compatible = false
    }

    const migrationSteps: string[] = []
    if (!compatible) {
      if (issues.exceedsLimits.users) {
        migrationSteps.push(`Remove ${issues.exceedsLimits.users - plan.maxUsers} users`)
      }
      if (issues.exceedsLimits.complaints) {
        migrationSteps.push(`Reduce complaint creation rate`)
      }
    }

    return {
      compatible,
      issues,
      migrationSteps,
    }
  }

  private mapToPlanData(plan: Plan): PlanData {
    return {
      id: plan.id,
      name: plan.name,
      displayName: plan.displayName,
      description: plan.description,
      price: Number(plan.price),
      billingCycle: plan.billingCycle as 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY',
      currency: plan.currency,
      maxUsers: plan.maxUsers,
      maxComplaints: plan.maxComplaints,
      maxDocuments: plan.maxDocuments,
      maxNpsSurveys: plan.maxNpsSurveys,
      maxStorageGB: plan.maxStorageGB,
      maxWhatsappSends: plan.maxWhatsappSends,
      maxActiveCourses: plan.maxActiveCourses,
      features: plan.features as string[],
      trialDays: plan.trialDays,
      popular: plan.popular,
      enterprise: plan.enterprise,
      active: plan.active,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    }
  }

  private async logAuditAction(
    category: string,
    action: string,
    entityType: string,
    entityId: string,
    userId: string,
    previousData?: Record<string, unknown>,
    newData?: Record<string, unknown>
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          category: category as unknown,
          action,
          entityType,
          entityId,
          userId,
          previousData,
          newData,
        },
      })
    } catch (error) {
      console.error('Audit log error:', error)
    }
  }

  private createPlanError(code: PlanErrorCode, message: string, statusCode: number): PlanError {
    const error = new Error(message) as PlanError
    error.code = code
    error.statusCode = statusCode
    return error
  }

  // ================================
  // PUBLIC METHODS (for landing page)
  // ================================

  async getPublicPlans(): Promise<any[]> {
    try {
      const plans = await this.prisma.plan.findMany({
        where: {
          active: true
        },
        select: {
          id: true,
          name: true,
          displayName: true,
          description: true,
          price: true,
          billingCycle: true,
          currency: true,
          features: true,
          popular: true,
          enterprise: true,
          trialDays: true,
          maxUsers: true,
          maxStorageGB: true
        },
        orderBy: [
          { popular: 'desc' },
          { name: 'asc' }
        ]
      })

      // Format for frontend
      return plans.map(plan => {
        return {
          id: plan.id,
          name: plan.name,
          displayName: plan.displayName,
          description: plan.description,
          price: Number(plan.price),
          billingCycle: plan.billingCycle,
          currency: plan.currency,
          features: plan.features as string[],
          popular: plan.popular || false,
          enterprise: plan.enterprise || false,
          trialDays: plan.trialDays,
          limits: {
            users: plan.maxUsers,
            storage: `${plan.maxStorageGB}GB`
          }
        }
      })
    } catch (error) {
      console.error('Error fetching public plans:', error)

      // Return fallback plans if database is unavailable
      return [
        {
          id: 'basic_monthly',
          name: 'basic_monthly',
          displayName: 'Básico Mensal',
          description: 'Ideal para consultórios pequenos e individuais',
          price: 97,
          billingCycle: 'MONTHLY',
          currency: 'BRL',
          features: [
            'Até 3 usuários',
            'Reclamações ilimitadas',
            'Documentos básicos',
            'Suporte por email',
            '5GB de armazenamento'
          ],
          popular: false,
          enterprise: false,
          trialDays: 14,
          limits: {
            users: 3,
            storage: '5GB'
          }
        },
        {
          id: 'pro_monthly',
          name: 'pro_monthly',
          displayName: 'Profissional Mensal',
          description: 'Perfeito para clínicas em crescimento',
          price: 197,
          billingCycle: 'MONTHLY',
          currency: 'BRL',
          features: [
            'Até 10 usuários',
            'Reclamações ilimitadas',
            'Todos os documentos',
            'NPS e relatórios avançados',
            'Suporte prioritário',
            '50GB de armazenamento',
            'Integrações avançadas'
          ],
          popular: true,
          enterprise: false,
          trialDays: 14,
          limits: {
            users: 10,
            storage: '50GB'
          }
        },
        {
          id: 'pro_yearly',
          name: 'pro_yearly',
          displayName: 'Profissional Anual',
          description: 'Perfeito para clínicas em crescimento - Economia anual',
          price: 1970,
          billingCycle: 'YEARLY',
          currency: 'BRL',
          features: [
            'Até 10 usuários',
            'Reclamações ilimitadas',
            'Todos os documentos',
            'NPS e relatórios avançados',
            'Suporte prioritário',
            '50GB de armazenamento',
            'Integrações avançadas'
          ],
          popular: false,
          enterprise: false,
          trialDays: 14,
          limits: {
            users: 10,
            storage: '50GB'
          }
        },
        {
          id: 'enterprise_yearly',
          name: 'enterprise_yearly',
          displayName: 'Empresarial Anual',
          description: 'Para redes de clínicas e grandes grupos',
          price: 3970,
          billingCycle: 'YEARLY',
          currency: 'BRL',
          features: [
            'Usuários ilimitados',
            'Reclamações ilimitadas',
            'Todos os recursos premium',
            'API e webhooks',
            'Suporte dedicado',
            'Armazenamento ilimitado',
            'Customizações',
            'Treinamento incluído'
          ],
          popular: false,
          enterprise: true,
          trialDays: 30,
          limits: {
            users: 999999,
            storage: 'Ilimitado'
          }
        }
      ]
    }
  }
}
