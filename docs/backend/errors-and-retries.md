# Error Handling & Retry Logic - Billing Module

**Versão:** 1.0.0
**Data:** 2025-11-14
**Owner:** Backend Architect

---

## 1. Convenções de Erros

### 1.1 Hierarquia de Erros Customizados

```typescript
// Base class para erros do módulo billing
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

// Erros específicos do billing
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

export class AsaasIntegrationError extends BillingError {
  asaasCode?: string
  asaasMessage?: string

  constructor(message: string, statusCode: number, asaasCode?: string, asaasMessage?: string) {
    super(message, statusCode, 'ASAAS_INTEGRATION_ERROR', { asaasCode, asaasMessage })
    this.name = 'AsaasIntegrationError'
    this.asaasCode = asaasCode
    this.asaasMessage = asaasMessage
  }
}
```

---

## 2. Códigos de Erro e Status HTTP

### 2.1 Mapeamento Completo

| Código de Erro | Status HTTP | Descrição | Retry? | Ação Sugerida |
|----------------|-------------|-----------|--------|---------------|
| `PAYMENT_REQUIRED` | 402 | Tenant com assinatura vencida | Não | Redirecionar para /clinic/billing |
| `UPGRADE_NOT_ALLOWED` | 400 | Upgrade inválido (downgrade, plano igual) | Não | Exibir mensagem de erro + sugestões |
| `INVOICE_ALREADY_PAID` | 400 | Fatura já foi paga | Não | Recarregar página + exibir confirmação |
| `INVOICE_NOT_FOUND` | 404 | Fatura não existe | Não | Exibir erro + voltar para lista |
| `FORBIDDEN_INVOICE_ACCESS` | 403 | Acesso negado (outro tenant) | Não | Log de segurança + erro genérico |
| `MISSING_ADDRESS_FOR_CARD` | 400 | Endereço incompleto para cartão | Não | Exibir campos faltantes + formulário |
| `ASAAS_TIMEOUT` | 503 | Timeout ao comunicar com ASAAS | **Sim** | Retry automático até 3x |
| `ASAAS_CONFIG_MISSING` | 503 | Configuração ASAAS ausente | Não | Alerta para admin do sistema |
| `ASAAS_PAYMENT_DECLINED` | 400 | Pagamento recusado pelo gateway | Não | Exibir motivo + tentar outro método |
| `VALIDATION_ERROR` | 400 | Dados inválidos (Zod) | Não | Exibir erros inline no formulário |

---

## 3. Retry Logic

### 3.1 Estratégia de Retry por Operação

#### 3.1.1 Upgrade de Plano (ASAAS createPayment)

**Cenário:** Timeout ao criar cobrança no ASAAS durante upgrade.

**Estratégia:** Exponential Backoff com Jitter

```typescript
async function upgradeWithRetry(
  upgradeFn: () => Promise<AsaasPayment>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<AsaasPayment> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await upgradeFn()
    } catch (error) {
      const isRetryable = error instanceof AsaasIntegrationError &&
                          error.statusCode >= 500 &&
                          error.statusCode < 600

      if (!isRetryable || attempt === maxRetries) {
        throw error
      }

      // Exponential backoff: 1s, 2s, 4s (com jitter de ±20%)
      const delay = baseDelay * Math.pow(2, attempt - 1)
      const jitter = delay * 0.2 * (Math.random() - 0.5)
      const finalDelay = delay + jitter

      app.log.warn({
        msg: '[billing] ASAAS createPayment failed, retrying...',
        attempt,
        maxRetries,
        delayMs: Math.round(finalDelay),
        error: error.message
      })

      await new Promise(resolve => setTimeout(resolve, finalDelay))
    }
  }

  throw new Error('Unreachable code')
}
```

**Delays:**
- Tentativa 1: Imediato
- Tentativa 2: ~1s (após falha)
- Tentativa 3: ~2s
- Tentativa 4: ~4s

**Total:** Até ~7 segundos de retentativas antes de falhar definitivamente.

#### 3.1.2 Confirmação de Pagamento (Webhook)

**Cenário:** Webhook ASAAS não chega ou chega com delay.

**Estratégia:** Frontend Polling + Endpoint Manual de Confirmação

**Frontend (Polling):**
```typescript
// Após gerar PIX/Boleto, frontend faz polling a cada 3 segundos
async function pollPaymentStatus(paymentId: string, maxAttempts = 60) {
  for (let i = 0; i < maxAttempts; i++) {
    const response = await fetch(`/api/payments/${paymentId}/status/public`)
    const { status } = await response.json()

    if (status === 'RECEIVED' || status === 'CONFIRMED') {
      return { confirmed: true, status }
    }

    if (status === 'CANCELLED' || status === 'FAILED') {
      return { confirmed: false, status }
    }

    // Aguardar 3 segundos antes da próxima tentativa
    await new Promise(resolve => setTimeout(resolve, 3000))
  }

  // Após 3 minutos (60 × 3s), timeout
  throw new Error('Payment confirmation timeout')
}
```

