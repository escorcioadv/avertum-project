# Endpoint de Status de Pagamento

**Data:** 2025-11-05
**Status:** Implementado e em produção

---

## Visão Geral

Endpoint leve para verificação de status de pagamento, projetado para ser usado em **polling** de confirmação de pagamento (PIX/Boleto).

## Endpoint

```
GET /api/payments/:id/status
```

## Autenticação

**Obrigatória:** Sim (JWT via header `Authorization: Bearer <token>`)

## Permissões

O usuário autenticado deve ser:
- **Membro do tenant** (tenantId do pagamento = tenantId do token), OU
- **SUPER_ADMIN**

**Nota:** A tabela `Payment` não possui campo `userId`, apenas `tenantId`. Portanto, qualquer usuário autenticado do tenant pode visualizar o status dos pagamentos do tenant.

## Request

### Path Parameters

| Parâmetro | Tipo   | Obrigatório | Descrição                       |
|-----------|--------|-------------|---------------------------------|
| `id`      | string | Sim         | ID do pagamento (ASAAS payment ID) |

### Headers

```http
Authorization: Bearer <jwt_token>
```

### Exemplo de Request

```bash
curl -X GET "https://www.avertum.com.br/api/payments/pay_abc123/status" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

## Response

### Success (200 OK)

```json
{
  "id": "pay_abc123",
  "status": "PENDING"
}
```

### Status Values (ASAAS)

| Status       | Descrição                                    |
|--------------|----------------------------------------------|
| `PENDING`    | Aguardando pagamento                         |
| `RECEIVED`   | Pagamento recebido (aguardando compensação)  |
| `CONFIRMED`  | Pagamento confirmado                         |
| `OVERDUE`    | Pagamento vencido                            |
| `REFUNDED`   | Pagamento estornado                          |
| `CANCELLED`  | Pagamento cancelado                          |

### Error Responses

#### 401 Unauthorized

```json
{
  "error": "Unauthorized",
  "message": "Missing or invalid token"
}
```

**Causa:** Token JWT ausente ou inválido.

#### 403 Forbidden

```json
{
  "error": "Unauthorized"
}
```

**Causa:** Usuário não tem permissão para acessar este pagamento.

#### 404 Not Found

```json
{
  "error": "Payment not found"
}
```

**Causa:** Pagamento com ID especificado não existe.

#### 500 Internal Server Error

```json
{
  "error": "Failed to fetch payment status",
  "message": "Database connection error"
}
```

**Causa:** Erro interno do servidor.

---

## Uso Típico: Polling de Confirmação

### Cenário

Após criar uma assinatura com PIX/Boleto, o frontend precisa verificar periodicamente se o pagamento foi confirmado.

### Fluxo

1. **Criar assinatura** → `POST /api/checkout`
   ```json
   {
     "success": true,
     "payment": {
       "id": "pay_abc123",
       "status": "PENDING",
       "pixQrCode": "...",
       "pixCopyPaste": "..."
     }
   }
   ```

2. **Iniciar polling** → `GET /api/payments/pay_abc123/status` (a cada 5 segundos)
   ```json
   {
     "id": "pay_abc123",
     "status": "PENDING"
   }
   ```

3. **Polling continua** até status mudar para `CONFIRMED` ou `RECEIVED`
   ```json
   {
     "id": "pay_abc123",
     "status": "CONFIRMED"
   }
   ```

4. **Frontend redireciona** para tela de sucesso

### Exemplo de Implementação (Frontend)

```typescript
const pollPaymentStatus = async (paymentId: string): Promise<void> => {
  const maxAttempts = 60 // 5 minutos (60 * 5s)
  let attempts = 0

  const interval = setInterval(async () => {
    try {
      attempts++

      const response = await fetch(`/api/payments/${paymentId}/status`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        if (response.status === 404) {
          console.error('Pagamento não encontrado')
          clearInterval(interval)
          return
        }
        throw new Error(`HTTP ${response.status}`)
      }

      const data = await response.json()

      if (data.status === 'CONFIRMED' || data.status === 'RECEIVED') {
        clearInterval(interval)
        // Redirecionar para tela de sucesso
        window.location.href = '/checkout/success'
        return
      }

      if (data.status === 'CANCELLED' || data.status === 'REFUNDED') {
        clearInterval(interval)
        // Redirecionar para tela de erro
        window.location.href = '/checkout/error'
        return
      }

      // Timeout após maxAttempts
      if (attempts >= maxAttempts) {
        clearInterval(interval)
        console.warn('Timeout: Pagamento ainda pendente após 5 minutos')
        // Exibir mensagem ao usuário
      }
    } catch (error) {
      console.error('Erro ao verificar status:', error)
      // Continuar polling (não interromper por erro de rede)
    }
  }, 5000) // 5 segundos
}
```

---

## Segurança

### Validações Implementadas

1. ✅ **Autenticação JWT obrigatória**
   - Token deve ser válido e não expirado

2. ✅ **Verificação de ownership**
   - Usuário deve ser dono do pagamento, admin do tenant ou super admin

3. ✅ **Rate limiting** (via Fastify global config)
   - Previne abuso de polling

4. ✅ **Logs estruturados**
   - Todas as tentativas de acesso são registradas
   - Acesso não autorizado gera log de alerta

### Dados Expostos

**Apenas 2 campos são retornados:**
- `id` - ID do pagamento
- `status` - Status atual

**NÃO são expostos:**
- ❌ Valores do pagamento
- ❌ Dados do cliente (nome, CPF, email)
- ❌ Dados do cartão de crédito
- ❌ URLs de boleto/PIX
- ❌ Dados do tenant

---

## Performance

### Otimizações

1. **Query otimizada**
   ```sql
   SELECT id, status, tenantId, userId
   FROM payments
   WHERE id = $1
   ```
   - Apenas 4 campos selecionados
   - Index em `id` (primary key)

2. **Response leve**
   - Apenas 2 campos retornados
   - Ideal para polling frequente

3. **Cache** (futuro)
   - Considerar cache Redis com TTL de 3-5 segundos
   - Reduzir carga no banco durante polling

### Métricas

- **Latência esperada:** < 50ms
- **Polling interval recomendado:** 5 segundos
- **Timeout recomendado:** 5 minutos (60 tentativas)

---

## Testes

### Teste Manual

```bash
# 1. Obter token de autenticação
curl -X POST "https://www.avertum.com.br/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test@123"
  }'

