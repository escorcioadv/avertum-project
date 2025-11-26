# Threat Model - Billing Module

**Versão:** 1.0.0
**Data:** 2025-11-14
**Metodologia:** STRIDE (Microsoft)
**Owner:** Security Architect + Backend Architect

---

## 1. Visão Geral do Sistema

### 1.1 Componentes do Billing Module

```mermaid
graph LR
    subgraph "External"
        Attacker[Attacker]
        User[Legitimate User]
        ASAAS[ASAAS Gateway]
    end

    subgraph "Frontend"
        BillingUI[Billing UI]
    end

    subgraph "Backend"
        BillingAPI[Billing API]
        AuthPlugin[Auth Plugin]
    end

    subgraph "Data"
        PaymentDB[(Payment DB)]
        TenantDB[(Tenant DB)]
        AuditLog[(Audit Log)]
    end

    User --> BillingUI
    Attacker -.->|Attack Vector| BillingUI
    Attacker -.->|Attack Vector| BillingAPI
    BillingUI --> BillingAPI
    BillingAPI --> AuthPlugin
    BillingAPI --> PaymentDB
    BillingAPI --> TenantDB
    BillingAPI --> AuditLog
    BillingAPI --> ASAAS
    ASAAS --> BillingAPI
```

### 1.2 Ativos Críticos (Assets)

| Asset | Criticidade | Descrição |
|-------|-------------|-----------|
| Payment Data | **Crítica** | Dados de cartão de crédito, valores, transações |
| Tenant Plan Data | Alta | Informações de planos, limites, uso |
| Pro-Rata Calculations | Alta | Cálculos financeiros devem ser precisos |
| JWT Tokens | **Crítica** | Acesso a operações financeiras |
| ASAAS Credentials | **Crítica** | API Key para gateway de pagamento |
| Billing Audit Logs | Alta | Compliance LGPD Art. 37 |

---

## 2. Análise STRIDE

### 2.1 Spoofing (Falsificação de Identidade)

#### Ameaça S1: Acesso não autorizado a billing de outro tenant

**Descrição:**
Atacante tenta acessar `/api/billing/current-plan` ou `/api/billing/upgrade` de outro tenant modificando JWT token ou fazendo request com credenciais de outro usuário.

**Impacto:**
- **Alto:** Vazamento de dados financeiros sensíveis
- **Crítico:** Possibilidade de fazer upgrade em nome de outro tenant

**Vetor de Ataque:**
1. Atacante captura JWT de tenant A
2. Tenta fazer upgrade em tenant B modificando payload do request

**Mitigação:**
- ✅ **Validar tenantId do JWT em TODAS operações** (multi-tenant isolation)
- ✅ **Middleware de autenticação obrigatório** (`preHandler: [authenticate, tenantContext]`)
- ✅ **Validação explícita em service layer:**
  ```typescript
  if (payment.tenantId !== request.user.tenantId) {
    throw new ForbiddenError('Access denied to this resource')
  }
  ```
- ✅ **Rate limiting agressivo** (10 req/min para operações financeiras)

**Status:** ✅ **Mitigado**

---

#### Ameaça S2: Replay attack de token JWT

**Descrição:**
Atacante captura JWT válido e tenta reutilizá-lo após expiração ou logout.

**Impacto:**
- **Médio:** Acesso temporário a billing (até expiração do token)

**Vetor de Ataque:**
1. Atacante intercepta JWT em rede pública (sem HTTPS)
2. Reutiliza token antes de expirar (7 dias de validade)

**Mitigação:**
- ✅ **HTTPS obrigatório** (TLS 1.3)
- ✅ **Token blacklist** (revogação manual via `/api/auth/logout`)
- ⚠️ **Token validity = 7 dias** (considerar reduzir para 24h em operações financeiras)
- ✅ **Refresh token rotation** (evita reutilização)

**Recomendação Adicional:**
- Implementar **short-lived tokens para billing** (1h validity) + refresh automático
- Exigir re-autenticação antes de upgrade/pagamento de alto valor

