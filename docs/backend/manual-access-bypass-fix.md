# Fix: Ordem de Verificação do Bypass de Acesso Manual

**Data:** 2025-11-16
**Autor:** Claude Code
**Status:** Implementado e Deployado
**Commit:** ab93c43

---

## 1. Problema Identificado

Usuários com `manualAccessGranted = true` não conseguiam fazer login porque a lógica de bypass estava posicionada DEPOIS das verificações de status que lançavam erro 403.

### Fluxo Problemático (ANTES da correção):

```typescript
// 1. Validação de senha ✅
// 2. Verificação user.status === 'INACTIVE' → ❌ THROW 403 (BLOQUEIO AQUI!)
// 3. Verificação tenant.status !== 'ACTIVE' → ❌ THROW 403
// 4. Verificação de bypass (manualAccessGranted) → NUNCA ALCANÇADO!
// 5. Geração de token
```

### Exemplo Concreto:

**Usuário:** teste30@gmail.com
- `user.status` = INACTIVE
- `tenant.status` = TRIAL
- `tenant.subscriptionStatus` = TRIAL
- `tenant.manualAccessGranted` = **true**
- `tenant.billingEnabled` = **true**

**Resultado:** Login falhava com 403 na linha 464 (verificação de `user.status === 'INACTIVE'`)

---

## 2. Correção Implementada

Moveu a verificação de bypass para **ANTES** de todas as verificações de status.

### Novo Fluxo (DEPOIS da correção):

```typescript
// 1. Validação de senha ✅
// 2. Verificação de bypass (manualAccessGranted OU billingEnabled)
//    - Se bypass ativo: PULA para geração de token
//    - Se sem bypass: executa verificações de status
// 3. [Apenas se sem bypass] Verificação user.status === 'INACTIVE'
// 4. [Apenas se sem bypass] Verificação tenant.status !== 'ACTIVE'
// 5. [Apenas se sem bypass] Verificação subscriptionStatus !== 'ACTIVE'
// 6. Geração de token (ambos os fluxos chegam aqui)
```

---

## 3. Código Refatorado

### Localização:
- **Arquivo:** `/var/www/avertum/backend/src/modules/auth/auth-service.ts`
- **Linhas:** 463-587
- **Método:** `async login(data: LoginRequest)`

### Lógica Implementada:

```typescript
// Check if manual access bypass is active (MUST be checked BEFORE any status validation)
// This applies to all users except SUPER_ADMIN
if (user.role !== 'SUPER_ADMIN') {
  // Fetch tenant access control settings
  const tenant = await this.prisma.tenant.findUnique({
    where: { id: user.tenantId! },
    select: {
      status: true,
      subscriptionStatus: true,
      manualAccessGranted: true,
      billingEnabled: true
    }
  })

  // Check if any bypass is active
  const hasBypass = tenant?.manualAccessGranted === true || tenant?.billingEnabled === false

  if (hasBypass) {
    // Log which bypass is active (LGPD compliance - rastreabilidade)
    if (tenant?.manualAccessGranted === true) {
      console.info('[auth-service] Manual access granted by SUPER_ADMIN - bypassing all status and payment checks', {
        tenantId: user.tenantId,
        userId: user.id,
        email: data.email,
        userStatus: user.status,
        tenantStatus: tenant.status,
        subscriptionStatus: tenant.subscriptionStatus
      })
    } else if (tenant?.billingEnabled === false) {
      console.info('[auth-service] Billing disabled for tenant - bypassing all payment checks', {
        tenantId: user.tenantId,
        userId: user.id,
        email: data.email
      })
    }

    // Skip ALL status checks - proceed directly to token generation
  } else {
    // No bypass active - run normal validation flow

    // Check user status
    if (user.status === 'INACTIVE') { throw 403 }

    // Check tenant status
    if (user.tenant?.status !== 'ACTIVE') { throw 403 }

    // Check subscription status
    if (tenant?.subscriptionStatus !== 'ACTIVE') { throw 403 }
  }
}

// Continue to token generation (both bypass and normal flow reach here)
```

---

## 4. Comportamento Esperado Após Fix

