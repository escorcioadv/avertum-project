# PIX QR Code - Debug Logs Comprehensive

**Data:** 2025-11-14
**Objetivo:** Adicionar logs detalhados para rastrear problema do QR Code PIX não aparecer no frontend após upgrade de plano

---

## Problema Identificado

Usuário reporta que o QR Code PIX não está sendo exibido no frontend após realizar upgrade de plano, mesmo com todas as correções anteriores implementadas.

---

## Solução Implementada

### 1. Logs Adicionados em `billing-service.ts`

#### 1.1. Após criação do pagamento ASAAS (linha 288-317)

**Log do Response Completo do ASAAS:**
```typescript
this.app.log.info({
  msg: '=== ASAAS PAYMENT RESPONSE (before QR Code fetch) ===',
  asaasPaymentId: asaasPayment.id,
  asaasPaymentStatus: asaasPayment.status,
  asaasPaymentBillingType: asaasPayment.billingType,
  hasPixQrCodeInResponse: !!asaasPayment.pixQrCode,
  hasBankSlipUrl: !!asaasPayment.bankSlipUrl,
  fullResponse: asaasPayment
})
```

**Objetivo:** Ver o que o ASAAS retorna imediatamente após criar o pagamento PIX.

---

#### 1.2. Após buscar QR Code (linha 301-316)

**Quando QR Code está disponível:**
```typescript
this.app.log.info({
  paymentId: asaasPayment.id,
  hasEncodedImage: !!pixData.encodedImage,
  hasPayload: !!pixData.payload,
  encodedImageLength: pixData.encodedImage?.length || 0,
  payloadLength: pixData.payload?.length || 0,
  // Log first 100 chars of each
  encodedImagePreview: pixData.encodedImage?.substring(0, 100),
  payloadPreview: pixData.payload?.substring(0, 100)
}, 'BillingService: PIX QR Code retrieved successfully')
```

**Quando QR Code NÃO está disponível:**
```typescript
this.app.log.warn({
  paymentId: asaasPayment.id,
  msg: 'BillingService: PIX QR Code not available yet - getPixQrCode returned null'
})
```

**Objetivo:** Validar se `getPixQrCode()` está retornando dados válidos.

---

#### 1.3. Antes do Return (linha 420-430)

**Log dos dados retornados ao frontend:**
```typescript
this.app.log.info({
  msg: '=== BILLING SERVICE RETURN DATA ===',
  paymentId: payment.id,
  paymentAmount: payment.amount.toNumber(),
  hasPixQrCode: !!(pixData?.encodedImage),
  hasPixCopyPaste: !!(pixData?.payload),
  hasBankSlipUrl: !!payment.bankSlipUrl,
  hasInvoiceUrl: !!payment.invoiceUrl,
  pixQrCodeLength: pixData?.encodedImage?.length || 0,
  pixCopyPasteLength: pixData?.payload?.length || 0
})
```

**Objetivo:** Confirmar o que está sendo enviado ao frontend.

---

### 2. Logs Adicionados em `asaas-service.ts`

#### 2.1. Antes de chamar API ASAAS (linha 346-350)

```typescript
this.app.log.info({
  msg: '[AsaasService] Calling ASAAS API for PIX QR Code',
  paymentId,
  endpoint: `/payments/${paymentId}/pixQrCode`
})
```

**Objetivo:** Confirmar que o método está sendo chamado.

---

#### 2.2. Após receber response da API (linha 354-362)

```typescript
this.app.log.info({
  msg: '[AsaasService] ASAAS PIX QR Code API response received',
  paymentId,
  responseStatus: response.status,
  hasData: !!response.data,
  hasEncodedImage: !!response.data?.encodedImage,
  hasPayload: !!response.data?.payload,
  fullResponse: response.data
})
```

**Objetivo:** Ver exatamente o que o ASAAS retorna no endpoint `/pixQrCode`.

---

#### 2.3. Quando QR Code não está disponível (linha 365-369)

```typescript
this.app.log.warn({
  msg: `[AsaasService] PIX QR Code not available for payment ${paymentId}`,
  responseData: response.data
})
```

**Objetivo:** Entender POR QUE o QR Code não está disponível.

---

#### 2.4. Quando QR Code é validado com sucesso (linha 372-377)

```typescript
this.app.log.info({
  msg: '[AsaasService] PIX QR Code data validated successfully',
  paymentId,
  encodedImageLength: response.data.encodedImage.length,
  payloadLength: response.data.payload.length
})
```

**Objetivo:** Confirmar que os dados são válidos.

---

#### 2.5. Em caso de erro (linha 384-389)

```typescript
this.app.log.error({
  msg: `[AsaasService] Error fetching PIX QR Code for payment ${paymentId}`,
  error: error.message,
  errorResponse: error.response?.data,
  errorStatus: error.response?.status
})
```