**Status:** ⚠️ **Parcialmente Mitigado** (considerar token curto para billing)

---

### 2.2 Tampering (Adulteração de Dados)

#### Ameaça T1: Manipulação de valores pro-rata

**Descrição:**
Atacante tenta modificar valor calculado de pro-rata enviando `amount` alterado no request de upgrade.

**Impacto:**
- **Crítico:** Perda financeira direta (pagar menos que o devido)

**Vetor de Ataque:**
1. Frontend calcula pro-rata = R$ 150
2. Atacante intercepta request e modifica para `amount: 50`
3. Backend aceita valor manipulado

**Mitigação:**
- ✅ **NUNCA confiar em valores do frontend** - backend SEMPRE recalcula pro-rata
- ✅ **Validação de negócio no backend:**
  ```typescript
  // ❌ ERRADO - confia no frontend
  const amount = request.body.amount

  // ✅ CORRETO - recalcula no backend
  const amount = calculateProRata(currentPlan, newPlan, daysRemaining)
  ```
- ✅ **Audit log de todos cálculos:**
  ```typescript
  app.log.info({
    msg: '[billing] Pro-rata calculated',
    tenantId,
    oldPlanPrice: 99.00,
    newPlanPrice: 299.00,
    daysRemaining: 15,
    totalDays: 30,
    calculatedProRata: 149.50
  })
  ```

**Status:** ✅ **Mitigado**

---

#### Ameaça T2: SQL Injection via tenantId

**Descrição:**
Atacante tenta injetar SQL via query parameter ou body field que seja usado em raw SQL.

**Impacto:**
- **Crítico:** Vazamento de dados de todos tenants, alteração de payments

**Vetor de Ataque:**
```http
GET /api/billing/payments?tenantId=abc' OR '1'='1
```

**Mitigação:**
- ✅ **Usar APENAS Prisma ORM** (queries parametrizadas automáticas)
- ✅ **NUNCA usar raw SQL** (`prisma.$executeRawUnsafe`) com inputs não sanitizados
- ✅ **Validação Zod de todos inputs:**
  ```typescript
  const ParamsSchema = z.object({
    tenantId: z.string().cuid() // Apenas formato CUID válido
  })
  ```

**Status:** ✅ **Mitigado**

---

### 2.3 Repudiation (Repúdio)

#### Ameaça R1: Negação de upgrade não autorizado

**Descrição:**
Usuário faz upgrade sem autorização do admin e depois nega ter feito a ação.

**Impacto:**
- **Médio:** Disputa de cobrança, chargebacks

**Vetor de Ataque:**
1. Usuário com role EQUIPE consegue acessar `/api/billing/upgrade` (falha de ACL)
2. Faz upgrade indevido
3. Admin reclama que não autorizou

**Mitigação:**
- ✅ **Controle de acesso rígido:**
  ```typescript
  if (request.user.role !== 'ADMIN' && request.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenError('Apenas administradores podem fazer upgrade')
  }
  ```
- ✅ **Audit log completo:**
  ```typescript
  await prisma.billingAuditLog.create({
    data: {
      tenantId,
      userId: request.user.id,
      action: 'UPGRADE_PLAN',
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      details: {
        oldPlanId,
        newPlanId,
        proRataAmount,
        timestamp: new Date().toISOString()
      }
    }
  })
  ```
- ✅ **Email de confirmação ao admin** após upgrade

**Status:** ✅ **Mitigado**

---

#### Ameaça R2: Negação de pagamento confirmado

**Descrição:**
Cliente paga via PIX mas nega ter feito o pagamento (solicita chargeback).

**Impacto:**
- **Médio:** Perda financeira, fraude de pagamento

**Vetor de Ataque:**
1. Cliente paga R$ 299 via PIX
2. Webhook confirma pagamento
3. Cliente nega e solicita reembolso ao banco

**Mitigação:**
- ✅ **Logs imutáveis de webhook:**
  ```typescript
  app.log.info({
    msg: '[billing] Webhook PAYMENT_RECEIVED',
    asaasPaymentId,
    tenantId,
    amount,
    paymentDate,
    pixTransactionId: data.pixTransaction.id,
    timestamp: new Date().toISOString()
  })
  ```