**Backend (Endpoint Manual):**
```typescript
// POST /api/payments/:id/confirm
// Usuário clica em "Confirmar Pagamento" se polling não funcionar
app.post('/api/payments/:id/confirm', async (request, reply) => {
  const { id } = request.params

  // Buscar status atual no ASAAS (forçar atualização)
  const asaasPayment = await asaasService.getPaymentStatus(id)

  if (asaasPayment.status === 'RECEIVED' || asaasPayment.status === 'CONFIRMED') {
    // Processar webhook manualmente
    await processPaymentConfirmation(asaasPayment)
    return { success: true, message: 'Pagamento confirmado!' }
  }

  return reply.code(400).send({
    success: false,
    message: 'Pagamento ainda não foi confirmado',
    currentStatus: asaasPayment.status
  })
})
```

**UX Flow:**
1. Usuário paga PIX → Frontend inicia polling (3s intervalo)
2. Se webhook chegar (99% dos casos): Polling detecta status = RECEIVED
3. Se webhook não chegar: Após 1-2 minutos, mostrar botão "Confirmar Pagamento"
4. Botão chama `/confirm` que força verificação no ASAAS

#### 3.1.3 Pagamento de Fatura Pendente

**Cenário:** ASAAS retorna QR Code PIX mas com delay/falha.

**Estratégia:** Retry Imediato (1x) + Cache do QR Code

```typescript
async function getOrCreatePixQrCode(paymentId: string): Promise<string> {
  // 1. Buscar payment no banco
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { pixQrCode, pixCopyPaste, asaasId }
  })

  // 2. Se já tem QR Code válido em cache, retornar
  if (payment.pixQrCode && payment.pixCopyPaste) {
    return { pixQrCode: payment.pixQrCode, pixCopyPaste: payment.pixCopyPaste }
  }

  // 3. Se não tem, buscar no ASAAS (com retry 1x)
  try {
    const pixData = await asaasService.getPixQrCode(payment.asaasId)

    // Atualizar cache no banco
    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        pixQrCode: pixData.encodedImage,
        pixCopyPaste: pixData.payload
      }
    })

    return pixData
  } catch (error) {
    // Retry 1x após 2 segundos
    await new Promise(resolve => setTimeout(resolve, 2000))

    try {
      const pixData = await asaasService.getPixQrCode(payment.asaasId)
      await prisma.payment.update({
        where: { id: paymentId },
        data: { pixQrCode: pixData.encodedImage, pixCopyPaste: pixData.payload }
      })
      return pixData
    } catch (retryError) {
      throw new AsaasIntegrationError(
        'Falha ao buscar QR Code PIX após 2 tentativas',
        503,
        'PIX_QRCODE_UNAVAILABLE'
      )
    }
  }
}
```

---

## 4. Idempotência

### 4.1 Garantia de Idempotência em Upgrades

**Problema:** Usuário clica em "Fazer Upgrade" múltiplas vezes rapidamente.

**Solução:** Idempotency Key + Validação de Estado

```typescript
async function createUpgradePayment(
  tenantId: string,
  newPlanId: string,
  idempotencyKey: string
): Promise<Payment> {
  // 1. Verificar se já existe payment com essa idempotency key
  const existingPayment = await prisma.payment.findFirst({
    where: {
      tenantId,
      externalReference: idempotencyKey, // Usar campo externalReference
      status: 'PENDING'
    }
  })

  if (existingPayment) {
    app.log.info({
      msg: '[billing] Idempotent request detected, returning existing payment',
      tenantId,
      idempotencyKey,
      existingPaymentId: existingPayment.id
    })
    return existingPayment
  }

  // 2. Se não existe, criar novo payment
  return await prisma.$transaction(async (tx) => {
    // Validar que não há outro upgrade em andamento
    const pendingUpgrade = await tx.payment.findFirst({
      where: {
        tenantId,
        upgradeFromPlan: { not: null },
        status: 'PENDING'
      }
    })

    if (pendingUpgrade) {
      throw new UpgradeNotAllowedError(
        'Já existe um upgrade em andamento. Aguarde a confirmação do pagamento.',
        'upgrade_in_progress'
      )
    }

    // Criar payment com idempotency key
    return await tx.payment.create({
      data: {
        tenantId,
        amount: proRataAmount,
        status: 'PENDING',
        externalReference: idempotencyKey,
        upgradeFromPlan: currentPlanId,
        upgradeToPlan: newPlanId,
        // ... outros campos
      }
    })
  })
}
```

