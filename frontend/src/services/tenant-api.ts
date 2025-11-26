import { apiClient } from './api'

export interface Tenant {
  id: string
  name: string
  cnpj?: string
  email?: string
  emailAdmin?: string
  phone?: string
  address?: unknown
  plan: 'basic' | 'standard' | 'premium' | 'enterprise'
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'TRIAL'
  subscriptionStatus: 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'SUSPENDED' | 'CANCELLED' | 'PENDING'
  planLimits?: unknown
  trialEndDate?: string
  suspensionDate?: string | null
  suspensionReason?: string | null
  createdAt: string
  updatedAt: string

  // Campos de liberação manual de acesso
  manualAccessGranted: boolean
  manualAccessGrantedBy: string | null
  manualAccessGrantedAt: string | null
  manualAccessReason: string | null
  manualAccessGrantor?: {
    id: string
    name: string
    email: string
  }
  billingEnabled: boolean
}

export interface TenantListResponse {
  success: boolean
  data: Tenant[]
  count: number
}

export interface TenantFilters {
  page?: number
  limit?: number
  search?: string
  status?: 'all' | 'active' | 'suspended' | 'cancelled' | 'trial'
  plan?: 'all' | 'basic' | 'standard' | 'premium' | 'enterprise'
}

class TenantApi {
  private readonly BASE_PATH = '/admin/tenants'

  /**
   * List all tenants (simplified for education page)
   */
  async listTenants(filters?: TenantFilters): Promise<Tenant[]> {
    const params = new URLSearchParams()

    // Set default filters for getting active tenants only
    if (filters?.page) params.append('page', String(filters.page))
    if (filters?.limit) params.append('limit', String(filters.limit))
    if (filters?.search) params.append('search', filters.search)
    if (filters?.status) params.append('status', filters.status)
    if (filters?.plan) params.append('plan', filters.plan)

    const queryString = params.toString()
    const url = queryString ? `${this.BASE_PATH}?${queryString}` : this.BASE_PATH

    try {
      const response = await apiClient.get<TenantListResponse>(url)

      // Defensive programming - check if response has expected structure
      if (!response.data) {
        console.error('No data in response:', response)
        return []
      }

      if (!response.data.data) {
        console.error('No data.data in response:', response.data)
        return []
      }

      // Backend returns data as array directly (not wrapped in tenants property)
      if (!Array.isArray(response.data.data)) {
        console.error('data.data is not an array:', response.data.data)
        return []
      }

      return response.data.data
    } catch (error) {
      console.error('Error in listTenants:', error)
      // Log more details about the error
      if (error.response) {
        console.error('Error response:', error.response.data)
        console.error('Error status:', error.response.status)
      }
      throw error
    }
  }

  /**
   * List active tenants (helper method for education page)
   */
  async listActiveTenants(): Promise<{ id: string; name: string }[]> {
    const tenants = await this.listTenants({
      limit: 100, // Get all tenants
    })

    // Filter active tenants and return only id and name for simplicity
    return tenants
      .filter((tenant) => tenant.status === 'ACTIVE')
      .map((tenant) => ({
        id: tenant.id,
        name: tenant.name,
      }))
  }

  /**
   * Get a single tenant by ID
   */
  async getTenant(tenantId: string): Promise<Tenant> {
    const response = await apiClient.get<{ success: boolean; data: Tenant }>(
      `${this.BASE_PATH}/${tenantId}`
    )
    return response.data.data
  }

  /**
   * Get current user's tenant information
   */
  async getCurrentTenant(): Promise<Tenant> {
    const response = await apiClient.get<{ success: boolean; data: Tenant }>('/tenants/me')
    return response.data.data
  }

  /**
   * Get current tenant usage statistics
   */
  async getCurrentTenantUsage(): Promise<{
    users: number
    complaints: number
    documents: number
    storage: number
  }> {
    const response = await apiClient.get<{
      success: boolean
      data: {
        users: number
        complaints: number
        documents: number
        storage: number
      }
    }>('/tenants/me/usage')
    return response.data.data
  }

  /**
   * Update current tenant information
   */
  async updateCurrentTenant(data: Partial<Tenant>): Promise<Tenant> {
    const response = await apiClient.put<{ success: boolean; data: Tenant }>('/tenants/me', data)
    return response.data.data
  }
}

export const tenantApi = new TenantApi()