- ✅ **Salvar payload completo do webhook** em `payment.metadata` (JSON)
- ✅ **ASAAS provê comprovante de pagamento** (link em `invoiceUrl`)
- ✅ **Audit trail completo** (BillingAuditLog)

**Status:** ✅ **Mitigado**

---

### 2.4 Information Disclosure (Vazamento de Informação)

#### Ameaça I1: Vazamento de dados de cartão de crédito

**Descrição:**
Atacante consegue acessar números de cartão salvos no banco de dados.

**Impacto:**
- **Crítico:** Vazamento de PCI-DSS data, multas LGPD

**Vetor de Ataque:**
1. SQL Injection ou acesso direto ao banco
2. Logs com dados sensíveis
3. Response API com creditCard.number

**Mitigação:**
- ✅ **NUNCA salvar dados de cartão no banco** - enviar direto para ASAAS
- ✅ **ASAAS tokeniza cartões** (backend nunca vê PAN completo)
- ✅ **Logs sanitizados:**
  ```typescript
  app.log.info({
    creditCard: {
      number: creditCard.number.substring(0, 4) + '****' + creditCard.number.slice(-4),
      ccv: '***'
    }
  })
  ```
- ✅ **Response não retorna dados de cartão:**
  ```typescript
  return {
    payment: {
      id,
      amount,
      status
      // ❌ creditCard: { ... } // NUNCA retornar
    }
  }
  ```

**Status:** ✅ **Mitigado**

---

#### Ameaça I2: Vazamento de plano de outros tenants

**Descrição:**
Atacante descobre preços e features de planos de outros tenants através de timing attacks ou response differences.

**Impacto:**
- **Baixo:** Informação competitiva vazada

**Vetor de Ataque:**
1. Request para `/api/billing/current-plan` com tenant A
2. Medir tempo de resposta
3. Inferir informações sobre o plano

**Mitigação:**
- ✅ **Validação de tenantId antes de qualquer query:**
  ```typescript
  if (tenantId !== request.user.tenantId) {
    throw new ForbiddenError() // Erro genérico, sem detalhes
  }
  ```
- ✅ **Response padronizada para erro (evitar timing attacks):**
  ```typescript
  // ❌ ERRADO - detalhes demais
  throw new Error('Tenant ABC123 has plan PRO but you requested BASIC')

  // ✅ CORRETO - erro genérico
  throw new ForbiddenError('Access denied')
  ```

**Status:** ✅ **Mitigado**

---

### 2.5 Denial of Service (Negação de Serviço)

#### Ameaça D1: Flood de requests de upgrade

**Descrição:**
Atacante envia milhares de requests de upgrade simultaneamente para sobrecarregar backend e ASAAS.

**Impacto:**
- **Alto:** Sistema de billing indisponível, perda de receita

**Vetor de Ataque:**
1. Script automatizado envia 1000 req/s para `/api/billing/upgrade`
2. Backend cria 1000 payments no ASAAS
3. ASAAS retorna 429 ou timeout
4. Backend fica indisponível

**Mitigação:**
- ✅ **Rate limiting agressivo:**
  ```typescript
  config: {
    rateLimit: {
      max: 10,          // 10 requests
      timeWindow: '1 minute',
      keyGenerator: (request) => request.user.tenantId // Por tenant
    }
  }
  ```
- ✅ **Circuit breaker para ASAAS** (protege backend)
- ✅ **Idempotência** (evita duplicatas mesmo com retry)
- ✅ **Cloudflare DDoS protection** (camada de rede)

**Status:** ✅ **Mitigado**

---

#### Ameaça D2: Webhook bombing (ASAAS)

**Descrição:**
Atacante envia milhares de webhooks falsos para `/api/webhooks/asaas` para sobrecarregar sistema.

**Impacto:**
- **Médio:** Backend ocupado processando webhooks falsos

