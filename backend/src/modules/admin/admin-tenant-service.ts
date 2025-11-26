// Serviço de Administração de Tenants

import bcrypt from 'bcrypt'
import type { PrismaClient } from '@/generated/prisma'
import { SLAService } from '../sla/sla-service'
import {
  type AdminTenantData,
  type CreateTenantRequest,
  type TenantError,
  TenantErrorCode,
  type TenantLimits,
  type TenantStatusChange,
  type TenantUsageData,
  type UpdateTenantRequest,
} from '../tenant/tenant-types'

export class AdminTenantService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // CRUD COMPLETO DE TENANTS
  // ================================

  async getAllTenants(
    page: number = 1,
    limit: number = 10,
    search?: string,
    status?: string,
    plan?: string
  ) {
    console.log('[getAllTenants] Start', { page, limit, search, status, plan })
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { cnpj: { contains: search, mode: 'insensitive' } },
      ]
    }

    if (status && status !== 'all') {
      where.status = status.toUpperCase()
    }

    if (plan && plan !== 'all') {
      where.plan = plan
    }

    console.log('[getAllTenants] Before Prisma query', { where, skip, limit })
    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          cnpj: true,
          email: true,
          emailAdmin: true,
          phone: true,
          address: true,
          status: true,
          plan: true,
          planLimits: true,
          trialEndDate: true,
          suspensionDate: true,
          suspensionReason: true,
          // Novos campos de acesso manual
          manualAccessGranted: true,
          manualAccessGrantedBy: true,
          manualAccessGrantedAt: true,
          manualAccessReason: true,
          billingEnabled: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              users: true,
              complaints: true,
              documents: true,
              npsSurveys: true,
            },
          },
          // Include do usuário que liberou o acesso manual
          manualAccessGrantor: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.tenant.count({ where }),
    ])

    console.log('[getAllTenants] After Prisma query', { tenantsCount: tenants.length, total })

    return {
      tenants: tenants.map((tenant) => this.mapToAdminTenantData(tenant)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async getTenantById(tenantId: string): Promise<AdminTenantData> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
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

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    return this.mapToAdminTenantData(tenant)
  }

  async createTenant(data: CreateTenantRequest, adminUserId: string): Promise<AdminTenantData> {
    // ================================
    // VALIDAÇÃO 1: Senha obrigatória
    // ================================
    if (!data.password || data.password.length < 8) {
      throw this.createTenantError(
        TenantErrorCode.INVALID_DATA,
        'Password is required and must be at least 8 characters',
        400
      )
    }

    // ================================
    // VALIDAÇÃO 2: CPF ou CNPJ
    // ================================
    if (data.cnpj) {
      const cleaned = data.cnpj.replace(/\D/g, '')
      const isCPF = cleaned.length === 11
      const isCNPJ = cleaned.length === 14

      if (!isCPF && !isCNPJ) {
        throw this.createTenantError(
          TenantErrorCode.INVALID_CNPJ,
          'Invalid CPF/CNPJ format - must be 11 or 14 digits',
          400
        )
      }

      if (isCPF && !this.isValidCPF(data.cnpj)) {
        throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CPF format', 400)
      }

      if (isCNPJ && !this.isValidCNPJ(data.cnpj)) {
        throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CNPJ format', 400)
      }
    }

    // ================================
    // VALIDAÇÃO 3: CNPJ duplicado
    // ================================
    if (data.cnpj) {
      const existingTenant = await this.prisma.tenant.findUnique({
        where: { cnpj: data.cnpj },
      })

      if (existingTenant) {
        throw this.createTenantError(
          TenantErrorCode.CNPJ_ALREADY_EXISTS,
          'A clinic with this CNPJ already exists',
          409
        )
      }
    }

    // ================================
    // VALIDAÇÃO 4: Email duplicado
    // ================================
    const adminEmail = (data.emailAdmin || data.email).toLowerCase().trim()
    const existingUser = await this.prisma.user.findUnique({
      where: { email: adminEmail },
    })

    if (existingUser) {
      throw this.createTenantError(
        TenantErrorCode.INVALID_DATA,
        'A user with this email already exists',
        409
      )
    }

    // ================================
    // CRIAÇÃO: Tenant + Usuário Admin (TRANSAÇÃO)
    // ================================
    try {
      const tenant = await this.prisma.$transaction(async (tx) => {
        // 1. Criar Tenant
        const newTenant = await tx.tenant.create({
          data: {
            name: data.name.trim(),
            cnpj: data.cnpj?.trim(),
            email: data.email.toLowerCase().trim(),
            emailAdmin: data.emailAdmin?.toLowerCase().trim(),
            phone: data.phone?.trim(),
            address: data.address as any,
            plan: data.plan,
            planLimits: data.planLimits as any, // Fix TypeScript InputJsonValue compatibility
            status: data.status || 'TRIAL',
            trialEndDate: data.trialEndDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 dias
          },
        })

        console.log('[AdminTenantService] Tenant created:', {
          id: newTenant.id,
          name: newTenant.name,
          email: newTenant.email,
        })

        // 2. Hash da senha
        const hashedPassword = await bcrypt.hash(data.password!, 10) // ! = non-null assertion (validação na linha 141)

        // 3. Criar Usuário Administrador
        const adminUser = await tx.user.create({
          data: {
            email: adminEmail,
            name: data.name || 'Administrador',
            password: hashedPassword,
            role: 'ADMIN',
            tenantId: newTenant.id,
            status: 'ACTIVE',
          },
        })

        console.log('[AdminTenantService] Admin user created:', {
          id: adminUser.id,
          email: adminUser.email,
          role: adminUser.role,
          tenantId: adminUser.tenantId,
        })

        // Criar SLA settings com regras padrão para nova clínica
        try {
          // Create mock app for SLAService (only needs log methods)
          const mockApp = {
            log: {
              info: (...args: any[]) => console.log('[SLA Info]', ...args),
              warn: (...args: any[]) => console.warn('[SLA Warn]', ...args),
              error: (...args: any[]) => console.error('[SLA Error]', ...args),
            }
          } as any

          const slaService = new SLAService(tx as any, mockApp)
          await slaService.createSLASettings({
            tenantId: newTenant.id,
            escalationEnabled: false,
            notifyOnViolation: true,
            notifyBeforeViolation: false,
            notificationEmails: [adminEmail],
          })

          console.log('[AdminTenantService] SLA settings created for new tenant:', { tenantId: newTenant.id })
        } catch (slaError) {
          console.error('[AdminTenantService] Failed to create SLA settings for new tenant:', {
            tenantId: newTenant.id,
            error: slaError
          })
          // Não falhar a criação se SLA não for criado - pode ser configurado depois
        }

        return newTenant
      })

      // Log da ação
      await this.logAuditAction('TENANT', 'create', 'tenant', tenant.id, adminUserId, undefined, tenant)

      console.log('[AdminTenantService] Tenant and admin user created successfully:', {
        tenantId: tenant.id,
        adminEmail,
      })

      return this.mapToAdminTenantData(tenant)
    } catch (error) {
      console.error('[AdminTenantService] Create tenant error:', error)
      throw this.createTenantError(TenantErrorCode.CREATE_FAILED, 'Failed to create tenant', 500)
    }
  }

  async updateTenant(
    tenantId: string,
    data: UpdateTenantRequest,
    adminUserId: string
  ): Promise<AdminTenantData> {
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!existingTenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    // Validar CPF ou CNPJ se fornecido
    if (data.cnpj) {
      const cleaned = data.cnpj.replace(/\D/g, '')
      const isCPF = cleaned.length === 11
      const isCNPJ = cleaned.length === 14

      if (!isCPF && !isCNPJ) {
        throw this.createTenantError(
          TenantErrorCode.INVALID_CNPJ,
          'Invalid CPF/CNPJ format - must be 11 or 14 digits',
          400
        )
      }

      if (isCPF && !this.isValidCPF(data.cnpj)) {
        throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CPF format', 400)
      }

      if (isCNPJ && !this.isValidCNPJ(data.cnpj)) {
        throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CNPJ format', 400)
      }
    }

    // Verificar se CNPJ já existe em outro tenant
    if (data.cnpj && data.cnpj !== existingTenant.cnpj) {
      const duplicateTenant = await this.prisma.tenant.findUnique({
        where: { cnpj: data.cnpj },
      })

      if (duplicateTenant) {
        throw this.createTenantError(
          TenantErrorCode.CNPJ_ALREADY_EXISTS,
          'A clinic with this CNPJ already exists',
          409
        )
      }
    }

    try {
      const updatedTenant = await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          name: data.name?.trim(),
          cnpj: data.cnpj?.trim(),
          email: data.email?.toLowerCase().trim(),
          emailAdmin: data.emailAdmin?.toLowerCase().trim(),
          phone: data.phone?.trim(),
          address: data.address,
          plan: data.plan,
          planLimits: data.planLimits as any, // Fix TypeScript InputJsonValue compatibility
          status: data.status,
          trialEndDate: data.trialEndDate,
          suspensionReason: data.suspensionReason,
        },
      })

      // Log da ação
      await this.logAuditAction(
        'TENANT',
        'update',
        'tenant',
        tenantId,
        adminUserId,
        existingTenant,
        updatedTenant
      )

      return this.mapToAdminTenantData(updatedTenant)
    } catch (error) {
      console.error('Update tenant error:', error)
      throw this.createTenantError(TenantErrorCode.UPDATE_FAILED, 'Failed to update tenant', 500)
    }
  }

  async deleteTenant(tenantId: string, adminUserId: string): Promise<void> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    try {
      await this.prisma.tenant.delete({
        where: { id: tenantId },
      })

      // Log da ação
      await this.logAuditAction('TENANT', 'delete', 'tenant', tenantId, adminUserId, tenant, undefined)
    } catch (error) {
      console.error('Delete tenant error:', error)
      throw this.createTenantError(TenantErrorCode.DELETE_FAILED, 'Failed to delete tenant', 500)
    }
  }

  // ================================
  // GESTÃO DE STATUS E LIMITES
  // ================================

  async suspendTenant(
    tenantId: string,
    reason: string,
    adminUserId: string
  ): Promise<TenantStatusChange> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    const previousStatus = tenant.status
    const suspendedAt = new Date()

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'SUSPENDED',
        suspensionDate: suspendedAt,
        suspensionReason: reason,
      },
    })

    // Log da ação
    await this.logAuditAction(
      'TENANT',
      'suspend',
      'tenant',
      tenantId,
      adminUserId,
      { status: previousStatus },
      { status: 'SUSPENDED', suspensionReason: reason }
    )

    return {
      previousStatus,
      newStatus: 'SUSPENDED' as any,
      reason,
      changedBy: adminUserId,
      changedAt: suspendedAt,
    }
  }

  async reactivateTenant(tenantId: string, adminUserId: string): Promise<TenantStatusChange> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    const previousStatus = tenant.status
    const reactivatedAt = new Date()

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        status: 'ACTIVE',
        suspensionDate: null,
        suspensionReason: null,
      },
    })

    // Log da ação
    await this.logAuditAction(
      'TENANT',
      'reactivate',
      'tenant',
      tenantId,
      adminUserId,
      { status: previousStatus },
      { status: 'ACTIVE' }
    )

    return {
      previousStatus,
      newStatus: 'ACTIVE' as any,
      changedBy: adminUserId,
      changedAt: reactivatedAt,
    }
  }

  async updateTenantLimits(
    tenantId: string,
    limits: TenantLimits,
    adminUserId: string
  ): Promise<AdminTenantData> {
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!existingTenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    const updatedTenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        planLimits: limits as any, // Fix TypeScript InputJsonValue compatibility
      },
    })

    // Log da ação
    await this.logAuditAction(
      'TENANT',
      'update_limits',
      'tenant',
      tenantId,
      adminUserId,
      { planLimits: existingTenant.planLimits },
      { planLimits: limits }
    )

    return this.mapToAdminTenantData(updatedTenant)
  }

  async getTenantUsage(tenantId: string): Promise<TenantUsageData> {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    const [usersCount, complaintsThisMonth, documentsThisMonth, npsThisMonth, activeCourses] =
      await Promise.all([
        this.prisma.user.count({
          where: { tenantId, status: 'ACTIVE' },
        }),
        this.prisma.complaint.count({
          where: {
            tenantId,
            createdAt: { gte: startOfMonth },
          },
        }),
        this.prisma.document.count({
          where: {
            tenantId,
            createdAt: { gte: startOfMonth },
          },
        }),
        this.prisma.nPSSurvey.count({
          where: {
            tenantId,
            createdAt: { gte: startOfMonth },
          },
        }),
        this.prisma.course.count({
          where: {
            tenantId,
            isActive: true, // Fix: campo correto é isActive, não active
          },
        }),
      ])

    return {
      users_count: usersCount,
      complaints_this_month: complaintsThisMonth,
      documents_this_month: documentsThisMonth,
      nps_this_month: npsThisMonth,
      storage_used_gb: 0, // TODO: Implementar cálculo de storage
      whatsapp_sent_this_month: 0, // TODO: Implementar contagem de WhatsApp
      active_courses: activeCourses,
    }
  }

  // ================================
  // GESTÃO DE ACESSO MANUAL (BYPASS)
  // ================================

  /**
   * Libera acesso manual para um tenant (bypass de verificação de pagamento)
   *
   * @param tenantId - ID do tenant
   * @param userId - ID do SUPER_ADMIN que está liberando
   * @param reason - Justificativa obrigatória (mínimo 20 caracteres)
   * @returns Tenant atualizado com informações de acesso manual
   *
   * LGPD/AUDIT: Salva quem (grantedBy), quando (grantedAt) e por quê (reason)
   */
  async grantManualAccess(
    tenantId: string,
    userId: string,
    reason: string
  ): Promise<AdminTenantData> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    // Validar reason
    if (!reason || reason.trim().length < 20) {
      throw this.createTenantError(
        TenantErrorCode.INVALID_DATA,
        'Justificativa deve ter no mínimo 20 caracteres',
        400
      )
    }

    const grantedAt = new Date()

    // Usar transação para garantir atomicidade
    const { updatedTenant, updatedUsersCount } = await this.prisma.$transaction(async (tx) => {
      // 1. Atualizar tenant
      const tenant = await tx.tenant.update({
        where: { id: tenantId },
        data: {
          manualAccessGranted: true,
          manualAccessGrantedBy: userId,
          manualAccessGrantedAt: grantedAt,
          manualAccessReason: reason.trim(),
        },
      })

      // 2. Ativar todos os usuários INATIVOS do tenant
      const usersUpdate = await tx.user.updateMany({
        where: {
          tenantId,
          status: 'INACTIVE',
        },
        data: {
          status: 'ACTIVE',
          updatedAt: new Date(),
        },
      })

      return {
        updatedTenant: tenant,
        updatedUsersCount: usersUpdate.count,
      }
    })

    // Log adicional para usuários ativados
    if (updatedUsersCount > 0) {
      console.log('[AdminTenantService] Users activated:', {
        tenantId,
        usersActivated: updatedUsersCount,
      })
    }

    // Log da ação (LGPD compliance - Art. 37)
    await this.logAuditAction(
      'TENANT',
      'grant_manual_access',
      'tenant',
      tenantId,
      userId,
      {
        manualAccessGranted: tenant.manualAccessGranted,
        manualAccessGrantedBy: tenant.manualAccessGrantedBy,
        manualAccessReason: tenant.manualAccessReason,
      },
      {
        manualAccessGranted: true,
        manualAccessGrantedBy: userId,
        manualAccessReason: reason.trim(),
        grantedAt: grantedAt.toISOString(),
        usersActivated: updatedUsersCount,
      }
    )

    console.log('[AdminTenantService] Manual access granted:', {
      tenantId,
      grantedBy: userId,
      reason: reason.substring(0, 50) + '...',
      usersActivated: updatedUsersCount,
    })

    return this.mapToAdminTenantData(updatedTenant)
  }

  /**
   * Revoga acesso manual de um tenant (volta a verificar pagamento normalmente)
   *
   * @param tenantId - ID do tenant
   * @param userId - ID do SUPER_ADMIN que está revogando (para audit)
   * @returns Tenant atualizado
   */
  async revokeManualAccess(tenantId: string, userId: string): Promise<AdminTenantData> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    const updatedTenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        manualAccessGranted: false,
        manualAccessGrantedBy: null,
        manualAccessGrantedAt: null,
        manualAccessReason: null,
      },
    })

    // Log da ação (LGPD compliance - Art. 37)
    await this.logAuditAction(
      'TENANT',
      'revoke_manual_access',
      'tenant',
      tenantId,
      userId,
      {
        manualAccessGranted: tenant.manualAccessGranted,
        manualAccessGrantedBy: tenant.manualAccessGrantedBy,
        manualAccessReason: tenant.manualAccessReason,
      },
      {
        manualAccessGranted: false,
        manualAccessGrantedBy: null,
        manualAccessReason: null,
      }
    )

    console.log('[AdminTenantService] Manual access revoked:', {
      tenantId,
      revokedBy: userId,
    })

    return this.mapToAdminTenantData(updatedTenant)
  }

  /**
   * Altera status de billing (habilita/desabilita verificação de pagamento)
   *
   * @param tenantId - ID do tenant
   * @param enabled - true = verificar pagamento, false = não verificar
   * @param userId - ID do SUPER_ADMIN que está alterando (para audit)
   * @returns Tenant atualizado
   */
  async toggleBilling(
    tenantId: string,
    enabled: boolean,
    userId: string
  ): Promise<AdminTenantData> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    const updatedTenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        billingEnabled: enabled,
      },
    })

    // Log da ação (LGPD compliance - Art. 37)
    await this.logAuditAction(
      'TENANT',
      'toggle_billing',
      'tenant',
      tenantId,
      userId,
      { billingEnabled: tenant.billingEnabled },
      { billingEnabled: enabled }
    )

    console.log('[AdminTenantService] Billing status changed:', {
      tenantId,
      billingEnabled: enabled,
      changedBy: userId,
    })

    return this.mapToAdminTenantData(updatedTenant)
  }

  // ================================
  // MÉTODOS AUXILIARES
  // ================================

  private mapToAdminTenantData(tenant: any): AdminTenantData {
    return {
      id: tenant.id,
      name: tenant.name || '',
      cnpj: tenant.cnpj || '',
      emailAdmin: tenant.emailAdmin || tenant.email || '',
      phone: tenant.phone || '',
      address: tenant.address || {},
      plan: tenant.plan || 'basic',
      status: this.mapStatus(tenant.status),
      limits: tenant.planLimits || null,
      trialEndDate: tenant.trialEndDate ? new Date(tenant.trialEndDate).toISOString() : undefined,
      suspensionDate: tenant.suspensionDate ? new Date(tenant.suspensionDate).toISOString() : undefined,
      suspensionReason: tenant.suspensionReason || undefined,
      // Novos campos de acesso manual
      manualAccessGranted: tenant.manualAccessGranted ?? false,
      manualAccessGrantedBy: tenant.manualAccessGrantedBy || null,
      manualAccessGrantedAt: tenant.manualAccessGrantedAt
        ? new Date(tenant.manualAccessGrantedAt).toISOString()
        : null,
      manualAccessReason: tenant.manualAccessReason || null,
      manualAccessGrantor: tenant.manualAccessGrantor || undefined,
      billingEnabled: tenant.billingEnabled ?? true,
      createdAt: tenant.createdAt ? new Date(tenant.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: tenant.updatedAt ? new Date(tenant.updatedAt).toISOString() : new Date().toISOString(),
      usersCount: tenant._count?.users || 0,
      complaintsCount: tenant._count?.complaints || 0,
    }
  }

  /**
   * Mapeia TenantStatus (UPPERCASE) para lowercase inglês
   */
  private mapStatus(status: string): 'active' | 'suspended' | 'cancelled' | 'trial' {
    const statusMap: Record<string, 'active' | 'suspended' | 'cancelled' | 'trial'> = {
      'ACTIVE': 'active',
      'SUSPENDED': 'suspended',
      'CANCELLED': 'cancelled',
      'CANCELED': 'cancelled',
      'TRIAL': 'trial',
    }
    return statusMap[status] || 'active'
  }

  private isValidCPF(cpf: string): boolean {
    // Remove caracteres não numéricos
    const cleanCPF = cpf.replace(/[^\d]/g, '')

    // Verifica se tem 11 dígitos
    if (cleanCPF.length !== 11) return false

    // Verifica se todos os dígitos são iguais
    if (/^(\d)\1{10}$/.test(cleanCPF)) return false

    // Algoritmo de validação do CPF
    let sum = 0

    // Primeiro dígito verificador
    for (let i = 0; i < 9; i++) {
      sum += parseInt(cleanCPF.charAt(i), 10) * (10 - i)
    }

    let result = (sum * 10) % 11
    if (result === 10 || result === 11) result = 0
    if (result !== parseInt(cleanCPF.charAt(9), 10)) return false

    // Segundo dígito verificador
    sum = 0
    for (let i = 0; i < 10; i++) {
      sum += parseInt(cleanCPF.charAt(i), 10) * (11 - i)
    }

    result = (sum * 10) % 11
    if (result === 10 || result === 11) result = 0
    return result === parseInt(cleanCPF.charAt(10), 10)
  }

  private isValidCNPJ(cnpj: string): boolean {
    // Remove caracteres não numéricos
    const cleanCNPJ = cnpj.replace(/[^\d]/g, '')

    // Verifica se tem 14 dígitos
    if (cleanCNPJ.length !== 14) return false

    // Verifica se todos os dígitos são iguais
    if (/^(\d)\1{13}$/.test(cleanCNPJ)) return false

    // Algoritmo de validação do CNPJ
    let sum = 0
    let pos = 5

    // Primeiro dígito verificador
    for (let i = 0; i < 12; i++) {
      sum += parseInt(cleanCNPJ.charAt(i), 10) * pos--
      if (pos < 2) pos = 9
    }

    let result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    if (result !== parseInt(cleanCNPJ.charAt(12), 10)) return false

    // Segundo dígito verificador
    sum = 0
    pos = 6

    for (let i = 0; i < 13; i++) {
      sum += parseInt(cleanCNPJ.charAt(i), 10) * pos--
      if (pos < 2) pos = 9
    }

    result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    return result === parseInt(cleanCNPJ.charAt(13), 10)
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
          action: `${category}.${action}`,
          severity: 'INFO',
          userId,
          tenantId: entityType === 'tenant' ? entityId : null,
          resource: entityType,
          resourceId: entityId,
          details: JSON.stringify({ previousData, newData }),
          ip: '0.0.0.0',
          userAgent: 'AdminTenantService',
          success: true,
        },
      })
    } catch (error) {
      console.error('Audit log error:', error)
    }
  }

  private createTenantError(
    code: TenantErrorCode,
    message: string,
    statusCode: number
  ): TenantError {
    const error = new Error(message) as TenantError
    error.code = code
    error.statusCode = statusCode
    return error
  }
}
