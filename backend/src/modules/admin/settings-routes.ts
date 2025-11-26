// Rotas de configurações do sistema
import { type FastifyInstance, type FastifyRequest, type FastifyReply } from 'fastify'
import { z } from 'zod'
import { ConfigService } from '@/services/config-service'
import { authenticateUser } from '@/plugins/auth-plugin'

const configSchema = z.object({
  apiKey: z.string().min(1, 'API key é obrigatória').optional(),
  environment: z.enum(['sandbox', 'production']),
  webhookSecret: z.string().min(1, 'Webhook secret é obrigatório').optional()
})

const genericConfigSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  encrypted: z.boolean().optional()
})

export async function settingsRoutes(app: FastifyInstance) {
  const configService = new ConfigService(app.prisma)

  // Obter configurações do ASAAS
  app.get(
    '/api/admin/settings/asaas',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem acessar estas configurações'
        })
      }

      const config = await configService.getAsaasConfig()

      // Não retornar valores sensíveis completos
      return {
        hasApiKey: !!config.apiKey,
        apiKeyPreview: config.apiKey ? `${config.apiKey.slice(0, 10)}...` : null,
        environment: config.environment,
        hasWebhookSecret: !!config.webhookSecret
      }
    }
  )

  // Atualizar configurações do ASAAS
  app.post(
    '/api/admin/settings/asaas',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem alterar estas configurações'
        })
      }

      const { apiKey, environment, webhookSecret } = configSchema.parse(request.body)

      await configService.setAsaasConfig(
        apiKey,
        environment,
        webhookSecret,
        request.user?.id || ''
      )

      // Registrar auditoria
      await app.prisma.auditLog.create({
        data: {
          action: 'SETTINGS_UPDATED',
          severity: 'INFO',
          userId: request.user?.id || '',
          tenantId: null, // SUPER_ADMIN users don't have tenantId
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: 'ASAAS_CONFIG',
          details: JSON.stringify({
            type: 'asaas_config',
            environment
          })
        }
      })

      return {
        success: true,
        message: 'Configurações do ASAAS atualizadas com sucesso'
      }
    }
  )

  // Testar conexão com ASAAS
  app.post(
    '/api/admin/settings/asaas/test',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem testar a conexão'
        })
      }

      const config = await configService.getAsaasConfig()

      if (!config.apiKey) {
        return reply.code(400).send({
          error: 'Configurações do ASAAS não encontradas'
        })
      }

      try {
        // Testar a conexão fazendo uma requisição simples
        const axios = (await import('axios')).default
        const baseURL = config.environment === 'production'
          ? 'https://api.asaas.com/v3'
          : 'https://sandbox.asaas.com/v3'

        await axios.get(`${baseURL}/customers`, {
          headers: {
            'access_token': config.apiKey
          },
          params: {
            limit: 1
          }
        })

        return {
          success: true,
          message: 'Conexão com ASAAS estabelecida com sucesso',
          environment: config.environment
        }
      } catch (error: any) {
        app.log.error('Erro ao testar conexão com ASAAS:', error)

        return reply.code(400).send({
          error: 'Falha ao conectar com ASAAS',
          message: error.response?.data?.errors?.[0]?.description || error.message
        })
      }
    }
  )

  // Obter configurações do Clicksign
  app.get(
    '/api/admin/settings/clicksign',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem acessar estas configurações'
        })
      }

      const apiKey = await configService.getConfig('CLICKSIGN_API_KEY')

      return {
        hasApiKey: !!apiKey,
        apiKeyPreview: apiKey ? `${apiKey.slice(0, 10)}...` : null
      }
    }
  )

  // Atualizar configurações do Clicksign
  app.post(
    '/api/admin/settings/clicksign',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem alterar estas configurações'
        })
      }

      const { apiKey } = z.object({
        apiKey: z.string().min(1, 'API key é obrigatória')
      }).parse(request.body)

      await configService.setConfig('CLICKSIGN_API_KEY', apiKey, request.user?.id || '', true)

      await app.prisma.auditLog.create({
        data: {
          action: 'SETTINGS_UPDATED',
          severity: 'INFO',
          userId: request.user?.id || '',
          tenantId: null,
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: 'CLICKSIGN_CONFIG',
          details: JSON.stringify({ type: 'clicksign_config' })
        }
      })

      return {
        success: true,
        message: 'Configurações do Clicksign atualizadas com sucesso'
      }
    }
  )

  // Testar conexão com Clicksign
  app.post(
    '/api/admin/settings/clicksign/test',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem testar a conexão'
        })
      }

      const apiKey = await configService.getConfig('CLICKSIGN_API_KEY')

      if (!apiKey) {
        return reply.code(400).send({
          error: 'Configurações do Clicksign não encontradas'
        })
      }

      try {
        const axios = (await import('axios')).default

        await axios.get('https://api.clicksign.com/api/v1/batches', {
          headers: {
            'Authorization': apiKey,
            'Content-Type': 'application/json'
          },
          params: {
            page: 1,
            limit: 1
          }
        })

        return {
          success: true,
          message: 'Conexão com Clicksign estabelecida com sucesso'
        }
      } catch (error: any) {
        app.log.error('Erro ao testar conexão com Clicksign:', error)

        return reply.code(400).send({
          error: 'Falha ao conectar com Clicksign',
          message: error.response?.data?.message || error.message
        })
      }
    }
  )

  // Listar todas as configurações do sistema (sem valores sensíveis)
  app.get(
    '/api/admin/settings/configs',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem listar configurações'
        })
      }

      const configs = await configService.listConfigs()

      return {
        configs: configs.map(config => ({
          key: config.key,
          encrypted: config.encrypted,
          updatedAt: config.updatedAt,
          updatedBy: config.updatedBy
        }))
      }
    }
  )

  // Obter configuração específica
  app.get(
    '/api/admin/settings/config/:key',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest<{ Params: { key: string } }>, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem acessar configurações'
        })
      }

      const { key } = request.params
      const value = await configService.getConfig(key)

      if (value === null) {
        return reply.code(404).send({
          error: 'Configuração não encontrada'
        })
      }

      // Para valores sensíveis, retornar preview
      const isSensitive = key.includes('KEY') || key.includes('SECRET') || key.includes('TOKEN')

      return {
        key,
        value: isSensitive ? `${value.slice(0, 10)}...` : value,
        isSensitive
      }
    }
  )

  // Criar/Atualizar configuração genérica
  app.post(
    '/api/admin/settings/config',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem criar configurações'
        })
      }

      const { key, value, encrypted = false } = genericConfigSchema.parse(request.body)

      await configService.setConfig(
        key,
        value,
        request.user?.id || '',
        encrypted
      )

      // Registrar auditoria
      await app.prisma.auditLog.create({
        data: {
          action: 'CONFIG_CREATED',
          severity: 'INFO',
          userId: request.user?.id || '',
          tenantId: null, // SUPER_ADMIN users don't have tenantId
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: key,
          details: JSON.stringify({
            encrypted
          })
        }
      })

      return {
        success: true,
        message: 'Configuração salva com sucesso'
      }
    }
  )

  // Remover configuração
  app.delete(
    '/api/admin/settings/config/:key',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest<{ Params: { key: string } }>, reply: FastifyReply) => {
      // Verificar se é super admin
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem remover configurações'
        })
      }

      const { key } = request.params

      // Não permitir remover configurações críticas
      const protectedKeys = ['ASAAS_API_KEY', 'ASAAS_ENVIRONMENT', 'ASAAS_WEBHOOK_SECRET', 'CLICKSIGN_API_KEY', 'OPENAI_API_KEY', 'SENDGRID_API_KEY', 'SENDGRID_VERIFIED_SENDER']
      if (protectedKeys.includes(key)) {
        return reply.code(400).send({
          error: 'Esta configuração não pode ser removida'
        })
      }

      await configService.removeConfig(key)

      // Registrar auditoria
      await app.prisma.auditLog.create({
        data: {
          action: 'CONFIG_DELETED',
          severity: 'WARNING',
          userId: request.user?.id || '',
          tenantId: null, // SUPER_ADMIN users don't have tenantId
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: key,
          details: JSON.stringify({})
        }
      })

      return {
        success: true,
        message: 'Configuração removida com sucesso'
      }
    }
  )

  // Obter configurações do OpenAI
  app.get(
    '/api/admin/settings/openai',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem acessar estas configurações'
        })
      }

      const config = await configService.getOpenAIConfig()

      return {
        hasApiKey: !!config.apiKey,
        apiKeyPreview: config.apiKey ? `sk-...${config.apiKey.slice(-4)}` : null,
        model: config.model,
        enabled: config.enabled
      }
    }
  )

  // Atualizar configurações do OpenAI
  app.post(
    '/api/admin/settings/openai',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem alterar estas configurações'
        })
      }

      const { apiKey, model, enabled } = z.object({
        apiKey: z.string().startsWith('sk-', 'API key deve começar com sk-').min(40, 'API key inválida'),
        model: z.enum(['gpt-4o', 'gpt-4o-mini']).default('gpt-4o-mini'),
        enabled: z.boolean().default(true)
      }).parse(request.body)

      await configService.setOpenAIConfig(
        { apiKey, model, enabled },
        request.user?.id || ''
      )

      await app.prisma.auditLog.create({
        data: {
          action: 'SETTINGS_UPDATED',
          severity: 'INFO',
          userId: request.user?.id || '',
          tenantId: null,
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: 'OPENAI_CONFIG',
          details: JSON.stringify({
            type: 'openai_config',
            model,
            enabled
          })
        }
      })

      return {
        success: true,
        message: 'Configurações do OpenAI atualizadas com sucesso'
      }
    }
  )

  // Obter configurações do SendGrid
  app.get(
    '/api/admin/settings/sendgrid',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem acessar estas configurações'
        })
      }

      const apiKey = await configService.getConfig('SENDGRID_API_KEY')
      const verifiedSender = await configService.getConfig('SENDGRID_VERIFIED_SENDER')

      return {
        hasApiKey: !!apiKey,
        apiKeyPreview: apiKey ? `${apiKey.slice(0, 10)}...` : null,
        verifiedSender: verifiedSender || null
      }
    }
  )

  // Atualizar configurações do SendGrid
  app.post(
    '/api/admin/settings/sendgrid',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem alterar estas configurações'
        })
      }

      const { apiKey, verifiedSender } = z.object({
        apiKey: z.string().min(1, 'API key é obrigatória').optional(),
        verifiedSender: z.string().email('Email inválido').optional()
      }).parse(request.body)

      if (apiKey) {
        await configService.setConfig('SENDGRID_API_KEY', apiKey, request.user?.id || '', true)
      }

      if (verifiedSender) {
        await configService.setConfig('SENDGRID_VERIFIED_SENDER', verifiedSender, request.user?.id || '', false)
      }

      await app.prisma.auditLog.create({
        data: {
          action: 'SETTINGS_UPDATED',
          severity: 'INFO',
          userId: request.user?.id || '',
          tenantId: null,
          ip: request.ip,
          userAgent: request.headers['user-agent'] || 'Unknown',
          resource: 'SYSTEM_CONFIG',
          resourceId: 'SENDGRID_CONFIG',
          details: JSON.stringify({ type: 'sendgrid_config' })
        }
      })

      return {
        success: true,
        message: 'Configurações do SendGrid atualizadas com sucesso'
      }
    }
  )

  // Testar conexão com SendGrid
  app.post(
    '/api/admin/settings/sendgrid/test',
    {
      preHandler: authenticateUser
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (request.user?.role !== 'SUPER_ADMIN') {
        return reply.code(403).send({
          error: 'Apenas super administradores podem testar a conexão'
        })
      }

      const apiKey = await configService.getConfig('SENDGRID_API_KEY')
      const verifiedSender = await configService.getConfig('SENDGRID_VERIFIED_SENDER')

      if (!apiKey) {
        return reply.code(400).send({
          error: 'Configurações do SendGrid não encontradas'
        })
      }

      try {
        const axios = (await import('axios')).default

        await axios.get('https://api.sendgrid.com/v3/user/profile', {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          }
        })

        return {
          success: true,
          message: 'Conexão com SendGrid estabelecida com sucesso',
          verifiedSender: verifiedSender || null
        }
      } catch (error: any) {
        app.log.error('Erro ao testar conexão com SendGrid:', error)

        return reply.code(400).send({
          error: 'Falha ao conectar com SendGrid',
          message: error.response?.data?.errors?.[0]?.message || error.message
        })
      }
    }
  )
}