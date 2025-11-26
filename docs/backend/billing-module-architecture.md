# Arquitetura do Módulo de Billing - Avertum SaaS

**Versão:** 1.0.0
**Data:** 2025-11-14
**Status:** Planejamento Completo
**Owner:** Backend Architect

---

## Resumo Executivo

O módulo de billing centraliza toda a gestão financeira e de assinaturas do Avertum SaaS, incluindo:

- **Visualização de planos e consumo atual** (limites de users, complaints, documents, etc)
- **Histórico de pagamentos** com status, faturas e recibos
- **Upgrade de planos com cálculo pro-rata automático** para mudanças mid-cycle
- **Pagamento de faturas pendentes** via PIX, Boleto ou Cartão de Crédito
- **Bloqueio automático por inadimplência** (HTTP 402 Payment Required)
- **Auditoria completa** de todas operações financeiras (LGPD Art. 37)

**Integração:** 100% integrado com ASAAS (gateway de pagamento já existente)
**Security-First:** Multi-tenant isolation, rate limiting, validação Zod em todas operações
**Transacional:** Uso de `prisma.$transaction` para garantir consistência

---

## 1. Visão Geral do Sistema

### 1.1 Contexto Arquitetural

```mermaid
graph TB
    subgraph "Frontend"
        BillingPage[Billing Page]
        UpgradeModal[Upgrade Modal]
        PaymentModal[Payment Modal]
    end

    subgraph "Backend - Billing Module"
        BillingRoutes[billing-routes.ts]
        BillingService[billing-service.ts]
        BillingValidation[billing-validation.ts]
        BillingTypes[billing-types.ts]
    end

    subgraph "Shared Services"
        AsaasService[AsaasService]
        EmailService[EmailService]
        AuditService[AuditLog]
    end

    subgraph "Database"
        Payment[(Payment)]
        Tenant[(Tenant)]
        Plan[(Plan)]
        BillingAuditLog[(BillingAuditLog)]
    end

    subgraph "External"
        ASAAS[ASAAS Gateway]
    end

    BillingPage --> BillingRoutes
    UpgradeModal --> BillingRoutes
    PaymentModal --> BillingRoutes
    BillingRoutes --> BillingService
    BillingService --> AsaasService
    BillingService --> EmailService
    BillingService --> AuditService
    BillingService --> Payment
    BillingService --> Tenant
    BillingService --> Plan
    BillingService --> BillingAuditLog
    AsaasService --> ASAAS
```

### 1.2 Camadas do Módulo

#### Layer 1: Routes (Fastify)
- Validação de entrada com Zod schemas
- Rate limiting (10 req/min para operações de pagamento)
- Autenticação obrigatória (`preHandler: [app.authenticate, app.tenantContext]`)
- Controle de acesso por role (ADMIN ou SUPER_ADMIN)

#### Layer 2: Service (Business Logic)
- Cálculo de pro-rata para upgrades
- Orquestração de transações Prisma
- Integração com AsaasService
- Validação de limites de uso
- Auditoria de operações

#### Layer 3: Data Access (Prisma)
- Queries com filtering obrigatório por `tenantId`
- Transações para operações críticas
- Logging estruturado para troubleshooting

---

## 2. Arquitetura de Componentes

### 2.1 Estrutura de Arquivos

```
/backend/src/modules/billing/
├── billing-routes.ts          # Endpoints REST Fastify
├── billing-service.ts         # Business logic (pro-rata, validações, orquestração)
├── billing-types.ts           # Interfaces TypeScript
└── billing-validation.ts      # Schemas Zod para validação de input/output
```

### 2.2 Dependências Principais

- **AsaasService** (já existe) - Integração com gateway de pagamento
- **Prisma Client** - Acesso ao banco de dados
- **Zod** - Validação de schemas
- **@fastify/rate-limit** - Rate limiting por endpoint

---

## 3. Fluxos de Negócio

### 3.1 Visualizar Plano Atual

