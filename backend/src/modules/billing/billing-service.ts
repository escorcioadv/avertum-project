// Serviço de lógica de negócio para billing

import { FastifyInstance } from 'fastify'
import { PrismaClient, PaymentStatus, BillingCycle, Prisma } from '@/generated/prisma'
import { AsaasService } from '@/services/asaas-service'
import type {
  CurrentPlanResponse,
  PaymentHistoryResponse,
  PendingInvoicesResponse,
  UpgradePlanResponse,
  PayInvoiceResponse,
  ProRataDetails
} from './billing-types'
import type { UpgradeInput, PayInvoiceInput, PaymentFilters } from './billing-validation'

export class BillingService {
  constructor(
    private prisma: PrismaClient,
    private app: FastifyInstance,
    private asaasService: AsaasService
  ) {}

  /**
   * Obter plano atual do tenant com assinatura e uso
   */
  async getCurrentPlan(tenantId: string): Promise<CurrentPlanResponse> {
    // Validar tenantId
    if (!tenantId) {
      throw new Error('tenantId é obrigatório')
    }

    this.app.log.info({ tenantId }, 'BillingService: Getting current plan')

    // 1. Buscar tenant com plan e assinatura
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        planRef: true,
        payments: {
          where: {
            status: { in: ['PENDING', 'OVERDUE'] }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    })

    if (!tenant) {
      throw new Error('Tenant não encontrado')
    }

    // DEBUG: Log tenant and plan info
    this.app.log.info({
      tenantId,
      hasPlanRef: !!tenant.planRef,
      planId: tenant.planId,
      planRefId: tenant.planRef?.id,
      planRefName: tenant.planRef?.name
    }, 'BillingService: Tenant loaded')

    // 2. Buscar uso atual (count de users, complaints, documents)
    const usage = await this.getTenantUsage(tenantId, tenant.planRef)

    // 3. Mapear pending payments
    const pendingPayments = tenant.payments.map(payment => {
      const now = new Date()
      const dueDate = payment.dueDate ? new Date(payment.dueDate) : now
      const diffTime = now.getTime() - dueDate.getTime()
      const daysOverdue = diffTime > 0 ? Math.floor(diffTime / (1000 * 60 * 60 * 24)) : 0

      return {
        id: payment.id,
        amount: payment.amount.toNumber(),
        dueDate: payment.dueDate,
        daysOverdue,
        status: payment.status
      }
    })

    // 4. Retornar dados consolidados
    // Se tenant não possui plano associado, retorna plan: null
    if (!tenant.planRef) {
      this.app.log.info({ tenantId }, 'BillingService: Tenant has no plan assigned')

      return {
        plan: null,
        subscription: {
          status: tenant.subscriptionStatus || 'TRIAL',
          nextBillingDate: null,
          asaasSubscriptionId: tenant.subscriptionId
        },
        usage,
        pendingPayments
      }
    }

    // 5. Se tem plano, calcular próxima data de cobrança
    const nextBillingDate = this.calculateNextBillingDate(
      tenant.billingCycle || 'MONTHLY',
      tenant.createdAt // ou subscriptionStartDate se existir
    )

    // 6. Retornar com plano completo
    return {
      plan: {
        id: tenant.planRef.id,
        name: tenant.planRef.name,
        displayName: tenant.planRef.displayName,
        description: tenant.planRef.description,
        price: tenant.planRef.price.toNumber(),
        billingCycle: tenant.planRef.billingCycle,
        currency: tenant.planRef.currency,
        maxUsers: tenant.planRef.maxUsers,
        maxComplaints: tenant.planRef.maxComplaints,
        maxDocuments: tenant.planRef.maxDocuments,
        maxNpsSurveys: tenant.planRef.maxNpsSurveys,
        maxStorageGB: tenant.planRef.maxStorageGB,
        maxWhatsappSends: tenant.planRef.maxWhatsappSends,
        maxActiveCourses: tenant.planRef.maxActiveCourses,
        features: tenant.planRef.features,
        trialDays: tenant.planRef.trialDays,
        popular: tenant.planRef.popular,
        enterprise: tenant.planRef.enterprise,
        active: tenant.planRef.active
      },
      subscription: {
        status: tenant.subscriptionStatus || 'TRIAL',
        nextBillingDate,
        asaasSubscriptionId: tenant.subscriptionId
      },
      usage,
      pendingPayments
    }
  }

