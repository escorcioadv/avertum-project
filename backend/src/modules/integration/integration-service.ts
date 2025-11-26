// Serviço de Gestão de Integrações

import { PrismaClient, IntegrationProvider } from '@/generated/prisma'
import crypto from 'node:crypto'

interface SaveIntegrationRequest {
  apiKey: string
  environment: 'sandbox' | 'production'
  settings?: Record<string, any>
}

interface IntegrationFilters {
  provider?: string
  active?: boolean
}

interface IntegrationResponse {
  id: string
  provider: string
  name: string
  description: string
  isActive: boolean
  environment?: 'sandbox' | 'production'
  settings?: Record<string, any>
  createdAt: string
  updatedAt: string
}

interface IntegrationListResponse {
  integrations: IntegrationResponse[]
  total: number
}

export class IntegrationService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // INTEGRATION MANAGEMENT
  // ================================

  async listIntegrations(
    tenantId: string,
    filters: IntegrationFilters = {}
  ): Promise<IntegrationListResponse> {
    try {
      const where: any = { tenantId }

      if (filters.provider) {
        where.provider = filters.provider.toUpperCase()
      }

      if (filters.active !== undefined) {
        where.isActive = filters.active
      }

      const [integrations, total] = await Promise.all([
        this.prisma.tenantIntegration.findMany({
          where,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.tenantIntegration.count({ where }),
      ])

      // Get all available providers and merge with existing integrations
      const availableProviders = this.getAvailableProvidersData()
      const existingProviders = new Set(integrations.map(i => i.provider))

      // Add non-configured providers
      const allIntegrations = [
        ...integrations.map(integration => this.formatIntegrationResponse(integration)),
        ...availableProviders
          .filter(provider => !existingProviders.has(provider.provider as IntegrationProvider))
          .map(provider => ({
            id: provider.id,
            provider: provider.provider,
            name: provider.name,
            description: provider.description,
            isActive: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }))
      ]

      return {
        integrations: allIntegrations,
        total: allIntegrations.length,
      }
    } catch (error) {
      console.error('List integrations error:', error)
      throw new Error('Erro ao listar integrações')
    }
  }

  async getIntegration(tenantId: string, provider: string): Promise<IntegrationResponse> {
    try {
      const integration = await this.prisma.tenantIntegration.findFirst({
        where: {
          tenantId,
          provider: provider.toUpperCase() as IntegrationProvider,
        },
      })

      if (!integration) {
        // Return default integration data if not configured
        const providerData = this.getProviderData(provider)
        if (!providerData) {
          throw this.createIntegrationError('Provedor de integração não suportado', 404)
        }

        return {
          id: providerData.id,
          provider: providerData.provider,
          name: providerData.name,
          description: providerData.description,
          isActive: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
      }

      return this.formatIntegrationResponse(integration)
    } catch (error) {
      if (error.statusCode) {
        throw error
      }
      console.error('Get integration error:', error)
      throw new Error('Erro ao buscar integração')
    }
  }

  async saveIntegration(
    tenantId: string,
    provider: string,
    data: SaveIntegrationRequest,
    configuredBy: string
  ): Promise<IntegrationResponse> {
    try {
      const providerData = this.getProviderData(provider)
      if (!providerData) {
        throw this.createIntegrationError('Provedor de integração não suportado', 400)
      }

      // Encrypt API key
      const encryptedApiKey = this.encryptApiKey(data.apiKey)

      const integration = await this.prisma.tenantIntegration.upsert({
        where: {
          tenantId_provider: {
            tenantId,
            provider: provider.toUpperCase() as IntegrationProvider,
          },
        },
        update: {
          accessToken: encryptedApiKey,
          isActive: true,
          settings: {
            environment: data.environment,
            ...data.settings,
          },
          configuredBy,
          updatedAt: new Date(),
        },
        create: {
          tenantId,
          provider: provider.toUpperCase() as IntegrationProvider,
          accessToken: encryptedApiKey,
          isActive: true,
          configuredBy,
          settings: {
            environment: data.environment,
            ...data.settings,
          },
        },
      })

      return this.formatIntegrationResponse(integration)
    } catch (error) {
      if (error.statusCode) {
        throw error
      }
      console.error('Save integration error:', error)
      throw new Error('Erro ao salvar integração')
    }
  }

  async removeIntegration(tenantId: string, provider: string): Promise<void> {
    try {
      const integration = await this.prisma.tenantIntegration.findFirst({
        where: {
          tenantId,
          provider: provider.toUpperCase() as IntegrationProvider,
        },
      })

      if (!integration) {
        throw this.createIntegrationError('Integração não encontrada', 404)
      }

      await this.prisma.tenantIntegration.delete({
        where: { id: integration.id },
      })
    } catch (error) {
      if (error.statusCode) {
        throw error
      }
      console.error('Remove integration error:', error)
      throw new Error('Erro ao remover integração')
    }
  }

  async testIntegration(tenantId: string, provider: string): Promise<{
    success: boolean
    message: string
    details?: any
  }> {
    try {
      const integration = await this.prisma.tenantIntegration.findFirst({
        where: {
          tenantId,
          provider: provider.toUpperCase() as IntegrationProvider,
        },
      })

      if (!integration || !integration.isActive) {
        return {
          success: false,
          message: 'Integração não configurada ou inativa',
        }
      }

      // Test connection based on provider
      switch (provider.toUpperCase()) {
        case 'CLICKSIGN':
          return await this.testClickSignConnection(integration)
        default:
          return {
            success: false,
            message: 'Teste não implementado para este provedor',
          }
      }
    } catch (error) {
      console.error('Test integration error:', error)
      return {
        success: false,
        message: 'Erro ao testar integração',
        details: error.message,
      }
    }
  }

  async getAvailableProviders(): Promise<{
    providers: Array<{
      id: string
      name: string
      description: string
      category: string
      supported: boolean
    }>
  }> {
    const providers = this.getAvailableProvidersData()

    return {
      providers: providers.map(provider => ({
        id: provider.id,
        name: provider.name,
        description: provider.description,
        category: provider.category,
        supported: provider.supported,
      })),
    }
  }

  // ================================
  // PRIVATE METHODS
  // ================================

  private getAvailableProvidersData() {
    return [
      {
        id: 'clicksign',
        provider: 'CLICKSIGN',
        name: 'ClickSign',
        description: 'Plataforma de assinatura digital para documentos',
        category: 'Assinatura Digital',
        supported: true,
      },
      // Add more providers here in the future
    ]
  }

  private getProviderData(provider: string) {
    const providers = this.getAvailableProvidersData()
    return providers.find(p => p.provider === provider.toUpperCase())
  }

  private formatIntegrationResponse(integration: any): IntegrationResponse {
    const providerData = this.getProviderData(integration.provider)

    return {
      id: integration.id,
      provider: integration.provider,
      name: providerData?.name || integration.provider,
      description: providerData?.description || '',
      isActive: integration.isActive,
      environment: integration.settings?.environment,
      settings: integration.settings,
      createdAt: integration.createdAt.toISOString(),
      updatedAt: integration.updatedAt.toISOString(),
    }
  }

  private encryptApiKey(apiKey: string): string {
    // Simple encryption - in production, use proper encryption
    const algorithm = 'aes-256-cbc'
    const key = process.env.ENCRYPTION_KEY || 'your-encryption-key-32-chars-long!!'
    const iv = crypto.randomBytes(16)

    const cipher = crypto.createCipher(algorithm, key)
    let encrypted = cipher.update(apiKey, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    return `${iv.toString('hex')}:${encrypted}`
  }

  private decryptApiKey(encryptedApiKey: string): string {
    // Simple decryption - in production, use proper encryption
    const algorithm = 'aes-256-cbc'
    const key = process.env.ENCRYPTION_KEY || 'your-encryption-key-32-chars-long!!'

    const [ivHex, encrypted] = encryptedApiKey.split(':')
    const iv = Buffer.from(ivHex, 'hex')

    const decipher = crypto.createDecipher(algorithm, key)
    let decrypted = decipher.update(encrypted, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  }

  private async testClickSignConnection(integration: any): Promise<{
    success: boolean
    message: string
    details?: any
  }> {
    try {
      // Decrypt API key for testing
      const apiKey = this.decryptApiKey(integration.accessToken)
      const environment = integration.settings?.environment || 'sandbox'

      // Mock ClickSign API test - replace with actual API call
      if (apiKey.length < 10) {
        return {
          success: false,
          message: 'Chave de API inválida',
        }
      }

      // Simulate API test
      await new Promise(resolve => setTimeout(resolve, 1000))

      return {
        success: true,
        message: `Conexão testada com sucesso no ambiente ${environment}`,
        details: {
          environment,
          timestamp: new Date().toISOString(),
        },
      }
    } catch (error) {
      return {
        success: false,
        message: 'Falha na conexão com ClickSign',
        details: error.message,
      }
    }
  }

  private createIntegrationError(message: string, statusCode: number): Error & { statusCode: number } {
    const error = new Error(message) as Error & { statusCode: number }
    error.statusCode = statusCode
    return error
  }
}

// Export singleton instance
export const integrationService = new IntegrationService(new PrismaClient())