```mermaid
sequenceDiagram
    actor U as User (ADMIN)
    participant F as Frontend
    participant B as BillingRoutes
    participant S as BillingService
    participant DB as PostgreSQL
    participant AS as AsaasService

    U->>F: Acessar /clinic/billing
    F->>B: GET /api/billing/current-plan
    B->>B: Authenticate + validate ADMIN
    B->>S: getCurrentPlan(tenantId)
    S->>DB: Buscar Tenant + Plan
    S->>DB: Contar usage (users, complaints, documents)
    S->>AS: getSubscription(subscriptionId)
    AS-->>S: subscription { status, nextBillingDate }
    S-->>B: { plan, subscription, usage }
    B-->>F: 200 OK
    F->>F: Renderizar plano + barras de progresso
```

### 3.2 Upgrade de Plano (com Pro-Rata)

```mermaid
sequenceDiagram
    actor U as User (ADMIN)
    participant F as Frontend
    participant B as BillingRoutes
    participant S as BillingService
    participant AS as AsaasService
    participant DB as PostgreSQL

    U->>F: Clicar "Fazer Upgrade para Plano X"
    F->>F: Abrir UpgradeModal
    U->>F: Selecionar método de pagamento (PIX/Boleto/Cartão)
    F->>B: POST /api/billing/upgrade
    B->>B: Authenticate + validate ADMIN
    B->>S: upgradePlan(newPlanId, paymentMethod, creditCard?)

    S->>DB: Buscar plano atual
    S->>S: Validar newPlan > currentPlan (preço maior)
    S->>S: Calcular pro-rata
    Note over S: diasRestantes / diasTotais × (precoNovo - precoAtual)

    S->>DB: prisma.$transaction START
    S->>DB: Criar Payment (status: PENDING, amount: proRata)
    S->>AS: createPayment(proRataAmount, paymentMethod)
    AS-->>S: { asaasId, pixQrCode, bankSlipUrl }
    S->>DB: Atualizar Payment.asaasId
    S->>DB: COMMIT transaction

    S-->>B: { payment, proRataDetails }
    B-->>F: 200 OK + payment data
    F->>F: Exibir QR Code PIX ou Boleto

    opt Pagamento Confirmado (via webhook)
        AS->>B: POST /api/webhooks/asaas (PAYMENT_RECEIVED)
        B->>S: confirmPayment(asaasId)
        S->>DB: prisma.$transaction START
        S->>DB: Update Payment.status = RECEIVED
        S->>DB: Update Tenant.planId = newPlanId
        S->>AS: cancelSubscription(oldSubscriptionId)
        S->>AS: createSubscription(newPlanId)
        S->>DB: Update Tenant.subscriptionId
        S->>DB: COMMIT transaction
        S-->>B: success
    end
```

**Cálculo Pro-Rata:**
```typescript
const diasRestantes = differenceInDays(nextBillingDate, now)
const diasTotais = getCycleDays(billingCycle) // MONTHLY: 30, YEARLY: 365
const valorProRata = (precoNovo - precoAtual) * (diasRestantes / diasTotais)
```

### 3.3 Pagamento de Fatura Pendente

```mermaid
sequenceDiagram
    actor U as User (ADMIN)
    participant F as Frontend
    participant B as BillingRoutes
    participant S as BillingService
    participant AS as AsaasService
    participant DB as PostgreSQL

    U->>F: Acessar /clinic/billing
    F->>B: GET /api/billing/pending-invoices
    B->>S: getPendingInvoices(tenantId)
    S->>DB: Buscar payments (status: PENDING | OVERDUE)
    S-->>B: { invoices }
    B-->>F: Lista de faturas pendentes
    F->>F: Exibir tabela com botão "Pagar"

    U->>F: Clicar "Pagar Fatura X"
    F->>F: Abrir PaymentModal
    U->>F: Selecionar método (PIX/Boleto/Cartão)
    F->>B: POST /api/billing/pay-invoice/:invoiceId
    B->>S: payInvoice(invoiceId, paymentMethod, creditCard?)

    S->>DB: Buscar Payment (validar status)
    alt Já tem asaasId válido
        S->>AS: getPaymentStatus(asaasId)
        AS-->>S: { pixQrCode, bankSlipUrl }
    else Sem asaasId ou expirado
        S->>AS: createPayment(amount, paymentMethod)
        AS-->>S: { newAsaasId, pixQrCode }
        S->>DB: Update Payment.asaasId
    end

    S-->>B: { payment: { pixQrCode, bankSlipUrl } }
    B-->>F: 200 OK
    F->>F: Exibir QR Code ou Boleto
```

