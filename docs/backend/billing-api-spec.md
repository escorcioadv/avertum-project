# API Specification - Billing Module

**Versão:** 1.0.0
**Data:** 2025-11-14
**Base URL:** `https://www.avertum.com.br/api`
**Autenticação:** Bearer Token (JWT no header `Authorization`)

---

## Sumário de Endpoints

| Endpoint | Método | Auth | Role | Rate Limit | Descrição |
|----------|--------|------|------|------------|-----------|
| `/billing/current-plan` | GET | ✅ | ADMIN | 60/min | Visualizar plano atual e uso |
| `/billing/payments` | GET | ✅ | ADMIN | 60/min | Histórico de pagamentos |
| `/billing/pending-invoices` | GET | ✅ | ADMIN | 60/min | Listar faturas pendentes |
| `/billing/upgrade` | POST | ✅ | ADMIN | 10/min | Fazer upgrade de plano |
| `/billing/pay-invoice/:id` | POST | ✅ | ADMIN | 10/min | Pagar fatura pendente |

---

## 1. GET /api/billing/current-plan

Retorna o plano atual do tenant, informações de subscription e uso atual dos recursos.

### Request

**Headers:**
```http
Authorization: Bearer <jwt_token>
```

**Query Parameters:** Nenhum

### Response Success (200 OK)

```json
{
  "plan": {
    "id": "cm4a8b9c0d1e2f3g4h5i6j7k",
    "name": "professional-monthly",
    "displayName": "Profissional Mensal",
    "description": "Plano ideal para clínicas de médio porte",
    "price": 299.00,
    "billingCycle": "MONTHLY",
    "currency": "BRL",
    "features": {
      "maxUsers": 15,
      "maxComplaints": 500,
      "maxDocuments": 1000,
      "maxNpsSurveys": 50,
      "maxStorageGB": 20,
      "maxWhatsappSends": 1000,
      "maxActiveCourses": 10,
      "hasAdvancedReports": true,
      "hasApiAccess": true,
      "hasPrioritySupport": true,
      "hasCustomBranding": false
    }
  },
  "subscription": {
    "status": "ACTIVE",
    "nextBillingDate": "2025-12-01T00:00:00.000Z",
    "asaasSubscriptionId": "sub_3a4b5c6d7e8f9g0h",
    "currentPeriodStart": "2025-11-01T00:00:00.000Z",
    "currentPeriodEnd": "2025-12-01T00:00:00.000Z"
  },
  "usage": {
    "users": {
      "current": 8,
      "max": 15,
      "percentage": 53.33,
      "canAddMore": true
    },
    "complaints": {
      "current": 234,
      "max": 500,
      "percentage": 46.8,
      "canAddMore": true
    },
    "documents": {
      "current": 567,
      "max": 1000,
      "percentage": 56.7,
      "canAddMore": true
    },
    "npsSurveys": {
      "current": 12,
      "max": 50,
      "percentage": 24.0,
      "canAddMore": true
    },
    "storageGB": {
      "current": 8.5,
      "max": 20,
      "percentage": 42.5,
      "canAddMore": true
    },
    "whatsappSends": {
      "current": 450,
      "max": 1000,
      "percentage": 45.0,
      "resetDate": "2025-12-01T00:00:00.000Z",
      "canAddMore": true
    },
    "activeCourses": {
      "current": 3,
      "max": 10,
      "percentage": 30.0,
      "canAddMore": true
    }
  }
}
```

### Response Errors

**401 Unauthorized:**
```json
{
  "statusCode": 401,
  "error": "Unauthorized",
  "message": "Token inválido ou expirado"
}
```

**403 Forbidden:**
```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "Apenas administradores podem acessar informações de cobrança"
}
```

**500 Internal Server Error:**
```json
{
  "statusCode": 500,
  "error": "Internal Server Error",
  "message": "Erro ao buscar plano atual"
}
```

---

## 2. GET /api/billing/payments

Lista histórico de pagamentos do tenant com paginação e filtros opcionais.

### Request

**Headers:**
```http
Authorization: Bearer <jwt_token>
```

**Query Parameters:**

| Param | Tipo | Obrigatório | Default | Descrição |
|-------|------|-------------|---------|-----------|
| `status` | string | Não | - | Filtrar por status: `PENDING`, `RECEIVED`, `OVERDUE`, `CANCELLED` |
| `limit` | number | Não | 50 | Máximo de registros por página (1-100) |
| `offset` | number | Não | 0 | Offset para paginação |