# Resposta: { "token": "eyJhbGci...", ... }

# 2. Verificar status de pagamento
TOKEN="eyJhbGci..."
PAYMENT_ID="pay_abc123"

curl -X GET "https://www.avertum.com.br/api/payments/${PAYMENT_ID}/status" \
  -H "Authorization: Bearer ${TOKEN}"

# Resposta esperada: { "id": "pay_abc123", "status": "PENDING" }
```

### Casos de Teste

| Caso | Descrição | Status Esperado |
|------|-----------|-----------------|
| 1 | Usuário membro do tenant do pagamento | 200 OK |
| 2 | SUPER_ADMIN | 200 OK |
| 3 | Usuário de outro tenant | 403 Forbidden |
| 4 | Sem autenticação | 401 Unauthorized |
| 5 | Payment ID inexistente | 404 Not Found |
| 6 | Token expirado | 401 Unauthorized |

---

## Logs

### Log de Sucesso

```json
{
  "level": "info",
  "time": 1699876543210,
  "msg": "[payment-routes] GET /api/payments/pay_abc123/status - User: user_123",
  "reqId": "req-xyz"
}
{
  "level": "info",
  "msg": "[payment-routes] Payment status: PENDING"
}
```

### Log de Erro (Unauthorized)

```json
{
  "level": "warn",
  "msg": "[payment-routes] Unauthorized access attempt to payment pay_abc123 by user user_456"
}
```

### Log de Erro (Not Found)

```json
{
  "level": "warn",
  "msg": "[payment-routes] Payment not found: pay_xyz789"
}
```

---

## Monitoramento

### Métricas Prometheus (futuro)

```typescript
// Contador de requests por status
const paymentStatusChecks = new Counter({
  name: 'payment_status_checks_total',
  help: 'Total de verificações de status de pagamento',
  labelNames: ['status', 'user_role']
})

// Latência de resposta
const paymentStatusLatency = new Histogram({
  name: 'payment_status_latency_seconds',
  help: 'Latência de resposta do endpoint de status',
  buckets: [0.01, 0.05, 0.1, 0.5, 1]
})
```

### Alertas

- ⚠️ **Latência > 200ms** - Investigar performance do banco
- 🔴 **Taxa de erro > 5%** - Investigar conectividade
- ⚠️ **Rate > 100 req/s/user** - Possível abuso de polling

---

## Changelog

### 2025-11-05 - v1.0.0

- ✅ Implementação inicial
- ✅ Validação de permissões (owner, tenant admin, super admin)
- ✅ Logs estruturados
- ✅ Deploy em produção

---

## Próximos Passos

1. [ ] **Cache Redis** - Implementar cache de 3-5 segundos para reduzir carga
2. [ ] **Métricas Prometheus** - Adicionar counters e histograms
3. [ ] **Testes automatizados** - Jest integration tests
4. [ ] **Webhook alternativo** - Implementar webhook ASAAS para evitar polling
5. [ ] **Rate limiting específico** - Limitar polling por usuário (ex: max 1 req/3s)

---

## Referências

- **Arquivo:** `/var/www/avertum/backend/src/modules/payment/payment-routes.ts` (linha 1237-1311)
- **ASAAS API:** https://docs.asaas.com/reference/listar-cobrancas
- **Polling Best Practices:** https://ably.com/topic/long-polling