### 3.4 Bloqueio por Inadimplência

```mermaid
sequenceDiagram
    actor U as User
    participant F as Frontend
    participant B as Backend
    participant AP as AuthPlugin
    participant DB as PostgreSQL

    U->>F: Fazer login
    F->>B: POST /api/auth/login
    B->>AP: authenticate()
    AP->>DB: Buscar User + Tenant
    DB-->>AP: { user, tenant }

    alt tenant.subscriptionStatus === OVERDUE
        AP-->>B: throw PaymentRequiredError (402)
        B-->>F: 402 Payment Required
        Note over F: { redirectTo: '/clinic/billing', message: 'Pagamento pendente...' }
        F->>F: Redirecionar para /clinic/billing
        F->>F: Exibir modal "Pagamento Pendente"
    else subscriptionStatus === ACTIVE
        AP-->>B: Authentication OK
        B-->>F: 200 OK + JWT token
        F->>F: Permitir acesso ao sistema
    end
```

**Modificação no `auth-plugin.ts`:**
```typescript
// Após validar JWT e buscar user
if (user.role !== 'SUPER_ADMIN') {
  if (user.tenant?.subscriptionStatus === 'OVERDUE') {
    throw new PaymentRequiredError({
      message: 'Pagamento pendente. Por favor, regularize sua assinatura.',
      redirectTo: '/clinic/billing',
      tenantId: user.tenantId
    })
  }
}
```

---

## 4. Endpoints do Módulo

| Endpoint | Método | Auth | Role | Descrição |
|----------|--------|------|------|-----------|
| `/api/billing/current-plan` | GET | ✅ | ADMIN | Visualizar plano atual + usage |
| `/api/billing/payments` | GET | ✅ | ADMIN | Listar histórico de pagamentos |
| `/api/billing/pending-invoices` | GET | ✅ | ADMIN | Listar faturas pendentes |
| `/api/billing/upgrade` | POST | ✅ | ADMIN | Fazer upgrade com pro-rata |
| `/api/billing/pay-invoice/:id` | POST | ✅ | ADMIN | Pagar fatura pendente |
| `/api/webhooks/asaas` | POST | ❌ | - | Webhook ASAAS (já existe) |

**Rate Limiting:**
- GET endpoints: 60 req/min
- POST endpoints: 10 req/min (operações financeiras críticas)

---

## 5. Schemas de Request/Response

### 5.1 GET /api/billing/current-plan

**Request:**
```typescript
// Nenhum body - tenantId extraído do JWT
```

**Response (200 OK):**
```typescript
{
  plan: {
    id: "cm123abc",
    name: "professional-monthly",
    displayName: "Profissional Mensal",
    price: 299.00,
    billingCycle: "MONTHLY",
    features: {
      maxUsers: 15,
      maxComplaints: 500,
      maxDocuments: 1000,
      maxNpsSurveys: 50,
      maxStorageGB: 20,
      maxWhatsappSends: 1000,
      maxActiveCourses: 10,
      hasAdvancedReports: true,
      hasApiAccess: true
    }
  },
  subscription: {
    status: "ACTIVE", // ACTIVE | TRIAL | OVERDUE | SUSPENDED | CANCELLED
    nextBillingDate: "2025-12-01T00:00:00Z",
    asaasSubscriptionId: "sub_xyz789"
  },
  usage: {
    users: { current: 8, max: 15 },
    complaints: { current: 234, max: 500 },
    documents: { current: 567, max: 1000 },
    npsSurveys: { current: 12, max: 50 },
    storageGB: { current: 8.5, max: 20 },
    whatsappSends: { current: 450, max: 1000, resetDate: "2025-12-01" },
    activeCourses: { current: 3, max: 10 }
  }
}
```

### 5.2 GET /api/billing/payments

**Query Params:**
```typescript
?status=PENDING&limit=50&offset=0
```

**Response (200 OK):**
```typescript
{
  payments: [
    {
      id: "pay_abc123",
      amount: 299.00,
      status: "RECEIVED", // PENDING | RECEIVED | OVERDUE | CANCELLED
      paymentMethod: "PIX",
      dueDate: "2025-11-15T00:00:00Z",
      paymentDate: "2025-11-14T10:30:00Z",
      invoiceUrl: "https://asaas.com/invoice/abc123",
      description: "Mensalidade - Novembro 2025"
    },
    // ... mais pagamentos
  ],
  total: 150 // Total de registros (para paginação)
}
```