**Exemplo:**
```http
GET /api/billing/payments?status=PENDING&limit=20&offset=0
```

### Response Success (200 OK)

```json
{
  "payments": [
    {
      "id": "pay_abc123def456",
      "amount": 299.00,
      "status": "RECEIVED",
      "paymentMethod": "PIX",
      "dueDate": "2025-11-15T00:00:00.000Z",
      "paymentDate": "2025-11-14T10:30:45.123Z",
      "invoiceUrl": "https://asaas.com/api/v3/invoices/abc123",
      "bankSlipUrl": null,
      "pixQrCode": null,
      "description": "Mensalidade - Novembro 2025",
      "createdAt": "2025-11-01T00:00:00.000Z",
      "updatedAt": "2025-11-14T10:30:45.123Z"
    },
    {
      "id": "pay_def456ghi789",
      "amount": 299.00,
      "status": "PENDING",
      "paymentMethod": "BOLETO",
      "dueDate": "2025-12-15T00:00:00.000Z",
      "paymentDate": null,
      "invoiceUrl": "https://asaas.com/api/v3/invoices/def456",
      "bankSlipUrl": "https://asaas.com/api/v3/boletos/def456",
      "pixQrCode": null,
      "description": "Mensalidade - Dezembro 2025",
      "createdAt": "2025-12-01T00:00:00.000Z",
      "updatedAt": "2025-12-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 150,
    "limit": 50,
    "offset": 0,
    "hasMore": true
  }
}
```

### Response Errors

**400 Bad Request:**
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Parâmetro 'limit' deve ser entre 1 e 100"
}
```

**401 Unauthorized:** (ver exemplo anterior)
**403 Forbidden:** (ver exemplo anterior)

---

## 3. GET /api/billing/pending-invoices

Lista apenas faturas pendentes (status `PENDING` ou `OVERDUE`) do tenant.

### Request

**Headers:**
```http
Authorization: Bearer <jwt_token>
```

**Query Parameters:** Nenhum

### Response Success (200 OK)

```json
{
  "invoices": [
    {
      "id": "pay_overdue123",
      "amount": 299.00,
      "status": "OVERDUE",
      "dueDate": "2025-10-15T00:00:00.000Z",
      "description": "Mensalidade - Outubro 2025",
      "daysOverdue": 30,
      "canPay": true
    },
    {
      "id": "pay_pending456",
      "amount": 299.00,
      "status": "PENDING",
      "dueDate": "2025-12-15T00:00:00.000Z",
      "description": "Mensalidade - Dezembro 2025",
      "daysOverdue": 0,
      "canPay": true
    }
  ],
  "summary": {
    "totalPending": 2,
    "totalOverdue": 598.00,
    "oldestDueDate": "2025-10-15T00:00:00.000Z"
  }
}
```

**Nota:** `canPay` é `false` se o pagamento já está em processo de confirmação (evita duplicatas).

### Response Errors

**401 Unauthorized:** (ver exemplo anterior)
**403 Forbidden:** (ver exemplo anterior)

---

## 4. POST /api/billing/upgrade

Realiza upgrade de plano com cálculo automático de pro-rata. Retorna dados para pagamento (PIX/Boleto) ou confirma imediatamente (Cartão de Crédito).

### Request

**Headers:**
```http
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

**Body:**

```json
{
  "newPlanId": "cm4a8b9c0d1e2f3g4h5i6j7k",
  "paymentMethod": "PIX",
  "creditCard": {
    "holderName": "João Silva",
    "number": "4111111111111111",
    "expiryMonth": "12",
    "expiryYear": "2027",
    "ccv": "123"
  }
}
```

**Campos:**

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `newPlanId` | string | Sim | ID do novo plano (deve ser mais caro que o atual) |
| `paymentMethod` | enum | Sim | `PIX`, `BOLETO`, ou `CREDIT_CARD` |
| `creditCard` | object | Condicional | Obrigatório se `paymentMethod = CREDIT_CARD` |
| `creditCard.holderName` | string | - | Nome do titular do cartão |
| `creditCard.number` | string | - | Número do cartão (13-19 dígitos) |
| `creditCard.expiryMonth` | string | - | Mês de validade (01-12) |
| `creditCard.expiryYear` | string | - | Ano de validade (YYYY) |
| `creditCard.ccv` | string | - | Código de segurança (3-4 dígitos) |

