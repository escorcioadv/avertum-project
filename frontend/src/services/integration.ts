import { apiClient } from './api'

export interface Integration {
  id: string
  provider: string
  name: string
  description: string
  isActive: boolean
  apiKey?: string
  environment?: 'sandbox' | 'production'
  settings?: Record<string, any>
  createdAt?: string
  updatedAt?: string
}

export interface SaveIntegrationRequest {
  apiKey: string
  environment: 'sandbox' | 'production'
  settings?: Record<string, any>
}

export interface IntegrationListResponse {
  integrations: Integration[]
  total: number
}

export class IntegrationService {
  /**
   * Get all integrations for the current tenant
   */
  async listIntegrations(): Promise<IntegrationListResponse> {
    const response = await apiClient.get<IntegrationListResponse>('/integrations')
    return response.data
  }

  /**
   * Get a specific integration by provider
   */
  async getIntegration(provider: string): Promise<Integration> {
    const response = await apiClient.get<Integration>(`/integrations/${provider}`)
    return response.data
  }

  /**
   * Save or update integration configuration
   */
  async saveIntegration(provider: string, data: SaveIntegrationRequest): Promise<Integration> {
    const response = await apiClient.put<Integration>(`/integrations/${provider}`, data)
    return response.data
  }

  /**
   * Remove integration configuration
   */
  async removeIntegration(provider: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/integrations/${provider}`)
    return response.data
  }

  /**
   * Test integration connection
   */
  async testIntegration(provider: string): Promise<{
    success: boolean
    message: string
    details?: any
  }> {
    const response = await apiClient.post<{
      success: boolean
      message: string
      details?: any
    }>(`/integrations/${provider}/test`)
    return response.data
  }

  /**
   * Get available integration providers
   */
  async getAvailableProviders(): Promise<{
    providers: Array<{
      id: string
      name: string
      description: string
      category: string
      supported: boolean
    }>
  }> {
    const response = await apiClient.get<{
      providers: Array<{
        id: string
        name: string
        description: string
        category: string
        supported: boolean
      }>
    }>('/integrations/providers')
    return response.data
  }
}

export const integrationService = new IntegrationService()