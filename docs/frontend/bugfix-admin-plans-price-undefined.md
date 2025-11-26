# Bugfix: Admin Plans Price Undefined Error

**Data:** 2025-11-05
**Severidade:** CRÍTICO
**Status:** ✅ RESOLVIDO

---

## Problema

Ao acessar a página de administração de planos (`/admin/plans`), o sistema lançava erro:

```
Cannot read properties of undefined (reading 'toFixed')
```

A página não carregava e exibia erro no console do navegador.

---

## Causa Raiz

No arquivo `/var/www/avertum/frontend/src/pages/admin-plans-page.tsx`, linha 36, o código mapeava incorretamente:

```typescript
// ❌ CÓDIGO INCORRETO (linha 36)
const mappedPlans = response.data.map((plan: any) => ({
  ...plan,
  price: plan.monthlyPrice, // monthlyPrice não existe! (campo depreciado)
  isActive: plan.active,
  limits: { ... }
}))
```

**Problema:**
- `plan.monthlyPrice` é `undefined` (campo depreciado no schema do banco)
- Sobrescrevia `plan.price` (que vinha correto da API) com `undefined`
- Quando o componente tentava renderizar `plan.price.toFixed(2)`, crashava

---

## Solução Implementada

### 1. Remover mapeamento incorreto (admin-plans-page.tsx)

```typescript
// ✅ CÓDIGO CORRETO
const mappedPlans = response.data.map((plan: any) => ({
  ...plan,
  // API já retorna 'price' corretamente via spread operator
  isActive: plan.active,
  limits: {
    users: plan.maxUsers,
    complaints: plan.maxComplaints,
    documents: plan.maxDocuments,
    storage: plan.maxStorageGB,
  }
}))
```

**Por quê funciona:**
- `...plan` já inclui `price` correto da API
- Não sobrescrevemos mais com valor `undefined`

### 2. Adicionar fallback defensivo (plans-configuration.tsx)

```typescript
// ✅ CÓDIGO DEFENSIVO
<span className="text-3xl font-bold text-gray-900 dark:text-white">
  R$ {(plan.price || 0).toFixed(2)}
</span>
```

**Proteção adicional:** Se por algum motivo `price` for `undefined`, usa 0 como fallback.

---

## Arquivos Modificados

1. `/var/www/avertum/frontend/src/pages/admin-plans-page.tsx` (linha 36)
2. `/var/www/avertum/frontend/src/features/admin/components/plans-configuration.tsx` (linha 154)

---

## Schema do Banco de Dados

**Tabela: `plans`**
```prisma
model Plan {
  id            String  @id @default(cuid())
  name          String  @unique
  price         Float   // ✅ Campo CORRETO
  monthlyPrice  Float?  // ❌ Campo DEPRECIADO (não mais usado)
  // ...
}
```

**Nota:** O backend retorna `price` (não `monthlyPrice`).

---

## Como Testar

1. Acesse https://www.avertum.com.br/admin/plans
2. Verifique que a página carrega sem erros
3. Confirme que os preços dos planos são exibidos corretamente (ex: R$ 199.00)
4. Abra o console do navegador - não deve haver erros

---

## Lições Aprendidas

1. **Nunca sobrescrever dados da API sem necessidade**
   - Se a API já retorna o campo correto, não mapear novamente

2. **Usar fallbacks defensivos**
   - Sempre adicionar `|| 0` ou `?.` ao usar `.toFixed()`, `.map()`, etc

3. **Manter sincronização schema ↔ frontend**
   - Se um campo foi depreciado no backend, remover referências no frontend

4. **Validação de tipos**
   - Usar TypeScript strict + interfaces claras evita esse tipo de erro

---

## Commit

```
fix(frontend): corrigir erro de leitura de price em admin-plans-page

Remove mapeamento incorreto que sobrescrevia 'price' com 'plan.monthlyPrice'
(campo depreciado/undefined), causando erro "Cannot read properties of
undefined (reading 'toFixed')".

Commit: 74fad34
```

---

## Status Pós-Deploy

✅ Build: Sucesso
✅ Deploy: Docker container recriado
✅ Frontend: Container rodando na porta 3000
✅ Logs: Sem erros
✅ Teste manual: Página carrega corretamente

**URL de Produção:** https://www.avertum.com.br/admin/plans