  /**
   * Obter histórico de pagamentos
   */
  async getPaymentHistory(tenantId: string, filters: PaymentFilters): Promise<PaymentHistoryResponse> {
    if (!tenantId) {
      throw new Error('tenantId é obrigatório')
    }

    this.app.log.info({ tenantId, filters }, 'BillingService: Getting payment history')

    const where: Prisma.PaymentWhereInput = {
      tenantId,
      ...(filters.status && { status: filters.status })
    }

    const [payments, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.limit || 50,
        skip: filters.offset || 0
      }),
      this.prisma.payment.count({ where })
    ])

    const limit = filters.limit || 50
    const page = Math.floor((filters.offset || 0) / limit) + 1
    const totalPages = Math.ceil(total / limit)

    return {
      payments: payments.map(payment => ({
        id: payment.id,
        asaasId: payment.asaasId,
        amount: payment.amount.toNumber(),
        status: payment.status,
        paymentMethod: payment.paymentMethod,
        description: payment.description,
        dueDate: payment.dueDate,
        paymentDate: payment.paymentDate,
        createdAt: payment.createdAt
      })),
      pagination: {
        page,
        totalPages,
        total,
        limit
      }
    }
  }

  /**
   * Obter faturas pendentes ou vencidas
   */
  async getPendingInvoices(tenantId: string): Promise<PendingInvoicesResponse> {
    if (!tenantId) {
      throw new Error('tenantId é obrigatório')
    }

    this.app.log.info({ tenantId }, 'BillingService: Getting pending invoices')

    const invoices = await this.prisma.payment.findMany({
      where: {
        tenantId,
        status: { in: ['PENDING', 'OVERDUE'] }
      },
      orderBy: { dueDate: 'asc' }
    })

    const totalOverdue = invoices
      .filter(i => i.status === 'OVERDUE')
      .reduce((sum, i) => sum + i.amount.toNumber(), 0)

    const countOverdue = invoices.filter(i => i.status === 'OVERDUE').length

    return {
      invoices: invoices.map(invoice => {
        // Calcular dias de atraso
        const now = new Date()
        const dueDate = invoice.dueDate ? new Date(invoice.dueDate) : now
        const diffTime = now.getTime() - dueDate.getTime()
        const daysOverdue = diffTime > 0 ? Math.floor(diffTime / (1000 * 60 * 60 * 24)) : 0

        return {
          id: invoice.id,
          amount: invoice.amount.toNumber(),
          dueDate: invoice.dueDate,
          daysOverdue,
          status: invoice.status,
          description: invoice.description,
          pixQrCode: invoice.pixQrCode,
          pixCopyPaste: invoice.pixCopyPaste,
          bankSlipUrl: invoice.bankSlipUrl,
          invoiceUrl: invoice.invoiceUrl
        }
      }),
      totalOverdue,
      countOverdue
    }
  }

  /**
   * Fazer upgrade de plano
   */
  async upgradePlan(tenantId: string, data: UpgradeInput, userId: string): Promise<UpgradePlanResponse> {
    if (!tenantId) {
      throw new Error('tenantId é obrigatório')
    }

    this.app.log.info({ tenantId, newPlanId: data.newPlanId, userId }, 'BillingService: Upgrading plan')

    return await this.prisma.$transaction(async (tx) => {
      // 1. Buscar tenant e plano atual
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        include: { planRef: true }
      })

      if (!tenant) {
        throw new Error('Tenant não encontrado')
      }

      if (!tenant.planRef) {
        throw new Error('Tenant não possui plano associado')
      }

      const newPlan = await tx.plan.findUnique({
        where: { id: data.newPlanId }
      })

      if (!newPlan) {
        throw new Error('Novo plano não encontrado')
      }

      if (!newPlan.active) {
        throw new Error('Novo plano está inativo')
      }

      // 2. Validar upgrade (novo plano deve ser mais caro)
      if (newPlan.price.lte(tenant.planRef.price)) {
        throw new Error('Novo plano deve ter preço maior para ser considerado upgrade')
      }

      // 3. CALCULAR PRO-RATA
      const proRata = this.calculateProRata(
        tenant.planRef.price.toNumber(),
        newPlan.price.toNumber(),
        tenant.billingCycle || 'MONTHLY',
        tenant.createdAt // ou subscriptionStartDate
      )

      // 4. Criar payment com valor pro-rata
      const payment = await tx.payment.create({
        data: {
          tenantId,
          amount: proRata.amount,
          status: 'PENDING',
          paymentMethod: data.paymentMethod,
          description: `Upgrade: ${tenant.planRef.displayName} → ${newPlan.displayName}`,
          metadata: {
            upgradeFromPlan: tenant.planRef.id,
            upgradeToPlan: newPlan.id,
            proRataDetails: proRata.details
          } as any
        }
      })

      // 5. Criar cobrança no ASAAS
      const asaasPayment = await this.asaasService.createPayment({
        tenantId,
        value: proRata.amount,
        description: payment.description!,
        billingType: data.paymentMethod,
        dueDate: new Date(), // Cobrança imediata
        creditCard: data.creditCard
      })

      // 5.2. Se for PIX, buscar QR Code do endpoint específico
      let pixData: { encodedImage: string; payload: string } | null = null
      if (data.paymentMethod === 'PIX') {
        this.app.log.info({ paymentId: asaasPayment.id }, 'BillingService: Fetching PIX QR Code')

        // Log the full ASAAS payment response
        this.app.log.info({
          msg: '=== ASAAS PAYMENT RESPONSE (before QR Code fetch) ===',
          asaasPaymentId: asaasPayment.id,
          asaasPaymentStatus: asaasPayment.status,
          asaasPaymentBillingType: asaasPayment.billingType,
          hasPixQrCodeInResponse: !!asaasPayment.pixQrCode,
          hasBankSlipUrl: !!asaasPayment.bankSlipUrl,
          fullResponse: asaasPayment
        })

        pixData = await this.asaasService.getPixQrCode(asaasPayment.id)

        if (pixData) {
          this.app.log.info({
            paymentId: asaasPayment.id,
            hasEncodedImage: !!pixData.encodedImage,
            hasPayload: !!pixData.payload,
            encodedImageLength: pixData.encodedImage?.length || 0,
            payloadLength: pixData.payload?.length || 0,
            // Log first 100 chars of each
            encodedImagePreview: pixData.encodedImage?.substring(0, 100),
            payloadPreview: pixData.payload?.substring(0, 100)
          }, 'BillingService: PIX QR Code retrieved successfully')
        } else {
          this.app.log.warn({
            paymentId: asaasPayment.id,
            msg: 'BillingService: PIX QR Code not available yet - getPixQrCode returned null'
          })
        }
      }

      // 5.3. Verificar se já existe payment com este asaasId (tentativa duplicada)
      const existingPayment = await tx.payment.findUnique({
        where: { asaasId: asaasPayment.id }
      })

      if (existingPayment) {
        console.log('BillingService: Duplicate ASAAS payment detected, updating with fresh QR Code data', {
          tenantId,
          paymentId: payment.id,
          existingPaymentId: existingPayment.id,
          asaasId: asaasPayment.id,
          hasPixData: !!pixData
        })

        // ✅ UPDATE existing payment with fresh PIX QR Code data (if available)
        const updatedPayment = await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            pixQrCode: pixData?.encodedImage || existingPayment.pixQrCode,
            pixCopyPaste: pixData?.payload || existingPayment.pixCopyPaste,
            bankSlipUrl: asaasPayment.bankSlipUrl || existingPayment.bankSlipUrl,
            invoiceUrl: asaasPayment.invoiceUrl || existingPayment.invoiceUrl
          }
        })

        // Delete the duplicate payment created
        await tx.payment.delete({ where: { id: payment.id } })

        // Return updated payment with fresh QR Code data
        return {
          success: true,
          payment: {
            id: updatedPayment.id,
            amount: updatedPayment.amount.toNumber(),
            pixQrCode: updatedPayment.pixQrCode,  // ✅ Has fresh QR Code
            pixCopyPaste: updatedPayment.pixCopyPaste,  // ✅ Has fresh code
            bankSlipUrl: updatedPayment.bankSlipUrl,
            invoiceUrl: updatedPayment.invoiceUrl
          },
          proRataDetails: proRata.details
        }
      }

      // 6. Atualizar payment com asaasId (só se não existir duplicata)
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          asaasId: asaasPayment.id,
          pixQrCode: pixData?.encodedImage || null,    // ✅ Base64 image do QR Code
          pixCopyPaste: pixData?.payload || null,      // ✅ Copy-paste code PIX
          bankSlipUrl: asaasPayment.bankSlipUrl,
          invoiceUrl: asaasPayment.invoiceUrl
        }
      })

      // 7. Criar audit log
      await tx.auditLog.create({
        data: {
          tenantId,
          userId,
          action: 'UPGRADE_PLAN',
          severity: 'INFO',
          ip: '127.0.0.1', // TODO: pegar IP real da request
          userAgent: 'BillingService',
          resource: 'billing',
          resourceId: payment.id,
          details: JSON.stringify({
            fromPlan: tenant.planRef.id,
            toPlan: newPlan.id,
            proRataAmount: proRata.amount,
            paymentId: payment.id
          })
        }
      })

      // 8. SE PAGAMENTO CONFIRMADO IMEDIATAMENTE (apenas cartão em produção):
      if (data.paymentMethod === 'CREDIT_CARD' && asaasPayment.status === 'CONFIRMED') {
        // Aplicar upgrade imediatamente
        await tx.tenant.update({
          where: { id: tenantId },
          data: {
            planId: newPlan.id,
            subscriptionStatus: 'ACTIVE'
          }
        })

        // Cancelar subscription antiga e criar nova
        if (tenant.subscriptionId) {
          try {
            await this.asaasService.cancelSubscription(tenantId)
          } catch (error) {
            this.app.log.warn({ error, tenantId }, 'Failed to cancel old subscription')
          }
        }

        const newSubscription = await this.asaasService.createSubscription({
          tenantId,
          planId: newPlan.id,
          billingType: data.paymentMethod,
          value: newPlan.price.toNumber(),
          cycle: tenant.billingCycle || 'MONTHLY',
          description: `Assinatura: ${newPlan.displayName}`,
          creditCard: data.creditCard
        })

        await tx.tenant.update({
          where: { id: tenantId },
          data: { subscriptionId: newSubscription.id }
        })
      }

      // Log what we're returning to frontend
      this.app.log.info({
        msg: '=== BILLING SERVICE RETURN DATA ===',
        paymentId: payment.id,
        paymentAmount: payment.amount.toNumber(),
        hasPixQrCode: !!(pixData?.encodedImage),
        hasPixCopyPaste: !!(pixData?.payload),
        hasBankSlipUrl: !!payment.bankSlipUrl,
        hasInvoiceUrl: !!payment.invoiceUrl,
        pixQrCodeLength: pixData?.encodedImage?.length || 0,
        pixCopyPasteLength: pixData?.payload?.length || 0
      })

      return {
        success: true,
        payment: {
          id: payment.id,
          amount: payment.amount.toNumber(),
          pixQrCode: pixData?.encodedImage || null,    // ✅ Use fetched data
          pixCopyPaste: pixData?.payload || null,      // ✅ Use fetched data
          bankSlipUrl: payment.bankSlipUrl,
          invoiceUrl: payment.invoiceUrl
        },
        proRataDetails: proRata.details
      }
    })
  }

  /**
   * Pagar fatura manualmente
   */
  async payInvoice(invoiceId: string, tenantId: string, data: PayInvoiceInput): Promise<PayInvoiceResponse> {
    if (!tenantId || !invoiceId) {
      throw new Error('tenantId e invoiceId são obrigatórios')
    }

    this.app.log.info({ tenantId, invoiceId }, 'BillingService: Paying invoice')

    // 1. Buscar payment
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: invoiceId,
        tenantId, // Validar multi-tenant
        status: { in: ['PENDING', 'OVERDUE'] }
      }
    })

    if (!payment) {
      throw new Error('Fatura não encontrada ou já paga')
    }

    // 2. Se já tem asaasId, apenas retornar dados existentes
    if (payment.asaasId) {
      const asaasPayment = await this.asaasService.getPaymentStatus(payment.asaasId)

      return {
        success: true,
        payment: {
          id: payment.id,
          amount: payment.amount.toNumber(),
          pixQrCode: payment.pixQrCode,
          pixCopyPaste: payment.pixCopyPaste,
          bankSlipUrl: payment.bankSlipUrl,
          invoiceUrl: payment.invoiceUrl
        }
      }
    }

    // 3. Criar nova cobrança no ASAAS
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } })

    if (!tenant) {
      throw new Error('Tenant não encontrado')
    }

    const asaasPayment = await this.asaasService.createPayment({
      tenantId,
      value: payment.amount.toNumber(),
      description: payment.description || 'Pagamento de fatura',
      billingType: data.paymentMethod,
      dueDate: payment.dueDate || new Date(),
      creditCard: data.creditCard
    })

    // 3.1. Verificar se já existe payment com este asaasId (tentativa duplicada)
    const existingPaymentWithAsaasId = await this.prisma.payment.findUnique({
      where: { asaasId: asaasPayment.id }
    })

    if (existingPaymentWithAsaasId && existingPaymentWithAsaasId.id !== payment.id) {
      this.app.log.warn({
        tenantId,
        paymentId: payment.id,
        existingPaymentId: existingPaymentWithAsaasId.id,
        asaasId: asaasPayment.id
      }, 'BillingService: Duplicate ASAAS payment detected in payInvoice')

      // Retornar dados do payment existente
      return {
        success: true,
        payment: {
          id: existingPaymentWithAsaasId.id,
          amount: existingPaymentWithAsaasId.amount.toNumber(),
          pixQrCode: existingPaymentWithAsaasId.pixQrCode,
          pixCopyPaste: existingPaymentWithAsaasId.pixCopyPaste,
          bankSlipUrl: existingPaymentWithAsaasId.bankSlipUrl,
          invoiceUrl: existingPaymentWithAsaasId.invoiceUrl
        }
      }

    }

    // 4. Atualizar payment (só se não existir duplicata)
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        asaasId: asaasPayment.id,
        pixQrCode: asaasPayment.pixQrCode,
        pixCopyPaste: asaasPayment.pixCopyPaste,
        bankSlipUrl: asaasPayment.bankSlipUrl,
        invoiceUrl: asaasPayment.invoiceUrl
      }
    })

    return {
      success: true,
      payment: {
        id: payment.id,
        amount: payment.amount.toNumber(),
        pixQrCode: asaasPayment.pixQrCode,
        pixCopyPaste: asaasPayment.pixCopyPaste,
        bankSlipUrl: asaasPayment.bankSlipUrl,
        invoiceUrl: asaasPayment.invoiceUrl
      }
    }
  }

  // ============ HELPERS ============

  /**
   * Calcular próxima data de cobrança
   */
  private calculateNextBillingDate(billingCycle: BillingCycle, startDate: Date): Date | null {
    const now = new Date()
    const start = new Date(startDate)

    let nextDate = new Date(start)

    while (nextDate <= now) {
      switch (billingCycle) {
        case 'MONTHLY':
          nextDate.setMonth(nextDate.getMonth() + 1)
          break
        case 'QUARTERLY':
          nextDate.setMonth(nextDate.getMonth() + 3)
          break
        case 'SEMIANNUALLY':
          nextDate.setMonth(nextDate.getMonth() + 6)
          break
        case 'YEARLY':
          nextDate.setFullYear(nextDate.getFullYear() + 1)
          break
      }
    }

    return nextDate
  }

  /**
   * Obter uso atual do tenant
   */
  private async getTenantUsage(tenantId: string, plan: any | null) {
    // Get current usage from database
    const [users, complaints, documents, npsSurveys] = await Promise.all([
      this.prisma.user.count({ where: { tenantId } }),
      this.prisma.complaint.count({ where: { tenantId } }),
      this.prisma.document.count({ where: { tenantId } }),
      this.prisma.nPSSurvey.count({ where: { tenantId } })
    ])

    // Calculate max limits from plan (0 if no plan)
    const maxUsers = plan?.maxUsers || 0
    const maxComplaints = plan?.maxComplaints || 0
    const maxDocuments = plan?.maxDocuments || 0
    const maxNpsSurveys = plan?.maxNpsSurveys || 0
    const maxStorageGB = plan?.maxStorageGB || 0

    // Convert storage from GB to MB for frontend
    const maxStorageMB = maxStorageGB * 1024

    // TODO: Implement actual storage calculation from file uploads
    const currentStorageMB = 0

    return {
      users: { current: users, max: maxUsers },
      complaints: { current: complaints, max: maxComplaints },
      documents: { current: documents, max: maxDocuments },
      nps: { current: npsSurveys, max: maxNpsSurveys },
      storage: { current: currentStorageMB, max: maxStorageMB }
    }
  }

  /**
   * Calcular pro-rata para upgrade
   */
  private calculateProRata(
    currentPrice: number,
    newPrice: number,
    billingCycle: BillingCycle,
    lastBillingDate: Date
  ): { amount: number; details: ProRataDetails } {
    const now = new Date()
    const nextBillingDate = this.calculateNextBillingDate(billingCycle, lastBillingDate)

    if (!nextBillingDate) {
      return {
        amount: 0,
        details: {
          currentPrice,
          newPrice,
          priceDiff: 0,
          totalDays: 0,
          daysRemaining: 0,
          proRataAmount: 0
        }
      }
    }

    const totalDays = this.getDaysInCycle(billingCycle)
    const daysRemaining = Math.ceil((nextBillingDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    const priceDiff = newPrice - currentPrice
    const proRataAmount = (priceDiff * daysRemaining) / totalDays

    return {
      amount: Math.max(proRataAmount, 0), // Nunca negativo
      details: {
        currentPrice,
        newPrice,
        priceDiff,
        totalDays,
        daysRemaining,
        proRataAmount
      }
    }
  }

  /**
   * Obter número de dias em um ciclo
   */
  private getDaysInCycle(billingCycle: BillingCycle): number {
    switch (billingCycle) {
      case 'MONTHLY':
        return 30
      case 'QUARTERLY':
        return 90
      case 'SEMIANNUALLY':
        return 180
      case 'YEARLY':
        return 365
      default:
        return 30
    }
  }
}
