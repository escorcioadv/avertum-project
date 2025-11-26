import { apiClient } from './api'

// Interface matching backend client-types.ts
export interface PatientClient {
  id: string
  tenantId: string
  name: string
  email?: string | null
  phone?: string | null
  cpf?: string | null
  birthDate?: string | null
  address?: {
    street?: string
    number?: string
    complement?: string
    neighborhood?: string
    city?: string
    state?: string
    zipCode?: string
  } | null
  status: 'ACTIVE' | 'INACTIVE' | 'BLOCKED'
  tags: string[]
  notes?: string | null
  customFields?: Record<string, any>
  totalComplaints: number
  lastComplaintAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface PatientListResponse {
  success: boolean
  data: {
    clients: PatientClient[]
    pagination: {
      page: number
      limit: number
      total: number
      pages: number
    }
  }
}

export interface PatientListFilters {
  page?: number
  limit?: number
  search?: string
  status?: 'ACTIVE' | 'INACTIVE' | 'BLOCKED'
  tags?: string[]
  sortBy?: 'name' | 'createdAt' | 'lastComplaintAt' | 'totalComplaints'
  sortOrder?: 'asc' | 'desc'
}

class PatientService {
  async listPatients(filters?: PatientListFilters): Promise<PatientListResponse> {
    const params = new URLSearchParams()

    if (filters?.page) params.append('page', filters.page.toString())
    if (filters?.limit) params.append('limit', filters.limit.toString())
    if (filters?.search) params.append('search', filters.search)
    if (filters?.status) params.append('status', filters.status)
    if (filters?.tags && filters.tags.length > 0) {
      params.append('tags', filters.tags.join(','))
    }
    if (filters?.sortBy) params.append('sortBy', filters.sortBy)
    if (filters?.sortOrder) params.append('sortOrder', filters.sortOrder)

    const response = await apiClient.get<PatientListResponse>(
      `/clients?${params.toString()}`
    )
    return response.data
  }

  async getPatient(patientId: string): Promise<PatientClient> {
    const response = await apiClient.get<{ success: boolean; data: PatientClient }>(
      `/clients/${patientId}`
    )
    return response.data.data
  }

  async createPatient(data: {
    name: string
    password: string
    email?: string
    phone?: string
    cpf?: string
    birthDate?: string
    address?: PatientClient['address']
    tags?: string[]
    notes?: string
    customFields?: Record<string, any>
  }): Promise<PatientClient> {
    const response = await apiClient.post<{ success: boolean; data: PatientClient }>(
      '/clients',
      data
    )
    return response.data.data
  }

  async updatePatient(
    patientId: string,
    data: Partial<Omit<PatientClient, 'id' | 'tenantId' | 'createdAt' | 'updatedAt' | 'totalComplaints' | 'lastComplaintAt'>>
  ): Promise<PatientClient> {
    const response = await apiClient.patch<{ success: boolean; data: PatientClient }>(
      `/clients/${patientId}`,
      data
    )
    return response.data.data
  }

  async deletePatient(patientId: string): Promise<void> {
    await apiClient.delete(`/clients/${patientId}`)
  }

  async updatePassword(patientId: string, password: string): Promise<{ success: boolean; message: string }> {
    console.log('[PATIENT SERVICE] updatePassword called')
    console.log('[PATIENT SERVICE] patientId:', patientId)
    console.log('[PATIENT SERVICE] password length:', password?.length)
    console.log('[PATIENT SERVICE] URL:', `/clients/${patientId}/password`)

    try {
      const response = await apiClient.put<{ success: boolean; message: string }>(
        `/clients/${patientId}/password`,
        { password }
      )
      console.log('[PATIENT SERVICE] Response:', response.data)
      return response.data
    } catch (error) {
      console.error('[PATIENT SERVICE] Error:', error)
      throw error
    }
  }

  async getPatientStats(): Promise<{
    total: number
    active: number
    inactive: number
    blocked: number
    newThisMonth: number
    withComplaints: number
    withoutComplaints: number
    averageComplaintsPerClient: number
    topTags: Array<{ tag: string; count: number }>
    clientsByMonth: Array<{ month: string; count: number }>
  }> {
    const response = await apiClient.get<{
      success: boolean
      data: {
        total: number
        active: number
        inactive: number
        blocked: number
        newThisMonth: number
        withComplaints: number
        withoutComplaints: number
        averageComplaintsPerClient: number
        topTags: Array<{ tag: string; count: number }>
        clientsByMonth: Array<{ month: string; count: number }>
      }
    }>('/clients/stats')
    return response.data.data
  }

  async exportPatients(
    filters?: PatientListFilters,
    format: 'csv' | 'excel' | 'pdf' = 'csv',
    includeComplaints: boolean = false
  ): Promise<Blob> {
    const response = await apiClient.post(
      '/clients/export',
      {
        format,
        filters,
        includeComplaints,
      },
      {
        responseType: 'blob',
      }
    )
    return response.data as Blob
  }

  async bulkAction(
    clientIds: string[],
    action: 'activate' | 'deactivate' | 'block' | 'unblock' | 'delete' | 'addTag' | 'removeTag',
    actionData?: { tag?: string }
  ): Promise<{
    processed: number
    successful: number
    failed: number
    errors: Array<{ clientId: string; error: string }>
  }> {
    const response = await apiClient.post<{
      success: boolean
      data: {
        processed: number
        successful: number
        failed: number
        errors: Array<{ clientId: string; error: string }>
      }
    }>('/clients/bulk-action', {
      clientIds,
      action,
      actionData,
    })
    return response.data.data
  }
}

export const patientService = new PatientService()
