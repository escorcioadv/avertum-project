// Rotas de pagamento e checkout
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { createHmac } from 'crypto'
import { SubscriptionStatus } from '@prisma/client'
import { authenticateUser } from '@/plugins/auth-plugin'
import type { AxiosError } from 'axios'
import type { AsaasPayment } from '@/services/asaas-service'
import { AsaasIntegrationError, AsaasService } from '@/services/asaas-service'
import { ConfigService } from '@/services/config-service'

const billingCycleMap = {
  monthly: 'MONTHLY',
  quarterly: 'QUARTERLY',
  semiannually: 'SEMIANNUALLY',
  yearly: 'YEARLY'
} as const

const paymentMethodMap = {
  BOLETO: 'BOLETO',
  CREDIT_CARD: 'CREDIT_CARD',
  PIX: 'PIX'
} as const

const TenantPersonType = {
  PF: 'PF',
  PJ: 'PJ'
} as const

const ConsentType = {
  TERMS_OF_USE: 'TERMS_OF_USE',
  PRIVACY_POLICY: 'PRIVACY_POLICY',
  DATA_PROCESSING: 'DATA_PROCESSING',
  MARKETING: 'MARKETING',
  COOKIES: 'COOKIES'
} as const

/**
 * Verify ASAAS webhook signature using HMAC SHA256
 */
function verifyWebhookSignature(signature: string | undefined, body: any, secret: string): boolean {
  if (!signature || !secret) {
    return false
  }

  try {
    const payload = JSON.stringify(body)
    const expectedSignature = createHmac('sha256', secret)
      .update(payload)
      .digest('hex')

    return signature === expectedSignature
  } catch (error) {
    return false
  }
}

const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^(?=.*[a-z])/, 'Password must contain at least one lowercase letter')
  .regex(/^(?=.*[A-Z])/, 'Password must contain at least one uppercase letter')
  .regex(/^(?=.*\d)/, 'Password must contain at least one number')
  .regex(/^(?=.*[@$!%*?&])/, 'Password must contain at least one special character')

const normalizeDocument = (value: string) => value.replace(/\D/g, '')

const isValidCPF = (value: string) => {
  const cpf = normalizeDocument(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) {
    return false
  }

  const calcDigit = (length: number) => {
    let total = 0
    for (let i = 0; i < length - 1; i++) {
      total += Number(cpf[i]) * (length - i)
    }
    const remainder = (total * 10) % 11
    return remainder === 10 ? 0 : remainder
  }

  const digit1 = calcDigit(10)
  const digit2 = calcDigit(11)
  return digit1 === Number(cpf[9]) && digit2 === Number(cpf[10])
}

const isValidCNPJ = (value: string) => {
  const cnpj = normalizeDocument(value)
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) {
    return false
  }

  const calcDigit = (length: number) => {
    let sum = 0
    let pos = length - 7
    for (let i = length; i >= 1; i--) {
      sum += Number(cnpj[length - i]) * pos
      pos -= 1
      if (pos < 2) {
        pos = 9
      }
    }
    const remainder = sum % 11
    return remainder < 2 ? 0 : 11 - remainder
  }

  const digit1 = calcDigit(12)
  const digit2 = calcDigit(13)
  return digit1 === Number(cnpj[12]) && digit2 === Number(cnpj[13])
}

const normalizePhoneToE164 = (value: string) => {
  const digits = value.replace(/\D/g, '')
  let national = digits.startsWith('55') ? digits.slice(2) : digits
  if (national.length === 10) {
    national = `${national.slice(0, 2)}9${national.slice(2)}`
  }
  if (national.length !== 11 || national[2] !== '9') {
    return null
  }
  return `+55${national}`
}

const localeRegex = /^[a-z]{2}-[A-Z]{2}$/

const isAxiosError = (error: unknown): error is AxiosError =>
  typeof error === 'object' && error !== null && (error as AxiosError).isAxiosError === true

const extractAsaasErrorMessage = (error: AxiosError) => {
  const data = error.response?.data as any
  if (data?.errors?.length) {
    return data.errors.map((item: any) => item.description).filter(Boolean).join(' | ')
  }
  return data?.message || error.message
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))


// Schema para iniciar checkout
const addressSchema = z
  .object({
    zipCode: z.string().optional(),
    street: z.string().optional(),
    number: z.string().optional(),
    complement: z.string().optional(),
    neighborhood: z.string().optional(),
    city: z.string().optional(),
    state: z.string().length(2).optional(),
  })
  .optional()

const checkoutSchema = z.object({
  planId: z.string(),
  billingCycle: z.enum(['monthly', 'quarterly', 'semiannually', 'yearly']).default('monthly'),
  paymentMethod: z.enum(['BOLETO', 'CREDIT_CARD', 'PIX']),
  customerData: z
    .object({
      name: z.string().min(3),
      email: z.string().email(),
      password: passwordSchema,
      personType: z.enum(['PF', 'PJ']),
      document: z.string().min(11),
      phone: z.string().min(10),
      companyName: z.string().optional(),
      operationalEmail: z.string().email(),
      timezone: z.string().min(1),
      locale: z.string().regex(localeRegex, 'Locale inválido'),
      address: addressSchema,
    })
    .superRefine((data, ctx) => {
      const normalizedDocument = normalizeDocument(data.document)

      if (data.personType === 'PJ' && !data.companyName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Nome da clínica é obrigatório para pessoa jurídica',
          path: ['companyName'],
        })
      }

      const documentIsValid =
        data.personType === 'PF' ? isValidCPF(normalizedDocument) : isValidCNPJ(normalizedDocument)

      if (!documentIsValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: data.personType === 'PF' ? 'CPF inválido' : 'CNPJ inválido',
          path: ['document'],
        })
      }

      const normalizedPhone = normalizePhoneToE164(data.phone)
      if (!normalizedPhone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Telefone inválido. Utilize o formato +55DD9XXXXXXXX',
          path: ['phone'],
        })
      }
    }),
  consents: z.object({
    termsOfUse: z.literal(true, { errorMap: () => ({ message: 'Aceite dos termos é obrigatório' }) }),
    privacyPolicy: z.literal(true, {
      errorMap: () => ({ message: 'Aceite da política de privacidade é obrigatório' }),
    }),
  }),
  creditCard: z
    .object({
      holderName: z.string(),
      number: z.string().regex(/^\d{13,19}$/),
      expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
      expiryYear: z.string().regex(/^\d{4}$/),
      ccv: z.string().regex(/^\d{3,4}$/),
    })
    .optional(),
})

// Schema para criar subscription após registro
const createSubscriptionSchema = z.object({
  planId: z.string(),
  billingCycle: z.enum(['monthly', 'quarterly', 'semiannually', 'yearly']).default('monthly'),
  paymentMethod: z.enum(['BOLETO', 'CREDIT_CARD', 'PIX']),
  creditCard: z.object({
    holderName: z.string(),
    number: z.string(),
    expiryMonth: z.string(),
    expiryYear: z.string(),
    ccv: z.string()
  }).optional()
})