### Response Success (200 OK)

**Para PIX ou Boleto:**
```json
{
  "success": true,
  "payment": {
    "id": "pay_upgrade789abc",
    "amount": 149.50,
    "status": "PENDING",
    "dueDate": "2025-11-21T00:00:00.000Z",
    "pixQrCode": "00020126580014br.gov.bcb.pix0136...",
    "pixCopyPaste": "00020126580014br.gov.bcb.pix0136...",
    "bankSlipUrl": null
  },
  "proRataDetails": {
    "currentPlan": "Básico Mensal",
    "currentPlanPrice": 99.00,
    "newPlan": "Profissional Mensal",
    "newPlanPrice": 299.00,
    "daysRemaining": 15,
    "totalDays": 30,
    "prorataAmount": 149.50,
    "calculation": "(R$ 299,00 - R$ 99,00) × (15 dias / 30 dias) = R$ 149,50",
    "nextBillingDate": "2025-12-01T00:00:00.000Z"
  },
  "message": "Upgrade iniciado. Aguardando confirmação do pagamento."
}
```

**Para Cartão de Crédito (confirmação imediata):**
```json
{
  "success": true,
  "payment": {
    "id": "pay_upgrade789abc",
    "amount": 149.50,
    "status": "CONFIRMED",
    "paymentDate": "2025-11-14T15:45:30.123Z"
  },
  "proRataDetails": { ... },
  "message": "Upgrade realizado com sucesso! Seu plano foi atualizado.",
  "newPlan": {
    "id": "cm4a8b9c0d1e2f3g4h5i6j7k",
    "name": "Profissional Mensal",
    "features": { ... }
  }
}
```

### Response Errors

**400 Bad Request - Upgrade Inválido:**
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Upgrade não permitido. O novo plano deve ser mais caro que o plano atual.",
  "code": "UPGRADE_NOT_ALLOWED",
  "details": {
    "currentPlanPrice": 299.00,
    "newPlanPrice": 99.00,
    "reason": "downgrade_not_supported"
  }
}
```

**400 Bad Request - Endereço Incompleto (Cartão):**
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Endereço incompleto para pagamento com cartão de crédito",
  "missingFields": ["zipCode", "street", "number"]
}
```

**400 Bad Request - Validação Zod:**
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Dados inválidos",
  "validation": {
    "creditCard.number": "Número de cartão inválido",
    "creditCard.expiryMonth": "Mês deve estar entre 01 e 12"
  }
}
```

**429 Too Many Requests:**
```json
{
  "statusCode": 429,
  "error": "Too Many Requests",
  "message": "Limite de 10 requisições por minuto excedido. Tente novamente em 30 segundos."
}
```

**503 Service Unavailable - ASAAS Timeout:**
```json
{
  "statusCode": 503,
  "error": "Service Unavailable",
  "message": "Erro ao comunicar com o gateway de pagamento. Tente novamente em instantes.",
  "code": "ASAAS_TIMEOUT"
}
```

---

## 5. POST /api/billing/pay-invoice/:invoiceId

Paga uma fatura pendente via método de pagamento selecionado.

### Request

**Headers:**
```http
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

**Path Parameters:**

| Param | Tipo | Descrição |
|-------|------|-----------|
| `invoiceId` | string | ID da fatura (payment) a ser paga |

**Body:**

```json
{
  "paymentMethod": "BOLETO",
  "creditCard": {
    "holderName": "Maria Santos",
    "number": "5500000000000004",
    "expiryMonth": "06",
    "expiryYear": "2028",
    "ccv": "456"
  }
}
```

**Campos:**

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `paymentMethod` | enum | Sim | `PIX`, `BOLETO`, ou `CREDIT_CARD` |
| `creditCard` | object | Condicional | Obrigatório se `paymentMethod = CREDIT_CARD` |

### Response Success (200 OK)

**Para PIX:**
```json
{
  "success": true,
  "payment": {
    "id": "pay_invoice456def",
    "amount": 299.00,
    "status": "PENDING",
    "dueDate": "2025-11-15T00:00:00.000Z",
    "pixQrCode": "00020126580014br.gov.bcb.pix...",
    "pixCopyPaste": "00020126580014br.gov.bcb.pix...",
    "bankSlipUrl": null
  },
  "message": "QR Code PIX gerado com sucesso. Escaneie para pagar."
}
```

