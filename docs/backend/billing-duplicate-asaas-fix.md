# Correção: Erro de Unique Constraint no campo asaasId

**Data:** 2025-11-14
**Módulo:** billing
**Arquivos modificados:** `/var/www/avertum/backend/src/modules/billing/billing-service.ts`

---

## Problema Identificado

Ao tentar fazer upgrade de plano ou pagar uma fatura, ocorria o erro:

```
Unique constraint failed on the fields: (`asaasId`)
```

### Causa Raiz

O fluxo de pagamento era:

1. Criar payment no banco (sem asaasId)
2. Criar cobrança no ASAAS
3. Atualizar payment com o asaasId retornado

**Problema:** Se o usuário tentasse novamente (timeout, erro de rede, clique duplo), o ASAAS retornava o mesmo ID de cobrança já existente, causando violação de unique constraint ao tentar atualizar o payment.

### Fluxo Problemático

```
Tentativa 1:
- Cria payment_1 (sem asaasId)
- ASAAS cria cobrança_X
- Atualiza payment_1 com asaasId=cobrança_X ✅

Tentativa 2 (duplicada):
- Cria payment_2 (sem asaasId)
- ASAAS retorna cobrança_X (mesma cobrança)
- Tenta atualizar payment_2 com asaasId=cobrança_X ❌ ERRO (asaasId já existe em payment_1)
```

---

## Solução Implementada

### Método `upgradePlan` (linha 283-312)

Após criar a cobrança no ASAAS, **antes de atualizar o payment**, verificamos se já existe outro payment com aquele asaasId:

```typescript
// 5.1. Verificar se já existe payment com este asaasId (tentativa duplicada)
const existingPayment = await tx.payment.findUnique({
  where: { asaasId: asaasPayment.id }
})

if (existingPayment) {
  this.app.log.warn({
    tenantId,
    paymentId: payment.id,
    existingPaymentId: existingPayment.id,
    asaasId: asaasPayment.id
  }, 'BillingService: Duplicate ASAAS payment detected, using existing payment')

  // Deletar o payment recém-criado (duplicata)
  await tx.payment.delete({ where: { id: payment.id } })

  // Retornar usando o payment existente
  return {
    success: true,
    payment: {
      id: existingPayment.id,
      amount: existingPayment.amount.toNumber(),
      pixQrCode: existingPayment.pixQrCode,
      pixCopyPaste: existingPayment.pixCopyPaste,
      bankSlipUrl: existingPayment.bankSlipUrl,
      invoiceUrl: existingPayment.invoiceUrl
    },
    proRataDetails: proRata.details
  }
}
```

**O que acontece:**
1. Se detectar duplicata, **deleta o payment recém-criado**
2. **Retorna os dados do payment existente** (que já está vinculado ao asaasId)
3. Evita o erro de unique constraint
4. Mantém a idempotência da operação

### Método `payInvoice` (linha 452-476)

Mesma lógica, mas com validação adicional:

```typescript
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
      pixQrCode: existingPaymentWithAsaasId.pixQrCode,
      pixCopyPaste: existingPaymentWithAsaasId.pixCopyPaste,
      bankSlipUrl: existingPaymentWithAsaasId.bankSlipUrl,
      invoiceUrl: existingPaymentWithAsaasId.invoiceUrl
    }
  }
}
```

**Diferença:** Verifica `existingPaymentWithAsaasId.id !== payment.id` para evitar deletar o próprio payment.

---

## Benefícios

### Idempotência
- Usuário pode tentar upgrade/pagamento múltiplas vezes sem erro
- Sistema retorna sempre o mesmo resultado

### Auditoria
- Logs estruturados registram quando duplicatas são detectadas
- Facilita debugging e monitoramento

### Segurança Multi-Tenant
- Mantém validação de `tenantId` em todas operações
- Não expõe dados de outros tenants

### Resiliência
- Tolera falhas de rede, timeouts, cliques duplos
- Evita criar cobranças duplicadas no banco