### 5.3 POST /api/billing/upgrade

**Request Body:**
```typescript
{
  newPlanId: "cm456def",
  paymentMethod: "PIX", // PIX | BOLETO | CREDIT_CARD
  creditCard?: {
    holderName: "João Silva",
    number: "4111111111111111",
    expiryMonth: "12",
    expiryYear: "2027",
    ccv: "123"
  }
}
```

**Response (200 OK):**
```typescript
{
  success: true,
  payment: {
    id: "pay_upgrade123",
    amount: 149.50, // Valor pro-rata
    pixQrCode: "00020126...", // Base64 ou payload PIX
    pixCopyPaste: "00020126...",
    bankSlipUrl: "https://asaas.com/boleto/..."
  },
  proRataDetails: {
    currentPlan: "Básico Mensal",
    newPlan: "Profissional Mensal",
    daysRemaining: 15,
    totalDays: 30,
    prorataAmount: 149.50,
    calculation: "(R$ 299 - R$ 99) × (15 / 30) = R$ 149,50"
  }
}
```

### 5.4 POST /api/billing/pay-invoice/:invoiceId

**Request Body:**
```typescript
{
  paymentMethod: "BOLETO",
  creditCard?: { ... } // Apenas se paymentMethod = CREDIT_CARD
}
```

**Response (200 OK):**
```typescript
{
  success: true,
  payment: {
    id: "pay_invoice456",
    pixQrCode: null,
    pixCopyPaste: null,
    bankSlipUrl: "https://asaas.com/boleto/456"
  }
}
```

**Error Response (400 Bad Request):**
```typescript
{
  statusCode: 400,
  error: "Bad Request",
  message: "Fatura já foi paga",
  code: "INVOICE_ALREADY_PAID"
}
```

---

## 6. Modelos de Dados

### 6.1 Schema Prisma (novo modelo BillingAuditLog)

```prisma
model BillingAuditLog {
  id        String   @id @default(cuid())
  tenantId  String
  userId    String?
  action    BillingAction // UPGRADE, PAY_INVOICE, VIEW_BILLING, CANCEL_SUBSCRIPTION
  details   Json     // { oldPlanId, newPlanId, amount, proRataAmount, etc }
  ip        String?
  userAgent String?
  createdAt DateTime @default(now())

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user   User?  @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([tenantId])
  @@index([userId])
  @@index([action])
  @@index([createdAt])
  @@map("billing_audit_logs")
}

enum BillingAction {
  VIEW_CURRENT_PLAN
  VIEW_PAYMENTS
  VIEW_PENDING_INVOICES
  UPGRADE_PLAN
  PAY_INVOICE
  CANCEL_SUBSCRIPTION
}
```

**Justificativa:**
- Auditoria completa para LGPD Art. 37 (transparência)
- Rastreamento de quem fez upgrade/pagamento (userId)
- Details em JSON para flexibilidade (planos antigos podem mudar estrutura)
- Indexes para queries rápidas em dashboards de auditoria

### 6.2 Atualização do modelo Payment

**Campos adicionais sugeridos:**
```prisma
model Payment {
  // ... campos existentes

  // Novos campos para billing module
  proRataAmount    Decimal?         @db.Decimal(10, 2) // Valor pro-rata se for upgrade
  upgradeFromPlan  String?          // ID do plano anterior (se for upgrade)
  upgradeToPlan    String?          // ID do plano novo (se for upgrade)
  daysRemaining    Int?             // Dias restantes para cálculo pro-rata

  // ... restante do modelo
}
```

---

## 7. Segurança e Multi-Tenant

### 7.1 Validação de Tenant Access

**TODAS as queries devem incluir `tenantId`:**
```typescript
// ✅ CORRETO
async getCurrentPlan(tenantId: string) {
  const tenant = await this.prisma.tenant.findFirst({
    where: { id: tenantId },
    include: { planRef: true }
  })
  // ...
}

// ❌ ERRADO - Sem filtro de tenant
async getCurrentPlan() {
  const plans = await this.prisma.plan.findMany()
  // ...
}
```

