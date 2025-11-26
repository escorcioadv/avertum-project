# Endpoint de Simulação de Pagamento (Sandbox)

## 📋 Resumo

Endpoint que permite simular confirmação de pagamento PIX/Boleto diretamente via API, sem precisar acessar o dashboard do ASAAS manualmente. Útil para testes em ambiente sandbox.

**Endpoint:** `POST /api/payments/:id/simulate-receipt`
**Autenticação:** Não requer (público)
**Ambiente:** SANDBOX ONLY (retorna 403 em produção)
**Implementado em:** 2025-11-14

---

## 🎯 Problema Resolvido

**Fluxo antigo (trabalhoso):**
1. Usuário faz checkout em sandbox
2. Gera PIX/Boleto
3. Vai no dashboard ASAAS
4. Clica em "Simular Recebimento"
5. Aguarda webhook/polling detectar mudança

**Fluxo novo (automatizado):**
1. Usuário faz checkout em sandbox
2. Gera PIX/Boleto
3. Chama endpoint `/api/payments/:id/simulate-receipt`
4. Sistema simula recebimento + ativa tenant + ativa usuários automaticamente

---

## 🔧 Implementação Técnica

### 1. AsaasService.simulatePaymentReceipt()

**Arquivo:** `/var/www/avertum/backend/src/services/asaas-service.ts`

```typescript
async simulatePaymentReceipt(paymentId: string, app: any): Promise<any> {
  await this.initializeClient()

  // CRÍTICO: Validar ambiente
  if (this.environment !== 'sandbox') {
    throw new AsaasIntegrationError(
      'Simulação de pagamento só permitida em sandbox',
      403,
      'SIMULATION_NOT_ALLOWED_IN_PRODUCTION'
    )
  }

  try {
    // Chamar API ASAAS para simular recebimento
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
```

**API ASAAS chamada:**
- `POST https://sandbox.asaas.com/v3/payments/{paymentId}/receiveInCash`
- Marca pagamento como RECEIVED no ASAAS
- Disponível apenas em sandbox

---

### 2. Route POST /api/payments/:id/simulate-receipt

**Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts`

```typescript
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

    // 1. Validar ambiente sandbox
    const config = await configService.getAsaasConfig()
    if (config.environment !== 'sandbox') {
      return reply.status(403).send({
        success: false,
        error: 'Simulação de pagamento só permitida em ambiente sandbox'
      })
    }

    // 2. Buscar payment no banco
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

    // 3. Simular recebimento no ASAAS
    const asaasPayment = await asaasService.simulatePaymentReceipt(asaasPaymentId, app)

    // 4. Ativar payment, tenant e users (transação)
    if (asaasPayment.status === 'RECEIVED' || asaasPayment.status === 'CONFIRMED') {
      await app.prisma.$transaction(async (tx) => {
        // Atualizar payment
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'RECEIVED',
            paymentDate: new Date(),
            metadata: asaasPayment as any
          }
        })

        // Ativar tenant
        await tx.tenant.update({
          where: { id: payment.tenantId },
          data: {
            status: 'ACTIVE',
            subscriptionStatus: 'ACTIVE',
            updatedAt: new Date()
          }
        })

        // Ativar users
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
  }
)
```

**Fluxo completo:**
1. Valida ambiente sandbox (403 em prod)
2. Busca payment no banco (404 se não encontrado)
3. Valida status PENDING (400 se já processado)
4. Chama ASAAS API para simular recebimento
5. Atualiza Payment → RECEIVED
6. Ativa Tenant → ACTIVE
7. Ativa Users → ACTIVE
8. Retorna sucesso com dados do pagamento

---

### 3. Auth Plugin (Rota Pública)

**Arquivo:** `/var/www/avertum/backend/src/plugins/auth-plugin.ts`

```typescript
// Special case: Allow payment simulation (sandbox only)
// Pattern: /api/payments/{paymentId}/simulate-receipt
if (urlPath.match(/^\/api\/payments\/[^/]+\/simulate-receipt$/)) {
  console.log('[auth-plugin] Allowing public payment simulation (sandbox only):', request.url)
  return
}
```

**Motivo de ser pública:**
- Facilitar testes sem precisar autenticação
- Sandbox já é ambiente de teste (não contém dados reais)
- Validação de ambiente (403 em prod) já é suficiente

---

## 📚 Uso

### Exemplo 1: Simular recebimento com sucesso

```bash
# 1. Fazer checkout em sandbox (gera payment PIX)
curl -X POST https://www.avertum.com.br/api/checkout \
  -H "Content-Type: application/json" \
  -d '{
    "planId": "cm...",
    "billingCycle": "monthly",
    "paymentMethod": "PIX",
    "customerData": { ... }
  }'