**Objetivo:** Capturar erros da API ASAAS.

---

## Critérios de Sucesso

Com esses logs, será possível identificar:

1. ✅ **O que o ASAAS retorna na criação do pagamento**
   - Se já vem com `pixQrCode` no response inicial

2. ✅ **Se `getPixQrCode()` está sendo chamado**
   - Log: `[AsaasService] Calling ASAAS API for PIX QR Code`

3. ✅ **O que o endpoint `/pixQrCode` retorna**
   - Status HTTP
   - Se tem `encodedImage` e `payload`
   - Tamanho dos dados

4. ✅ **O que está sendo enviado ao frontend**
   - Se `pixQrCode` e `pixCopyPaste` estão presentes
   - Tamanho dos dados

5. ✅ **Por que o QR Code pode estar null**
   - Erro de API
   - Dados faltando
   - Timing issue (ASAAS ainda não gerou)

---

## Como Testar

### 1. Fazer upgrade de plano com PIX

```bash
# Frontend: Selecionar plano superior + método PIX
# Após submeter, monitorar logs
```

### 2. Verificar logs em tempo real

```bash
pm2 logs avertum-backend --lines 100
```

### 3. Procurar por marcadores

```bash
# Log da criação do pagamento
grep "ASAAS PAYMENT RESPONSE" /root/.pm2/logs/avertum-backend-out.log

# Log da busca do QR Code
grep "Calling ASAAS API for PIX QR Code" /root/.pm2/logs/avertum-backend-out.log

# Log do response do endpoint /pixQrCode
grep "ASAAS PIX QR Code API response received" /root/.pm2/logs/avertum-backend-out.log

# Log do retorno ao frontend
grep "BILLING SERVICE RETURN DATA" /root/.pm2/logs/avertum-backend-out.log
```

---

## Cenários Esperados

### Cenário 1: QR Code gerado imediatamente

```json
{
  "msg": "=== ASAAS PAYMENT RESPONSE (before QR Code fetch) ===",
  "hasPixQrCodeInResponse": true  // ✅ Já vem no response
}
```

**Ação:** Se já vem no response inicial, podemos usar diretamente sem chamar `/pixQrCode`.

---

### Cenário 2: QR Code disponível no endpoint específico

```json
{
  "msg": "[AsaasService] ASAAS PIX QR Code API response received",
  "hasEncodedImage": true,
  "hasPayload": true,
  "encodedImageLength": 123456,  // ✅ Dados válidos
  "payloadLength": 456
}
```

**Ação:** Confirma que o endpoint `/pixQrCode` funciona corretamente.

---

### Cenário 3: QR Code não disponível ainda

```json
{
  "msg": "[AsaasService] PIX QR Code not available for payment",
  "responseData": {}  // ❌ Response vazio
}
```

**Possíveis causas:**
- ASAAS ainda não gerou o QR Code
- Delay de processamento
- Problema na API ASAAS

**Ação:** Implementar retry mechanism ou polling.

---

### Cenário 4: Erro na API ASAAS

```json
{
  "msg": "[AsaasService] Error fetching PIX QR Code",
  "error": "Request failed with status code 404",
  "errorStatus": 404
}
```

**Possíveis causas:**
- Payment ID inválido
- Payment ainda não foi confirmado
- Bug na API ASAAS

**Ação:** Validar que `asaasPayment.id` está correto.

---

## Arquivos Modificados

1. `/var/www/avertum/backend/src/modules/billing/billing-service.ts`
   - Linhas 288-317: Log após criar pagamento ASAAS
   - Linhas 301-316: Log após buscar QR Code
   - Linhas 420-430: Log antes do return

2. `/var/www/avertum/backend/src/services/asaas-service.ts`
   - Linhas 346-350: Log antes de chamar API
   - Linhas 354-362: Log após receber response
   - Linhas 365-369: Log quando não disponível
   - Linhas 372-377: Log quando validado
   - Linhas 384-389: Log de erro

---

## Próximos Passos

1. ✅ Usuário testa upgrade com PIX
2. ✅ Analisa logs para identificar onde está falhando
3. ⏳ Reporta resultados dos logs
4. ⏳ Implementa correção baseada nos logs

---

## Deployment

**Build realizado:** 2025-11-14 19:50
**Backend reiniciado:** PM2 processo 2243882
**Status:** ✅ Online

```bash
# Build
cd /var/www/avertum/backend && npm run build

# Restart
pm2 restart avertum-backend

# Logs
pm2 logs avertum-backend --lines 100
```

---

**Autor:** Claude Code
**Tipo:** Debug Enhancement
**Impacto:** Observability improvement (sem mudança de comportamento)