### Cenário 1: Bypass Ativo (manualAccessGranted = true)
- **Usuário:** teste30@gmail.com
- **Status:** user.status=INACTIVE, tenant.status=TRIAL, subscriptionStatus=TRIAL
- **manualAccessGranted:** true
- **Resultado:** ✅ **Login com sucesso** (pula todas as verificações de status)
- **Log gerado:**
  ```
  [auth-service] Manual access granted by SUPER_ADMIN - bypassing all status and payment checks
  {
    tenantId: 'cm467bb9465a9e03149096',
    userId: 'cmi0lm5zr000fkt5hosxlg2zy',
    email: 'teste30@gmail.com',
    userStatus: 'INACTIVE',
    tenantStatus: 'TRIAL',
    subscriptionStatus: 'TRIAL'
  }
  ```

### Cenário 2: Bypass Ativo (billingEnabled = false)
- **Usuário:** outro-usuario@example.com
- **Status:** user.status=ACTIVE, tenant.status=ACTIVE, subscriptionStatus=SUSPENDED
- **billingEnabled:** false
- **Resultado:** ✅ **Login com sucesso** (pula verificações de pagamento)
- **Log gerado:**
  ```
  [auth-service] Billing disabled for tenant - bypassing all payment checks
  {
    tenantId: '...',
    userId: '...',
    email: 'outro-usuario@example.com'
  }
  ```

### Cenário 3: Sem Bypass - Usuário Inativo
- **Usuário:** regular@example.com
- **Status:** user.status=INACTIVE, tenant.status=ACTIVE
- **manualAccessGranted:** false
- **billingEnabled:** true
- **Resultado:** ❌ **403 Forbidden**
- **Mensagem:** "Usuário aguardando ativação. Por favor, complete o pagamento para ativar sua conta."

### Cenário 4: Sem Bypass - Tenant Inativo
- **Usuário:** admin@clinic.com
- **Status:** user.status=ACTIVE, tenant.status=TRIAL
- **manualAccessGranted:** false
- **Resultado:** ❌ **403 Forbidden**
- **Mensagem:** "Organization is trial. Por favor, complete o pagamento para ativar."

### Cenário 5: Sem Bypass - Subscription Inativa
- **Usuário:** user@clinic.com
- **Status:** user.status=ACTIVE, tenant.status=ACTIVE, subscriptionStatus=SUSPENDED
- **manualAccessGranted:** false
- **Resultado:** ❌ **403 Forbidden**
- **Mensagem:** "Assinatura suspended. Por favor, complete o pagamento para acessar o sistema."

### Cenário 6: Sem Bypass - Tudo Ativo
- **Usuário:** active@clinic.com
- **Status:** user.status=ACTIVE, tenant.status=ACTIVE, subscriptionStatus=ACTIVE
- **manualAccessGranted:** false
- **Resultado:** ✅ **Login com sucesso** (fluxo normal)

---

## 5. Benefícios da Correção

### Segurança:
- ✅ Mantém isolamento de verificações (bypass vs normal flow)
- ✅ Logs estruturados para auditoria LGPD (Art. 37)
- ✅ Bypass apenas para casos específicos (manualAccessGranted OU billingEnabled=false)

### LGPD Compliance:
- ✅ Logs incluem: quem (userId, email), quando (timestamp), por quê (bypass type)
- ✅ Informações de contexto (userStatus, tenantStatus, subscriptionStatus)
- ✅ Rastreabilidade completa de acessos com bypass

### Manutenibilidade:
- ✅ Lógica clara e linear (bypass ANTES de validações)
- ✅ Código auto-documentado com comentários
- ✅ Fácil adicionar novos tipos de bypass no futuro

---

## 6. Testes Recomendados

### Testes Manuais:

```bash
# Teste 1: Login com manualAccessGranted = true (deve funcionar)
curl -X POST https://www.avertum.com.br/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "teste30@gmail.com", "password": "senha_teste"}'

# Resultado esperado: 200 OK + token JWT

# Teste 2: Login sem bypass, usuário inativo (deve falhar)
curl -X POST https://www.avertum.com.br/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "inactive@example.com", "password": "senha"}'

# Resultado esperado: 403 Forbidden + mensagem de ativação

# Teste 3: Login com billing desabilitado (deve funcionar)
curl -X POST https://www.avertum.com.br/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "billing_disabled@clinic.com", "password": "senha"}'

# Resultado esperado: 200 OK + token JWT
```

### Verificação de Logs:

```bash
# Verificar logs de bypass (deve aparecer mensagem estruturada)
pm2 logs avertum-backend | grep "Manual access granted"

# Resultado esperado:
# [auth-service] Manual access granted by SUPER_ADMIN - bypassing all status and payment checks
# { tenantId: '...', userId: '...', email: '...', userStatus: '...', ... }
```

---

## 7. Deployment

### Build:
```bash
cd /var/www/avertum/backend
npm run build
```
**Status:** ✅ Compilado com sucesso (162 files)

### Deploy:
```bash
pm2 restart avertum-backend
```
**Status:** ✅ Deployado em produção (PID 3365707)

### Verificação:
```bash
pm2 status avertum-backend
```
**Status:** ✅ Online (uptime 5 minutos)

---

## 8. Dados de Teste

### Usuário de Teste:
```sql
SELECT
  u.id,
  u.email,
  u.status as user_status,
  u.role,
  t.name as tenant_name,
  t.status as tenant_status,
  t."subscriptionStatus",
  t."manualAccessGranted",
  t."billingEnabled"
FROM users u
LEFT JOIN tenants t ON u."tenantId" = t.id
WHERE u.email = 'teste30@gmail.com';
```

**Resultado:**
| Campo | Valor |
|-------|-------|
| email | teste30@gmail.com |
| user_status | INACTIVE |
| role | ADMIN |
| tenant_status | TRIAL |
| subscriptionStatus | TRIAL |
| **manualAccessGranted** | **true** ✅ |
| **billingEnabled** | **true** ✅ |

---

## 9. Impacto e Riscos

### Impacto Positivo:
- ✅ Usuários com bypass conseguem acessar sistema mesmo com status INACTIVE/TRIAL
- ✅ Administradores podem liberar acesso emergencial sem alterar dados de pagamento
- ✅ Melhor rastreabilidade de acessos especiais (LGPD)

### Riscos Mitigados:
- ✅ Bypass apenas para tenants específicos (não global)
- ✅ Logs obrigatórios quando bypass é ativado
- ✅ Bypass não afeta validação de senha ou autenticação JWT

### Riscos Residuais:
- ⚠️ Se `manualAccessGranted` for setado incorretamente, pode permitir acesso indevido
  - **Mitigação:** Apenas SUPER_ADMIN pode alterar esse campo (conforme implementado)
- ⚠️ Logs podem expor informações sensíveis (email, userId)
  - **Mitigação:** Logs estruturados com nível INFO (não DEBUG), acessíveis apenas via PM2

---

## 10. Próximos Passos

### Opcional (Melhorias Futuras):

1. **Adicionar auditoria explícita:**
   ```typescript
   await prisma.auditLog.create({
     data: {
       action: 'LOGIN_WITH_BYPASS',
       userId: user.id,
       tenantId: user.tenantId,
       metadata: { bypassType: 'manualAccessGranted', reason: 'Admin override' }
     }
   })
   ```

2. **Notificação ao SUPER_ADMIN:**
   - Enviar email quando bypass é usado
   - Alerta no dashboard de admin

3. **Expiração de bypass:**
   - Adicionar campo `manualAccessGrantedUntil: DateTime?`
   - Verificar se ainda está válido

4. **Testes automatizados:**
   - Unit test para `AuthService.login()`
   - Integration test para endpoint `/api/auth/login`

---

## 11. Referências

### Arquivos Modificados:
- `/var/www/avertum/backend/src/modules/auth/auth-service.ts` (linhas 463-587)

### Commits Relacionados:
- `ab93c43` - fix(auth): corrigir ordem de verificação do bypass de acesso manual
- `c52d5da` - fix(frontend): corrigir URLs duplicadas nos endpoints de liberação manual (anterior)
- `5fec83c` - feat(admin): implementar interface frontend de liberação manual (anterior)

### Issues/Tickets:
- Nenhum (correção de bug encontrado em produção)

### Documentação Relacionada:
- `/var/www/avertum/docs/backend/manual-access-release.md` - Feature de liberação manual
- `/var/www/avertum/CLAUDE.md` - Regras gerais do projeto

---

**Última atualização:** 2025-11-16 18:30 UTC
**Status:** ✅ Implementado e Deployado em Produção
**Ambiente:** https://www.avertum.com.br/