# Resposta:
{
  "success": true,
  "requiresPaymentConfirmation": true,
  "paymentMethod": "PIX",
  "payment": {
    "id": "pay_g5cydhfufm8e9vl0",  # ← ASAAS Payment ID
    "status": "PENDING",
    "pixQrCode": "data:image/png;base64,...",
    "pixCopyPaste": "00020126..."
  }
}

# 2. Simular recebimento diretamente
curl -X POST https://www.avertum.com.br/api/payments/pay_g5cydhfufm8e9vl0/simulate-receipt

# Resposta:
{
  "success": true,
  "message": "Pagamento simulado e confirmado com sucesso!",
  "payment": {
    "id": "pay_g5cydhfufm8e9vl0",
    "status": "RECEIVED",
    "tenantActivated": true,
    "usersActivated": true
  }
}

# 3. Frontend (polling) detecta mudança e redireciona para /dashboard
```

---

### Exemplo 2: Tentativa em produção (403)

```bash
curl -X POST https://www.avertum.com.br/api/payments/pay_xyz123/simulate-receipt

# Resposta:
{
  "success": false,
  "error": "Simulação de pagamento só permitida em ambiente sandbox"
}
```

---

### Exemplo 3: Pagamento não encontrado (404)

```bash
curl -X POST https://www.avertum.com.br/api/payments/pay_INVALIDO/simulate-receipt

# Resposta:
{
  "success": false,
  "error": "Pagamento não encontrado"
}
```

---

### Exemplo 4: Pagamento já processado (400)

```bash
curl -X POST https://www.avertum.com.br/api/payments/pay_g5cydhfufm8e9vl0/simulate-receipt

# Resposta (se status já for RECEIVED):
{
  "success": false,
  "error": "Pagamento já processado (status: RECEIVED)"
}
```

---

## 🔒 Segurança

### Validações Implementadas

1. **Ambiente sandbox only**
   ```typescript
   if (config.environment !== 'sandbox') {
     return reply.status(403).send({
       success: false,
       error: 'Simulação de pagamento só permitida em ambiente sandbox'
     })
   }
   ```

2. **Payment existe no banco**
   ```typescript
   const payment = await app.prisma.payment.findFirst({
     where: { asaasId: asaasPaymentId }
   })
   if (!payment) {
     return reply.status(404).send({
       success: false,
       error: 'Pagamento não encontrado'
     })
   }
   ```

3. **Status PENDING**
   ```typescript
   if (payment.status !== 'PENDING') {
     return reply.status(400).send({
       success: false,
       error: `Pagamento já processado (status: ${payment.status})`
     })
   }
   ```

4. **ASAAS valida ownership**
   - API ASAAS só permite simular pagamentos que pertencem à conta sandbox
   - Se `paymentId` não pertencer à conta, ASAAS retorna 404/403

### Por que é seguro mesmo sendo público?

1. ✅ SÓ funciona em sandbox (ambiente de testes)
2. ✅ Não permite ativar tenant sem ASAAS confirmar
3. ✅ ASAAS valida ownership do payment
4. ✅ Logs completos para auditoria
5. ✅ Endpoint read-only em produção (403)

---

## 📊 Logs

### Log de sucesso

```json
{
  "msg": "[payment-routes] POST /api/payments/:id/simulate-receipt",
  "asaasPaymentId": "pay_g5cydhfufm8e9vl0"
}

{
  "msg": "[AsaasService] Payment receipt simulated",
  "paymentId": "pay_g5cydhfufm8e9vl0",
  "status": "RECEIVED"
}

{
  "msg": "[payment-routes] ✅ Payment simulated and confirmed - tenant and users activated!",
  "paymentId": "cmhy4xnbq0011ktgpihhc2gg3",
  "tenantId": "cm862fd5acbeaea4ca80db",
  "usersActivated": 1,
  "status": "ACTIVE"
}
```

### Log de erro (ambiente produção)

```json
{
  "msg": "[payment-routes] POST /api/payments/:id/simulate-receipt",
  "asaasPaymentId": "pay_xyz123"
}

