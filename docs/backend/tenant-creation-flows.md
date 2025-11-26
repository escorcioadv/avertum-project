# Fluxos de Criação de Tenants

**Data:** 2025-11-14
**Versão:** 1.0
**Autor:** Claude Code

---

## Visão Geral

Existem 3 fluxos distintos para criação de tenants no Avertum SaaS, cada um com comportamentos diferentes em relação ao status inicial e integração com ASAAS.

---

## Fluxo 1: Checkout Público (Novos Clientes)

**Endpoint:** `POST /api/checkout`
**Autenticação:** Não requerida (público)
**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

### Comportamento

#### Para Planos Gratuitos (R$ 0,00)
```typescript
// Linhas 446-575
if (isFree) {
  tenant = {
    status: 'ACTIVE',
    subscriptionStatus: 'ACTIVE'
  }
  user = {
    status: 'ACTIVE'
  }
  // Retorna imediatamente com setupPasswordToken
}
```

**Status final:** ACTIVE
**Subscription:** Não criada no ASAAS
**Usuário:** ACTIVE

---

#### Para Planos Pagos - PIX/Boleto
```typescript
// Linhas 655-960
tenant = {
  status: 'TRIAL',
  subscriptionStatus: 'TRIAL'
}
user = {
  status: 'INACTIVE'
}

// Criar subscription no ASAAS
subscription = asaasService.createSubscription(...)

// Salvar payment no banco local
payment = {
  status: 'PENDING',
  tenantId: tenant.id,
  asaasId: asaasPayment.id
}

// Retornar QR Code PIX ou boleto
return {
  requiresPaymentConfirmation: true,
  payment: { pixQrCode, pixCopyPaste, bankSlipUrl }
}
```

**Status inicial:** TRIAL
**Subscription:** Criada no ASAAS (PENDING)
**Usuário:** INACTIVE
**Ativação:** Quando webhook receber confirmação OU via `POST /api/payments/:id/confirm`

---

#### Para Planos Pagos - Cartão de Crédito

**Ambiente Sandbox:**
```typescript
// Linhas 969-1001
if (isSandbox) {
  // Ativar imediatamente (ASAAS sandbox não confirma cartões automaticamente)
  tenant = { status: 'ACTIVE', subscriptionStatus: 'ACTIVE' }
  user = { status: 'ACTIVE' }
}
```

**Ambiente Produção:**
```typescript
// Linhas 1003-1040
// Aguardar confirmação do ASAAS (polling)
paymentConfirmation = await waitForPaymentConfirmation(subscription.id)

if (paymentConfirmation) {
  tenant = { status: 'ACTIVE', subscriptionStatus: 'ACTIVE' }
  user = { status: 'ACTIVE' }
}
```

**Status inicial:** TRIAL
**Subscription:** Criada no ASAAS
**Usuário:** INACTIVE
**Ativação:** Imediata em sandbox | Após polling em produção

---

## Fluxo 2: Admin Cria Tenant Manualmente

**Endpoint:** `POST /api/tenants`
**Autenticação:** SUPER_ADMIN obrigatório
**Arquivo:** `/var/www/avertum/backend/src/modules/tenant/tenant-service.ts`

### Comportamento

```typescript
// Linhas 53-64
tenant = {
  status: data.status || 'ACTIVE',  // Padrão: ACTIVE
  planId: data.planId,
  // NÃO cria subscription no ASAAS
  // NÃO cria payment
  // NÃO cria usuários
}
```

**Status inicial:** Definido pelo admin (padrão: ACTIVE)
**Subscription:** Não criada
**Usuário:** Não criado (admin deve criar separadamente)
**Integração ASAAS:** Nenhuma

### Casos de Uso

1. **Demos/Trials:** Admin cria tenant com status TRIAL sem pagamento
2. **Parceiros:** Admin cria tenant ACTIVE com plano customizado
3. **Migrações:** Admin cria tenant com dados históricos
4. **Testes:** Admin cria tenants para QA

---

## Fluxo 3: Usuário Autenticado Cria Subscription

**Endpoint:** `POST /api/subscription`
**Autenticação:** Usuário autenticado obrigatório
**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

### Comportamento

```typescript
// Linhas 1258-1333
// Tenant JÁ EXISTE (criado anteriormente pelo admin ou outro processo)

// Criar ou atualizar cliente no ASAAS
asaasService.createOrUpdateCustomer(...)

// Criar subscription
subscription = asaasService.createSubscription(...)

// Atualizar tenant
tenant = {
  subscriptionStatus: 'ACTIVE',
  status: 'ACTIVE',
  planId: plan.id,
  subscriptionId: subscription.id
}

// Se PIX/Boleto, salvar payment
if (paymentMethod !== 'CREDIT_CARD') {
  payment = { status: 'PENDING' }
}
```

**Status inicial:** Tenant já existe
**Status final:** ACTIVE (imediatamente)
**Subscription:** Criada no ASAAS
**Payment:** Criado se PIX/Boleto (mas tenant já fica ACTIVE)

### Casos de Uso

1. **Upgrade de plano gratuito:** Usuário em trial decide assinar
2. **Reativação:** Tenant cancelado decide voltar
3. **Troca de plano:** Tenant muda de plano

---

## Confirmação de Pagamento

### Webhook Automático

**Endpoint:** `POST /api/webhooks/asaas`
**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