### 7.2 Rate Limiting

**Configuração em `billing-routes.ts`:**
```typescript
app.post('/api/billing/upgrade', {
  preHandler: [app.authenticate, app.tenantContext],
  config: {
    rateLimit: {
      max: 10,        // Máximo 10 requests
      timeWindow: '1 minute'
    }
  }
}, handler)
```

### 7.3 Validação de Role

**Apenas ADMIN ou SUPER_ADMIN podem fazer upgrade/pagar faturas:**
```typescript
if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
  throw new ForbiddenError('Apenas administradores podem realizar esta operação')
}
```

---

## 8. Tratamento de Erros

### 8.1 Erros Customizados

```typescript
// Novos erros em /shared/errors/billing-errors.ts
export class PaymentRequiredError extends Error {
  statusCode = 402
  code = 'PAYMENT_REQUIRED'
  redirectTo?: string

  constructor(message: string, redirectTo?: string) {
    super(message)
    this.redirectTo = redirectTo
  }
}

export class UpgradeNotAllowedError extends Error {
  statusCode = 400
  code = 'UPGRADE_NOT_ALLOWED'
  reason: string

  constructor(message: string, reason: string) {
    super(message)
    this.reason = reason
  }
}

export class InvoiceAlreadyPaidError extends Error {
  statusCode = 400
  code = 'INVOICE_ALREADY_PAID'
}
```

### 8.2 Mapeamento de Status HTTP

| Erro | Status | Descrição |
|------|--------|-----------|
| Pagamento pendente | 402 | Payment Required - bloqueia acesso |
| Plano não encontrado | 404 | Not Found |
| Upgrade inválido (downgrade) | 400 | Bad Request |
| Fatura já paga | 400 | Bad Request |
| Falha no ASAAS | 503 | Service Unavailable |
| Dados inválidos | 400 | Bad Request + detalhes Zod |

---

## 9. Transações Críticas

**Uso obrigatório de `prisma.$transaction` para:**

### 9.1 Upgrade de Plano
```typescript
await prisma.$transaction(async (tx) => {
  // 1. Criar payment com valor pro-rata
  const payment = await tx.payment.create({ ... })

  // 2. Criar cobrança no ASAAS
  const asaasPayment = await asaasService.createPayment(...)

  // 3. Atualizar payment com asaasId
  await tx.payment.update({
    where: { id: payment.id },
    data: { asaasId: asaasPayment.id }
  })

  // 4. Criar log de auditoria
  await tx.billingAuditLog.create({
    data: {
      tenantId,
      userId,
      action: 'UPGRADE_PLAN',
      details: { oldPlanId, newPlanId, proRataAmount }
    }
  })
})
```

### 9.2 Confirmação de Pagamento (via webhook)
```typescript
await prisma.$transaction(async (tx) => {
  // 1. Atualizar payment
  await tx.payment.update({
    where: { asaasId },
    data: { status: 'RECEIVED', paymentDate: new Date() }
  })

  // 2. Se for upgrade, atualizar tenant.planId
  if (payment.upgradeToPlan) {
    await tx.tenant.update({
      where: { id: payment.tenantId },
      data: { planId: payment.upgradeToPlan }
    })

    // 3. Cancelar subscription antiga + criar nova
    await asaasService.cancelSubscription(oldSubscriptionId)
    const newSubscription = await asaasService.createSubscription(...)

    await tx.tenant.update({
      where: { id: payment.tenantId },
      data: { subscriptionId: newSubscription.id }
    })
  }

  // 4. Atualizar subscriptionStatus para ACTIVE
  await tx.tenant.update({
    where: { id: payment.tenantId },
    data: { subscriptionStatus: 'ACTIVE' }
  })
})
```

---

## 10. Observabilidade

### 10.1 Logs Estruturados

```typescript
app.log.info({
  msg: '[billing] Upgrade initiated',
  tenantId,
  userId,
  oldPlanId,
  newPlanId,
  proRataAmount,
  paymentMethod,
  timestamp: new Date().toISOString()
})

app.log.error({
  msg: '[billing] ASAAS payment failed',
  tenantId,
  error: error.message,
  statusCode: error.statusCode,
  asaasDetails: error.details
})
```

