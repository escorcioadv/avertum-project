# Correção de Bypass de Acesso Manual - auth-plugin.ts

**Data:** 2025-11-16
**Autor:** Claude Code
**Arquivo modificado:** `/var/www/avertum/backend/src/plugins/auth-plugin.ts`
**Commits relacionados:** ab93c43, 7dcd599

---

## Problema Identificado

### Descrição do Bug

No método `authenticate()` do arquivo `auth-plugin.ts` (linhas 97-158), a verificação de `tenant.status !== 'ACTIVE'` acontecia **ANTES** de buscar o registro completo do tenant e verificar se havia bypass ativo (`manualAccessGranted` ou `billingEnabled === false`).

Isso causava o seguinte fluxo problemático:

```typescript
// FLUXO BUGADO (ANTES DA CORREÇÃO)
if (user.role !== 'SUPER_ADMIN') {
  // LINHA 100: Verifica tenant.status PRIMEIRO ❌
  if (user.tenant?.status !== 'ACTIVE') {
    throw createAuthError(AuthErrorCode.TENANT_INACTIVE, 'Organization is inactive', 403)
    // ❌ Erro 403 lançado ANTES de verificar bypass
  }

  // LINHA 105: Busca fullTenant DEPOIS (nunca alcançado se tenant.status !== ACTIVE)
  const fullTenant = await prisma.tenant.findUnique({ ... })

  // Verificações de bypass (INACESSÍVEIS se tenant.status !== ACTIVE)
  if (fullTenant?.manualAccessGranted === true) { ... }
  if (fullTenant?.billingEnabled === false) { ... }
}
```

### Impacto

- Tenants com `status !== 'ACTIVE'` eram bloqueados com erro 403 **mesmo que tivessem bypass ativo**
- Bypass de `manualAccessGranted === true` era ignorado
- Bypass de `billingEnabled === false` era ignorado
- Sistema não respeitava a prioridade de bypass sobre verificações de status

### Origem do Problema

A mesma lógica correta já existia no `auth-service.ts` (corrigida nos commits ab93c43 e 7dcd599), mas **não havia sido aplicada no `auth-plugin.ts`**, causando inconsistência entre os dois arquivos.

---

## Solução Implementada

### Lógica Corrigida

A correção inverteu a ordem de verificação, priorizando o bypass sobre as verificações de status:

```typescript
// FLUXO CORRETO (APÓS CORREÇÃO)
if (user.role !== 'SUPER_ADMIN') {
  // PASSO 1: Buscar fullTenant PRIMEIRO (antes de qualquer verificação)
  const fullTenant = await prisma.tenant.findUnique({
    where: { id: user.tenantId! },
    select: {
      status: true,              // ← ADICIONAR status aqui também
      subscriptionStatus: true,
      manualAccessGranted: true,
      billingEnabled: true
    }
  })

  // PASSO 2: Verificar bypass PRIMEIRO (PRIORIDADE MÁXIMA)
  const hasBypass = fullTenant?.manualAccessGranted === true || fullTenant?.billingEnabled === false

  if (hasBypass) {
    // Bypass ativo: pular TODAS as verificações de status
    fastify.log.info('[auth-plugin] Bypass active - skipping all status checks', {
      tenantId: user.tenantId,
      userId: user.id,
      manualAccessGranted: fullTenant?.manualAccessGranted,
      billingEnabled: fullTenant?.billingEnabled
    })
    // Continuar para definir request.user (linha 185)
  } else {
    // PASSO 3: Apenas se NÃO houver bypass, verificar status

    // Verificar tenant.status
    if (fullTenant?.status !== 'ACTIVE') {
      throw createAuthError(AuthErrorCode.TENANT_INACTIVE, 'Organization is inactive', 403)
    }

    // Verificar subscriptionStatus (OVERDUE)
    if (fullTenant?.subscriptionStatus === 'OVERDUE') {
      const error = createAuthError(
        AuthErrorCode.TENANT_INACTIVE,
        'Sua assinatura está com pagamento pendente. Por favor, regularize para continuar usando o sistema.',
        402
      )
      ;(error as any).metadata = {
        redirectTo: '/clinic/billing',
        tenantId: user.tenantId
      }
      throw error
    }

    // Verificar subscriptionStatus (INACTIVE/outros)
    if (fullTenant?.subscriptionStatus !== 'ACTIVE' && fullTenant?.subscriptionStatus !== 'TRIAL') {
      throw createAuthError(
        AuthErrorCode.TENANT_INACTIVE,
        'Assinatura inativa. Por favor, realize o pagamento para acessar o sistema.',
        403
      )
    }
  }
}
```

### Mudanças Aplicadas

