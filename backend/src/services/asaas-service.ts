// Serviço de integração com ASAAS (Gateway de Pagamento)

import axios, { AxiosInstance } from 'axios'
import { ConfigService } from './config-service'
import { PrismaClient } from '@/generated/prisma'

export class AsaasIntegrationError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code: string,
    public details?: unknown
  ) {
    super(message)
    this.name = 'AsaasIntegrationError'
  }
}

export interface AsaasCustomer {
  id: string
  name: string
  email: string
  cpfCnpj?: string
  phone?: string
  externalReference?: string
}

export interface AsaasSubscription {
  id: string
  customer: string
  billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
  value: number
  nextDueDate: string
  description?: string
  externalReference?: string
  cycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
  status: 'ACTIVE' | 'INACTIVE' | 'OVERDUE'
}

export interface AsaasPayment {
  id: string
  customer: string
  billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
  value: number
  dueDate: string
  description?: string
  externalReference?: string
  status: 'PENDING' | 'RECEIVED' | 'CONFIRMED' | 'OVERDUE' | 'REFUNDED' | 'REFUND_REQUESTED'
  invoiceUrl?: string
  bankSlipUrl?: string
  pixQrCode?: string
  pixCopyPaste?: string
  subscription?: string
}

export class AsaasService {
  private client: AxiosInstance | null = null
  private apiKey: string | null = null
  private environment: 'sandbox' | 'production' = 'sandbox'

  constructor(
    private readonly prisma: PrismaClient,
    private readonly configService: ConfigService
  ) {}

  /**
   * Inicializa o cliente HTTP com as configurações do ASAAS
   */
  private async initializeClient(): Promise<void> {
    if (this.client) return

    const config = await this.configService.getAsaasConfig()

    if (!config.apiKey) {
      throw new AsaasIntegrationError(
        'Configuração do ASAAS não encontrada. Contate o suporte.',
        503,
        'ASAAS_CONFIG_MISSING'
      )
    }

    this.apiKey = config.apiKey
    this.environment = config.environment

    const baseURL = config.environment === 'production'
      ? 'https://api.asaas.com/v3'
      : 'https://sandbox.asaas.com/v3'

    this.client = axios.create({
      baseURL,
      headers: {
        'access_token': config.apiKey,
        'Content-Type': 'application/json'
      },
      timeout: 120000 // 2 minutes timeout (ASAAS sandbox is very slow for credit cards)
    })
  }

  /**
   * Cria ou atualiza um cliente no ASAAS
   */
  async createOrUpdateCustomer(data: {
    tenantId: string
    name: string
    email: string
    cpfCnpj: string
    phone?: string
  }): Promise<AsaasCustomer> {
    await this.initializeClient()

    // Verificar se já existe um cliente para este tenant
    const existingCustomer = await this.prisma.systemConfig.findUnique({
      where: { key: `ASAAS_CUSTOMER_${data.tenantId}` }
    })

    if (existingCustomer) {
      // Atualizar cliente existente
      const response = await this.client!.put(`/customers/${existingCustomer.value}`, {
        name: data.name,
        email: data.email,
        cpfCnpj: data.cpfCnpj,
        phone: data.phone,
        externalReference: data.tenantId
      })

      return response.data
    }

    // Criar novo cliente
    const response = await this.client!.post('/customers', {
      name: data.name,
      email: data.email,
      cpfCnpj: data.cpfCnpj,
      phone: data.phone,
      externalReference: data.tenantId
    })

    // Salvar o ID do cliente para referência futura
    await this.configService.setConfig(
      `ASAAS_CUSTOMER_${data.tenantId}`,
      response.data.id,
      null,
      false
    )

    return response.data
  }

