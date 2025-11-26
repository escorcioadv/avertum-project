import { apiClient } from './api'

export interface Client {
  id: string
  name: string
  cnpj?: string
  email: string
  phone?: string
  address?: string
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED'
  plan: string
  planLimits?: Record<string, any>
  createdAt: string
  updatedAt: string
  usage?: {
    users: number
    complaints: number
    documents: number
    npsSurveys: number
  }
}

export interface ClientListResponse {
  tenants: Client[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ClientFilters {
  search?: string
  status?: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED'
  plan?: string
}

class ClientService {
  async listClients(
    page: number = 1,
    limit: number = 20,
    filters?: ClientFilters
  ): Promise<ClientListResponse> {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    })

    if (filters?.search) {
      params.append('search', filters.search)
    }
    if (filters?.status) {
      params.append('status', filters.status)
    }
    if (filters?.plan) {
      params.append('plan', filters.plan)
    }

    const response = await apiClient.get(`/tenants?${params.toString()}`)
    return response.data as ClientListResponse
  }

  async getClient(clientId: string): Promise<Client> {
    const response = await apiClient.get(`/tenants/${clientId}`)
    return response.data as Client
  }

  async exportClients(
    filters?: ClientFilters,
    format: 'csv' | 'json' = 'csv'
  ): Promise<Blob> {
    const params = new URLSearchParams({
      format,
    })

    if (filters?.search) {
      params.append('search', filters.search)
    }
    if (filters?.status) {
      params.append('status', filters.status)
    }
    if (filters?.plan) {
      params.append('plan', filters.plan)
    }

    const response = await apiClient.get(`/tenants/export?${params.toString()}`, {
      responseType: 'blob',
      headers: {
        'Accept': format === 'json' ? 'application/json' : 'text/csv',
      },
    })

    return response.data as Blob
  }

  async createClient(data: Partial<Client>): Promise<Client> {
    const response = await apiClient.post('/tenants', data)
    return response.data as Client
  }

  async updateClient(clientId: string, data: Partial<Client>): Promise<Client> {
    const response = await apiClient.put(`/tenants/${clientId}`, data)
    return response.data as Client
  }

  async deleteClient(clientId: string): Promise<void> {
    await apiClient.delete(`/tenants/${clientId}`)
  }

  async suspendClient(clientId: string, reason?: string): Promise<Client> {
    const response = await apiClient.put(`/tenants/${clientId}/suspend`, { reason })
    return response.data as Client
  }

  async activateClient(clientId: string): Promise<Client> {
    const response = await apiClient.put(`/tenants/${clientId}/activate`)
    return response.data as Client
  }

  async changePlan(
    clientId: string,
    plan: string,
    customLimits?: Record<string, number>
  ): Promise<Client> {
    const response = await apiClient.put(`/tenants/${clientId}/plan`, {
      plan,
      customLimits,
    })
    return response.data as Client
  }

  async getClientUsage(clientId: string): Promise<Client['usage']> {
    const response = await apiClient.get(`/tenants/${clientId}/usage`)
    return (response.data as { usage: Client['usage'] }).usage
  }
}

export const clientService = new ClientService()