**Vetor de Ataque:**
1. Atacante descobre URL do webhook (`/api/webhooks/asaas`)
2. Envia POST requests com payloads falsos
3. Backend processa cada webhook (queries no banco)

**Mitigação:**
- ✅ **Validação de assinatura HMAC SHA256:**
  ```typescript
  const signature = request.headers['asaas-signature']
  const valid = verifyWebhookSignature(signature, request.body, webhookSecret)

  if (!valid) {
    return reply.code(401).send({ error: 'Invalid signature' })
  }
  ```
- ✅ **Rate limiting em webhook endpoint** (100 req/min)
- ✅ **Whitelist de IPs do ASAAS** (firewall)
- ✅ **Idempotência** (evita processar webhook duplicado)

**Status:** ⚠️ **Parcialmente Mitigado** (validação de signature comentada temporariamente - REAPLICAR!)

---

### 2.6 Elevation of Privilege (Elevação de Privilégio)

#### Ameaça E1: EQUIPE consegue fazer upgrade

**Descrição:**
Usuário com role EQUIPE consegue acessar endpoint de upgrade e modificar plano do tenant.

**Impacto:**
- **Alto:** Alteração não autorizada de plano, perda financeira

**Vetor de Ataque:**
1. User com role EQUIPE obtém token JWT válido
2. Faz request para `POST /api/billing/upgrade`
3. Backend não valida role
4. Upgrade é processado

**Mitigação:**
- ✅ **Validação de role no preHandler:**
  ```typescript
  app.post('/api/billing/upgrade', {
    preHandler: [
      app.authenticate,
      app.tenantContext,
      requireRole(['ADMIN', 'SUPER_ADMIN'])
    ]
  }, handler)
  ```
- ✅ **Validação adicional no service:**
  ```typescript
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    await prisma.auditLog.create({
      data: {
        action: 'UNAUTHORIZED_UPGRADE_ATTEMPT',
        userId: user.id,
        severity: 'HIGH'
      }
    })
    throw new ForbiddenError('Acesso negado')
  }
  ```

**Status:** ✅ **Mitigado**

---

#### Ameaça E2: JWT payload manipulation (alg: none)

**Descrição:**
Atacante modifica algoritmo de JWT para "none" e remove assinatura, elevando role para ADMIN.

**Impacto:**
- **Crítico:** Acesso total ao sistema de billing

**Vetor de Ataque:**
```json
// Token original
{
  "alg": "HS256",
  "typ": "JWT"
}
{
  "userId": "abc123",
  "role": "EQUIPE"
}

// Token adulterado
{
  "alg": "none",
  "typ": "JWT"
}
{
  "userId": "abc123",
  "role": "ADMIN"  // ✅ ELEVADO
}
```

**Mitigação:**
- ✅ **Validação explícita de algoritmo:**
  ```typescript
  jwt.verify(token, secret, {
    algorithms: ['HS256'], // Apenas algoritmos permitidos
    ignoreNotBefore: false
  })
  ```
- ✅ **Rejeitar tokens sem assinatura:**
  ```typescript
  if (!token.split('.')[2]) {
    throw new UnauthorizedError('Invalid token format')
  }
  ```

**Status:** ✅ **Mitigado** (Fastify JWT já valida algoritmo)

---

## 3. Ameaças Específicas do Domínio

### 3.1 Ameaça: Fraude de Pro-Rata (Race Condition)

**Descrição:**
Usuário faz múltiplos upgrades simultâneos para explorar race condition no cálculo pro-rata.

**Cenário:**
1. Plano atual: Básico (R$ 99)
2. User clica "Upgrade para Profissional (R$ 299)" 5 vezes rapidamente
3. Backend processa 5 upgrades em paralelo
4. Cada um calcula pro-rata separadamente
5. User paga apenas 1x mas recebe 5 upgrades

**Impacto:** **Alto** - Perda financeira direta