### 10.2 Métricas Prometheus

**Sugestões de métricas:**
```typescript
// Contador de upgrades
billing_upgrades_total{tenant_id, old_plan, new_plan, payment_method}

// Histograma de valores pro-rata
billing_prorata_amount_histogram{billing_cycle}

// Contador de falhas de pagamento
billing_payment_failures_total{tenant_id, reason}

// Gauge de faturas pendentes por tenant
billing_pending_invoices_gauge{tenant_id}
```

---

## 11. Cenários de Teste

### 11.1 Casos de Uso Principais

| Caso | Entrada | Saída Esperada |
|------|---------|----------------|
| Visualizar plano atual | tenantId com ACTIVE | 200 OK + plan + usage |
| Visualizar plano (TRIAL) | tenantId com TRIAL | 200 OK + trialEndDate |
| Upgrade válido | newPlan > currentPlan | 200 OK + payment + proRataDetails |
| Upgrade inválido (downgrade) | newPlan < currentPlan | 400 Bad Request |
| Pagar fatura pendente (PIX) | invoiceId PENDING | 200 OK + pixQrCode |
| Pagar fatura já paga | invoiceId RECEIVED | 400 "Invoice already paid" |
| Login com tenant OVERDUE | subscriptionStatus=OVERDUE | 402 Payment Required |
| Webhook pagamento confirmado | PAYMENT_RECEIVED | Tenant ACTIVE + planId atualizado |

### 11.2 Casos de Erro

| Caso | Entrada | Erro Esperado |
|------|---------|---------------|
| Upgrade sem autenticação | Token inválido | 401 Unauthorized |
| Upgrade por EQUIPE | role=EQUIPE | 403 Forbidden |
| Upgrade com cartão sem endereço | addressIncomplete | 400 "Endereço incompleto" |
| ASAAS timeout | Timeout após 2min | 503 Service Unavailable |
| Fatura não encontrada | invoiceId inválido | 404 Not Found |

---

## 12. Performance

### 12.1 Otimizações

- **Cache de plano atual:** 5 minutos (planos não mudam frequentemente)
- **Paginação de payments:** Limite padrão 50, máximo 100
- **Indexes no banco:**
  ```sql
  CREATE INDEX idx_payments_tenant_status ON payments(tenant_id, status);
  CREATE INDEX idx_billing_audit_logs_tenant ON billing_audit_logs(tenant_id, created_at DESC);
  ```

### 12.2 Benchmarks Esperados

| Operação | Tempo Médio | Timeout |
|----------|-------------|---------|
| GET /current-plan | < 100ms | 5s |
| GET /payments | < 150ms | 5s |
| POST /upgrade (sem ASAAS) | < 200ms | - |
| POST /upgrade (com ASAAS) | < 3s | 30s |
| POST /pay-invoice | < 2s | 30s |

---

## 13. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| ASAAS timeout durante upgrade | Média | Alto | Retry automático (3x) + fallback manual |
| Webhook não chegar | Baixa | Alto | Polling status no frontend + endpoint /confirm |
| Pro-rata calculado errado | Baixa | Alto | Unit tests + validação dupla (backend + frontend) |
| Race condition (duplo upgrade) | Baixa | Médio | Transações Prisma + lock otimista |
| Tenant bloqueado por engano | Baixa | Crítico | SUPER_ADMIN bypass + logs de auditoria |

---

## 14. Diagramas Adicionais

### 14.1 Estado da Subscription

```mermaid
stateDiagram-v2
    [*] --> TRIAL: Checkout (cartão/free)
    TRIAL --> ACTIVE: Pagamento confirmado
    TRIAL --> OVERDUE: Pagamento vencido
    ACTIVE --> OVERDUE: Fatura vencida > 7 dias
    OVERDUE --> ACTIVE: Pagamento regularizado
    OVERDUE --> SUSPENDED: Inadimplência > 30 dias
    SUSPENDED --> ACTIVE: Pagamento + reativação manual
    ACTIVE --> CANCELLED: Cancelamento solicitado
    SUSPENDED --> CANCELLED: Inadimplência > 90 dias
    CANCELLED --> [*]
```

### 14.2 Fluxo de Cálculo Pro-Rata