  /**
   * Cria uma assinatura no ASAAS
   */
  async createSubscription(data: {
    tenantId: string
    planId: string
    billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
    value: number
    cycle?: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
    description?: string
    creditCard?: {
      holderName: string
      number: string
      expiryMonth: string
      expiryYear: string
      ccv: string
      holderInfo: {
        email: string
        phone: string
        postalCode: string
        address: string
        addressNumber: string
        addressComplement?: string
      }
    }
  }): Promise<AsaasSubscription> {
    await this.initializeClient()

    // Obter ID do cliente ASAAS
    const customerConfig = await this.configService.getConfig(`ASAAS_CUSTOMER_${data.tenantId}`)

    if (!customerConfig) {
      throw new Error('Customer not found in ASAAS')
    }

    const subscriptionData: any = {
      customer: customerConfig,
      billingType: data.billingType,
      value: data.value,
      nextDueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Próximo dia
      cycle: data.cycle || 'MONTHLY',
      description: data.description || `Assinatura do Plano ${data.planId}`,
      externalReference: `${data.tenantId}_${data.planId}`
    }

    // Se for cartão de crédito, adicionar dados do cartão
    if (data.billingType === 'CREDIT_CARD' && data.creditCard) {
      subscriptionData.creditCard = {
        holderName: data.creditCard.holderName,
        number: data.creditCard.number,
        expiryMonth: data.creditCard.expiryMonth,
        expiryYear: data.creditCard.expiryYear,
        ccv: data.creditCard.ccv
      }
      subscriptionData.creditCardHolderInfo = {
        name: data.creditCard.holderName,
        email: data.creditCard.holderInfo.email,
        phone: data.creditCard.holderInfo.phone,
        postalCode: data.creditCard.holderInfo.postalCode,
        address: data.creditCard.holderInfo.address,
        addressNumber: data.creditCard.holderInfo.addressNumber,
        addressComplement: data.creditCard.holderInfo.addressComplement,
        cpfCnpj: await this.getTenantDocument(data.tenantId)
      }
    }

    const response = await this.client!.post('/subscriptions', subscriptionData)

    // Salvar o ID da assinatura
    await this.configService.setConfig(
      `ASAAS_SUBSCRIPTION_${data.tenantId}`,
      response.data.id,
      null,
      false
    )

    return response.data
  }

  async getSubscriptionPayments(subscriptionId: string): Promise<AsaasPayment[]> {
    await this.initializeClient()

    const response = await this.client!.get(`/subscriptions/${subscriptionId}/payments`)

    return response.data.data || []
  }

  async getSubscription(subscriptionId: string): Promise<AsaasSubscription> {
    await this.initializeClient()

    const response = await this.client!.get(`/subscriptions/${subscriptionId}`)

    return response.data
  }

  /**
   * Cancela uma assinatura
   */
  async cancelSubscription(tenantId: string): Promise<void> {
    await this.initializeClient()

    const subscriptionId = await this.configService.getConfig(`ASAAS_SUBSCRIPTION_${tenantId}`)

    if (!subscriptionId) {
      throw new Error('Subscription not found')
    }

    await this.client!.delete(`/subscriptions/${subscriptionId}`)

    // Remover configuração
    await this.configService.removeConfig(`ASAAS_SUBSCRIPTION_${tenantId}`)
  }