**Mitigação:**
```typescript
// ✅ SOLUÇÃO: Validação de estado na transação
await prisma.$transaction(async (tx) => {
  // 1. Lock otimista - buscar tenant com versão atual
  const tenant = await tx.tenant.findUnique({
    where: { id: tenantId }
  })

  // 2. Verificar se já existe upgrade PENDING
  const pendingUpgrade = await tx.payment.findFirst({
    where: {
      tenantId,
      upgradeToPlan: { not: null },
      status: 'PENDING'
    }
  })

  if (pendingUpgrade) {
    throw new UpgradeNotAllowedError(
      'Upgrade já em andamento',
      'upgrade_in_progress'
    )
  }

  // 3. Criar payment apenas se não existe PENDING
  const payment = await tx.payment.create({ ... })

  return payment
})
```

**Status:** ✅ **Mitigado**

---

### 3.2 Ameaça: Webhook Spoofing (ASAAS)

**Descrição:**
Atacante envia webhook falso de pagamento confirmado para ativar tenant sem pagar.

**Cenário:**
```http
POST /api/webhooks/asaas
Content-Type: application/json

{
  "event": "PAYMENT_RECEIVED",
  "payment": {
    "id": "pay_fake123",  // ID falso
    "status": "RECEIVED",
    "value": 299.00
  }
}
```

**Impacto:** **Crítico** - Fraude de pagamento, perda de receita

**Mitigação:**
```typescript
// ✅ SOLUÇÃO 1: Validar assinatura HMAC
const signature = request.headers['asaas-signature']
const payload = JSON.stringify(request.body)
const expectedSignature = createHmac('sha256', webhookSecret)
  .update(payload)
  .digest('hex')

if (signature !== expectedSignature) {
  app.log.warn({
    msg: '[security] Invalid webhook signature',
    receivedSignature: signature,
    expectedSignature
  })
  return reply.code(401).send({ error: 'Invalid signature' })
}

// ✅ SOLUÇÃO 2: Verificar no ASAAS antes de ativar
const asaasPayment = await asaasService.getPaymentStatus(paymentId)

if (asaasPayment.status !== 'RECEIVED') {
  throw new Error('Payment not confirmed in ASAAS')
}
```

**Status:** ⚠️ **URGENTE** - Reativar validação de signature (estava comentada para debug!)

---

### 3.3 Ameaça: Chargeback Fraud

**Descrição:**
Cliente paga via cartão de crédito, recebe acesso, depois solicita chargeback ao banco.

**Impacto:** **Médio** - Perda de receita + taxa de chargeback

**Mitigação:**
- ✅ **Audit trail completo** (BillingAuditLog)
- ✅ **Email de confirmação** com termos de uso
- ✅ **ASAAS provê comprovante de transação**
- ⚠️ **Considerar análise de fraude** (ex: FraudLabs, MaxMind) para valores altos
- ⚠️ **Blacklist de CPF/CNPJ** após chargeback repetido

**Status:** ⚠️ **Parcialmente Mitigado** (considerar fraud detection)

---

## 4. Compliance LGPD

### 4.1 Ameaças à Privacidade

| Ameaça | Art. LGPD | Mitigação |
|--------|-----------|-----------|
| Vazamento de dados de pagamento | Art. 46 | Não salvar cartão, TLS obrigatório |
| Falta de auditoria de acesso | Art. 37 | BillingAuditLog com userId, IP, timestamp |
| Dados não anonimizados após cancelamento | Art. 16 | Implementar job de limpeza após 90 dias |
| Titular não consegue exportar dados | Art. 18 | Incluir billing data em export request |

---

## 5. OWASP Top 10 (2021)

### 5.1 Checklist de Mitigações

| OWASP Risk | Status | Mitigação Billing Module |
|------------|--------|--------------------------|
| A01 - Broken Access Control | ✅ | Multi-tenant validation, role checks, tenantId filtering |
| A02 - Cryptographic Failures | ✅ | TLS 1.3, HTTPS obrigatório, não salvar PAN de cartão |
| A03 - Injection | ✅ | Prisma ORM (parametrized queries), Zod validation |
| A04 - Insecure Design | ✅ | Threat modeling STRIDE, security by design |
| A05 - Security Misconfiguration | ⚠️ | Webhook signature comentada (CORRIGIR!) |
| A06 - Vulnerable Components | ✅ | Dependabot alerts, npm audit |
| A07 - Auth Failures | ✅ | JWT validation, rate limiting, blacklist |
| A08 - Software/Data Integrity | ✅ | Webhook signature, idempotência |
| A09 - Logging Failures | ✅ | Structured logs, audit trail, correlation IDs |
| A10 - SSRF | N/A | Não aplicável (não há server-side requests dinâmicos) |