1. **Busca de `fullTenant` movida para ANTES de qualquer verificação** (linha 100-109)
2. **Campo `status: true` adicionado ao select** de `fullTenant`
3. **Variável `hasBypass` criada** para simplificar lógica de bypass
4. **Bloco `if (hasBypass)` adicionado** com log informativo
5. **Bloco `else` contém todas as verificações de status** (só executado se não houver bypass)
6. **Verificação de `tenant.status`** movida para DENTRO do `else` (linha 127)

---

## Ordem de Prioridade (Corrigida)

A nova ordem de verificação garante a seguinte prioridade:

1. **SUPER_ADMIN** → Acesso irrestrito (bypass total)
2. **Bypass de Acesso Manual** (`manualAccessGranted === true`) → Pula todas verificações
3. **Bypass de Billing** (`billingEnabled === false`) → Pula todas verificações
4. **Verificações de Status** → Apenas se NÃO houver bypass:
   - `tenant.status !== 'ACTIVE'` → Erro 403
   - `subscriptionStatus === 'OVERDUE'` → Erro 402 (com redirect)
   - `subscriptionStatus !== 'ACTIVE' && !== 'TRIAL'` → Erro 403

---

## Validação da Correção

### Build
```bash
cd /var/www/avertum/backend
npm run build
# ✅ Successfully compiled: 162 files
```

### Deploy
```bash
pm2 restart avertum-backend
# ✅ Backend reiniciado com sucesso
```

### Logs
```bash
pm2 logs avertum-backend --lines 30 --nostream
# ✅ Server listening on http://0.0.0.0:3001
# ✅ WebSocket server running on port 3002
```

---

## Testes Recomendados

### Caso 1: Tenant com manualAccessGranted === true e status !== 'ACTIVE'
**Esperado:** Acesso permitido (bypass ativo)
```bash
# Login com tenant que tem manualAccessGranted === true
# Verificar logs para:
# [auth-plugin] Bypass active - skipping all status checks
```

### Caso 2: Tenant com billingEnabled === false e subscriptionStatus === 'INACTIVE'
**Esperado:** Acesso permitido (bypass ativo)
```bash
# Login com tenant que tem billingEnabled === false
# Verificar logs para:
# [auth-plugin] Bypass active - skipping all status checks
```

### Caso 3: Tenant sem bypass e status !== 'ACTIVE'
**Esperado:** Erro 403 "Organization is inactive"
```bash
# Login com tenant que NÃO tem bypass
# Verificar resposta 403
```

### Caso 4: Tenant sem bypass e subscriptionStatus === 'OVERDUE'
**Esperado:** Erro 402 com redirect para /clinic/billing
```bash
# Login com tenant inadimplente
# Verificar resposta 402 com metadata.redirectTo
```

---

## Consistência com auth-service.ts

Agora **ambos os arquivos** (`auth-service.ts` e `auth-plugin.ts`) usam a **mesma lógica de bypass**:

- `auth-service.ts` → Método `login()` (commits ab93c43 e 7dcd599)
- `auth-plugin.ts` → Método `authenticate()` (este commit)

Isso garante comportamento consistente em:
- Login inicial (`auth-service.ts`)
- Autenticação de requisições subsequentes (`auth-plugin.ts`)

---

## Referências

- Commit ab93c43: "fix(auth): corrigir ordem de verificação do bypass de acesso manual"
- Commit 7dcd599: "fix(auth): corrigir lógica de bypass de acesso manual que não impedia verificação de subscriptionStatus"
- Arquivo: `/var/www/avertum/backend/src/modules/auth/auth-service.ts`
- Arquivo: `/var/www/avertum/backend/src/plugins/auth-plugin.ts`
- Documentação: `/var/www/avertum/docs/backend/manual-access-bypass-fix.md` (corrigida anteriormente para auth-service.ts)

---

## Próximos Passos

1. Testar login com tenants que possuem bypass ativo
2. Verificar logs para confirmar mensagem "Bypass active - skipping all status checks"
3. Validar que tenants sem bypass ainda são bloqueados corretamente
4. Confirmar que erros 402 (OVERDUE) incluem metadata.redirectTo
5. Atualizar testes de integração para cobrir novos cenários de bypass

---

## Definition of Done

- [x] Código compilando: `npm run build` ✅
- [x] Backend reiniciado: `pm2 restart avertum-backend` ✅
- [x] Logs verificados: servidor rodando na porta 3001 ✅
- [x] Documentação criada: `/docs/backend/auth-plugin-bypass-fix.md` ✅
- [ ] Testes manuais realizados (pendente)
- [ ] Commit criado com mensagem descritiva (pendente)

---

**CRITICAL:** Esta correção é **essencial para segurança e experiência do usuário**, pois garante que:
- Bypass de acesso manual funcione corretamente
- Tenants com billing desabilitado não sejam bloqueados indevidamente
- Sistema respeite a prioridade de bypass sobre verificações de status
- Comportamento seja consistente entre login e autenticação de requisições