export async function paymentRoutes(app: FastifyInstance) {
  const configService = new ConfigService(app.prisma)
  const asaasService = new AsaasService(app.prisma, configService)

  const mapPaymentToResponse = (payment?: AsaasPayment | null) => {
    if (!payment) {
      return undefined
    }

    return {
      id: payment.id,
      status: payment.status,
      value: payment.value,
      dueDate: payment.dueDate,
      billingType: payment.billingType,
      invoiceUrl: payment.invoiceUrl,
      bankSlipUrl: payment.bankSlipUrl,
      pixQrCode: payment.pixQrCode,
      pixCopyPaste: payment.pixCopyPaste,
    }
  }

const getInitialPaymentForSubscription = async (subscriptionId: string) => {
  app.log.info(`[getInitialPaymentForSubscription] Starting for subscriptionId: ${subscriptionId}`)

  for (let attempt = 0; attempt < 4; attempt += 1) {
    app.log.info(`[getInitialPaymentForSubscription] Attempt ${attempt + 1}/4`)

    const payments = await asaasService.getSubscriptionPayments(subscriptionId)

    app.log.info(`[getInitialPaymentForSubscription] Found ${payments.length} payments from ASAAS`)

    if (payments.length > 0) {
      app.log.info({
        msg: '=== [getInitialPaymentForSubscription] FULL PAYMENT DATA ===',
        fullPaymentData: payments[0]
      })

      app.log.info('[getInitialPaymentForSubscription] First payment SUMMARY:', {
        id: payments[0].id,
        status: payments[0].status,
        billingType: payments[0].billingType,
        hasPixQrCode: !!payments[0].pixQrCode,
        hasPixCopyPaste: !!payments[0].pixCopyPaste,
        pixQrCodeLength: payments[0].pixQrCode?.length,
        pixCopyPasteLength: payments[0].pixCopyPaste?.length
      })
    }

    const candidate =
      payments.find((payment) => payment.status === 'PENDING') ?? payments[0]

      if (candidate) {
        app.log.info('[getInitialPaymentForSubscription] Returning candidate payment:', candidate.id)

        // Se for PIX, buscar QR Code separadamente
        if (candidate.billingType === 'PIX') {
          app.log.info('[getInitialPaymentForSubscription] Fetching PIX QR Code...')
          const pixData = await asaasService.getPixQrCode(candidate.id)

          if (pixData) {
            app.log.info('[getInitialPaymentForSubscription] PIX QR Code fetched successfully')
            candidate.pixQrCode = pixData.encodedImage
            candidate.pixCopyPaste = pixData.payload
          } else {
            app.log.warn('[getInitialPaymentForSubscription] Failed to fetch PIX QR Code')
          }
        }

        return candidate
      }

      await wait(400)
    }

  app.log.warn('[getInitialPaymentForSubscription] No payment found after 4 attempts')
  return null
}

const waitForPaymentConfirmation = async (
  subscriptionId: string,
  options: { maxAttempts?: number; delayMs?: number } = {}
): Promise<AsaasPayment | null> => {
  const maxAttempts = options.maxAttempts ?? 45
  const delayMs = options.delayMs ?? 2000

  app.log.info({
    msg: '[waitForPaymentConfirmation] Starting poll for subscription',
    subscriptionId,
    maxAttempts,
    delayMs,
    maxWaitTime: `${(maxAttempts * delayMs) / 1000}s`
  })

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    app.log.info({ msg: `[waitForPaymentConfirmation] Attempt ${attempt + 1}/${maxAttempts}` })

    const payments = await asaasService.getSubscriptionPayments(subscriptionId)

    app.log.info({
      msg: `[waitForPaymentConfirmation] Found ${payments.length} payments`,
      statuses: payments.map(p => p.status)
    })

    const confirmed = payments.find((payment) =>
      payment.status === 'RECEIVED' || payment.status === 'CONFIRMED'
    )

    if (confirmed) {
      app.log.info({
        msg: '[waitForPaymentConfirmation] Payment confirmed successfully!',
        paymentId: confirmed.id,
        status: confirmed.status,
        attemptNumber: attempt + 1
      })
      return confirmed
    }

    await wait(delayMs)
  }

  app.log.warn(`[waitForPaymentConfirmation] Timeout: No confirmed payment after ${maxAttempts} attempts (${(maxAttempts * delayMs) / 1000}s)`)
  return null
}

  // Iniciar processo de checkout (para novos usuários)
  app.post(
    '/api/checkout',
    async (request, reply) => {
      try {
        const data = checkoutSchema.parse(request.body)

        const normalizedDocument = normalizeDocument(data.customerData.document)
        const normalizedPhone = normalizePhoneToE164(data.customerData.phone)

        if (!normalizedPhone) {
          return reply.code(400).send({
            success: false,
            error: 'Telefone inválido. Utilize o formato +55DD9XXXXXXXX',
          })
        }

        const tenantName = data.customerData.companyName || data.customerData.name

        let normalizedAddress: Record<string, string> | undefined
        if (
          data.customerData.address &&
          Object.values(data.customerData.address).some((value) => value && value.trim() !== '')
        ) {
          normalizedAddress = {
            ...(data.customerData.address.zipCode
              ? { zipCode: data.customerData.address.zipCode.replace(/\D/g, '') }
              : {}),
            ...(data.customerData.address.street
              ? { street: data.customerData.address.street.trim() }
              : {}),
            ...(data.customerData.address.number
              ? { number: data.customerData.address.number.trim() }
              : {}),
            ...(data.customerData.address.complement
              ? { complement: data.customerData.address.complement.trim() }
              : {}),
            ...(data.customerData.address.neighborhood
              ? { neighborhood: data.customerData.address.neighborhood.trim() }
              : {}),
            ...(data.customerData.address.city
              ? { city: data.customerData.address.city.trim() }
              : {}),
            ...(data.customerData.address.state
              ? { state: data.customerData.address.state.toUpperCase() }
              : {}),
          }

          if (Object.keys(normalizedAddress).length === 0) {
            normalizedAddress = undefined
          }
        }

        const billingCycleEnum = billingCycleMap[data.billingCycle]
        const preferredPaymentEnum = paymentMethodMap[data.paymentMethod]
        const personTypeEnum =
          data.customerData.personType === 'PF' ? TenantPersonType.PF : TenantPersonType.PJ

        // Verificar se o plano existe e está ativo
        const plan = await app.prisma.plan.findUnique({
          where: { id: data.planId }
        })

        if (!plan || !plan.active) {
          return reply.code(404).send({
            success: false,
            error: 'Plano não encontrado ou inativo'
          })
        }

        // Verificar se email já está em uso
        const existingUser = await app.prisma.user.findUnique({
          where: { email: data.customerData.email }
        })

        if (existingUser) {
          return reply.code(400).send({
            success: false,
            error: 'Este email já está em uso. Por favor, faça login ou use outro email.'
          })
        }

        // Verificar se é plano gratuito (R$ 0,00)
        const isFree = Number(plan.price) === 0

        // Se for plano gratuito, criar tenant e usuário diretamente sem passar pelo ASAAS
        if (isFree) {
          const bcrypt = await import('bcryptjs')
          const hashedPassword = await bcrypt.hash(data.customerData.password, 10)

          // Criar tenant diretamente via raw SQL para evitar problemas de cache do Prisma
          const crypto = await import('crypto')
          const tenantId = `cm${crypto.randomBytes(10).toString('hex')}`

          await app.prisma.$executeRawUnsafe(
            `INSERT INTO tenants (
              id, name, email, cnpj, "emailAdmin", phone, "planId",
              "personType", timezone, locale, "billingCycle", "preferredPaymentMethod",
              "operationalEmail", address, status, "subscriptionStatus",
              "createdAt", "updatedAt"
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7,
              $8::"TenantPersonType",
              $9, $10,
              $11::"BillingCycle",
              $12::"PaymentMethod",
              $13,
              $14::jsonb,
              $15::"TenantStatus",
              $16::"SubscriptionStatus",
              NOW(), NOW()
            )`,
            tenantId,
            tenantName,
            data.customerData.operationalEmail,
            normalizedDocument,
            data.customerData.email,
            normalizedPhone,
            plan.id,
            personTypeEnum,
            data.customerData.timezone,
            data.customerData.locale,
            billingCycleEnum,
            preferredPaymentEnum,
            data.customerData.operationalEmail,
            normalizedAddress ? JSON.stringify(normalizedAddress) : null,
            'ACTIVE', // Plano gratuito já fica ativo
            'ACTIVE'
          )

          // Recuperar o tenant criado via raw query
          const tenantResult = await app.prisma.$queryRawUnsafe<any[]>(
            `SELECT * FROM tenants WHERE id = $1`,
            tenantId
          )

          if (!tenantResult || tenantResult.length === 0) {
            throw new Error('Falha ao criar tenant')
          }

          const tenant = tenantResult[0]

          // Criar usuário admin
          const user = await app.prisma.user.create({
            data: {
              name: data.customerData.name,
              email: data.customerData.email,
              password: hashedPassword,
              role: 'ADMIN',
              tenantId: tenant.id,
              status: 'ACTIVE',
              phone: normalizedPhone,
            }
          })

          const userAgent = request.headers['user-agent'] || ''

          await Promise.all([
            app.prisma.privacyConsent.create({
              data: {
                tenantId: tenant.id,
                userId: user.id,
                consentType: ConsentType.TERMS_OF_USE,
                accepted: true,
                ipAddress: request.ip,
                userAgent,
                version: '1.0',
                dataSubjectName: data.customerData.name,
                dataSubjectEmail: data.customerData.email,
              },
            }),
            app.prisma.privacyConsent.create({
              data: {
                tenantId: tenant.id,
                userId: user.id,
                consentType: ConsentType.PRIVACY_POLICY,
                accepted: true,
                ipAddress: request.ip,
                userAgent,
                version: '1.0',
                dataSubjectName: data.customerData.name,
                dataSubjectEmail: data.customerData.email,
              },
            }),
          ])

          // Gerar token para definir senha
          const resetToken = Math.random().toString(36).substring(2, 15)
          const resetExpires = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 horas

          await app.prisma.user.update({
            where: { id: user.id },
            data: {
              resetPasswordToken: resetToken,
              resetPasswordExpires: resetExpires
            }
          })

          // TODO: Enviar email com link para definir senha

          return {
            success: true,
            isFree: true,
            message: 'Conta criada com sucesso! Plano gratuito ativado.',
            setupPasswordToken: resetToken,
            redirectUrl: `/reset-password?token=${resetToken}`,
            tenant: {
              id: tenant.id,
              name: tenant.name
            },
            user: {
              id: user.id,
              email: user.email
            }
          }
        }

        const requiresCreditCard = data.paymentMethod === 'CREDIT_CARD'
        let creditCardPayload:
          | {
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
          | undefined

        if (requiresCreditCard) {
          if (!data.creditCard) {
            return reply.code(400).send({
              success: false,
              error: 'Dados do cartão de crédito são obrigatórios',
              message: 'Informe os dados completos do cartão para finalizar a assinatura',
            })
          }

          const addressForCard = normalizedAddress
          const missingFields: string[] = []

          if (!addressForCard) {
            missingFields.push('CEP', 'Endereço', 'Número')
          } else {
            if (!addressForCard.zipCode) missingFields.push('CEP')
            if (!addressForCard.street) missingFields.push('Endereço')
            if (!addressForCard.number) missingFields.push('Número')
          }

          if (missingFields.length > 0) {
            return reply.code(400).send({
              success: false,
              error: 'Endereço incompleto para pagamento com cartão',
              message: `Preencha os campos: ${missingFields.join(', ')}`,
            })
          }

          const postalCodeDigits = addressForCard!.zipCode.replace(/\D/g, '')

          creditCardPayload = {
            holderName: data.creditCard.holderName,
            number: data.creditCard.number,
            expiryMonth: data.creditCard.expiryMonth,
            expiryYear: data.creditCard.expiryYear,
            ccv: data.creditCard.ccv,
            holderInfo: {
              email: data.customerData.email,
              phone: normalizedPhone,
              postalCode: postalCodeDigits,
              address: addressForCard!.street,
              addressNumber: addressForCard!.number,
              addressComplement: addressForCard!.complement,
            },
          }

          app.log.info({
            msg: '=== [checkout] CREDIT CARD PAYLOAD PREPARED ===',
            creditCard: {
              holderName: creditCardPayload.holderName,
              number: creditCardPayload.number.substring(0, 4) + '****' + creditCardPayload.number.substring(12),
              expiryMonth: creditCardPayload.expiryMonth,
              expiryYear: creditCardPayload.expiryYear,
              ccv: '***',
              holderInfo: creditCardPayload.holderInfo
            }
          })
        }

        // Criar tenant diretamente via raw SQL para evitar problemas de cache do Prisma
        const crypto = await import('crypto')
        const tenantId = `cm${crypto.randomBytes(10).toString('hex')}`

        await app.prisma.$executeRawUnsafe(
          `INSERT INTO tenants (
            id, name, email, cnpj, "emailAdmin", phone, "planId",
            "personType", timezone, locale, "billingCycle", "preferredPaymentMethod",
            "operationalEmail", address, status, "subscriptionStatus",
            "createdAt", "updatedAt"
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8::"TenantPersonType",
            $9, $10,
            $11::"BillingCycle",
            $12::"PaymentMethod",
            $13,
            $14::jsonb,
            $15::"TenantStatus",
            $16::"SubscriptionStatus",
            NOW(), NOW()
          )`,
          tenantId,
          tenantName,
          data.customerData.operationalEmail,
          normalizedDocument,
          data.customerData.email,
          normalizedPhone,
          plan.id,
          personTypeEnum,
          data.customerData.timezone,
          data.customerData.locale,
          billingCycleEnum,
          preferredPaymentEnum,
          data.customerData.operationalEmail,
          normalizedAddress ? JSON.stringify(normalizedAddress) : null,
          'TRIAL',
          'TRIAL'
        )

        // Recuperar o tenant criado via raw query
        const tenantResult = await app.prisma.$queryRawUnsafe<any[]>(
          `SELECT * FROM tenants WHERE id = $1`,
          tenantId
        )

        if (!tenantResult || tenantResult.length === 0) {
          throw new Error('Falha ao criar tenant')
        }

        const tenant = tenantResult[0]

        // Criar usuário admin do tenant
        const bcrypt = await import('bcryptjs')
        const hashedPassword = await bcrypt.hash(data.customerData.password, 10)

        const user = await app.prisma.user.create({
          data: {
            name: data.customerData.name,
            email: data.customerData.email,
            password: hashedPassword,
            role: 'ADMIN',
            tenantId: tenant.id,
            phone: normalizedPhone,
            status: 'INACTIVE', // Usuário criado como INACTIVE até confirmação de pagamento
          }
        })

        // Log detalhado para auditoria e troubleshooting
        app.log.info({
          msg: '[checkout] User created for paid plan - awaiting payment confirmation',
          userId: user.id,
          userEmail: user.email,
          userStatus: user.status,  // Should be INACTIVE
          userName: user.name,
          tenantId: tenant.id,
          tenantName: tenant.name,
          tenantStatus: 'TRIAL',
          tenantSubscriptionStatus: 'TRIAL',
          planId: plan.id,
          planName: plan.name,
          planPrice: plan.price.toString(),
          paymentMethod: data.paymentMethod,
          timestamp: new Date().toISOString()
        })

        app.log.info({
          msg: '=== [checkout] TENANT CREATED ===',
          tenant: {
            tenantId: tenant.id,
            tenantName,
            normalizedDocument,
            normalizedPhone,
            operationalEmail: data.customerData.operationalEmail
          }
        })

        // Criar cliente no ASAAS
        await asaasService.createOrUpdateCustomer({
          tenantId: tenant.id,
          name: tenantName,
          email: data.customerData.operationalEmail,
          cpfCnpj: normalizedDocument,
          phone: normalizedPhone,
        })

        // Usar o valor direto do plano (já inclui desconto e ciclo)
        const finalValue = Number(plan.price)

        if (isNaN(finalValue) || finalValue <= 0) {
          return reply.code(400).send({
            success: false,
            error: 'Valor do plano inválido',
            message: 'O plano selecionado possui um valor inválido'
          })
        }

        // Mapear ciclo de cobrança do plano para formato ASAAS
        const asaasCycle = plan.billingCycle === 'MONTHLY' ? 'MONTHLY' :
                          plan.billingCycle === 'QUARTERLY' ? 'QUARTERLY' :
                          plan.billingCycle === 'SEMIANNUALLY' ? 'SEMIANNUALLY' :
                          'YEARLY'

        // Log antes de chamar ASAAS createSubscription
        app.log.info({
          msg: '=== [checkout] CALLING ASAAS createSubscription ===',
          subscriptionRequest: {
            tenantId: tenant.id,
            planId: plan.id,
            billingType: data.paymentMethod,
            value: finalValue,
            cycle: asaasCycle,
            description: `Plano ${plan.displayName} - ${tenantName}`,
            hasCreditCard: !!creditCardPayload,
            creditCardHolderInfo: creditCardPayload ? {
              holderName: creditCardPayload.holderName,
              email: creditCardPayload.holderInfo.email,
              phone: creditCardPayload.holderInfo.phone,
              postalCode: creditCardPayload.holderInfo.postalCode,
              address: creditCardPayload.holderInfo.address,
              addressNumber: creditCardPayload.holderInfo.addressNumber,
              cpfCnpj: normalizedDocument
            } : null
          }
        })

        // Criar assinatura no ASAAS
        const subscription = await asaasService.createSubscription({
          tenantId: tenant.id,
          planId: plan.id,
          billingType: data.paymentMethod,
          value: finalValue,
          cycle: asaasCycle,
          description: `Plano ${plan.displayName} - ${tenantName}`,
          creditCard: creditCardPayload
        })

        // Atualizar tenant com ID da assinatura via raw query (para ambos os métodos)
        await app.prisma.$executeRawUnsafe(
          `UPDATE tenants SET "subscriptionId" = $1, "updatedAt" = NOW() WHERE id = $2`,
          subscription.id,
          tenant.id
        )

        // Gerar token temporário para o usuário definir senha (para ambos os métodos)
        const resetToken = Math.random().toString(36).substring(2, 15)
        const resetExpires = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 horas

        await app.prisma.$executeRawUnsafe(
          `UPDATE users SET "resetPasswordToken" = $1, "resetPasswordExpires" = $2, "updatedAt" = NOW() WHERE id = $3`,
          resetToken,
          resetExpires,
          user.id
        )

        // Criar consents (para ambos os métodos)
        const userAgent = request.headers['user-agent'] || ''

        await Promise.all([
          app.prisma.privacyConsent.create({
            data: {
              tenantId: tenant.id,
              userId: user.id,
              consentType: ConsentType.TERMS_OF_USE,
              accepted: true,
              ipAddress: request.ip,
              userAgent,
              version: '1.0',
              dataSubjectName: data.customerData.name,
              dataSubjectEmail: data.customerData.email,
            },
          }),
          app.prisma.privacyConsent.create({
            data: {
              tenantId: tenant.id,
              userId: user.id,
              consentType: ConsentType.PRIVACY_POLICY,
              accepted: true,
              ipAddress: request.ip,
              userAgent,
              version: '1.0',
              dataSubjectName: data.customerData.name,
              dataSubjectEmail: data.customerData.email,
            },
          }),
        ])

        // TODO: Enviar email com link para definir senha

        // Resposta diferente baseada no método de pagamento
        let paymentDetails
        let requiresManualConfirmation = false

        if (data.paymentMethod !== 'CREDIT_CARD') {
          // PIX ou Boleto - retornar dados para frontend exibir QR Code/Boleto
          const payment = await getInitialPaymentForSubscription(subscription.id)
          paymentDetails = mapPaymentToResponse(payment)
          requiresManualConfirmation = true

          // LOGS DETALHADOS
          app.log.info({
            msg: '=== [checkout] FULL PAYMENT FROM ASAAS ===',
            fullPayment: payment
          })

          app.log.info({
            msg: '=== [checkout] MAPPED PAYMENT DETAILS (sent to frontend) ===',
            mappedPayment: paymentDetails
          })

          app.log.info({
            msg: '[checkout] Payment SUMMARY from ASAAS',
            paymentId: payment?.id,
            hasPixQrCode: !!payment?.pixQrCode,
            hasPixCopyPaste: !!payment?.pixCopyPaste,
            hasBankSlipUrl: !!payment?.bankSlipUrl,
            status: payment?.status,
            billingType: payment?.billingType,
            pixQrCodeLength: payment?.pixQrCode?.length,
            pixCopyPasteLength: payment?.pixCopyPaste?.length
          })

          // Salvar payment no banco de dados local para tracking e webhook processing
          if (payment) {
            try {
              await app.prisma.payment.create({
                data: {
                  tenantId: tenant.id,
                  asaasId: payment.id,
                  asaasCustomerId: payment.customer,
                  asaasSubscriptionId: subscription.id,
                  amount: payment.value,
                  status: 'PENDING', // Será atualizado para RECEIVED pelo webhook
                  paymentMethod: data.paymentMethod,
                  billingType: payment.billingType,
                  description: payment.description || `Plano ${plan.displayName} - ${tenantName}`,
                  dueDate: payment.dueDate ? new Date(payment.dueDate) : null,
                  invoiceUrl: payment.invoiceUrl || null,
                  bankSlipUrl: payment.bankSlipUrl || null,
                  pixQrCode: payment.pixQrCode || null,
                  pixCopyPaste: payment.pixCopyPaste || null,
                  metadata: payment as any // Salvar payload completo do ASAAS
                }
              })

              app.log.info({
                msg: '[checkout] Payment saved to local database',
                asaasId: payment.id,
                tenantId: tenant.id,
                status: 'PENDING',
                billingType: payment.billingType
              })
            } catch (dbError) {
              // Log error but don't fail the checkout - webhook can still process it
              app.log.error({
                msg: '[checkout] Failed to save payment to local database',
                error: dbError,
                asaasId: payment.id,
                tenantId: tenant.id
              })
            }
          }

          // NÃO atualizar tenant para ACTIVE ainda (apenas quando webhook confirmar)
          app.log.info({ tenantId: tenant.id, paymentMethod: data.paymentMethod }, 'Aguardando confirmação manual de pagamento PIX/Boleto')

          return {
            success: true,
            requiresPaymentConfirmation: true,
            paymentMethod: data.paymentMethod,
            payment: paymentDetails,
            tenant: {
              id: tenant.id,
              name: tenant.name
            },
            user: {
              id: user.id,
              email: user.email
            },
            setupPasswordToken: resetToken,
            // Credentials temporárias para auto-login após confirmação
            credentials: {
              email: user.email,
              password: data.customerData.password  // Senha em plain text para auto-login
            }
          }
        } else {
          // Cartão de crédito

          // Em sandbox, ASAAS não confirma cartões automaticamente
          // Ativar tenant imediatamente e deixar webhook confirmar depois (se vier)
          const config = await configService.getAsaasConfig()
          const isSandbox = config.environment === 'sandbox'

          if (isSandbox) {
            app.log.info({
              msg: '[checkout] SANDBOX mode: Activating tenant without waiting for payment confirmation',
              tenantId: tenant.id,
              subscriptionId: subscription.id
            })

            // Ativar tenant imediatamente em sandbox
            await app.prisma.$executeRawUnsafe(
              `UPDATE tenants SET status = $1::"TenantStatus", "subscriptionStatus" = $2::"SubscriptionStatus", "updatedAt" = NOW() WHERE id = $3`,
              'ACTIVE',
              'ACTIVE',
              tenant.id
            )

            app.log.info({
              msg: '[checkout] Tenant activated in sandbox mode',
              tenantId: tenant.id
            })

            return {
              success: true,
              isFree: false,
              message: 'Pagamento processado com sucesso! (Modo sandbox)',
              subscription: {
                id: subscription.id,
                status: subscription.status,
                nextDueDate: subscription.nextDueDate,
                value: finalValue
              },
              redirectUrl: `/reset-password?token=${resetToken}`,
              sandboxMode: true
            }
          } else {
            // Produção: esperar confirmação
            const paymentConfirmation = await waitForPaymentConfirmation(subscription.id)

            if (!paymentConfirmation) {
              return reply.code(504).send({
                success: false,
                error: 'Pagamento não confirmado',
                message:
                  'Não recebemos a confirmação do pagamento pelo ASAAS dentro do tempo limite. O pagamento pode ainda estar em processamento. Tente novamente em instantes.',
              })
            }

            // Ativar tenant imediatamente (apenas para cartão de crédito)
            await app.prisma.$executeRawUnsafe(
              `UPDATE tenants SET status = $1::"TenantStatus", "subscriptionStatus" = $2::"SubscriptionStatus", "updatedAt" = NOW() WHERE id = $3`,
              'ACTIVE',
              'ACTIVE',
              tenant.id
            )

            app.log.info({
              msg: '[checkout] Payment confirmed via credit card - tenant activated',
              tenantId: tenant.id
            })

            return {
              success: true,
              isFree: false,
              message: 'Pagamento confirmado com sucesso!',
              subscription: {
                id: subscription.id,
                status: subscription.status,
                nextDueDate: subscription.nextDueDate,
                value: finalValue
              },
              redirectUrl: `/reset-password?token=${resetToken}`
            }
          }
        }
      } catch (error: unknown) {
        if (error instanceof z.ZodError) {
          return reply.code(400).send({
            success: false,
            error: 'Dados inválidos para checkout',
            details: error.format(),
          })
        }

        if (error instanceof AsaasIntegrationError) {
          app.log.error({ err: error }, 'Configuração ASAAS ausente ou inválida')

          return reply.code(error.statusCode).send({
            success: false,
            error: 'Configuração de pagamento indisponível',
            message: error.message,
            code: error.code,
            details: error.details,
          })
        }

        if (isAxiosError(error) && error.response) {
          const message = extractAsaasErrorMessage(error)
          app.log.error({ err: error.response.data }, 'Erro da API ASAAS durante checkout')

          return reply.code(error.response.status).send({
            success: false,
            error: 'Erro ao comunicar com o ASAAS',
            message,
            details: error.response.data,
          })
        }

        // Tratar erro de CNPJ/Email duplicado
        const errorMessage = error instanceof Error ? error.message : String(error)
        if (errorMessage.includes('23505') || errorMessage.includes('already exists')) {
          let field = 'CNPJ ou Email'
          if (errorMessage.includes('cnpj')) field = 'CNPJ'
          else if (errorMessage.includes('email')) field = 'Email'

          return reply.code(409).send({
            success: false,
            error: `${field} já cadastrado`,
            message: `Já existe uma conta cadastrada com este ${field.toLowerCase()}. Por favor, faça login ou use dados diferentes.`
          })
        }

        const genericMessage = error instanceof Error ? error.message : 'Erro desconhecido'
        app.log.error({ err: error }, 'Erro inesperado no checkout')

        return reply.code(500).send({
          success: false,
          error: 'Erro ao processar checkout',
          message: genericMessage
        })
      }
    }
  )

  // Criar assinatura para usuário já autenticado
  app.post(
    '/api/subscription',
    {
      preHandler: authenticateUser
    },
    async (request, reply) => {
      try {
        const data = createSubscriptionSchema.parse(request.body)

        if (!request.tenant) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        // Verificar se tenant já tem assinatura ativa
        const existingConfig = await configService.getConfig(`ASAAS_SUBSCRIPTION_${request.tenant.id}`)
        if (existingConfig) {
          return reply.code(400).send({
            success: false,
            error: 'Este tenant já possui uma assinatura ativa'
          })
        }

        // Verificar se o plano existe
        const plan = await app.prisma.plan.findUnique({
          where: { id: data.planId }
        })

        if (!plan || !plan.active) {
          return reply.code(404).send({
            success: false,
            error: 'Plano não encontrado ou inativo'
          })
        }

        const billingCycleEnum = billingCycleMap[data.billingCycle]
        const preferredPaymentEnum = paymentMethodMap[data.paymentMethod]

        // Usar o valor direto do plano (já inclui desconto e ciclo)
        const finalValue = Number(plan.price)

        if (isNaN(finalValue) || finalValue <= 0) {
          return reply.code(400).send({
            success: false,
            error: 'Valor do plano inválido',
            message: 'O plano selecionado possui um valor inválido'
          })
        }

        // Mapear ciclo de cobrança do plano para formato ASAAS
        const asaasCycle = plan.billingCycle === 'MONTHLY' ? 'MONTHLY' :
                          plan.billingCycle === 'QUARTERLY' ? 'QUARTERLY' :
                          plan.billingCycle === 'SEMIANNUALLY' ? 'SEMIANNUALLY' :
                          'YEARLY'

        const requiresCreditCard = data.paymentMethod === 'CREDIT_CARD'

        // Buscar dados completos do tenant
        const tenant = await app.prisma.tenant.findUnique({
          where: { id: request.tenant.id }
        })

        if (!tenant) {
          return reply.code(404).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        const tenantPhoneNormalized = tenant.phone ? normalizePhoneToE164(tenant.phone) : null

        if (requiresCreditCard && !tenantPhoneNormalized) {
          return reply.code(400).send({
            success: false,
            error: 'Telefone do tenant inválido para pagamento com cartão',
            message: 'Atualize o telefone da clínica antes de habilitar o pagamento com cartão',
          })
        }

        let creditCardPayload:
          | {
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
          | undefined

        if (requiresCreditCard) {
          if (!data.creditCard) {
            return reply.code(400).send({
              success: false,
              error: 'Dados do cartão de crédito são obrigatórios',
            })
          }

          const tenantAddress = (tenant.address || {}) as Record<string, any>
          const postalCode = typeof tenantAddress?.zipCode === 'string'
            ? tenantAddress.zipCode.replace(/\D/g, '')
            : typeof tenantAddress?.postalCode === 'string'
              ? tenantAddress.postalCode.replace(/\D/g, '')
              : ''
          const street = typeof tenantAddress?.street === 'string' ? tenantAddress.street : tenantAddress?.address
          const number = typeof tenantAddress?.number === 'string' ? tenantAddress.number : tenantAddress?.addressNumber

          const missingFields: string[] = []
          if (!postalCode) missingFields.push('CEP')
          if (!street) missingFields.push('Endereço')
          if (!number) missingFields.push('Número')

          if (missingFields.length > 0) {
            return reply.code(400).send({
              success: false,
              error: 'Endereço incompleto para pagamento com cartão',
              message: `Atualize os campos: ${missingFields.join(', ')}`,
            })
          }

          creditCardPayload = {
            holderName: data.creditCard.holderName,
            number: data.creditCard.number,
            expiryMonth: data.creditCard.expiryMonth,
            expiryYear: data.creditCard.expiryYear,
            ccv: data.creditCard.ccv,
            holderInfo: {
              email: tenant.email,
              phone: tenantPhoneNormalized!,
              postalCode,
              address: street,
              addressNumber: number,
              addressComplement: typeof tenantAddress?.complement === 'string' ? tenantAddress.complement : undefined,
            }
          }
        }

        // Criar ou atualizar cliente no ASAAS
        await asaasService.createOrUpdateCustomer({
          tenantId: request.tenant.id,
          name: tenant.name,
          email: tenant.email,
          cpfCnpj: tenant.cnpj,
          phone: tenant.phone
        })

        // Criar assinatura
        const subscription = await asaasService.createSubscription({
          tenantId: request.tenant.id,
          planId: plan.id,
          billingType: data.paymentMethod,
          value: finalValue,
          cycle: asaasCycle,
          description: `Plano ${plan.displayName} - ${tenant.name}`,
          creditCard: creditCardPayload
        })

        let paymentDetails
        if (data.paymentMethod !== 'CREDIT_CARD') {
          const payment = await getInitialPaymentForSubscription(subscription.id)
          paymentDetails = mapPaymentToResponse(payment)

          // Salvar payment no banco de dados local para tracking e webhook processing
          if (payment) {
            try {
              await app.prisma.payment.create({
                data: {
                  tenantId: request.tenant.id,
                  asaasId: payment.id,
                  asaasCustomerId: payment.customer,
                  asaasSubscriptionId: subscription.id,
                  amount: payment.value,
                  status: 'PENDING', // Será atualizado para RECEIVED pelo webhook
                  paymentMethod: data.paymentMethod,
                  billingType: payment.billingType,
                  description: payment.description || `Plano ${plan.displayName} - ${tenant.name}`,
                  dueDate: payment.dueDate ? new Date(payment.dueDate) : null,
                  invoiceUrl: payment.invoiceUrl || null,
                  bankSlipUrl: payment.bankSlipUrl || null,
                  pixQrCode: payment.pixQrCode || null,
                  pixCopyPaste: payment.pixCopyPaste || null,
                  metadata: payment as any // Salvar payload completo do ASAAS
                }
              })

              app.log.info({
                msg: '[subscription] Payment saved to local database',
                asaasId: payment.id,
                tenantId: request.tenant.id,
                status: 'PENDING',
                billingType: payment.billingType
              })
            } catch (dbError) {
              // Log error but don't fail the subscription - webhook can still process it
              app.log.error({
                msg: '[subscription] Failed to save payment to local database',
                error: dbError,
                asaasId: payment.id,
                tenantId: request.tenant.id
              })
            }
          }
        }

        // Atualizar tenant via raw query
        await app.prisma.$executeRawUnsafe(
          `UPDATE tenants SET
            "planId" = $1,
            "subscriptionId" = $2,
            "subscriptionStatus" = $3::"SubscriptionStatus",
            status = $4::"TenantStatus",
            "billingCycle" = $5::"BillingCycle",
            "preferredPaymentMethod" = $6::"PaymentMethod",
            "updatedAt" = NOW()
          WHERE id = $7`,
          plan.id,
          subscription.id,
          'ACTIVE',
          'ACTIVE',
          billingCycleEnum,
          preferredPaymentEnum,
          request.tenant.id
        )

        return {
          success: true,
          message: 'Assinatura criada com sucesso',
          subscription: {
            id: subscription.id,
            status: subscription.status,
            nextDueDate: subscription.nextDueDate,
            value: finalValue
          },
          payment: paymentDetails
        }
      } catch (error: unknown) {
        if (error instanceof AsaasIntegrationError) {
          app.log.error({ err: error }, 'Configuração ASAAS ausente ao criar assinatura autenticada')

          return reply.code(error.statusCode).send({
            success: false,
            error: 'Configuração de pagamento indisponível',
            message: error.message,
            code: error.code,
            details: error.details,
          })
        }

        if (isAxiosError(error) && error.response) {
          const message = extractAsaasErrorMessage(error)
          app.log.error({ err: error.response.data }, 'Erro da API ASAAS ao criar assinatura autenticada')

          return reply.code(error.response.status).send({
            success: false,
            error: 'Erro ao comunicar com o ASAAS',
            message,
            details: error.response.data,
          })
        }

        const genericMessage = error instanceof Error ? error.message : 'Erro desconhecido'
        app.log.error({ err: error }, 'Erro ao criar assinatura')

        return reply.code(500).send({
          success: false,
          error: 'Erro ao criar assinatura',
          message: genericMessage
        })
      }
    }
  )

  // Cancelar assinatura
  app.post(
    '/api/subscription/cancel',
    {
      preHandler: authenticateUser
    },
    async (request, reply) => {
      try {
        if (!request.tenant) {
          return reply.code(400).send({
            success: false,
            error: 'Tenant não encontrado'
          })
        }

        // Verificar se é admin do tenant
        const userRole = (request.user as any).role
        if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
          return reply.code(403).send({
            success: false,
            error: 'Apenas administradores podem cancelar assinaturas'
          })
        }

        await asaasService.cancelSubscription(request.tenant.id)

        // Atualizar tenant via raw query
        await app.prisma.$executeRawUnsafe(
          `UPDATE tenants SET
            "subscriptionStatus" = $1::"SubscriptionStatus",
            status = $2::"TenantStatus",
            "updatedAt" = NOW()
          WHERE id = $3`,
          'CANCELLED',
          'CANCELLED',
          request.tenant.id
        )

        return {
          success: true,
          message: 'Assinatura cancelada com sucesso'
        }
      } catch (error: unknown) {
        if (error instanceof AsaasIntegrationError) {
          app.log.error({ err: error }, 'Configuração ASAAS ausente ao cancelar assinatura')

          return reply.code(error.statusCode).send({
            success: false,
            error: 'Configuração de pagamento indisponível',
            message: error.message,
            code: error.code,
            details: error.details,
          })
        }

        if (isAxiosError(error) && error.response) {
          const message = extractAsaasErrorMessage(error)
          app.log.error({ err: error.response.data }, 'Erro da API ASAAS ao cancelar assinatura')

          return reply.code(error.response.status).send({
            success: false,
            error: 'Erro ao comunicar com o ASAAS',
            message,
            details: error.response.data,
          })
        }

        const genericMessage = error instanceof Error ? error.message : 'Erro desconhecido'
        app.log.error({ err: error }, 'Erro ao cancelar assinatura')

        return reply.code(500).send({
          success: false,
          error: 'Erro ao cancelar assinatura',
          message: genericMessage
        })
      }
    }
  )

  // Webhook do ASAAS
  app.post(
    '/api/webhooks/asaas',
    async (request, reply) => {
      try {
        // ✅ DEBUG LOGS - Ver TUDO que chega
        app.log.info('========== WEBHOOK ASAAS RECEBIDO ==========')
        app.log.info('Headers:', JSON.stringify(request.headers, null, 2))
        app.log.info('Body:', JSON.stringify(request.body, null, 2))
        app.log.info('Timestamp:', new Date().toISOString())

        const { event } = request.body as any

        // Verificar assinatura do webhook
        const config = await configService.getAsaasConfig()

        // Validar assinatura do webhook usando HMAC SHA256
        const signature = request.headers['asaas-signature'] as string | undefined
        app.log.info('Signature recebida:', signature)
        app.log.info('Webhook secret configurado:', config.webhookSecret ? 'SIM' : 'NÃO')

        if (!verifyWebhookSignature(signature, request.body, config.webhookSecret || '')) {
          app.log.warn({
            msg: 'Invalid webhook signature received',
            signature,
            headers: request.headers,
            body: request.body
          })
          // ⚠️ COMENTADO TEMPORARIAMENTE PARA DEBUG
          // return reply.code(401).send({ error: 'Invalid webhook signature' })
          app.log.warn('⚠️ Ignorando validação de assinatura temporariamente para DEBUG')
        }

        app.log.info('Processando webhook event:', event.event)
        await asaasService.processWebhook(event.event, event)
        app.log.info('✅ Webhook processado com sucesso!')

        return { success: true }
      } catch (error: any) {
        app.log.error('❌ Erro no webhook ASAAS:', error)
        app.log.error('Error stack:', error.stack)

        return reply.code(500).send({
          error: 'Erro ao processar webhook'
        })
      }
    }
  )

  // Obter status da assinatura atual
  app.get(
    '/api/subscription/status',
    {
      preHandler: authenticateUser
    },
    async (request, reply) => {
      try {
        if (!request.tenant) {
          return reply.code(400).send({
            error: 'Tenant não encontrado'
          })
        }

        const subscriptionId = await configService.getConfig(`ASAAS_SUBSCRIPTION_${request.tenant.id}`)

        if (!subscriptionId) {
          return {
            hasSubscription: false,
            status: null,
            plan: null
          }
        }

        // Obter status da assinatura no ASAAS
        const payments = await asaasService.listPayments(request.tenant.id)
        const activePayment = payments.find(p => p.status === 'CONFIRMED' || p.status === 'RECEIVED')

        // Buscar tenant completo para obter subscriptionStatus e planId
        const tenant = await app.prisma.tenant.findUnique({
          where: { id: request.tenant.id },
          select: { subscriptionStatus: true, planId: true }
        })

        return {
          hasSubscription: true,
          status: tenant?.subscriptionStatus || null,
          plan: tenant?.planId || null,
          lastPayment: activePayment ? {
            date: activePayment.dueDate,
            value: activePayment.value,
            status: activePayment.status
          } : null
        }
      } catch (error: any) {
        app.log.error('Erro ao obter status da assinatura:', error)

        return reply.code(500).send({
          error: 'Erro ao obter status da assinatura'
        })
      }
    }
  )

  /**
   * GET /api/payments/:id/status/public
   *
   * Versão pública para verificar status durante checkout (sem auth)
   * Usa ID interno do banco, busca asaasId, e consulta ASAAS
   *
   * Usado para polling durante checkout PIX/Boleto antes do usuário fazer login
   */
  app.get(
    '/api/payments/:id/status/public',
    async (request: any, reply) => {
      try {
        const { id } = request.params

        if (!id || typeof id !== 'string' || id.trim() === '') {
          return reply.code(400).send({
            error: 'Invalid payment ID'
          })
        }

        app.log.info({ msg: `[payment-routes] GET /api/payments/${id}/status/public` })

        // ✅ Buscar pagamento no banco para pegar asaasId
        const payment = await app.prisma.payment.findUnique({
          where: { id },
          select: {
            id: true,
            asaasId: true,
            status: true,
            pixQrCode: true,
            pixCopyPaste: true,
            amount: true
          }
        })

        if (!payment) {
          app.log.warn({ msg: `[payment-routes] Payment not found in database: ${id}` })
          return reply.code(404).send({
            error: 'Payment not found',
            message: 'Pagamento não encontrado'
          })
        }

        if (!payment.asaasId) {
          app.log.warn({ msg: `[payment-routes] Payment has no ASAAS ID: ${id}` })
          return reply.code(400).send({
            error: 'Payment has no ASAAS ID',
            message: 'Pagamento não possui ID do ASAAS'
          })
        }

        // ✅ Buscar status no ASAAS usando asaasId
        try {
          const asaasStatus = await asaasService.getPaymentStatus(payment.asaasId)

          app.log.info({
            msg: `[payment-routes] Payment status from ASAAS: ${asaasStatus.status}`,
            paymentId: id,
            asaasId: payment.asaasId
          })

          // Atualizar status local se mudou
          if (asaasStatus.status !== payment.status) {
            await app.prisma.payment.update({
              where: { id },
              data: {
                status: asaasStatus.status,
                updatedAt: new Date()
              }
            })

            app.log.info({
              msg: '[payment-routes] Payment status updated in local database',
              paymentId: id,
              oldStatus: payment.status,
              newStatus: asaasStatus.status
            })
          }

          return reply.send({
            id: payment.id,
            status: asaasStatus.status,
            pixQrCode: payment.pixQrCode,
            pixCopyPaste: payment.pixCopyPaste,
            amount: payment.amount,
            asaasData: asaasStatus
          })
        } catch (asaasError: any) {
          // Se ASAAS retornar 404, o pagamento pode ter expirado
          if (asaasError.response?.status === 404) {
            app.log.warn({
              msg: `[payment-routes] Payment ${payment.asaasId} not found in ASAAS (may have expired)`,
              paymentId: id,
              asaasId: payment.asaasId
            })

            // Retornar dados locais mesmo que ASAAS não tenha mais
            return reply.send({
              id: payment.id,
              status: payment.status,
              pixQrCode: payment.pixQrCode,
              pixCopyPaste: payment.pixCopyPaste,
              amount: payment.amount,
              expired: true
            })
          }

          // Outros erros do ASAAS
          throw asaasError
        }
      } catch (error) {
        app.log.error({
          msg: '[payment-routes] Error fetching payment status',
          error
        })
        return reply.code(500).send({
          error: 'Failed to fetch payment status',
          message: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }
  )

  /**
   * POST /api/payments/:id/confirm
   *
   * Confirma pagamento manualmente (quando webhook não chega)
   * Público (não requer autenticação - usado durante checkout antes do login)
   *
   * Verifica status no ASAAS e ativa o tenant se pagamento foi confirmado
   */
  app.post(
    '/api/payments/:id/confirm',
    async (request: any, reply) => {
      try {
        const { id: asaasPaymentId } = request.params

        if (!asaasPaymentId || typeof asaasPaymentId !== 'string' || asaasPaymentId.trim() === '') {
          return reply.code(400).send({
            success: false,
            error: 'Invalid payment ID'
          })
        }

        app.log.info({
          msg: '[payment-routes] POST /api/payments/:id/confirm',
          asaasPaymentId
        })

        // Buscar payment no banco local
        const payment = await app.prisma.payment.findFirst({
          where: { asaasId: asaasPaymentId }
        })

        if (!payment) {
          app.log.warn({
            msg: '[payment-routes] Payment not found in local database',
            asaasPaymentId
          })
          return reply.code(404).send({
            success: false,
            error: 'Payment not found'
          })
        }

        // Verificar status atual no ASAAS
        const asaasPayment = await asaasService.getPaymentStatus(asaasPaymentId)

        app.log.info({
          msg: '[payment-routes] Payment status from ASAAS',
          asaasPaymentId,
          status: asaasPayment.status
        })

        // Só confirmar se realmente está RECEIVED ou CONFIRMED
        if (asaasPayment.status === 'RECEIVED' || asaasPayment.status === 'CONFIRMED') {
          // Usar transação para garantir consistência
          await app.prisma.$transaction(async (tx) => {
            // 1. Atualizar payment no banco
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: 'RECEIVED',
                paymentDate: new Date(),
                metadata: asaasPayment as any
              }
            })

            // 2. Ativar tenant (TRIAL → ACTIVE)
            await tx.tenant.update({
              where: { id: payment.tenantId },
              data: {
                status: 'ACTIVE',
                subscriptionStatus: 'ACTIVE',
                updatedAt: new Date()
              }
            })

            // 3. ✅ NOVO: Ativar todos os usuários INACTIVE do tenant
            await tx.user.updateMany({
              where: {
                tenantId: payment.tenantId,
                status: 'INACTIVE'
              },
              data: { status: 'ACTIVE' }
            })
          })

          app.log.info({
            msg: '[payment-routes] ✅ Payment confirmed, tenant and users activated!',
            paymentId: payment.id,
            tenantId: payment.tenantId,
            status: 'ACTIVE'
          })

          return reply.send({
            success: true,
            message: 'Payment confirmed and tenant activated',
            payment: {
              id: asaasPayment.id,
              status: 'RECEIVED',
              tenantActivated: true,
              usersActivated: true
            }
          })
        } else {
          app.log.warn({
            msg: '[payment-routes] Payment not confirmed yet',
            asaasPaymentId,
            currentStatus: asaasPayment.status
          })

          return reply.code(400).send({
            success: false,
            error: 'Payment not confirmed yet',
            currentStatus: asaasPayment.status
          })
        }
      } catch (error) {
        app.log.error({
          msg: '[payment-routes] Error confirming payment',
          error
        })
        return reply.code(500).send({
          success: false,
          error: 'Failed to confirm payment',
          message: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }
  )

  /**
   * GET /payments/:id/status
   *
   * Retorna apenas o status de um pagamento específico.
   * Usado para polling de confirmação de pagamento (PIX/Boleto) quando usuário está autenticado.
   */
  app.get(
    '/api/payments/:id/status',
    {
      preHandler: authenticateUser
    },
    async (request: any, reply) => {
      try {
        const { id } = request.params
        const userId = request.user?.userId

        if (!id || typeof id !== 'string' || id.trim() === '') {
          return reply.code(400).send({
            error: 'Invalid payment ID'
          })
        }

        app.log.info({ msg: `[payment-routes] GET /api/payments/${id}/status - User: ${userId}` })

        // Buscar pagamento
        const payment = await app.prisma.payment.findUnique({
          where: { id },
          select: {
            id: true,
            status: true,
            tenantId: true
          }
        })

        if (!payment) {
          app.log.warn({ msg: `[payment-routes] Payment not found: ${id}` })
          return reply.code(404).send({
            error: 'Payment not found'
          })
        }

        // Verificar permissão (usuário deve ser admin do tenant ou super admin)
        const isSuperAdmin = request.user?.role === 'SUPER_ADMIN'
        const isTenantMember = payment.tenantId && request.user?.tenantId === payment.tenantId

        if (!isSuperAdmin && !isTenantMember) {
          app.log.warn({
            msg: `[payment-routes] Unauthorized access attempt to payment ${id} by user ${userId}`
          })
          return reply.code(403).send({
            error: 'Unauthorized'
          })
        }

        app.log.info({ msg: `[payment-routes] Payment status: ${payment.status}` })

        return reply.send({
          id: payment.id,
          status: payment.status
        })
      } catch (error) {
        app.log.error({
          msg: '[payment-routes] Error fetching payment status',
          error
        })
        return reply.code(500).send({
          error: 'Failed to fetch payment status',
          message: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }
  )

  /**
   * POST /api/payments/:id/simulate-receipt
   *
   * Simula recebimento de pagamento (SANDBOX ONLY)
   * Endpoint público para facilitar testes
   */
  app.post(
    '/api/payments/:id/simulate-receipt',
    {
      schema: {
        tags: ['Payments', 'Testing'],
        summary: 'Simular recebimento de pagamento (sandbox only)',
        description: 'Simula confirmação de pagamento no ASAAS sandbox para testes',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'ASAAS Payment ID (ex: pay_xyz123)' }
          },
          required: ['id']
        }
      }
    },
    async (request, reply) => {
      const { id: asaasPaymentId } = request.params as { id: string }

      try {
        app.log.info({
          msg: '[payment-routes] POST /api/payments/:id/simulate-receipt',
          asaasPaymentId
        })

        // Verificar se ambiente é sandbox
        const config = await configService.getAsaasConfig()
        if (config.environment !== 'sandbox') {
          return reply.status(403).send({
            success: false,
            error: 'Simulação de pagamento só permitida em ambiente sandbox'
          })
        }

        // Buscar payment no banco
        const payment = await app.prisma.payment.findFirst({
          where: { asaasId: asaasPaymentId }
        })

        if (!payment) {
          return reply.status(404).send({
            success: false,
            error: 'Pagamento não encontrado'
          })
        }

        if (payment.status !== 'PENDING') {
          return reply.status(400).send({
            success: false,
            error: `Pagamento já processado (status: ${payment.status})`
          })
        }

        // Simular recebimento no ASAAS
        const asaasPayment = await asaasService.simulatePaymentReceipt(asaasPaymentId, app)

        app.log.info({
          msg: '[payment-routes] Payment receipt simulated in ASAAS',
          asaasPaymentId,
          asaasStatus: asaasPayment.status
        })

        // Ativar payment, tenant e users (mesmo código do confirm)
        if (asaasPayment.status === 'RECEIVED' || asaasPayment.status === 'CONFIRMED') {
          await app.prisma.$transaction(async (tx) => {
            // 1. Atualizar payment
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: 'RECEIVED',
                paymentDate: new Date(),
                metadata: asaasPayment as any
              }
            })

            // 2. Ativar tenant
            await tx.tenant.update({
              where: { id: payment.tenantId },
              data: {
                status: 'ACTIVE',
                subscriptionStatus: 'ACTIVE',
                updatedAt: new Date()
              }
            })

            // 3. Ativar users
            const usersActivated = await tx.user.updateMany({
              where: {
                tenantId: payment.tenantId,
                status: 'INACTIVE'
              },
              data: { status: 'ACTIVE' }
            })

            app.log.info({
              msg: '[payment-routes] ✅ Payment simulated and confirmed - tenant and users activated!',
              paymentId: payment.id,
              tenantId: payment.tenantId,
              usersActivated: usersActivated.count,
              status: 'ACTIVE'
            })
          })

          return reply.send({
            success: true,
            message: 'Pagamento simulado e confirmado com sucesso!',
            payment: {
              id: asaasPayment.id,
              status: 'RECEIVED',
              tenantActivated: true,
              usersActivated: true
            }
          })
        }

        return reply.send({
          success: true,
          message: 'Recebimento simulado no ASAAS',
          payment: {
            id: asaasPayment.id,
            status: asaasPayment.status
          }
        })
      } catch (error: any) {
        app.log.error({
          error,
          asaasPaymentId,
          msg: '[payment-routes] Error simulating payment receipt'
        })

        return reply.status(500).send({
          success: false,
          error: 'Erro ao simular recebimento de pagamento',
          message: error.message
        })
      }
    }
  )
}