```mermaid
flowchart TD
    A[Usuário seleciona novo plano] --> B{Novo plano > Plano atual?}
    B -->|Não| C[Erro: Upgrade inválido]
    B -->|Sim| D[Buscar próxima data de renovação]
    D --> E[Calcular dias restantes]
    E --> F[diasRestantes = nextBillingDate - hoje]
    F --> G[Calcular dias totais do ciclo]
    G --> H{Ciclo atual?}
    H -->|MONTHLY| I[diasTotais = 30]
    H -->|QUARTERLY| J[diasTotais = 90]
    H -->|SEMIANNUALLY| K[diasTotais = 180]
    H -->|YEARLY| L[diasTotais = 365]
    I --> M[Calcular pro-rata]
    J --> M
    K --> M
    L --> M
    M --> N[proRata = precoNovo - precoAtual × diasRestantes / diasTotais]
    N --> O[Criar Payment com valor pro-rata]
    O --> P[Gerar cobrança no ASAAS]
```

---

## 15. Decisões de Design

### 15.1 Por que Pro-Rata Proporcional?

**Alternativas consideradas:**
- **Full price imediato:** Usuário paga preço cheio do plano novo (injusto)
- **Crédito na próxima fatura:** Complicado de rastrear (requer novos campos)
- **Pro-rata proporcional:** ✅ **Escolhido** - Justo, simples, transparente

**Justificativa:**
Usuário paga apenas a diferença proporcional pelos dias restantes, tornando upgrades acessíveis.

### 15.2 Por que Não Permitir Downgrades?

**Motivo:**
- Complexidade de calcular reembolso pro-rata (requer integração com estorno ASAAS)
- Risco de abuse (usuários fazendo upgrade/downgrade repetidamente)
- Melhor UX: Usuário aguarda fim do ciclo e troca no próximo período

**Alternativa futura:**
Implementar "scheduled downgrade" - mudança agendada para próxima renovação.

### 15.3 Por que BillingAuditLog Separado?

**Motivo:**
- `AuditLog` é genérico e não possui campos específicos de billing (proRataAmount, oldPlanId)
- Queries de auditoria financeira serão frequentes (compliance)
- Separação de concerns: billing tem regras LGPD específicas

---

## HANDOFF

**Destinatários:**
- Backend Implementer (`avertum-api-builder` agent)
- Database Designer (`database-architect` agent)
- Integration Planner (para webhook ASAAS)
- Security Reviewer (para validação OWASP)
- QA Team (para teste de pro-rata e bloqueio)

**Próximos Passos:**
- [ ] Criar migration Prisma para `BillingAuditLog` + campos adicionais em `Payment`
- [ ] Implementar `billing-service.ts` com lógica de pro-rata
- [ ] Implementar `billing-routes.ts` com validações Zod
- [ ] Modificar `auth-plugin.ts` para bloquear acesso em caso de OVERDUE
- [ ] Criar unit tests para cálculo de pro-rata (cases: MONTHLY, QUARTERLY, YEARLY)
- [ ] Criar integration tests para upgrade flow completo
- [ ] Adicionar métricas Prometheus para billing
- [ ] Documentar API no Postman/Swagger

**Artefatos Gerados:**
- `/docs/backend/billing-module-architecture.md` (este arquivo)
- `/docs/backend/billing-api-spec.md` (próximo)
- `/docs/backend/errors-and-retries.md` (próximo)
- `/docs/security/threat-model.md` (próximo)
- `/docs/database/billing-schema-changes.md` (próximo)

**Dependências:**
- AsaasService já implementado ✅
- Payment model já existe ✅
- Auth plugin já funcional ✅
- Precisam implementar: BillingService, BillingRoutes, BillingAuditLog, modificação no auth-plugin

**Riscos Identificados:**
1. **ASAAS timeout durante upgrade:** Mitigar com retry automático + status polling
2. **Webhook não chegar:** Frontend deve fazer polling do status + endpoint manual /confirm
3. **Race condition em duplo upgrade:** Usar transações Prisma + validação de estado
4. **Cálculo pro-rata incorreto:** Validar com unit tests extensivos (edge cases: mês com 28/29/30/31 dias)

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Backend Architect Agent
**Revisão necessária:** Sim (Security Team + Tech Lead)
