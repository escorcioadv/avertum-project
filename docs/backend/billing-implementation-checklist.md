# Implementation Checklist - Billing Module

**Versão:** 1.0.0
**Data:** 2025-11-14
**Target Agent:** `avertum-api-builder`
**Estimated Effort:** 3-5 dias de desenvolvimento

---

## Visão Geral

Este checklist guia a implementação completa do módulo de billing do Avertum SaaS. Siga a ordem das tarefas para garantir dependências corretas.

**Pré-requisitos:**
- ✅ AsaasService já implementado
- ✅ Payment model existe no banco
- ✅ Auth plugin funcional
- ✅ Documentação completa lida:
  - `/docs/backend/billing-module-architecture.md`
  - `/docs/backend/billing-api-spec.md`
  - `/docs/backend/errors-and-retries.md`
  - `/docs/security/billing-threat-model.md`
  - `/docs/database/billing-schema-changes.md`

---

## FASE 1: Database Schema (1 dia)

### Task 1.1: Atualizar `schema.prisma`

**Arquivo:** `/var/www/avertum/backend/prisma/schema.prisma`

**Ações:**
- [ ] Adicionar model `BillingAuditLog`
- [ ] Adicionar enum `BillingAction`
- [ ] Adicionar campos em `Payment`:
  - `proRataAmount`
  - `upgradeFromPlan`
  - `upgradeToPlan`
  - `daysRemaining`
- [ ] Adicionar reverse relations em `Tenant` e `User`:
  - `billingAuditLogs BillingAuditLog[]`
- [ ] Adicionar indexes:
  - `@@index([upgradeToPlan])` em Payment
  - `@@index([tenantId, upgradeToPlan])` em Payment

**Validação:**
```bash
# Verificar que schema está correto
npx prisma format
npx prisma validate
```

---

### Task 1.2: Criar e Aplicar Migration

**Comandos:**
```bash
cd /var/www/avertum/backend

# 1. Criar migration
npx prisma migrate dev --name add_billing_audit_log_and_upgrade_fields

# 2. Gerar Prisma Client
npx prisma generate

# 3. Verificar status
npx prisma migrate status

# 4. Testar em Prisma Studio
npx prisma studio
```

**Validação:**
- [ ] Migration criada em `/prisma/migrations/`
- [ ] Tabela `billing_audit_logs` existe no banco
- [ ] Campos novos em `payments` existem
- [ ] Enum `BillingAction` existe

---

## FASE 2: Shared Errors (0.5 dia)

### Task 2.1: Criar Classes de Erro Customizadas

**Arquivo:** `/var/www/avertum/backend/src/shared/errors/billing-errors.ts` (NOVO)

**Código:**
```typescript
export class BillingError extends Error {
  statusCode: number
  code: string
  details?: unknown

  constructor(message: string, statusCode: number, code: string, details?: unknown) {
    super(message)
    this.name = 'BillingError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export class PaymentRequiredError extends BillingError {
  redirectTo?: string

  constructor(message: string, redirectTo?: string) {
    super(message, 402, 'PAYMENT_REQUIRED')
    this.name = 'PaymentRequiredError'
    this.redirectTo = redirectTo
  }
}

export class UpgradeNotAllowedError extends BillingError {
  reason: string

  constructor(message: string, reason: string) {
    super(message, 400, 'UPGRADE_NOT_ALLOWED')
    this.name = 'UpgradeNotAllowedError'
    this.reason = reason
  }
}

export class InvoiceAlreadyPaidError extends BillingError {
  paymentDate?: Date

  constructor(message: string, paymentDate?: Date) {
    super(message, 400, 'INVOICE_ALREADY_PAID')
    this.name = 'InvoiceAlreadyPaidError'
    this.paymentDate = paymentDate
  }
}
```

**Validação:**
- [ ] Arquivo criado e compila sem erros
- [ ] Exportar em `/shared/errors/index.ts`

---

## FASE 3: Billing Types (0.5 dia)

### Task 3.1: Criar Interfaces TypeScript

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/billing-types.ts` (NOVO)

**Código:**
```typescript
import { BillingCycle, PaymentMethod, PaymentStatus, SubscriptionStatus } from '@prisma/client'

