# Fix: Estrutura de Retorno de Uso no Billing Service

**Data:** 2025-11-14
**Commit:** d618759
**Status:** ✅ Implementado e deployado

---

## Problema Identificado

O frontend esperava a estrutura de uso com objetos `{ current, max }`, mas o backend estava retornando números flat:

### Backend (ANTES - INCORRETO):
```typescript
{
  usage: {
    users: 5,
    complaints: 10,
    documents: 3,
    npsSurveys: 2  // wrong key name
  }
}
```

### Frontend (ESPERADO):
```typescript
{
  usage: {
    users: { current: 5, max: 100 },
    complaints: { current: 10, max: 500 },
    documents: { current: 3, max: 50 },
    nps: { current: 2, max: 10 },  // note: "nps" not "npsSurveys"
    storage: { current: 0, max: 5120 }  // MB
  }
}
```

**Sintoma:** Erro no frontend: `Cannot read properties of undefined (reading 'current')`

---

## Solução Implementada

### 1. Atualização de Tipos (`billing-types.ts`)

```typescript
export interface CurrentPlanResponse {
  // ... other fields
  usage: {
    users: { current: number; max: number }
    complaints: { current: number; max: number }
    documents: { current: number; max: number }
    nps: { current: number; max: number }  // renamed from npsSurveys
    storage: { current: number; max: number }
  }
  // ... other fields
}
```

### 2. Atualização do Método `getTenantUsage` (`billing-service.ts`)

**Mudanças:**
- ✅ Aceita `plan` como segundo parâmetro (pode ser `null`)
- ✅ Calcula limites máximos do plan (ou 0 se null)
- ✅ Retorna estrutura `{ current, max }` para cada recurso
- ✅ Renomeia `npsSurveys` → `nps`
- ✅ Adiciona `storage` com conversão GB → MB (1 GB = 1024 MB)
- ✅ Storage atual = 0 (TODO: calcular de file uploads)

**Código:**
```typescript
private async getTenantUsage(tenantId: string, plan: any | null) {
  // Get current usage from database
  const [users, complaints, documents, npsSurveys] = await Promise.all([
    this.prisma.user.count({ where: { tenantId } }),
    this.prisma.complaint.count({ where: { tenantId } }),
    this.prisma.document.count({ where: { tenantId } }),
    this.prisma.nPSSurvey.count({ where: { tenantId } })
  ])

  // Calculate max limits from plan (0 if no plan)
  const maxUsers = plan?.maxUsers || 0
  const maxComplaints = plan?.maxComplaints || 0
  const maxDocuments = plan?.maxDocuments || 0
  const maxNpsSurveys = plan?.maxNpsSurveys || 0
  const maxStorageGB = plan?.maxStorageGB || 0

  // Convert storage from GB to MB for frontend
  const maxStorageMB = maxStorageGB * 1024

  // TODO: Implement actual storage calculation from file uploads
  const currentStorageMB = 0

  return {
    users: { current: users, max: maxUsers },
    complaints: { current: complaints, max: maxComplaints },
    documents: { current: documents, max: maxDocuments },
    nps: { current: npsSurveys, max: maxNpsSurveys },
    storage: { current: currentStorageMB, max: maxStorageMB }
  }
}
```

### 3. Atualização da Chamada em `getCurrentPlan`

```typescript
// ANTES
const usage = await this.getTenantUsage(tenantId)

// DEPOIS
const usage = await this.getTenantUsage(tenantId, tenant.planRef)
```

---

## Exemplos de Resposta

### Tenant SEM plano (TRIAL):
```json
{
  "plan": null,
  "subscription": {
    "status": "TRIAL",
    "nextBillingDate": null,
    "asaasSubscriptionId": null
  },
  "usage": {
    "users": { "current": 5, "max": 0 },
    "complaints": { "current": 10, "max": 0 },
    "documents": { "current": 3, "max": 0 },
    "nps": { "current": 2, "max": 0 },
    "storage": { "current": 0, "max": 0 }
  },
  "pendingPayments": []
}
```

### Tenant COM plano (Plano Essencial - 100 users, 500 complaints):
```json
{
  "plan": {
    "id": "plan-essencial",
    "name": "essencial",
    "displayName": "Essencial",
    "price": 297,
    "maxUsers": 100,
    "maxComplaints": 500,
    "maxDocuments": 50,
    "maxNpsSurveys": 10,
    "maxStorageGB": 5
    // ... other fields
  },
  "subscription": {
    "status": "ACTIVE",
    "nextBillingDate": "2025-12-14T00:00:00.000Z",
    "asaasSubscriptionId": "sub_abc123"
  },
  "usage": {
    "users": { "current": 5, "max": 100 },
    "complaints": { "current": 10, "max": 500 },
    "documents": { "current": 3, "max": 50 },
    "nps": { "current": 2, "max": 10 },
    "storage": { "current": 0, "max": 5120 }  // 5 GB = 5120 MB
  },
  "pendingPayments": []
}
```

---

## Testes Realizados

✅ **Build:** `npm run build` - Compilado com sucesso
✅ **Type-check:** TypeScript validado
✅ **Deploy:** Backend reiniciado via `pm2 restart avertum-backend`
✅ **Startup:** Server rodando em http://0.0.0.0:3001

---

## Próximos Passos

1. **TODO Futuro:** Implementar cálculo real de storage
   - Somar tamanho de uploads na tabela `FileUpload` (quando implementada)
   - Ou calcular via `SUM(fileSize)` de documents/attachments
   - Retornar em MB para frontend

2. **Frontend:** Testar no ambiente de produção
   - Acessar https://www.avertum.com.br/billing
   - Verificar que barras de progresso carregam corretamente
   - Validar que não há mais erro "Cannot read properties of undefined"

---

## Arquivos Modificados

```
backend/src/modules/billing/
├── billing-service.ts       # getTenantUsage + getCurrentPlan
└── billing-types.ts         # CurrentPlanResponse.usage
```

---

## Compatibilidade

- ✅ Backward compatible com banco de dados existente
- ✅ Não requer migrations
- ✅ Frontend agora recebe estrutura correta
- ✅ Funciona tanto com `plan = null` quanto com plan definido

---

**Documentado por:** Claude Code
**Commit Hash:** d618759
**Branch:** master