**Para Boleto:**
```json
{
  "success": true,
  "payment": {
    "id": "pay_invoice456def",
    "amount": 299.00,
    "status": "PENDING",
    "dueDate": "2025-11-15T00:00:00.000Z",
    "pixQrCode": null,
    "pixCopyPaste": null,
    "bankSlipUrl": "https://asaas.com/api/v3/boletos/invoice456"
  },
  "message": "Boleto gerado com sucesso. Clique para baixar."
}
```

**Para Cartão (confirmação imediata):**
```json
{
  "success": true,
  "payment": {
    "id": "pay_invoice456def",
    "amount": 299.00,
    "status": "CONFIRMED",
    "paymentDate": "2025-11-14T16:20:15.456Z"
  },
  "message": "Pagamento confirmado com sucesso! Sua assinatura foi reativada."
}
```

### Response Errors

**400 Bad Request - Fatura Já Paga:**
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Esta fatura já foi paga",
  "code": "INVOICE_ALREADY_PAID",
  "paymentDate": "2025-11-14T10:30:45.123Z"
}
```

**404 Not Found - Fatura Não Encontrada:**
```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Fatura não encontrada",
  "code": "INVOICE_NOT_FOUND"
}
```

**403 Forbidden - Acesso Negado:**
```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "Você não tem permissão para pagar esta fatura. Ela pertence a outro tenant.",
  "code": "FORBIDDEN_INVOICE_ACCESS"
}
```

---

## 6. Códigos de Status HTTP

| Status | Descrição | Quando Usar |
|--------|-----------|-------------|
| 200 | OK | Operação bem-sucedida |
| 400 | Bad Request | Validação falhou, dados inválidos, operação inválida |
| 401 | Unauthorized | Token ausente, inválido ou expirado |
| 402 | Payment Required | Tenant com assinatura vencida (bloqueio) |
| 403 | Forbidden | Usuário não tem permissão (role insuficiente ou acesso a recurso de outro tenant) |
| 404 | Not Found | Recurso não encontrado (plano, fatura, etc) |
| 429 | Too Many Requests | Rate limit excedido |
| 500 | Internal Server Error | Erro inesperado no servidor |
| 503 | Service Unavailable | Gateway de pagamento (ASAAS) indisponível |

---

## 7. Códigos de Erro Customizados

| Código | Status HTTP | Descrição |
|--------|-------------|-----------|
| `PAYMENT_REQUIRED` | 402 | Tenant com assinatura vencida |
| `UPGRADE_NOT_ALLOWED` | 400 | Upgrade inválido (downgrade, plano igual, etc) |
| `INVOICE_ALREADY_PAID` | 400 | Fatura já foi paga anteriormente |
| `INVOICE_NOT_FOUND` | 404 | Fatura não existe no banco |
| `FORBIDDEN_INVOICE_ACCESS` | 403 | Tentativa de acessar fatura de outro tenant |
| `ASAAS_TIMEOUT` | 503 | Timeout ao comunicar com ASAAS |
| `ASAAS_CONFIG_MISSING` | 503 | Configuração do ASAAS não encontrada |
| `MISSING_ADDRESS_FOR_CARD` | 400 | Endereço incompleto para pagamento com cartão |

---

## 8. Autenticação e Autorização

### JWT Token

**Header esperado:**
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Payload do Token:**
```json
{
  "userId": "cm1a2b3c4d5e6f7g8h9i0j",
  "email": "admin@clinicaexemplo.com.br",
  "name": "João Administrador",
  "role": "ADMIN",
  "tenantId": "cm2k3l4m5n6o7p8q9r0s1t",
  "iat": 1700000000,
  "exp": 1700604800
}
```

**Validação:**
- Token extraído do header `Authorization: Bearer <token>`
- Verificado com secret do JWT (7 dias de validade)
- User.tenantId validado em todas operações (multi-tenant isolation)

### Controle de Acesso por Role

| Endpoint | SUPER_ADMIN | ADMIN | EQUIPE | PACIENTE |
|----------|-------------|-------|--------|----------|
| GET /current-plan | ✅ | ✅ | ❌ | ❌ |
| GET /payments | ✅ | ✅ | ❌ | ❌ |
| GET /pending-invoices | ✅ | ✅ | ❌ | ❌ |
| POST /upgrade | ✅ | ✅ | ❌ | ❌ |
| POST /pay-invoice | ✅ | ✅ | ❌ | ❌ |

**Nota:** SUPER_ADMIN pode acessar billing de qualquer tenant (bypass de tenantId).

---

## 9. Rate Limiting

| Endpoint | Limite | Janela | Ação ao Exceder |
|----------|--------|--------|-----------------|
| GET /current-plan | 60 req | 1 minuto | 429 Too Many Requests |
| GET /payments | 60 req | 1 minuto | 429 Too Many Requests |
| GET /pending-invoices | 60 req | 1 minuto | 429 Too Many Requests |
| POST /upgrade | 10 req | 1 minuto | 429 Too Many Requests + log de alerta |
| POST /pay-invoice | 10 req | 1 minuto | 429 Too Many Requests + log de alerta |

**Justificativa:**
- GET endpoints: Alta frequência permitida (leitura)
- POST endpoints: Baixa frequência (operações financeiras críticas)

---

## 10. Exemplos de Uso (Curl)

### 10.1 Visualizar Plano Atual

```bash
curl -X GET https://www.avertum.com.br/api/billing/current-plan \
  -H "Authorization: Bearer <jwt_token>"