export interface CurrentPlanResponse {
  plan: {
    id: string
    name: string
    displayName: string
    description?: string
    price: number
    billingCycle: BillingCycle
    currency: string
    features: Record<string, any>
  }
  subscription: {
    status: SubscriptionStatus
    nextBillingDate: Date
    asaasSubscriptionId: string | null
    currentPeriodStart: Date
    currentPeriodEnd: Date
  }
  usage: {
    users: UsageMetric
    complaints: UsageMetric
    documents: UsageMetric
    npsSurveys: UsageMetric
    storageGB: UsageMetric
    whatsappSends: UsageMetricWithReset
    activeCourses: UsageMetric
  }
}

export interface UsageMetric {
  current: number
  max: number
  percentage: number
  canAddMore: boolean
}

export interface UsageMetricWithReset extends UsageMetric {
  resetDate: Date
}

export interface UpgradeRequest {
  newPlanId: string
  paymentMethod: PaymentMethod
  creditCard?: CreditCardInput
}

export interface CreditCardInput {
  holderName: string
  number: string
  expiryMonth: string
  expiryYear: string
  ccv: string
}

export interface UpgradeResponse {
  success: boolean
  payment: {
    id: string
    amount: number
    status: PaymentStatus
    pixQrCode?: string
    pixCopyPaste?: string
    bankSlipUrl?: string
  }
  proRataDetails: {
    currentPlan: string
    currentPlanPrice: number
    newPlan: string
    newPlanPrice: number
    daysRemaining: number
    totalDays: number
    prorataAmount: number
    calculation: string
    nextBillingDate: Date
  }
  message: string
}

export interface PayInvoiceRequest {
  paymentMethod: PaymentMethod
  creditCard?: CreditCardInput
}

export interface PendingInvoice {
  id: string
  amount: number
  status: PaymentStatus
  dueDate: Date
  description: string
  daysOverdue: number
  canPay: boolean
}
```

**Validação:**
- [ ] Arquivo compila sem erros TypeScript
- [ ] Interfaces correspondem aos schemas da documentação

---

## FASE 4: Billing Validation (0.5 dia)

### Task 4.1: Criar Schemas Zod

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/billing-validation.ts` (NOVO)

**Código:**
```typescript
import { z } from 'zod'

export const UpgradeSchema = z.object({
  newPlanId: z.string().cuid(),
  paymentMethod: z.enum(['PIX', 'BOLETO', 'CREDIT_CARD']),
  creditCard: z.object({
    holderName: z.string().min(3).max(100),
    number: z.string().regex(/^\d{13,19}$/),
    expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
    expiryYear: z.string().regex(/^\d{4}$/),
    ccv: z.string().regex(/^\d{3,4}$/)
  }).optional()
}).refine(
  data => data.paymentMethod !== 'CREDIT_CARD' || data.creditCard,
  {
    message: 'creditCard é obrigatório quando paymentMethod = CREDIT_CARD',
    path: ['creditCard']
  }
)

export const PayInvoiceSchema = z.object({
  paymentMethod: z.enum(['PIX', 'BOLETO', 'CREDIT_CARD']),
  creditCard: z.object({
    holderName: z.string().min(3).max(100),
    number: z.string().regex(/^\d{13,19}$/),
    expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
    expiryYear: z.string().regex(/^\d{4}$/),
    ccv: z.string().regex(/^\d{3,4}$/)
  }).optional()
}).refine(
  data => data.paymentMethod !== 'CREDIT_CARD' || data.creditCard,
  {
    message: 'creditCard é obrigatório quando paymentMethod = CREDIT_CARD',
    path: ['creditCard']
  }
)

export const PaymentsQuerySchema = z.object({
  status: z.enum(['PENDING', 'RECEIVED', 'OVERDUE', 'CANCELLED']).optional(),
  limit: z.coerce.number().min(1).max(100).default(50),
  offset: z.coerce.number().min(0).default(0)
})
```

**Validação:**
- [ ] Schemas compilam sem erros
- [ ] Testes unitários passam (criar testes básicos)

---

## FASE 5: Billing Service (2 dias)