**Frontend deve gerar idempotency key:**
```typescript
// Frontend - generateIdempotencyKey
const idempotencyKey = `upgrade_${tenantId}_${newPlanId}_${Date.now()}`

await fetch('/api/billing/upgrade', {
  method: 'POST',
  headers: {
    'Idempotency-Key': idempotencyKey
  },
  body: JSON.stringify({ newPlanId, paymentMethod })
})
```

### 4.2 Webhook Idempotência

**Problema:** ASAAS pode enviar webhook duplicado (retry interno).

**Solução:** Verificar estado atual antes de processar

```typescript
async function processPaymentWebhook(asaasPaymentId: string) {
  const payment = await prisma.payment.findFirst({
    where: { asaasId: asaasPaymentId }
  })

  if (!payment) {
    app.log.warn({
      msg: '[billing] Webhook received for unknown payment',
      asaasPaymentId
    })
    return { success: false, reason: 'payment_not_found' }
  }

  // ✅ Idempotência: Se já está RECEIVED, não processar novamente
  if (payment.status === 'RECEIVED' || payment.status === 'CONFIRMED') {
    app.log.info({
      msg: '[billing] Webhook ignored (payment already confirmed)',
      asaasPaymentId,
      currentStatus: payment.status
    })
    return { success: true, reason: 'already_processed' }
  }

  // Processar apenas se status é PENDING ou OVERDUE
  if (payment.status !== 'PENDING' && payment.status !== 'OVERDUE') {
    app.log.warn({
      msg: '[billing] Webhook received for payment in invalid state',
      asaasPaymentId,
      currentStatus: payment.status
    })
    return { success: false, reason: 'invalid_state' }
  }

  // Processar webhook (transação Prisma)
  await prisma.$transaction(async (tx) => {
    // ... atualizar payment, tenant, subscription
  })

  return { success: true }
}
```

---

## 5. Circuit Breaker (ASAAS Integration)

### 5.1 Implementação Básica

**Objetivo:** Evitar sobrecarga do sistema se ASAAS está instável.

```typescript
class AsaasCircuitBreaker {
  private failureCount = 0
  private successCount = 0
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED'
  private lastFailureTime?: Date

  private readonly FAILURE_THRESHOLD = 5      // 5 falhas consecutivas
  private readonly SUCCESS_THRESHOLD = 2       // 2 sucessos para fechar
  private readonly TIMEOUT_MS = 60000          // 1 minuto em OPEN

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      const timeSinceFailure = Date.now() - (this.lastFailureTime?.getTime() || 0)

      if (timeSinceFailure < this.TIMEOUT_MS) {
        throw new AsaasIntegrationError(
          'ASAAS está temporariamente indisponível. Tente novamente em instantes.',
          503,
          'CIRCUIT_BREAKER_OPEN'
        )
      }

      // Transição para HALF_OPEN após timeout
      this.state = 'HALF_OPEN'
      this.successCount = 0
    }

    try {
      const result = await fn()

      // Sucesso
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure(error)
      throw error
    }
  }

  private onSuccess() {
    this.failureCount = 0

    if (this.state === 'HALF_OPEN') {
      this.successCount++

      if (this.successCount >= this.SUCCESS_THRESHOLD) {
        this.state = 'CLOSED'
        app.log.info('[billing] Circuit breaker closed (ASAAS recovered)')
      }
    }
  }

  private onFailure(error: unknown) {
    this.failureCount++
    this.lastFailureTime = new Date()

    if (this.failureCount >= this.FAILURE_THRESHOLD) {
      this.state = 'OPEN'
      app.log.error({
        msg: '[billing] Circuit breaker opened (ASAAS unavailable)',
        failureCount: this.failureCount,
        error
      })
    }
  }
}

// Singleton global
export const asaasCircuitBreaker = new AsaasCircuitBreaker()

// Uso em AsaasService
async createPayment(data: CreatePaymentInput): Promise<AsaasPayment> {
  return await asaasCircuitBreaker.execute(async () => {
    const response = await this.client.post('/payments', data)
    return response.data
  })
}
```

### 5.2 Estados do Circuit Breaker

```mermaid
stateDiagram-v2
    [*] --> CLOSED: Inicial
    CLOSED --> OPEN: 5 falhas consecutivas
    OPEN --> HALF_OPEN: Após 1 minuto (timeout)
    HALF_OPEN --> CLOSED: 2 sucessos consecutivos
    HALF_OPEN --> OPEN: Falha na tentativa
    CLOSED --> CLOSED: Sucesso
    OPEN --> OPEN: Requisições rejeitadas
```

---

## 6. Timeouts

### 6.1 Configuração de Timeouts por Operação