---

## 6. Plano de Ação (Remediation)

### 6.1 Ações Imediatas (CRÍTICAS)

| # | Ação | Prioridade | ETA | Responsável |
|---|------|------------|-----|-------------|
| 1 | **Reativar validação de signature do webhook** | 🔴 Crítica | 1 dia | Backend Dev |
| 2 | Implementar fraud detection básico | 🟠 Alta | 1 semana | Backend Dev |
| 3 | Reduzir validade de JWT para 1h em billing | 🟠 Alta | 3 dias | Backend Dev |
| 4 | Adicionar whitelist de IPs ASAAS no firewall | 🟠 Alta | 2 dias | DevOps |

### 6.2 Ações de Médio Prazo

| # | Ação | Prioridade | ETA |
|---|------|------------|-----|
| 5 | Implementar 2FA para upgrades > R$ 500 | 🟡 Média | 2 semanas |
| 6 | Adicionar análise de anomalias (ML) | 🟡 Média | 1 mês |
| 7 | Penetration testing do módulo billing | 🟡 Média | 1 mês |
| 8 | Implementar blacklist de chargeback fraud | 🟡 Média | 2 semanas |

---

## 7. Testes de Segurança

### 7.1 Casos de Teste

| Caso | Tipo | Resultado Esperado |
|------|------|--------------------|
| Tentar upgrade com JWT de outro tenant | Access Control | 403 Forbidden |
| Modificar valor pro-rata no request body | Tampering | Backend recalcula (ignora valor) |
| Enviar webhook sem signature | Spoofing | 401 Unauthorized |
| Flood de 100 req/s em /upgrade | DoS | 429 Too Many Requests |
| SQL Injection em tenantId | Injection | Query parametrizada (sem efeito) |
| XSS em description de payment | Injection | Zod validation rejeita HTML |

---

## 8. Monitoramento de Segurança

### 8.1 Alertas Críticos

```typescript
// Alerta: Múltiplas tentativas de acesso não autorizado
if (failedAuthAttempts > 5 in 1 minute) {
  sendAlert('CRITICAL: Brute force attempt on billing API', {
    userId,
    tenantId,
    ip,
    attempts: failedAuthAttempts
  })
}

// Alerta: Webhook sem signature válida
if (invalidWebhookSignature) {
  sendAlert('HIGH: Invalid webhook signature received', {
    ip: request.ip,
    payload: request.body
  })
}

// Alerta: Tentativa de SQL injection detectada
if (inputContainsSQLKeywords(request.body)) {
  sendAlert('HIGH: Possible SQL injection attempt', {
    userId,
    input: request.body,
    endpoint: request.url
  })
}
```

---

## RESUMO EXECUTIVO

**Principais Riscos Identificados:**
1. 🔴 **Webhook signature desabilitada** (temporariamente) - REAPLICAR IMEDIATAMENTE
2. 🟠 **JWT validade longa** (7 dias) - considerar token curto para billing
3. 🟠 **Falta de fraud detection** - implementar análise básica

**Controles Implementados:**
- ✅ Multi-tenant isolation (tenantId em todas queries)
- ✅ Rate limiting agressivo (10 req/min)
- ✅ Audit trail completo (BillingAuditLog)
- ✅ Idempotência (evita duplicatas)
- ✅ Circuit breaker (protege contra ASAAS instável)
- ✅ Logging estruturado (correlation IDs)

**Postura de Segurança Geral:** ⚠️ **Boa, mas requer ações imediatas**

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Security Architect + Backend Architect
**Próxima revisão:** 2025-12-14 (30 dias)