### Task 5.1: Criar `billing-service.ts`

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/billing-service.ts` (NOVO)

**Métodos a implementar:**

#### 5.1.1 `getCurrentPlan(tenantId: string)`
```typescript
async getCurrentPlan(tenantId: string): Promise<CurrentPlanResponse> {
  // 1. Buscar tenant + plan + subscription
  const tenant = await this.prisma.tenant.findFirst({
    where: { id: tenantId },
    include: {
      planRef: true
    }
  })

  if (!tenant || !tenant.planRef) {
    throw new NotFoundError('Plano não encontrado')
  }

  // 2. Buscar subscription no ASAAS
  let subscription: AsaasSubscription | null = null
  if (tenant.subscriptionId) {
    subscription = await this.asaasService.getSubscription(tenant.subscriptionId)
  }

  // 3. Calcular usage atual
  const usage = await this.calculateUsage(tenantId, tenant.planRef.features)

  // 4. Criar audit log
  await this.createAuditLog(tenantId, userId, 'VIEW_CURRENT_PLAN', {})

  return {
    plan: { /* mapear planRef */ },
    subscription: { /* mapear subscription */ },
    usage
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Validação de tenantId
- [ ] Usage calculado corretamente
- [ ] Audit log criado
- [ ] Testes unitários passam

---

#### 5.1.2 `calculateUsage(tenantId: string, features: any)`
```typescript
private async calculateUsage(
  tenantId: string,
  features: any
): Promise<CurrentPlanResponse['usage']> {
  const [
    userCount,
    complaintCount,
    documentCount,
    npsSurveyCount,
    activeCourseCount
  ] = await Promise.all([
    this.prisma.user.count({ where: { tenantId, status: 'ACTIVE' } }),
    this.prisma.complaint.count({ where: { tenantId } }),
    this.prisma.document.count({ where: { tenantId } }),
    this.prisma.npsSurvey.count({ where: { tenantId, isActive: true } }),
    this.prisma.course.count({ where: { tenantId, isActive: true } })
  ])

  // Calcular storage (implementar se necessário)
  const storageGB = 0 // TODO: Implementar cálculo real

  return {
    users: {
      current: userCount,
      max: features.maxUsers,
      percentage: (userCount / features.maxUsers) * 100,
      canAddMore: userCount < features.maxUsers
    },
    // ... outros campos
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Queries otimizadas (paralelas)
- [ ] Percentual calculado corretamente

---

#### 5.1.3 `upgradePlan(tenantId: string, userId: string, data: UpgradeRequest)`
```typescript
async upgradePlan(
  tenantId: string,
  userId: string,
  data: UpgradeRequest
): Promise<UpgradeResponse> {
  // 1. Buscar plano atual e novo
  const tenant = await this.prisma.tenant.findFirst({
    where: { id: tenantId },
    include: { planRef: true }
  })

  const newPlan = await this.prisma.plan.findUnique({
    where: { id: data.newPlanId }
  })

  // 2. Validar upgrade (newPlan > currentPlan)
  if (Number(newPlan.price) <= Number(tenant.planRef.price)) {
    throw new UpgradeNotAllowedError(
      'O novo plano deve ser mais caro que o plano atual',
      'downgrade_not_supported'
    )
  }

  // 3. Calcular pro-rata
  const proRataDetails = await this.calculateProRata(
    tenant.planRef,
    newPlan,
    tenant.subscriptionId
  )

  // 4. Criar payment em transação
  const payment = await this.prisma.$transaction(async (tx) => {
    // Verificar se já existe upgrade PENDING
    const pendingUpgrade = await tx.payment.findFirst({
      where: {
        tenantId,
        upgradeToPlan: { not: null },
        status: 'PENDING'
      }
    })

    if (pendingUpgrade) {
      throw new UpgradeNotAllowedError(
        'Já existe um upgrade em andamento',
        'upgrade_in_progress'
      )
    }

    // Criar payment
    const payment = await tx.payment.create({
      data: {
        tenantId,
        amount: Number(newPlan.price),
        proRataAmount: proRataDetails.prorataAmount,
        status: 'PENDING',
        paymentMethod: data.paymentMethod,
        upgradeFromPlan: tenant.planRef.id,
        upgradeToPlan: newPlan.id,
        daysRemaining: proRataDetails.daysRemaining,
        description: `Upgrade ${tenant.planRef.displayName} → ${newPlan.displayName}`,
        // ... outros campos
      }
    })

    // Criar cobrança no ASAAS
    const asaasPayment = await this.asaasService.createPayment({
      tenantId,
      value: proRataDetails.prorataAmount,
      description: `Upgrade Pro-Rata: ${tenant.planRef.displayName} → ${newPlan.displayName}`,
      billingType: data.paymentMethod,
      creditCard: data.creditCard
    })

    // Atualizar payment com asaasId
    await tx.payment.update({
      where: { id: payment.id },
      data: { asaasId: asaasPayment.id }
    })

    // Criar audit log
    await tx.billingAuditLog.create({
      data: {
        tenantId,
        userId,
        action: 'UPGRADE_PLAN',
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        details: {
          oldPlanId: tenant.planRef.id,
          newPlanId: newPlan.id,
          proRataAmount: proRataDetails.prorataAmount,
          paymentId: payment.id
        }
      }
    })

    return { payment, asaasPayment }
  })

  return {
    success: true,
    payment: {
      id: payment.payment.id,
      amount: proRataDetails.prorataAmount,
      status: 'PENDING',
      pixQrCode: payment.asaasPayment.pixQrCode,
      pixCopyPaste: payment.asaasPayment.pixCopyPaste,
      bankSlipUrl: payment.asaasPayment.bankSlipUrl
    },
    proRataDetails,
    message: 'Upgrade iniciado. Aguardando confirmação do pagamento.'
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Validação de upgrade (preço maior)
- [ ] Pro-rata calculado corretamente
- [ ] Transação Prisma usada
- [ ] Idempotência garantida
- [ ] Audit log criado
- [ ] Retry logic implementado (AsaasService)

---

#### 5.1.4 `calculateProRata(currentPlan, newPlan, subscriptionId)`
```typescript
private async calculateProRata(
  currentPlan: Plan,
  newPlan: Plan,
  subscriptionId: string
): Promise<ProRataDetails> {
  // 1. Buscar próxima data de renovação no ASAAS
  const subscription = await this.asaasService.getSubscription(subscriptionId)
  const nextBillingDate = new Date(subscription.nextDueDate)
  const now = new Date()

  // 2. Calcular dias restantes
  const daysRemaining = differenceInDays(nextBillingDate, now)

  // 3. Calcular dias totais do ciclo
  const totalDays = this.getCycleDays(currentPlan.billingCycle)

  // 4. Calcular pro-rata
  const priceDifference = Number(newPlan.price) - Number(currentPlan.price)
  const prorataAmount = priceDifference * (daysRemaining / totalDays)

  return {
    currentPlan: currentPlan.displayName,
    currentPlanPrice: Number(currentPlan.price),
    newPlan: newPlan.displayName,
    newPlanPrice: Number(newPlan.price),
    daysRemaining,
    totalDays,
    prorataAmount: Math.round(prorataAmount * 100) / 100, // 2 decimais
    calculation: `(R$ ${newPlan.price} - R$ ${currentPlan.price}) × (${daysRemaining} / ${totalDays}) = R$ ${prorataAmount.toFixed(2)}`,
    nextBillingDate
  }
}

private getCycleDays(cycle: BillingCycle): number {
  switch (cycle) {
    case 'MONTHLY': return 30
    case 'QUARTERLY': return 90
    case 'SEMIANNUALLY': return 180
    case 'YEARLY': return 365
    default: return 30
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Cálculo de dias correto
- [ ] Pro-rata arredondado corretamente (2 decimais)
- [ ] Testes unitários cobrem edge cases (1 dia restante, 29 dias, etc)

---

#### 5.1.5 `listPayments(tenantId: string, filters: PaymentsQuery)`
```typescript
async listPayments(
  tenantId: string,
  filters: PaymentsQuerySchema
): Promise<{ payments: Payment[], pagination: { total: number, limit: number, offset: number, hasMore: boolean } }> {
  const where = {
    tenantId,
    ...(filters.status && { status: filters.status })
  }

  const [payments, total] = await Promise.all([
    this.prisma.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: filters.limit,
      skip: filters.offset
    }),
    this.prisma.payment.count({ where })
  ])

  return {
    payments,
    pagination: {
      total,
      limit: filters.limit,
      offset: filters.offset,
      hasMore: (filters.offset + filters.limit) < total
    }
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Paginação funcional
- [ ] Filtros aplicados corretamente

---

#### 5.1.6 `getPendingInvoices(tenantId: string)`
```typescript
async getPendingInvoices(tenantId: string): Promise<{ invoices: PendingInvoice[], summary: { totalPending: number, totalOverdue: number, oldestDueDate: Date | null } }> {
  const payments = await this.prisma.payment.findMany({
    where: {
      tenantId,
      status: { in: ['PENDING', 'OVERDUE'] }
    },
    orderBy: { dueDate: 'asc' }
  })

  const invoices = payments.map(p => ({
    id: p.id,
    amount: Number(p.amount),
    status: p.status,
    dueDate: p.dueDate,
    description: p.description,
    daysOverdue: p.status === 'OVERDUE' ? differenceInDays(new Date(), p.dueDate) : 0,
    canPay: true // TODO: Implementar lógica de "já em processo de pagamento"
  }))

  const totalOverdue = invoices
    .filter(i => i.status === 'OVERDUE')
    .reduce((sum, i) => sum + i.amount, 0)

  return {
    invoices,
    summary: {
      totalPending: invoices.length,
      totalOverdue,
      oldestDueDate: invoices[0]?.dueDate || null
    }
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Summary calculado corretamente

---

#### 5.1.7 `payInvoice(invoiceId: string, tenantId: string, data: PayInvoiceRequest)`
```typescript
async payInvoice(
  invoiceId: string,
  tenantId: string,
  userId: string,
  data: PayInvoiceRequest
): Promise<{ success: boolean, payment: any, message: string }> {
  // 1. Buscar payment
  const payment = await this.prisma.payment.findFirst({
    where: { id: invoiceId, tenantId }
  })

  if (!payment) {
    throw new NotFoundError('Fatura não encontrada')
  }

  // 2. Validar status
  if (payment.status === 'RECEIVED' || payment.status === 'CONFIRMED') {
    throw new InvoiceAlreadyPaidError(
      'Esta fatura já foi paga',
      payment.paymentDate
    )
  }

  // 3. Se já tem asaasId válido, buscar QR Code/Boleto
  if (payment.asaasId) {
    const asaasPayment = await this.asaasService.getPaymentStatus(payment.asaasId)

    if (asaasPayment.status !== 'CANCELLED') {
      return {
        success: true,
        payment: {
          id: payment.id,
          pixQrCode: asaasPayment.pixQrCode,
          pixCopyPaste: asaasPayment.pixCopyPaste,
          bankSlipUrl: asaasPayment.bankSlipUrl
        },
        message: 'Dados de pagamento recuperados'
      }
    }
  }

  // 4. Se não tem asaasId ou expirou, criar novo
  const asaasPayment = await this.asaasService.createPayment({
    tenantId,
    value: Number(payment.amount),
    description: payment.description,
    billingType: data.paymentMethod,
    dueDate: payment.dueDate,
    creditCard: data.creditCard
  })

  // 5. Atualizar payment
  await this.prisma.payment.update({
    where: { id: payment.id },
    data: {
      asaasId: asaasPayment.id,
      paymentMethod: data.paymentMethod
    }
  })

  // 6. Criar audit log
  await this.prisma.billingAuditLog.create({
    data: {
      tenantId,
      userId,
      action: 'PAY_INVOICE',
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      details: {
        invoiceId,
        amount: Number(payment.amount),
        paymentMethod: data.paymentMethod
      }
    }
  })

  return {
    success: true,
    payment: {
      id: payment.id,
      pixQrCode: asaasPayment.pixQrCode,
      pixCopyPaste: asaasPayment.pixCopyPaste,
      bankSlipUrl: asaasPayment.bankSlipUrl
    },
    message: 'Pagamento criado com sucesso'
  }
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Validação de status
- [ ] Reuso de asaasId se válido
- [ ] Audit log criado

---

#### 5.1.8 `createAuditLog(tenantId: string, userId: string | null, action: BillingAction, details: any)`
```typescript
private async createAuditLog(
  tenantId: string,
  userId: string | null,
  action: BillingAction,
  details: any,
  request?: FastifyRequest
): Promise<void> {
  await this.prisma.billingAuditLog.create({
    data: {
      tenantId,
      userId,
      action,
      details,
      ip: request?.ip,
      userAgent: request?.headers['user-agent']
    }
  })
}
```

**Checklist:**
- [ ] Método implementado
- [ ] Usado em TODOS métodos públicos

---

## FASE 6: Billing Routes (1 dia)

### Task 6.1: Criar `billing-routes.ts`

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/billing-routes.ts` (NOVO)

**Endpoints a implementar:**

#### 6.1.1 `GET /api/billing/current-plan`
```typescript
app.get('/api/billing/current-plan', {
  preHandler: [app.authenticate, app.tenantContext],
  config: {
    rateLimit: {
      max: 60,
      timeWindow: '1 minute'
    }
  }
}, async (request, reply) => {
  const { tenantId } = request.tenant
  const { userId } = request.user

  // Validar role
  if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenError('Apenas administradores podem acessar billing')
  }

  const result = await billingService.getCurrentPlan(tenantId, userId)
  return reply.send(result)
})
```

**Checklist:**
- [ ] Endpoint implementado
- [ ] Validação de role
- [ ] Rate limiting configurado
- [ ] Error handling

---

#### 6.1.2 `GET /api/billing/payments`
```typescript
app.get('/api/billing/payments', {
  preHandler: [app.authenticate, app.tenantContext],
  schema: {
    querystring: PaymentsQuerySchema
  },
  config: {
    rateLimit: { max: 60, timeWindow: '1 minute' }
  }
}, async (request, reply) => {
  const { tenantId } = request.tenant
  const filters = request.query

  const result = await billingService.listPayments(tenantId, filters)
  return reply.send(result)
})
```

**Checklist:**
- [ ] Endpoint implementado
- [ ] Query params validados com Zod
- [ ] Paginação funcional

---

#### 6.1.3 `GET /api/billing/pending-invoices`
```typescript
app.get('/api/billing/pending-invoices', {
  preHandler: [app.authenticate, app.tenantContext],
  config: {
    rateLimit: { max: 60, timeWindow: '1 minute' }
  }
}, async (request, reply) => {
  const { tenantId } = request.tenant

  const result = await billingService.getPendingInvoices(tenantId)
  return reply.send(result)
})
```

**Checklist:**
- [ ] Endpoint implementado

---

#### 6.1.4 `POST /api/billing/upgrade`
```typescript
app.post('/api/billing/upgrade', {
  preHandler: [app.authenticate, app.tenantContext],
  schema: {
    body: UpgradeSchema
  },
  config: {
    rateLimit: { max: 10, timeWindow: '1 minute' }
  }
}, async (request, reply) => {
  const { tenantId } = request.tenant
  const { userId } = request.user
  const data = request.body

  // Validar role
  if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenError('Apenas administradores podem fazer upgrade')
  }

  const result = await billingService.upgradePlan(tenantId, userId, data)
  return reply.send(result)
})
```

**Checklist:**
- [ ] Endpoint implementado
- [ ] Validação de role
- [ ] Rate limiting 10 req/min
- [ ] Error handling com retry

---

#### 6.1.5 `POST /api/billing/pay-invoice/:invoiceId`
```typescript
app.post('/api/billing/pay-invoice/:invoiceId', {
  preHandler: [app.authenticate, app.tenantContext],
  schema: {
    body: PayInvoiceSchema
  },
  config: {
    rateLimit: { max: 10, timeWindow: '1 minute' }
  }
}, async (request, reply) => {
  const { invoiceId } = request.params
  const { tenantId } = request.tenant
  const { userId } = request.user
  const data = request.body

  // Validar role
  if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenError('Apenas administradores podem pagar faturas')
  }

  const result = await billingService.payInvoice(invoiceId, tenantId, userId, data)
  return reply.send(result)
})
```

**Checklist:**
- [ ] Endpoint implementado
- [ ] Validação de role
- [ ] Rate limiting 10 req/min

---

### Task 6.2: Registrar Rotas no `app.ts`

**Arquivo:** `/var/www/avertum/backend/src/app.ts`

**Adicionar:**
```typescript
import { billingRoutes } from './modules/billing/billing-routes'

// ... depois de outras rotas
await app.register(billingRoutes)
```

**Checklist:**
- [ ] Rotas registradas
- [ ] Servidor reinicia sem erros

---

## FASE 7: Modificar Auth Plugin (0.5 dia)

### Task 7.1: Adicionar Bloqueio por Inadimplência

**Arquivo:** `/var/www/avertum/backend/src/plugins/auth-plugin.ts`

**Modificar método `authenticate`:**
```typescript
// Linha ~110 - Após validar tenant.status
if (user.role !== 'SUPER_ADMIN') {
  if (user.tenant?.status !== 'ACTIVE') {
    throw createAuthError(AuthErrorCode.TENANT_INACTIVE, 'Organization is inactive', 403)
  }

  // ✅ NOVO: Check subscription status (payment required)
  const fullTenant = await prisma.tenant.findUnique({
    where: { id: user.tenantId! },
    select: { subscriptionStatus: true }
  })

  if (fullTenant?.subscriptionStatus === 'OVERDUE') {
    // ✅ Criar erro 402 Payment Required
    const error = new Error('Pagamento pendente. Regularize sua assinatura.') as any
    error.code = 'PAYMENT_REQUIRED'
    error.statusCode = 402
    error.redirectTo = '/clinic/billing'
    throw error
  }
}
```

**Checklist:**
- [ ] Modificação implementada
- [ ] SUPER_ADMIN bypass funcional
- [ ] Error response 402 retornado corretamente
- [ ] Frontend recebe `redirectTo`

---

## FASE 8: Testes (1 dia)

### Task 8.1: Testes Unitários

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/__tests__/billing-service.test.ts` (NOVO)

**Casos de teste:**
- [ ] `getCurrentPlan` retorna dados corretos
- [ ] `calculateProRata` calcula corretamente (MONTHLY, YEARLY)
- [ ] `upgradePlan` valida downgrade (erro esperado)
- [ ] `upgradePlan` detecta upgrade em andamento (idempotência)
- [ ] `payInvoice` retorna erro se já paga
- [ ] `getPendingInvoices` filtra corretamente

**Comandos:**
```bash
npm test -- billing-service.test.ts
```

---

### Task 8.2: Testes de Integração

**Arquivo:** `/var/www/avertum/backend/src/modules/billing/__tests__/billing-routes.test.ts` (NOVO)

**Casos de teste:**
- [ ] GET /current-plan (200 OK)
- [ ] POST /upgrade (400 Bad Request - downgrade)
- [ ] POST /upgrade (403 Forbidden - role EQUIPE)
- [ ] POST /upgrade (429 Too Many Requests - rate limit)
- [ ] POST /pay-invoice (404 Not Found - invoice inválida)
- [ ] POST /pay-invoice (400 Bad Request - já paga)

**Comandos:**
```bash
npm test -- billing-routes.test.ts
```

---

## FASE 9: Deploy (0.5 dia)

### Task 9.1: Build e Validação

**Comandos:**
```bash
cd /var/www/avertum/backend

# 1. Type-check
npm run type-check

# 2. Lint
npm run lint:fix

# 3. Build
npm run build

# 4. Testes
npm test
```

**Checklist:**
- [ ] Todos comandos passam sem erros
- [ ] Coverage > 80% (desejável)

---

### Task 9.2: Deploy em Produção

**Comandos:**
```bash
# 1. Aplicar migration (se ainda não aplicou)
npx prisma migrate deploy

# 2. Restart backend
pm2 restart avertum-backend

# 3. Verificar logs
pm2 logs avertum-backend --lines 50

# 4. Smoke test
curl -H "Authorization: Bearer <token>" \
  https://www.avertum.com.br/api/billing/current-plan
```

**Checklist:**
- [ ] Backend reiniciou sem erros
- [ ] Endpoints respondem corretamente
- [ ] Nenhum erro crítico nos logs

---

### Task 9.3: Commit e Documentação

**Comandos:**
```bash
git add -A
git commit -m "feat(billing): implementar módulo completo de billing

- Adicionar BillingAuditLog model e campos em Payment
- Implementar billing-service.ts com pro-rata calculation
- Implementar billing-routes.ts com 5 endpoints
- Adicionar bloqueio 402 por inadimplência no auth-plugin
- Adicionar error classes customizadas
- Adicionar testes unitários e integração
- Documentar API em /docs/backend/

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

**Checklist:**
- [ ] Commit feito
- [ ] Message segue Conventional Commits
- [ ] Documentação atualizada

---

## FASE 10: Validação Final (0.5 dia)

### Task 10.1: Testes Manuais (Postman/Insomnia)

**Casos de teste:**
1. [ ] Login com tenant ACTIVE → sucesso
2. [ ] Login com tenant OVERDUE → 402 Payment Required
3. [ ] GET /current-plan → retorna plano + usage
4. [ ] POST /upgrade (PIX) → retorna QR Code
5. [ ] POST /upgrade (Boleto) → retorna bankSlipUrl
6. [ ] POST /upgrade (Cartão sandbox) → confirma imediatamente
7. [ ] GET /pending-invoices → lista faturas OVERDUE
8. [ ] POST /pay-invoice (fatura PENDING) → gera novo QR Code
9. [ ] POST /pay-invoice (fatura RECEIVED) → erro 400
10. [ ] Webhook PAYMENT_RECEIVED → ativa tenant + atualiza planId

---

### Task 10.2: Security Review

**Checklist:**
- [ ] Multi-tenant isolation validado (tenantId em todas queries)
- [ ] Rate limiting testado (exceder limite retorna 429)
- [ ] Webhook signature validada (descomentada!)
- [ ] Audit logs criados em TODAS operações
- [ ] Dados de cartão NUNCA salvos no banco
- [ ] Logs sanitizados (sem PAN, CVV)

---

## RESUMO DE ARQUIVOS CRIADOS/MODIFICADOS

### Novos Arquivos (9)
- [ ] `/prisma/migrations/XXXXXX_add_billing_audit_log_and_upgrade_fields/migration.sql`
- [ ] `/src/shared/errors/billing-errors.ts`
- [ ] `/src/modules/billing/billing-types.ts`
- [ ] `/src/modules/billing/billing-validation.ts`
- [ ] `/src/modules/billing/billing-service.ts`
- [ ] `/src/modules/billing/billing-routes.ts`
- [ ] `/src/modules/billing/__tests__/billing-service.test.ts`
- [ ] `/src/modules/billing/__tests__/billing-routes.test.ts`
- [ ] `/docs/backend/billing-implementation-checklist.md` (este arquivo)

### Arquivos Modificados (3)
- [ ] `/prisma/schema.prisma` (BillingAuditLog model + campos em Payment)
- [ ] `/src/plugins/auth-plugin.ts` (bloqueio 402 por OVERDUE)
- [ ] `/src/app.ts` (registrar billing routes)

---

## Estimativa de Tempo Total

| Fase | Tempo Estimado |
|------|----------------|
| 1. Database Schema | 1 dia |
| 2. Shared Errors | 0.5 dia |
| 3. Billing Types | 0.5 dia |
| 4. Billing Validation | 0.5 dia |
| 5. Billing Service | 2 dias |
| 6. Billing Routes | 1 dia |
| 7. Auth Plugin Mod | 0.5 dia |
| 8. Testes | 1 dia |
| 9. Deploy | 0.5 dia |
| 10. Validação Final | 0.5 dia |
| **TOTAL** | **~8 dias úteis** |

**Com buffer:** 10 dias (considerando revisões e bugs)

---

## Contatos de Suporte

**Dúvidas sobre arquitetura:**
- Revisar `/docs/backend/billing-module-architecture.md`

**Dúvidas sobre API:**
- Revisar `/docs/backend/billing-api-spec.md`

**Dúvidas sobre segurança:**
- Revisar `/docs/security/billing-threat-model.md`

**Dúvidas sobre database:**
- Revisar `/docs/database/billing-schema-changes.md`

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Backend Architect
**Target:** avertum-api-builder agent
