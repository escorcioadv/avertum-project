import { apiClient } from './api'

export interface AsaasConfig {
  hasApiKey: boolean
  apiKeyPreview: string | null
  environment: 'sandbox' | 'production'
  hasWebhookSecret: boolean
}

export interface AsaasConfigUpdate {
  apiKey?: string
  environment: 'sandbox' | 'production'
  webhookSecret?: string
}

export interface OpenAIConfig {
  hasApiKey: boolean
  apiKeyPreview: string | null
}

export interface OpenAIConfigUpdate {
  apiKey: string
}

export interface SendGridConfig {
  hasApiKey: boolean
  apiKeyPreview: string | null
  verifiedSender: string | null
}

export interface SendGridConfigUpdate {
  apiKey?: string
  verifiedSender?: string
}

class SettingsAPI {
  async getAsaasConfig(): Promise<AsaasConfig> {
    const response = await apiClient.get('/admin/settings/asaas')
    return response.data as AsaasConfig
  }

  async updateAsaasConfig(data: AsaasConfigUpdate): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/admin/settings/asaas', data)
    return response.data as { success: boolean; message: string }
  }

  async testAsaasConnection(): Promise<{ success: boolean; message: string; environment: string }> {
    const response = await apiClient.post('/admin/settings/asaas/test')
    return response.data as { success: boolean; message: string; environment: string }
  }

  // OpenAI
  async getOpenAIConfig(): Promise<OpenAIConfig> {
    const response = await apiClient.get('/admin/settings/openai')
    return response.data as OpenAIConfig
  }

  async updateOpenAIConfig(data: OpenAIConfigUpdate): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/admin/settings/openai', data)
    return response.data as { success: boolean; message: string }
  }

  // SendGrid
  async getSendGridConfig(): Promise<SendGridConfig> {
    const response = await apiClient.get('/admin/settings/sendgrid')
    return response.data as SendGridConfig
  }

  async updateSendGridConfig(data: SendGridConfigUpdate): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/admin/settings/sendgrid', data)
    return response.data as { success: boolean; message: string }
  }

  async testSendGridConnection(): Promise<{ success: boolean; message: string; verifiedSender: string | null }> {
    const response = await apiClient.post('/admin/settings/sendgrid/test')
    return response.data as { success: boolean; message: string; verifiedSender: string | null }
  }

  async getConfig(key: string): Promise<{ key: string; value: string; isSensitive: boolean }> {
    const response = await apiClient.get(`/admin/settings/config/${key}`)
    return response.data as { key: string; value: string; isSensitive: boolean }
  }

  async setConfig(key: string, value: string, encrypted = false): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/admin/settings/config', {
      key,
      value,
      encrypted
    })
    return response.data as { success: boolean; message: string }
  }

  async deleteConfig(key: string): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.delete(`/admin/settings/config/${key}`)
    return response.data as { success: boolean; message: string }
  }

  async listConfigs(): Promise<{ configs: Array<{ key: string; encrypted: boolean; updatedAt: string; updatedBy: string | null }> }> {
    const response = await apiClient.get('/admin/settings/configs')
    return response.data as { configs: Array<{ key: string; encrypted: boolean; updatedAt: string; updatedBy: string | null }> }
  }
}

export const settingsApi = new SettingsAPI()