| Operação | Timeout | Justificativa |
|----------|---------|---------------|
| GET /current-plan | 5s | Query rápida (cache de 5min) |
| GET /payments | 5s | Query simples com índices |
| POST /upgrade (PIX) | 30s | Criação de payment + ASAAS call |
| POST /upgrade (Cartão) | 120s | ASAAS sandbox é lento para cartões |
| POST /pay-invoice (PIX) | 30s | ASAAS /pixQrCode endpoint |
| Webhook processing | 10s | Deve ser rápido (ASAAS espera 200 OK) |

### 6.2 Implementação no Fastify

```typescript
app.post('/api/billing/upgrade', {
  preHandler: [app.authenticate, app.tenantContext],
  config: {
    timeout: 30000, // 30 segundos
    rateLimit: {
      max: 10,
      timeWindow: '1 minute'
    }
  }
}, async (request, reply) => {
  // Handler
})
```

---

## 7. Logging Estruturado para Troubleshooting

### 7.1 Formato Padrão de Logs

```typescript
// Sucesso
app.log.info({
  msg: '[billing] Upgrade completed successfully',
  tenantId,
  userId,
  oldPlanId,
  newPlanId,
  proRataAmount,
  paymentMethod,
  paymentId,
  asaasPaymentId,
  duration: Date.now() - startTime,
  timestamp: new Date().toISOString()
})

// Erro
app.log.error({
  msg: '[billing] Upgrade failed',
  tenantId,
  userId,
  oldPlanId,
  newPlanId,
  error: error.message,
  errorCode: error.code,
  statusCode: error.statusCode,
  stack: error.stack,
  asaasDetails: error.details,
  duration: Date.now() - startTime,
  timestamp: new Date().toISOString()
})

// Retry
app.log.warn({
  msg: '[billing] ASAAS request failed, retrying...',
  tenantId,
  attempt,
  maxRetries,
  delayMs,
  error: error.message,
  timestamp: new Date().toISOString()
})
```

### 7.2 Correlation IDs

**Objetivo:** Rastrear request completa (frontend → backend → ASAAS → webhook).

```typescript
// Gerar correlation ID no início do request
app.addHook('onRequest', async (request, reply) => {
  const correlationId = request.headers['x-correlation-id'] ||
                        `req_${Date.now()}_${Math.random().toString(36).substring(7)}`

  request.correlationId = correlationId
  reply.header('X-Correlation-ID', correlationId)
})

// Incluir em todos os logs
app.log.info({
  correlationId: request.correlationId,
  msg: '[billing] Upgrade initiated',
  // ... outros campos
})

// Incluir em chamadas ASAAS
const response = await this.client.post('/payments', data, {
  headers: {
    'X-Correlation-ID': request.correlationId
  }
})
```

---

## 8. Métricas de Erro

### 8.1 Prometheus Metrics

```typescript
import { Counter, Histogram } from 'prom-client'

// Contador de erros por tipo
const billingErrorsTotal = new Counter({
  name: 'billing_errors_total',
  help: 'Total de erros no módulo billing',
  labelNames: ['error_code', 'tenant_id', 'operation']
})

// Histograma de latência
const billingOperationDuration = new Histogram({
  name: 'billing_operation_duration_seconds',
  help: 'Duração de operações de billing',
  labelNames: ['operation', 'status'],
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30]
})

// Uso
billingErrorsTotal.inc({
  error_code: 'ASAAS_TIMEOUT',
  tenant_id: tenantId,
  operation: 'upgrade'
})

billingOperationDuration.observe(
  { operation: 'upgrade', status: 'success' },
  (Date.now() - startTime) / 1000
)
```

---

## 9. Alertas (Monitoramento)

### 9.1 Condições de Alerta

| Alerta | Condição | Severidade | Ação |
|--------|----------|------------|------|
| Alto volume de upgrades falhando | Error rate > 10% em 5min | High | Investigar ASAAS status |
| Circuit breaker aberto | Estado = OPEN | Critical | Escalar para on-call |
| Webhook não chegando | Payments PENDING > 5min após criação > 5 ocorrências | Medium | Verificar config webhook ASAAS |
| Timeout em upgrades | P95 latency > 30s | Medium | Otimizar queries ou ASAAS |

---

## RESUMO: Checklist de Resiliência

- [x] Retry logic com exponential backoff para ASAAS timeouts
- [x] Idempotência em upgrades via Idempotency-Key header
- [x] Circuit breaker para proteger contra ASAAS instável
- [x] Polling no frontend + endpoint manual de confirmação
- [x] Timeouts configurados por endpoint
- [x] Logging estruturado com correlation IDs
- [x] Métricas Prometheus para monitoramento
- [x] Alertas configurados para condições críticas
- [x] Webhook idempotente (verifica estado antes de processar)

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Backend Architect Agent
