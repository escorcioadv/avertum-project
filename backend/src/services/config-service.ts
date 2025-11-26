// Serviço para gerenciar configurações do sistema

import { PrismaClient } from '@/generated/prisma'
import crypto from 'crypto'

export class ConfigService {
  private readonly ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-encryption-key-32-characters!'
  private readonly ALGORITHM = 'aes-256-cbc'

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Criptografa um valor sensível
   */
  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16)
    const key = crypto.scryptSync(this.ENCRYPTION_KEY, 'salt', 32)
    const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv)

    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')

    return iv.toString('hex') + ':' + encrypted
  }

  /**
   * Descriptografa um valor sensível
   */
  private decrypt(text: string): string {
    const parts = text.split(':')
    const iv = Buffer.from(parts.shift()!, 'hex')
    const encryptedText = parts.join(':')
    const key = crypto.scryptSync(this.ENCRYPTION_KEY, 'salt', 32)
    const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv)

    let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  }

  /**
   * Obtém uma configuração do sistema
   */
  async getConfig(key: string): Promise<string | null> {
    const config = await this.prisma.systemConfig.findUnique({
      where: { key }
    })

    if (!config) return null

    if (config.encrypted) {
      return this.decrypt(config.value)
    }

    return config.value
  }

  /**
   * Define uma configuração do sistema
   */
  async setConfig(
    key: string,
    value: string,
    userId: string | null,
    encrypted = false
  ): Promise<void> {
    const finalValue = encrypted ? this.encrypt(value) : value

    await this.prisma.systemConfig.upsert({
      where: { key },
      create: {
        key,
        value: finalValue,
        encrypted,
        updatedBy: userId ?? null
      },
      update: {
        value: finalValue,
        encrypted,
        updatedBy: userId ?? null,
        updatedAt: new Date()
      }
    })
  }

  /**
   * Remove uma configuração do sistema
   */
  async removeConfig(key: string): Promise<void> {
    await this.prisma.systemConfig.delete({
      where: { key }
    }).catch(() => {
      // Ignorar se não existir
    })
  }

  /**
   * Lista todas as configurações (sem valores sensíveis)
   */
  async listConfigs(): Promise<Array<{
    key: string
    encrypted: boolean
    updatedAt: Date
    updatedBy: string | null
  }>> {
    const configs = await this.prisma.systemConfig.findMany({
      select: {
        key: true,
        encrypted: true,
        updatedAt: true,
        updatedBy: true
      },
      orderBy: { key: 'asc' }
    })

    return configs
  }

  /**
   * Obtém múltiplas configurações de uma vez
   */
  async getMultipleConfigs(keys: string[]): Promise<Record<string, string | null>> {
    const configs = await this.prisma.systemConfig.findMany({
      where: {
        key: { in: keys }
      }
    })

    const result: Record<string, string | null> = {}

    for (const key of keys) {
      const config = configs.find(c => c.key === key)
      if (config) {
        result[key] = config.encrypted ? this.decrypt(config.value) : config.value
      } else {
        result[key] = null
      }
    }

    return result
  }

  /**
   * Configurações específicas do ASAAS
   */
  async getAsaasConfig(): Promise<{
    apiKey: string | null
    environment: 'sandbox' | 'production'
    webhookSecret: string | null
  }> {
    const configs = await this.getMultipleConfigs([
      'ASAAS_API_KEY',
      'ASAAS_ENVIRONMENT',
      'ASAAS_WEBHOOK_SECRET'
    ])

    return {
      apiKey: configs.ASAAS_API_KEY,
      environment: (configs.ASAAS_ENVIRONMENT as 'sandbox' | 'production') || 'sandbox',
      webhookSecret: configs.ASAAS_WEBHOOK_SECRET
    }
  }

  /**
   * Define as configurações do ASAAS (atualização parcial)
   */
  async setAsaasConfig(
    apiKey: string | undefined,
    environment: 'sandbox' | 'production',
    webhookSecret: string | undefined,
    userId: string
  ): Promise<void> {
    const updates: Promise<void>[] = []

    // Sempre atualizar o ambiente
    updates.push(this.setConfig('ASAAS_ENVIRONMENT', environment, userId, false))

    // Só atualizar apiKey se fornecido
    if (apiKey) {
      updates.push(this.setConfig('ASAAS_API_KEY', apiKey, userId, true))
    }

    // Só atualizar webhookSecret se fornecido
    if (webhookSecret) {
      updates.push(this.setConfig('ASAAS_WEBHOOK_SECRET', webhookSecret, userId, true))
    }

    await Promise.all(updates)
  }

  /**
   * Configurações específicas do OpenAI
   */
  async getOpenAIConfig(): Promise<{
    apiKey: string | null
    model: string
    enabled: boolean
  }> {
    const configs = await this.getMultipleConfigs([
      'OPENAI_API_KEY',
      'OPENAI_MODEL',
      'OPENAI_ENABLED'
    ])

    return {
      apiKey: configs.OPENAI_API_KEY,
      model: configs.OPENAI_MODEL || 'gpt-4o-mini',
      enabled: configs.OPENAI_ENABLED === 'true'
    }
  }

  /**
   * Define as configurações do OpenAI
   */
  async setOpenAIConfig(
    config: {
      apiKey: string
      model?: string
      enabled?: boolean
    },
    userId: string
  ): Promise<void> {
    const updates: Promise<void>[] = []

    // API Key é obrigatória e deve ser criptografada
    updates.push(this.setConfig('OPENAI_API_KEY', config.apiKey, userId, true))

    // Model (default: gpt-4o-mini)
    updates.push(
      this.setConfig('OPENAI_MODEL', config.model || 'gpt-4o-mini', userId, false)
    )

    // Enabled (default: true)
    updates.push(
      this.setConfig('OPENAI_ENABLED', String(config.enabled ?? true), userId, false)
    )

    await Promise.all(updates)
  }
}