```

### 10.2 Listar Pagamentos (filtrar pendentes)

```bash
curl -X GET "https://www.avertum.com.br/api/billing/payments?status=PENDING&limit=20" \
  -H "Authorization: Bearer <jwt_token>"
```

### 10.3 Fazer Upgrade via PIX

```bash
curl -X POST https://www.avertum.com.br/api/billing/upgrade \
  -H "Authorization: Bearer <jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "newPlanId": "cm4a8b9c0d1e2f3g4h5i6j7k",
    "paymentMethod": "PIX"
  }'
```

### 10.4 Pagar Fatura via Boleto

```bash
curl -X POST https://www.avertum.com.br/api/billing/pay-invoice/pay_overdue123 \
  -H "Authorization: Bearer <jwt_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentMethod": "BOLETO"
  }'
```

---

## 11. Webhooks (ASAAS → Backend)

**Endpoint:** `POST /api/webhooks/asaas` (já existe)

### Evento: PAYMENT_RECEIVED

**Payload do ASAAS:**
```json
{
  "event": "PAYMENT_RECEIVED",
  "payment": {
    "id": "pay_abc123",
    "status": "RECEIVED",
    "value": 149.50,
    "customer": "cus_def456",
    "subscription": "sub_ghi789",
    "paymentDate": "2025-11-14T15:45:30.000Z"
  }
}
```

**Ação no Backend:**
1. Buscar payment no banco via `asaasId`
2. Validar que status atual é `PENDING`
3. Iniciar transação Prisma:
   - Atualizar payment.status = `RECEIVED`
   - Se for upgrade: Atualizar tenant.planId
   - Cancelar subscription antiga + criar nova
   - Atualizar tenant.subscriptionStatus = `ACTIVE`
4. Enviar email de confirmação ao cliente
5. Criar log de auditoria

---

## 12. Testes de Integração

### 12.1 Casos de Teste

| Caso | Request | Response Esperado |
|------|---------|-------------------|
| Upgrade válido (PIX) | POST /upgrade + PIX | 200 OK + pixQrCode |
| Upgrade inválido (downgrade) | POST /upgrade (cheaper plan) | 400 UPGRADE_NOT_ALLOWED |
| Upgrade sem auth | POST /upgrade (no token) | 401 Unauthorized |
| Upgrade por EQUIPE | POST /upgrade (role=EQUIPE) | 403 Forbidden |
| Pagar fatura já paga | POST /pay-invoice (status=RECEIVED) | 400 INVOICE_ALREADY_PAID |
| Visualizar plano (tenant OVERDUE) | GET /current-plan | 200 OK (ainda exibe dados) |
| Login com tenant OVERDUE | POST /auth/login | 402 Payment Required |

---

## 13. Versionamento da API

**Versão Atual:** v1 (implícita na URL base)

**Futuras Versões:**
- v2 pode incluir: `/api/v2/billing/...`
- Breaking changes devem sempre incrementar versão major

---

## APÊNDICE: Schema Zod (Validação)

### UpgradeSchema

```typescript
const UpgradeSchema = z.object({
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
```

### PayInvoiceSchema

```typescript
const PayInvoiceSchema = z.object({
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
```

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Backend Architect Agent