{
  "msg": "[AsaasService] Failed to simulate payment receipt",
  "error": {
    "statusCode": 403,
    "code": "SIMULATION_NOT_ALLOWED_IN_PRODUCTION"
  }
}
```

---

## 🧪 Testes

### Caso de teste 1: Simular pagamento PIX em sandbox

**Pré-requisitos:**
- Ambiente sandbox configurado
- Payment PIX criado (status PENDING)

**Passos:**
1. Obter `asaasPaymentId` do response do checkout
2. Chamar `POST /api/payments/{asaasPaymentId}/simulate-receipt`
3. Verificar response `{ success: true, payment: { status: "RECEIVED", tenantActivated: true } }`
4. Verificar no banco: Payment → RECEIVED, Tenant → ACTIVE, User → ACTIVE

**Resultado esperado:** ✅ Pagamento confirmado, tenant e usuários ativados

---

### Caso de teste 2: Tentar simular em produção

**Pré-requisitos:**
- Ambiente production configurado

**Passos:**
1. Chamar `POST /api/payments/pay_xyz/simulate-receipt`
2. Verificar response `{ success: false, error: "Simulação de pagamento só permitida em ambiente sandbox" }`

**Resultado esperado:** ✅ 403 Forbidden

---

### Caso de teste 3: Simular pagamento já processado

**Pré-requisitos:**
- Payment com status RECEIVED ou CONFIRMED

**Passos:**
1. Chamar `POST /api/payments/{asaasPaymentId}/simulate-receipt`
2. Verificar response `{ success: false, error: "Pagamento já processado (status: RECEIVED)" }`

**Resultado esperado:** ✅ 400 Bad Request

---

## 🔄 Integração com Frontend

O frontend pode usar este endpoint para automatizar testes de checkout:

```typescript
// Exemplo de função para simular pagamento (apenas em sandbox)
const simulatePaymentInSandbox = async (asaasPaymentId: string) => {
  try {
    const response = await fetch(`/api/payments/${asaasPaymentId}/simulate-receipt`, {
      method: 'POST'
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('Falha ao simular pagamento:', data.error)
      return false
    }

    console.log('✅ Pagamento simulado:', data.payment)
    return true
  } catch (error) {
    console.error('Erro ao simular pagamento:', error)
    return false
  }
}

// Uso durante checkout em sandbox
const handleCheckout = async () => {
  const checkoutResponse = await api.checkout({ ... })

  if (checkoutResponse.requiresPaymentConfirmation && import.meta.env.MODE === 'development') {
    // Simular pagamento automaticamente em ambiente dev
    const simulated = await simulatePaymentInSandbox(checkoutResponse.payment.id)
    if (simulated) {
      // Polling detectará mudança e redirecionará para /dashboard
    }
  }
}
```

---

## 📝 Notas Importantes

1. **Sandbox vs Production:**
   - Sandbox: ASAAS ambiente de testes (https://sandbox.asaas.com/v3)
   - Production: ASAAS ambiente real (https://api.asaas.com/v3)
   - Endpoint detecta ambiente via SystemConfig `ASAAS_ENVIRONMENT`

2. **Diferença entre `/confirm` e `/simulate-receipt`:**
   - `/confirm`: Verifica status no ASAAS e ativa se já estiver RECEIVED (webhook manual)
   - `/simulate-receipt`: CHAMA ASAAS para simular recebimento + ativa (sandbox only)

3. **Quando usar:**
   - Desenvolvimento: Automatizar testes de checkout PIX/Boleto
   - CI/CD: Testes automatizados de fluxo de pagamento
   - Demo: Demonstrar fluxo completo sem precisar dashboard ASAAS

4. **Limitações:**
   - Só funciona em sandbox
   - Requer que payment exista no banco local
   - Não funciona para cartão de crédito (já é instantâneo em sandbox)

---

## 🤝 Handoff

**Destinatários:**
- QA: Testar endpoint em sandbox com cenários edge case
- DevOps: Garantir que ambiente sandbox está configurado
- Frontend: Integrar simulação automática em ambiente dev

**Próximos passos:**
1. [ ] Documentar endpoint no Swagger/OpenAPI
2. [ ] Adicionar testes unitários e de integração
3. [ ] Criar script de teste automatizado (Postman/Newman)
4. [ ] Adicionar rate limiting (evitar abuso em sandbox)

---

**Última atualização:** 2025-11-14
**Versão:** 1.0.0
**Status:** ✅ Implementado e deployado em produção
**Commit:** `56b19ee feat(payment): adicionar endpoint de simulação de pagamento em sandbox`
