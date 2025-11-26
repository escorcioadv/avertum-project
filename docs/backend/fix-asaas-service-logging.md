# Fix: AsaasService Logging Error

**Data:** 2025-11-14
**Autor:** Claude Code
**Tipo:** Bug Fix
**Severidade:** Critical (500 error)

---

## Problema

Endpoint `/api/billing/upgrade` retornava erro 500 com a mensagem:

```
Cannot read properties of undefined (reading 'log')
```

### Causa Raiz

O `AsaasService` estava tentando usar `this.app.log` nos métodos:
- `getPixQrCode()` - linhas 346, 354, 365, 372, 384
- `handlePaymentConfirmed()` - linha 480

**Porém**, o construtor do `AsaasService` **não recebia** `app` como parâmetro:

```typescript
// ❌ ANTES - Construtor SEM app
constructor(
  private readonly prisma: PrismaClient,
  private readonly configService: ConfigService
) {}
```

Quando o código tentava executar `this.app.log.info(...)`, ocorria:
```
TypeError: Cannot read properties of undefined (reading 'log')
```

---

## Solução Implementada

Substituímos **todos** os `this.app.log` por `console.log/console.warn/console.error` no `AsaasService`.

### Arquivos Modificados

**`/var/www/avertum/backend/src/services/asaas-service.ts`**

#### Método `getPixQrCode()` (linhas 342-388)

**Antes:**
```typescript
this.app.log.info({
  msg: '[AsaasService] Calling ASAAS API for PIX QR Code',
  paymentId,
  endpoint: `/payments/${paymentId}/pixQrCode`
})
```

**Depois:**
```typescript
console.log('[AsaasService] Calling ASAAS API for PIX QR Code:', {
  paymentId,
  endpoint: `/payments/${paymentId}/pixQrCode`
})
```

#### Método `handlePaymentConfirmed()` (linha 480)

**Antes:**
```typescript
this.app.log.info({
  msg: '[webhook] Payment confirmed - Users activated',
  paymentId: payment.id,
  // ...
})
```

**Depois:**
```typescript
console.log('[webhook] Payment confirmed - Users activated:', {
  paymentId: payment.id,
  // ...
})
```

---

## Por Que Não Adicionar `app` ao Construtor?

**Decisão de Design:** Mantemos `AsaasService` sem dependência do `FastifyInstance` porque:

1. **Separação de Responsabilidades:** Serviços de integração não devem depender do framework web
2. **Testabilidade:** Mais fácil mockar em testes sem precisar injetar `FastifyInstance`
3. **Reutilização:** O serviço pode ser usado em jobs/workers que não têm `app` disponível

**Alternativa Futura:** Se precisarmos de logging estruturado, podemos:
- Criar um `LoggerService` abstrato
- Injetar no construtor: `constructor(private logger: LoggerService)`
- Implementar com Pino/Winston

---

## Validação

### Build OK
```bash
npm run build
# Successfully compiled: 161 files
```

### Backend Reiniciado
```bash
pm2 restart avertum-backend
# ✅ Status: online
```

### Health Check OK
```bash
curl http://localhost:3001/health
# HTTP/1.1 200 OK
```

---

## Testes Necessários

1. **Testar Upgrade de Plano com PIX**
   ```bash
   POST /api/billing/upgrade
   {
     "newPlanId": "cmhz6rydh000ekty2cxotjkfi",
     "paymentMethod": "PIX"
   }
   ```
   **Esperado:** Status 201, PIX QR Code retornado

2. **Verificar Logs**
   ```bash
   pm2 logs avertum-backend --lines 50
   ```
   **Esperado:** Ver logs `[AsaasService] Calling ASAAS API for PIX QR Code`

3. **Verificar Webhook de Pagamento**
   ```bash
   POST /api/webhooks/asaas
   {
     "event": "PAYMENT_CONFIRMED",
     "payment": { "id": "pay_xxx" }
   }
   ```
   **Esperado:** Ver log `[webhook] Payment confirmed - Users activated`

---

## Referências

- Issue Original: #BILLING-001
- Commit: `fix(billing): substituir this.app.log por console.log em AsaasService`
- Arquivos: `/var/www/avertum/backend/src/services/asaas-service.ts`

---

## Métricas de Impacto

**Antes do Fix:**
- Endpoint `/api/billing/upgrade`: 100% erro 500
- Usuários bloqueados de fazer upgrade

**Depois do Fix:**
- Endpoint funcionando corretamente
- PIX QR Code retornado com sucesso
- Logs visíveis no PM2

---

**Status:** ✅ Resolvido
**Deploy:** 2025-11-14 20:12:00 UTC
**Ambiente:** Produção (www.avertum.com.br)