```typescript
// Linhas 1463-1494
asaasService.processWebhook(event.event, event)

// Dentro de processWebhook:
if (event === 'PAYMENT_RECEIVED') {
  payment.status = 'RECEIVED'
  tenant.status = 'ACTIVE'
  tenant.subscriptionStatus = 'ACTIVE'
  users.status = 'ACTIVE' (where status = 'INACTIVE')
}
```

---

### Confirmação Manual

**Endpoint:** `POST /api/payments/:id/confirm`
**Autenticação:** Pública (sem auth)
**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

```typescript
// Linhas 1611-1730
// Buscar payment no banco local
payment = await prisma.payment.findFirst({ where: { asaasId } })

// Verificar status no ASAAS
asaasPayment = await asaasService.getPaymentStatus(asaasPaymentId)

if (asaasPayment.status === 'RECEIVED' || 'CONFIRMED') {
  await prisma.$transaction(async (tx) => {
    // 1. Atualizar payment
    tx.payment.update({ status: 'RECEIVED' })

    // 2. Ativar tenant
    tx.tenant.update({ status: 'ACTIVE', subscriptionStatus: 'ACTIVE' })

    // 3. Ativar usuários INACTIVE
    tx.user.updateMany({
      where: { tenantId, status: 'INACTIVE' },
      data: { status: 'ACTIVE' }
    })
  })
}
```

**Uso:** Frontend faz polling após exibir QR Code PIX e chama `/confirm` quando detecta mudança

---

### Simulação de Pagamento (Sandbox)

**Endpoint:** `POST /api/payments/:id/simulate-receipt`
**Autenticação:** Pública (mas só funciona em sandbox)
**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

```typescript
// Linhas 1811-1948
// Apenas sandbox
if (config.environment !== 'sandbox') {
  return 403
}

// Simular recebimento no ASAAS
asaasPayment = await asaasService.simulatePaymentReceipt(asaasPaymentId)

// Ativar tenant e users (mesmo código do /confirm)
```

**Uso:** Testes automatizados e QA em sandbox

---

## Comparação de Status por Fluxo

| Fluxo | Status Inicial | Subscription ASAAS | Payment Local | Ativação |
|-------|----------------|-------------------|---------------|----------|
| **Checkout Grátis** | ACTIVE | ❌ Não | ❌ Não | Imediata |
| **Checkout PIX/Boleto** | TRIAL | ✅ PENDING | ✅ PENDING | Webhook/Manual |
| **Checkout Cartão (Sandbox)** | ACTIVE | ✅ Sim | ❌ Não | Imediata |
| **Checkout Cartão (Produção)** | TRIAL → ACTIVE | ✅ Sim | ❌ Não | Polling |
| **Admin Manual** | Definido pelo admin | ❌ Não | ❌ Não | N/A |
| **Subscription Autenticada** | ACTIVE | ✅ Sim | ✅ Se PIX/Boleto | Imediata |

---

## Máquina de Estados do Tenant

```mermaid
stateDiagram-v2
    [*] --> TRIAL: Checkout PIX/Boleto
    [*] --> ACTIVE: Checkout Grátis
    [*] --> ACTIVE: Checkout Cartão (Sandbox)
    [*] --> ACTIVE: Admin Manual

    TRIAL --> ACTIVE: Webhook PAYMENT_RECEIVED
    TRIAL --> ACTIVE: POST /payments/:id/confirm
    TRIAL --> ACTIVE: Polling (Cartão Produção)

    ACTIVE --> SUSPENDED: Admin/Sistema
    ACTIVE --> CANCELLED: Admin/Cliente

    SUSPENDED --> ACTIVE: Admin/Pagamento
    CANCELLED --> ACTIVE: Reativação
```

---

## Logs Importantes

### Criação de Tenant no Checkout
```
[checkout] User created for paid plan - awaiting payment confirmation
{
  userId: "cm...",
  userStatus: "INACTIVE",
  tenantId: "cm...",
  tenantStatus: "TRIAL",
  tenantSubscriptionStatus: "TRIAL",
  paymentMethod: "PIX"
}
```

### Confirmação de Pagamento
```
[payment-routes] ✅ Payment confirmed, tenant and users activated!
{
  paymentId: "pm_...",
  tenantId: "cm...",
  status: "ACTIVE"
}
```

---

## Segurança e Auditoria

### Campos LGPD Obrigatórios

- `privacyConsent` → Criado em TODOS os fluxos
- `grantedBy` → Registra quem concedeu acesso
- `ipAddress` → IP do usuário na criação
- `userAgent` → Navegador/device

### Isolamento Multi-Tenant

- Todos os payments têm `tenantId`
- Confirmação valida `tenantId` antes de ativar
- Usuários ativados apenas do tenant correto

---

## Troubleshooting

### Tenant ficou TRIAL mas pagamento foi confirmado

**Causa:** Webhook não chegou ou falhou
**Solução:** Chamar `POST /api/payments/:id/confirm` manualmente

### Usuário não consegue fazer login após checkout PIX

**Causa:** Payment ainda PENDING
**Solução:** Aguardar confirmação ou chamar `/confirm`

### Admin criou tenant mas não tem usuários

**Causa:** Fluxo manual não cria usuários
**Solução:** Criar usuários via `POST /api/users` ou pelo painel

---

## Próximos Passos

1. [ ] Adicionar timeout para TRIAL (ex: 7 dias)
2. [ ] Implementar email de boas-vindas após ativação
3. [ ] Dashboard admin para listar payments PENDING
4. [ ] Webhook retry automático com exponential backoff

---

**Última atualização:** 2025-11-14
**Revisado por:** Claude Code
**Status:** ✅ Validado em produção
