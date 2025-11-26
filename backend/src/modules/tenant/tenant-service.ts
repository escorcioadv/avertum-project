// Serviço de Gestão de Tenants (Clínicas)

import { PrismaClient } from '@/generated/prisma'
import { DEFAULT_PLAN_LIMITS, type PlanLimits } from '@/plugins/tenant-plugin'
import {
  type CreateTenantRequest,
  type CreateTenantResponse,
  type TenantDetailResponse,
  type TenantError,
  TenantErrorCode,
  type TenantListResponse,
  type TenantUsageResponse,
  type UpdateTenantRequest,
  type UpdateTenantResponse,
} from './tenant-types'

export class TenantService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // TENANT CRUD OPERATIONS
  // ================================

  async createTenant(data: CreateTenantRequest): Promise<CreateTenantResponse> {
    // Validate CNPJ if provided
    if (data.cnpj && !this.isValidCNPJ(data.cnpj)) {
      throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CNPJ format', 400)
    }

    // Check if CNPJ already exists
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

    // Validate plan
    if (!Object.keys(DEFAULT_PLAN_LIMITS).includes(data.plan)) {
      throw this.createTenantError(TenantErrorCode.INVALID_PLAN, 'Invalid plan specified', 400)
    }

    try {
      const planLimits = data.planLimits || DEFAULT_PLAN_LIMITS[data.plan]

      const tenant = await this.prisma.tenant.create({
        data: {
          name: data.name.trim(),
          cnpj: data.cnpj?.trim(),
          email: data.email.toLowerCase().trim(),
          phone: data.phone?.trim(),
          address: data.address?.trim(),
          plan: data.plan,
          planLimits: planLimits,
          status: data.status || 'ACTIVE',
        },
      })

      return {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          cnpj: tenant.cnpj,
          email: tenant.email,
          emailAdmin: tenant.emailAdmin,
          phone: tenant.phone,
          address: tenant.address,
          status: tenant.status,
          plan: tenant.plan,
          planLimits: tenant.planLimits as unknown,
          createdAt: tenant.createdAt,
          updatedAt: tenant.updatedAt,
        },
        message: 'Tenant created successfully',
      }
    } catch (error) {
      console.error('Create tenant error:', error)
      throw this.createTenantError(TenantErrorCode.CREATE_FAILED, 'Failed to create tenant', 500)
    }
  }

  async updateTenant(tenantId: string, data: UpdateTenantRequest): Promise<UpdateTenantResponse> {
    // Verify tenant exists
    const existingTenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!existingTenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    // Validate CNPJ if being updated
    if (data.cnpj && !this.isValidCNPJ(data.cnpj)) {
      throw this.createTenantError(TenantErrorCode.INVALID_CNPJ, 'Invalid CNPJ format', 400)
    }

    // Check if CNPJ already exists (but not for current tenant)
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

    // Validate plan if being updated
    if (data.plan && !Object.keys(DEFAULT_PLAN_LIMITS).includes(data.plan)) {
      throw this.createTenantError(TenantErrorCode.INVALID_PLAN, 'Invalid plan specified', 400)
    }

    try {
      // Prepare update data
      const updateData: Record<string, unknown> = {}

      if (data.name) updateData.name = data.name.trim()
      if (data.cnpj !== undefined) updateData.cnpj = data.cnpj?.trim()
      if (data.email) updateData.email = data.email.toLowerCase().trim()
      if (data.phone !== undefined) updateData.phone = data.phone?.trim()
      if (data.address !== undefined) updateData.address = data.address?.trim()
      if (data.status) updateData.status = data.status

      if (data.plan) {
        updateData.plan = data.plan
        // Update plan limits if plan changed and no custom limits provided
        if (!data.planLimits) {
          updateData.planLimits = DEFAULT_PLAN_LIMITS[data.plan]
        }
      }

      if (data.planLimits) {
        updateData.planLimits = data.planLimits
      }

      const tenant = await this.prisma.tenant.update({
        where: { id: tenantId },
        data: updateData,
      })

      return {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          cnpj: tenant.cnpj,
          email: tenant.email,
          emailAdmin: tenant.emailAdmin,
          phone: tenant.phone,
          address: tenant.address,
          status: tenant.status,
          plan: tenant.plan,
          planLimits: tenant.planLimits as unknown,
          createdAt: tenant.createdAt,
          updatedAt: tenant.updatedAt,
        },
        message: 'Tenant updated successfully',
      }
    } catch (error) {
      console.error('Update tenant error:', error)
      throw this.createTenantError(TenantErrorCode.UPDATE_FAILED, 'Failed to update tenant', 500)
    }
  }

  async getTenant(tenantId: string): Promise<TenantDetailResponse> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    // Get usage statistics
    const usage = await this.getTenantUsage(tenantId)

    return {
      tenant: {
        id: tenant.id,
        name: tenant.name,
        cnpj: tenant.cnpj,
        email: tenant.email,
        emailAdmin: tenant.emailAdmin,
        phone: tenant.phone,
        address: tenant.address,
        status: tenant.status,
        plan: tenant.plan,
        planLimits: tenant.planLimits as unknown,
        createdAt: tenant.createdAt,
        updatedAt: tenant.updatedAt,
      },
      usage,
    }
  }

  async listTenants(
    page: number = 1,
    limit: number = 20,
    search?: string,
    status?: string,
    plan?: string
  ): Promise<TenantListResponse> {
    const offset = (page - 1) * limit

    // Build where clause
    const where: Record<string, unknown> = {}

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { cnpj: { contains: search } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (plan) {
      where.plan = plan
    }

    const [tenants, total] = await Promise.all([
      this.prisma.tenant.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tenant.count({ where }),
    ])

    return {
      tenants: tenants.map((tenant) => ({
        id: tenant.id,
        name: tenant.name,
        cnpj: tenant.cnpj,
        email: tenant.email,
        emailAdmin: tenant.emailAdmin,
        phone: tenant.phone,
        address: tenant.address,
        status: tenant.status,
        plan: tenant.plan,
        planLimits: tenant.planLimits as unknown,
        createdAt: tenant.createdAt,
        updatedAt: tenant.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async deleteTenant(tenantId: string): Promise<void> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createTenantError(TenantErrorCode.TENANT_NOT_FOUND, 'Tenant not found', 404)
    }

    try {
      // Due to CASCADE deletes in schema, this will delete all related data
      await this.prisma.tenant.delete({
        where: { id: tenantId },
      })
    } catch (error) {
      console.error('Delete tenant error:', error)
      throw this.createTenantError(TenantErrorCode.DELETE_FAILED, 'Failed to delete tenant', 500)
    }
  }

  // ================================
  // USAGE & ANALYTICS
  // ================================

  async getTenantUsage(tenantId: string): Promise<TenantUsageResponse['usage']> {
    const [userCount, complaintCount, documentCount, npsSurveyCount] = await Promise.all([
      this.prisma.user.count({ where: { tenantId } }),
      this.prisma.complaint.count({ where: { tenantId } }),
      this.prisma.document.count({ where: { tenantId } }),
      this.prisma.nPSSurvey.count({ where: { tenantId } }),
    ])

    // TODO: Implement storage and API call tracking
    const storageMB = 0
    const apiCallsMonth = 0

    return {
      users: userCount,
      complaints: complaintCount,
      documents: documentCount,
      npsSurveys: npsSurveyCount,
      storageMB,
      apiCallsMonth,
    }
  }

  // ================================
  // PLAN MANAGEMENT
  // ================================

  async changePlan(
    tenantId: string,
    newPlan: string,
    customLimits?: PlanLimits
  ): Promise<UpdateTenantResponse> {
    if (!Object.keys(DEFAULT_PLAN_LIMITS).includes(newPlan)) {
      throw this.createTenantError(TenantErrorCode.INVALID_PLAN, 'Invalid plan specified', 400)
    }

    const planLimits = customLimits || DEFAULT_PLAN_LIMITS[newPlan]

    return this.updateTenant(tenantId, {
      plan: newPlan,
      planLimits,
    })
  }

  async suspendTenant(tenantId: string, _reason?: string): Promise<UpdateTenantResponse> {
    return this.updateTenant(tenantId, {
      status: 'SUSPENDED',
    })
  }

  async activateTenant(tenantId: string): Promise<UpdateTenantResponse> {
    return this.updateTenant(tenantId, {
      status: 'ACTIVE',
    })
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private isValidCNPJ(cnpj: string): boolean {
    // Remove non-digits
    const cleanCNPJ = cnpj.replace(/\D/g, '')

    // Check basic format
    if (cleanCNPJ.length !== 14) return false

    // Check for repeated digits
    if (/^(\d)\1+$/.test(cleanCNPJ)) return false

    // CNPJ validation algorithm
    let sum = 0
    let weight = 2

    for (let i = 11; i >= 0; i--) {
      sum += parseInt(cleanCNPJ[i], 10) * weight
      weight = weight === 9 ? 2 : weight + 1
    }

    const digit1 = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    if (parseInt(cleanCNPJ[12], 10) !== digit1) return false

    sum = 0
    weight = 2

    for (let i = 12; i >= 0; i--) {
      sum += parseInt(cleanCNPJ[i], 10) * weight
      weight = weight === 9 ? 2 : weight + 1
    }

    const digit2 = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    return parseInt(cleanCNPJ[13], 10) === digit2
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

// Export singleton instance
export const tenantService = new TenantService(new PrismaClient())