---

## Casos de Teste

### Cenário 1: Upgrade Duplicado (PIX)

```bash
# Tentativa 1
POST /api/billing/upgrade
{
  "newPlanId": "plan_pro",
  "paymentMethod": "PIX"
}
→ Retorna payment_1 com pixQrCode

# Tentativa 2 (duplicada - usuário clicou novamente)
POST /api/billing/upgrade
{
  "newPlanId": "plan_pro",
  "paymentMethod": "PIX"
}
→ ASAAS retorna mesma cobrança
→ Sistema detecta duplicata
→ Deleta payment_2
→ Retorna payment_1 (mesmos dados)
```

### Cenário 2: Upgrade Duplicado (Cartão)

```bash
# Tentativa 1
POST /api/billing/upgrade
{
  "newPlanId": "plan_pro",
  "paymentMethod": "CREDIT_CARD",
  "creditCard": {...}
}
→ Cartão aprovado imediatamente
→ Plano atualizado

# Tentativa 2 (duplicada)
POST /api/billing/upgrade
{
  "newPlanId": "plan_pro",
  "paymentMethod": "CREDIT_CARD",
  "creditCard": {...}
}
→ ASAAS retorna mesma cobrança (já confirmada)
→ Sistema detecta duplicata
→ Deleta payment_2
→ Retorna payment_1
→ Plano já está atualizado (idempotente)
```

### Cenário 3: Pagar Fatura Duplicada

```bash
# Tentativa 1
POST /api/billing/invoices/:id/pay
{
  "paymentMethod": "BOLETO"
}
→ Retorna payment com bankSlipUrl

# Tentativa 2 (duplicada - timeout na primeira)
POST /api/billing/invoices/:id/pay
{
  "paymentMethod": "BOLETO"
}
→ ASAAS retorna mesma cobrança
→ Sistema detecta duplicata
→ Retorna payment existente (mesmo bankSlipUrl)
```

---

## Monitoramento

### Logs de Duplicatas

Quando uma duplicata é detectada, o sistema gera log:

```json
{
  "level": "warn",
  "tenantId": "tenant_123",
  "paymentId": "payment_new",
  "existingPaymentId": "payment_old",
  "asaasId": "asaas_charge_abc",
  "msg": "BillingService: Duplicate ASAAS payment detected"
}
```

### Métricas a Monitorar

- **Taxa de duplicatas:** Quantas requisições duplicadas acontecem
- **Tempo entre tentativas:** Identificar timeouts no frontend
- **Método de pagamento:** PIX/Boleto tem mais duplicatas? (usuário clica várias vezes esperando QR Code)

---

## Próximos Passos

### Frontend
- [ ] Adicionar loading state mais claro em botões de pagamento
- [ ] Desabilitar botão após primeiro clique
- [ ] Mostrar feedback visual durante processamento

### Backend
- [ ] Criar métrica Prometheus: `billing_duplicate_attempts_total`
- [ ] Adicionar timeout na chamada ao ASAAS (evitar wait infinito)
- [ ] Implementar circuit breaker para ASAAS API

### ASAAS Integration
- [ ] Verificar se ASAAS possui idempotency key nativa
- [ ] Implementar retry logic com exponential backoff
- [ ] Adicionar healthcheck do ASAAS

---

## Referências

- **ASAAS API Docs:** https://docs.asaas.com/reference/criar-nova-cobranca
- **Idempotency Pattern:** https://stripe.com/docs/api/idempotent_requests
- **Prisma Unique Constraints:** https://www.prisma.io/docs/concepts/components/prisma-schema/data-model#unique-constraints

---

## Deployment

```bash
# Build
cd /var/www/avertum/backend
npm run build

# Restart
pm2 restart avertum-backend

# Verificar logs
pm2 logs avertum-backend --lines 50
```

---

**Status:** ✅ Implementado e em produção
**Deployed:** 2025-11-14 18:44 UTC
**PM2 Process:** avertum-backend (PID 2195767)
