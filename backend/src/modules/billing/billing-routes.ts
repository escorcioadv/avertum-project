// Rotas Fastify para o módulo de billing

import { FastifyInstance } from 'fastify'
import { BillingService } from './billing-service'
import { UpgradeSchema, PayInvoiceSchema, PaymentFiltersSchema } from './billing-validation'
import { AsaasService } from '@/services/asaas-service'
import { ConfigService } from '@/services/config-service'
import { ZodError } from 'zod'

export async function billingRoutes(app: FastifyInstance) {
  const configService = new ConfigService(app.prisma)
  const asaasService = new AsaasService(app.prisma, configService)
  const billingService = new BillingService(app.prisma, app, asaasService)

  /**
   * GET /api/billing/current-plan
   * Retorna plano atual + assinatura + uso vs limites
   * Auth: ADMIN ou SUPER_ADMIN
   */
  app.get(
    '/api/billing/current-plan',
    async (request, reply) => {
      try {
        // Verificar autenticação
        if (!request.user) {
          return reply.code(401).send({
            success: false,
            error: 'Não autenticado'
          })
        }

        // Verificar role (apenas ADMIN ou SUPER_ADMIN)
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem acessar informações de billing'
          })
        }

        const tenantId = request.user.tenantId
        if (!tenantId) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        const currentPlan = await billingService.getCurrentPlan(tenantId)

        // Audit log
        await app.prisma.auditLog.create({
          data: {
            tenantId,
            userId: request.user.id,
            action: 'VIEW_CURRENT_PLAN',
            severity: 'INFO',
            ip: request.ip || '127.0.0.1',
            userAgent: request.headers['user-agent'] || 'Unknown',
            resource: 'billing',
            resourceId: currentPlan.plan?.id || null // Handle null plan
          }
        })

        return reply.send(currentPlan)
      } catch (error: any) {
        app.log.error({ error }, 'Error getting current plan')
        return reply.code(500).send({
          success: false,
          error: 'Erro ao buscar plano atual',
          message: error.message
        })
      }
    }
  )

  /**
   * GET /api/billing/payments
   * Retorna histórico de pagamentos paginado
   * Auth: ADMIN ou SUPER_ADMIN
   * Query: ?status=PENDING&limit=50&offset=0
   */
  app.get(
    '/api/billing/payments',
    async (request, reply) => {
      try {
        // Verificar autenticação
        if (!request.user) {
          return reply.code(401).send({
            success: false,
            error: 'Não autenticado'
          })
        }

        // Verificar role
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem acessar histórico de pagamentos'
          })
        }

        const tenantId = request.user.tenantId
        if (!tenantId) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        // Validar query params
        const filters = PaymentFiltersSchema.parse(request.query)

        const paymentHistory = await billingService.getPaymentHistory(tenantId, filters)

        // Audit log
        await app.prisma.auditLog.create({
          data: {
            tenantId,
            userId: request.user.id,
            action: 'VIEW_PAYMENT_HISTORY',
            severity: 'INFO',
            ip: request.ip || '127.0.0.1',
            userAgent: request.headers['user-agent'] || 'Unknown',
            resource: 'billing',
            details: JSON.stringify({ filters })
          }
        })

        return reply.send(paymentHistory)
      } catch (error: any) {
        if (error instanceof ZodError) {
          return reply.code(400).send({
            success: false,
            error: 'Parâmetros inválidos',
            details: error.format()
          })
        }

        app.log.error({ error }, 'Error getting payment history')
        return reply.code(500).send({
          success: false,
          error: 'Erro ao buscar histórico de pagamentos',
          message: error.message
        })
      }
    }
  )

  /**
   * GET /api/billing/pending-invoices
   * Retorna faturas PENDING ou OVERDUE
   * Auth: ADMIN ou SUPER_ADMIN
   */
  app.get(
    '/api/billing/pending-invoices',
    async (request, reply) => {
      try {
        // Verificar autenticação
        if (!request.user) {
          return reply.code(401).send({
            success: false,
            error: 'Não autenticado'
          })
        }

        // Verificar role
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem acessar faturas pendentes'
          })
        }

        const tenantId = request.user.tenantId
        if (!tenantId) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        const pendingInvoices = await billingService.getPendingInvoices(tenantId)

        // Audit log
        await app.prisma.auditLog.create({
          data: {
            tenantId,
            userId: request.user.id,
            action: 'VIEW_PENDING_INVOICES',
            severity: 'INFO',
            ip: request.ip || '127.0.0.1',
            userAgent: request.headers['user-agent'] || 'Unknown',
            resource: 'billing'
          }
        })

        return reply.send(pendingInvoices)
      } catch (error: any) {
        app.log.error({ error }, 'Error getting pending invoices')
        return reply.code(500).send({
          success: false,
          error: 'Erro ao buscar faturas pendentes',
          message: error.message
        })
      }
    }
  )

  /**
   * POST /api/billing/upgrade
   * Faz upgrade de plano com cálculo de pro-rata
   * Auth: ADMIN ou SUPER_ADMIN
   * Body: { newPlanId, paymentMethod, creditCard? }
   */
  app.post(
    '/api/billing/upgrade',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute'
        }
      }
    },
    async (request, reply) => {
      try {
        // Verificar autenticação
        if (!request.user) {
          return reply.code(401).send({
            success: false,
            error: 'Não autenticado'
          })
        }

        // Verificar role
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem fazer upgrade de plano'
          })
        }

        const tenantId = request.user.tenantId
        if (!tenantId) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        // Validar body
        const data = UpgradeSchema.parse(request.body)

        const upgradeResult = await billingService.upgradePlan(tenantId, data, request.user.id)

        app.log.info({ tenantId, upgradeResult }, 'Plan upgraded successfully')

        return reply.code(201).send(upgradeResult)
      } catch (error: any) {
        if (error instanceof ZodError) {
          return reply.code(400).send({
            success: false,
            error: 'Dados inválidos',
            details: error.format()
          })
        }

        app.log.error({ error }, 'Error upgrading plan')
        return reply.code(500).send({
          success: false,
          error: 'Erro ao fazer upgrade de plano',
          message: error.message
        })
      }
    }
  )

  /**
   * POST /api/billing/pay-invoice/:invoiceId
   * Paga uma fatura específica
   * Auth: ADMIN ou SUPER_ADMIN
   * Body: { paymentMethod, creditCard? }
   */
  app.post(
    '/api/billing/pay-invoice/:invoiceId',
    {
      config: {
        rateLimit: {
          max: 10,
          timeWindow: '1 minute'
        }
      }
    },
    async (request, reply) => {
      try {
        // Verificar autenticação
        if (!request.user) {
          return reply.code(401).send({
            success: false,
            error: 'Não autenticado'
          })
        }

        // Verificar role
        if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem pagar faturas'
          })
        }

        const tenantId = request.user.tenantId
        if (!tenantId) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        const { invoiceId } = request.params as { invoiceId: string }

        // Validar body
        const data = PayInvoiceSchema.parse(request.body)

        const paymentResult = await billingService.payInvoice(invoiceId, tenantId, data)

        app.log.info({ tenantId, invoiceId }, 'Invoice payment initiated successfully')

        return reply.code(200).send(paymentResult)
      } catch (error: any) {
        if (error instanceof ZodError) {
          return reply.code(400).send({
            success: false,
            error: 'Dados inválidos',
            details: error.format()
          })
        }

        app.log.error({ error }, 'Error paying invoice')
        return reply.code(500).send({
          success: false,
          error: 'Erro ao pagar fatura',
          message: error.message
        })
      }
    }
  )
}