  /**
   * Cria um pagamento avulso (para upgrades, add-ons, etc)
   */
  async createPayment(data: {
    tenantId: string
    value: number
    description: string
    billingType: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
    dueDate?: Date
    creditCard?: {
      holderName: string
      number: string
      expiryMonth: string
      expiryYear: string
      ccv: string
    }
  }): Promise<AsaasPayment> {
    await this.initializeClient()

    const customerConfig = await this.configService.getConfig(`ASAAS_CUSTOMER_${data.tenantId}`)

    if (!customerConfig) {
      throw new Error('Customer not found in ASAAS')
    }

    const paymentData: any = {
      customer: customerConfig,
      billingType: data.billingType,
      value: data.value,
      dueDate: (data.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
        .toISOString().split('T')[0],
      description: data.description,
      externalReference: `${data.tenantId}_${Date.now()}`
    }

    // Se for cartão de crédito, adicionar dados do cartão
    if (data.billingType === 'CREDIT_CARD' && data.creditCard) {
      paymentData.creditCard = data.creditCard
      paymentData.creditCardHolderInfo = {
        name: data.creditCard.holderName,
        cpfCnpj: await this.getTenantDocument(data.tenantId)
      }
    }

    const response = await this.client!.post('/payments', paymentData)

    // Salvar pagamento no banco de dados
    await this.prisma.payment.create({
      data: {
        tenantId: data.tenantId,
        asaasId: response.data.id,
        asaasCustomerId: response.data.customer,
        amount: data.value,
        status: 'PENDING',
        paymentMethod: data.billingType,
        billingType: data.billingType,
        description: data.description,
        dueDate: new Date(paymentData.dueDate),
        invoiceUrl: response.data.invoiceUrl,
        bankSlipUrl: response.data.bankSlipUrl,
        metadata: response.data
      }
    })

    return response.data
  }

  /**
   * Obtém o status de um pagamento
   */
  async getPaymentStatus(paymentId: string): Promise<AsaasPayment> {
    await this.initializeClient()
    const response = await this.client!.get(`/payments/${paymentId}`)
    return response.data
  }

  /**
   * Busca QR Code PIX de um pagamento
   * Endpoint específico do ASAAS que retorna encodedImage (base64) e payload (copia e cola)
   */
  async getPixQrCode(paymentId: string): Promise<{ encodedImage: string; payload: string } | null> {
    await this.initializeClient()

    try {
      console.log('[AsaasService] Calling ASAAS API for PIX QR Code:', {
        paymentId,
        endpoint: `/payments/${paymentId}/pixQrCode`
      })

      const response = await this.client!.get(`/payments/${paymentId}/pixQrCode`)

      console.log('[AsaasService] ASAAS PIX QR Code API response received:', {
        paymentId,
        responseStatus: response.status,
        hasData: !!response.data,
        hasEncodedImage: !!response.data?.encodedImage,
        hasPayload: !!response.data?.payload,
        fullResponse: response.data
      })

      if (!response.data || !response.data.encodedImage || !response.data.payload) {
        console.warn(`[AsaasService] PIX QR Code not available for payment ${paymentId}`, {
          responseData: response.data
        })
        return null
      }

      console.log('[AsaasService] PIX QR Code data validated successfully:', {
        paymentId,
        encodedImageLength: response.data.encodedImage.length,
        payloadLength: response.data.payload.length
      })

      return {
        encodedImage: response.data.encodedImage, // Base64 da imagem do QR Code
        payload: response.data.payload             // String "copia e cola" do PIX
      }
    } catch (error: any) {
      console.error('[AsaasService] Error fetching PIX QR Code:', {
        paymentId,
        error: error.message,
        errorResponse: error.response?.data,
        errorStatus: error.response?.status
      })
      return null
    }
  }

  /**
   * Lista pagamentos de um cliente
   */
  async listPayments(tenantId: string): Promise<AsaasPayment[]> {
    await this.initializeClient()

    const customerConfig = await this.configService.getConfig(`ASAAS_CUSTOMER_${tenantId}`)

    if (!customerConfig) {
      return []
    }

    const response = await this.client!.get('/payments', {
      params: {
        customer: customerConfig
      }
    })

    return response.data.data || []
  }

  /**
   * Processa webhook do ASAAS
   */
  async processWebhook(event: string, data: any): Promise<void> {
    switch (event) {
      case 'PAYMENT_RECEIVED':
        await this.handlePaymentReceived(data)
        break
      case 'PAYMENT_OVERDUE':
        await this.handlePaymentOverdue(data)
        break
      case 'PAYMENT_REFUNDED':
        await this.handlePaymentRefunded(data)
        break
      case 'SUBSCRIPTION_CREATED':
        await this.handleSubscriptionCreated(data)
        break
      case 'SUBSCRIPTION_UPDATED':
        await this.handleSubscriptionUpdated(data)
        break
      case 'SUBSCRIPTION_DELETED':
        await this.handleSubscriptionDeleted(data)
        break
    }
  }

  /**
   * Trata pagamento recebido
   */
  private async handlePaymentReceived(data: any): Promise<void> {
    const payment = await this.prisma.payment.findFirst({
      where: { asaasId: data.payment.id }
    })

    if (payment) {
      // Usar transação para garantir consistência
      await this.prisma.$transaction(async (tx) => {
        // 1. Atualizar payment → RECEIVED
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'RECEIVED',
            paymentDate: new Date(),
            metadata: data
          }
        })

        // 2. Atualizar tenant → ACTIVE
        await tx.tenant.update({
          where: { id: payment.tenantId },
          data: {
            status: 'ACTIVE',
            subscriptionStatus: 'ACTIVE', // Atualizar subscriptionStatus também
            updatedAt: new Date()
          }
        })

        // 3. ✅ NOVO: Ativar todos os usuários INACTIVE do tenant (aguardando pagamento)
        const usersActivated = await tx.user.updateMany({
          where: {
            tenantId: payment.tenantId,
            status: 'INACTIVE' // Apenas usuários que estavam aguardando pagamento
          },
          data: { status: 'ACTIVE' }
        })

        console.log(`[AsaasService] Payment ${payment.asaasId} confirmed. Tenant ${payment.tenantId} activated with ${usersActivated.count} user(s).`)

        // Log estruturado para auditoria
        console.log('[webhook] Payment confirmed - Users activated:', {
          paymentId: payment.id,
          paymentAsaasId: payment.asaasId,
          tenantId: payment.tenantId,
          usersActivatedCount: usersActivated.count,
          paymentAmount: payment.amount.toString(),
          paymentMethod: payment.paymentMethod,
          timestamp: new Date().toISOString()
        })
      })
    }
  }

  /**
   * Trata pagamento em atraso
   */
  private async handlePaymentOverdue(data: any): Promise<void> {
    const payment = await this.prisma.payment.findFirst({
      where: { asaasId: data.payment.id }
    })

    if (payment) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'OVERDUE',
          metadata: data
        }
      })

      // Suspender tenant se for pagamento de assinatura
      if (data.payment.description?.includes('Assinatura')) {
        await this.prisma.tenant.update({
          where: { id: payment.tenantId },
          data: {
            status: 'SUSPENDED',
            updatedAt: new Date()
          }
        })
      }
    }
  }

  /**
   * Trata pagamento reembolsado
   */
  private async handlePaymentRefunded(data: any): Promise<void> {
    const payment = await this.prisma.payment.findFirst({
      where: { asaasId: data.payment.id }
    })

    if (payment) {
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: 'REFUNDED',
          paymentDate: new Date(),
          metadata: data
        }
      })
    }
  }

  /**
   * Trata criação de assinatura
   */
  private async handleSubscriptionCreated(data: any): Promise<void> {
    const tenantId = data.subscription.externalReference?.split('_')[0]

    if (tenantId) {
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          status: 'ACTIVE',
          subscriptionStatus: 'ACTIVE',
          updatedAt: new Date()
        }
      })
    }
  }

  /**
   * Trata atualização de assinatura
   */
  private async handleSubscriptionUpdated(data: any): Promise<void> {
    const tenantId = data.subscription.externalReference?.split('_')[0]

    if (tenantId) {
      const status = data.subscription.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED'

      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          status,
          subscriptionStatus: data.subscription.status,
          updatedAt: new Date()
        }
      })
    }
  }

  /**
   * Trata cancelamento de assinatura
   */
  private async handleSubscriptionDeleted(data: any): Promise<void> {
    const tenantId = data.subscription.externalReference?.split('_')[0]

    if (tenantId) {
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: {
          status: 'CANCELLED',
          subscriptionStatus: 'CANCELLED',
          updatedAt: new Date()
        }
      })
    }
  }

  /**
   * Simula recebimento de pagamento no sandbox (para testes)
   * IMPORTANTE: Só funciona em ambiente sandbox!
   */
  async simulatePaymentReceipt(paymentId: string, app: any): Promise<any> {
    await this.initializeClient()

    if (this.environment !== 'sandbox') {
      throw new AsaasIntegrationError(
        'Simulação de pagamento só permitida em sandbox',
        403,
        'SIMULATION_NOT_ALLOWED_IN_PRODUCTION'
      )
    }

    try {
      const response = await this.client!.post(`/payments/${paymentId}/receiveInCash`)

      app.log.info({
        msg: '[AsaasService] Payment receipt simulated',
        paymentId,
        status: response.data.status
      })

      return response.data
    } catch (error: any) {
      app.log.error({
        error,
        paymentId,
        msg: '[AsaasService] Failed to simulate payment receipt'
      })

      throw new AsaasIntegrationError(
        `Falha ao simular recebimento: ${error.response?.data?.errors?.[0]?.description || error.message}`,
        error.response?.status || 500,
        'SIMULATION_FAILED'
      )
    }
  }

  /**
   * Obtém documento (CPF/CNPJ) do tenant
   */
  private async getTenantDocument(tenantId: string): Promise<string> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { cnpj: true }
    })

    return tenant?.cnpj || ''
  }
}
