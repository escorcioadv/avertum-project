# Status "Pagamento Pendente" - Listagem de Tenants

**Data:** 2025-11-14
**Objetivo:** Exibir corretamente o status visual de tenants em trial aguardando confirmação de pagamento PIX/Boleto no painel admin.

---

## Contexto

Quando o admin cria um tenant manualmente em `/admin/tenants` e escolhe PIX/Boleto como método de pagamento, o tenant é criado com:
- `status = 'TRIAL'` (banco de dados)
- `subscriptionStatus = 'TRIAL'` (Stripe)

Anteriormente, o código estava mapeando `status = 'trial'` para `'active'` no frontend, o que não permitia ao admin distinguir visualmente tenants aguardando pagamento.

---

## Solução Implementada

### 1. Tipos TypeScript

**Arquivo:** `/var/www/avertum/frontend/src/types/admin.ts`

```typescript
// ANTES
status: 'active' | 'inactive' | 'suspended'

// DEPOIS
status: 'active' | 'inactive' | 'suspended' | 'pending'
```

Também atualizado `TenantFilters` para suportar filtro por status 'pending'.

---

### 2. Conversão de Dados

**Arquivo:** `/var/www/avertum/frontend/src/pages/admin-tenants-page.tsx`

```typescript
// ANTES
let status: 'active' | 'inactive' | 'suspended' = 'inactive'
if (tenant.status === 'active' || tenant.status === 'trial') {
  status = 'active'  // ❌ Mapeia trial para active
}

// DEPOIS
let status: 'active' | 'inactive' | 'suspended' | 'pending' = 'inactive'
if (tenant.status === 'trial') {
  status = 'pending'  // ✅ Trial vira Pending
} else if (tenant.status === 'active') {
  status = 'active'
}
```

**Stats Card Atualizado:**
- Card amarelo agora mostra "Pagamentos Pendentes" em vez de "Suspensas"
- Conta tenants com `status === 'pending'`

---

### 3. Tabela de Tenants

**Arquivo:** `/var/www/avertum/frontend/src/features/admin/components/tenants-table.tsx`

#### 3.1. Cores do Status

```typescript
const getStatusColor = (status: string) => {
  switch (status) {
    case 'active':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
    case 'pending':  // ✅ Novo
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
    case 'inactive':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
    case 'suspended':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
  }
}
```

#### 3.2. Filtro de Status

```tsx
<SelectContent>
  <SelectItem value="all">Todos os status</SelectItem>
  <SelectItem value="active">Ativo</SelectItem>
  <SelectItem value="pending">Pagamento Pendente</SelectItem>  {/* ✅ Novo */}
  <SelectItem value="inactive">Inativo</SelectItem>
  <SelectItem value="suspended">Suspenso</SelectItem>
</SelectContent>
```

#### 3.3. Label de Exibição

```tsx
{tenant.status === 'active'
  ? 'Ativo'
  : tenant.status === 'pending'
    ? 'Pagamento Pendente'  // ✅ Novo
    : tenant.status === 'inactive'
      ? 'Inativo'
      : 'Suspenso'}
```

---

## Fluxo Visual

### Antes

| Status DB | Frontend Display | Visual        |
|-----------|------------------|---------------|
| `TRIAL`   | Ativo            | Verde (ativo) |
| `ACTIVE`  | Ativo            | Verde         |

**Problema:** Admin não conseguia diferenciar tenants em trial aguardando pagamento.

### Depois

| Status DB | Frontend Display      | Visual                 |
|-----------|-----------------------|------------------------|
| `TRIAL`   | Pagamento Pendente    | Amarelo (warning)      |
| `ACTIVE`  | Ativo                 | Verde (success)        |
| `SUSPENDED` | Suspenso            | Vermelho (danger)      |
| `CANCELLED` | Inativo             | Cinza (neutral)        |

**Benefício:** Admin consegue identificar facilmente tenants aguardando confirmação de pagamento PIX/Boleto.

---

## Dark Mode

Todas as cores foram configuradas com suporte a dark mode:

```css
/* Light mode */
bg-yellow-100 text-yellow-800

/* Dark mode */
dark:bg-yellow-900 dark:text-yellow-200
```

---

## Comportamento Esperado

### 1. Criação de Tenant com PIX/Boleto

1. Admin acessa `/admin/tenants/new`
2. Preenche formulário e escolhe método de pagamento: PIX ou Boleto
3. Backend cria tenant com `status = 'TRIAL'`
4. Frontend exibe tenant na lista com badge amarelo "Pagamento Pendente"
5. Stats card "Pagamentos Pendentes" incrementa contador

### 2. Confirmação de Pagamento (via Webhook Stripe)

1. Webhook recebe evento `payment_intent.succeeded`
2. Backend atualiza `status = 'ACTIVE'`
3. Frontend passa a exibir badge verde "Ativo"
4. Stats card "Clínicas Ativas" incrementa contador

### 3. Filtros

Admin pode filtrar lista por:
- **Todos os status** (padrão)
- **Ativo** (pagamento confirmado)
- **Pagamento Pendente** (aguardando PIX/Boleto)
- **Inativo** (cancelados)
- **Suspenso** (administrativamente suspensos)

---

## Arquivos Modificados

```
frontend/src/types/admin.ts
frontend/src/pages/admin-tenants-page.tsx
frontend/src/features/admin/components/tenants-table.tsx
```

---

## Testes Manuais

### Cenário 1: Tenant em Trial
1. Acessar `/admin/tenants`
2. Verificar que tenants com status TRIAL aparecem com badge amarelo "Pagamento Pendente"
3. Verificar que stats card mostra quantidade correta

### Cenário 2: Filtro
1. Clicar no filtro de status
2. Selecionar "Pagamento Pendente"
3. Verificar que apenas tenants em trial são exibidos

### Cenário 3: Dark Mode
1. Alternar para dark mode
2. Verificar que cores dos badges ficam legíveis (contraste adequado)

### Cenário 4: Responsive
1. Redimensionar janela para mobile
2. Verificar que tabela mantém usabilidade

---

## Próximos Passos

- [ ] Adicionar tooltip explicativo no badge "Pagamento Pendente" (ex: "Aguardando confirmação de pagamento PIX/Boleto")
- [ ] Considerar adicionar botão de ação rápida para reenviar link de pagamento
- [ ] Adicionar filtro de data de criação para identificar pagamentos antigos pendentes
- [ ] Implementar notificação automática para admin quando pagamento fica pendente por mais de 24h

---

## Referências

- Documento de fluxo de criação de tenants: `/docs/backend/tenant-creation-flows.md`
- Modal de pagamento pendente (usuário): `/docs/frontend/payment-pending-modal.md`
- Sistema de status do Stripe: https://stripe.com/docs/payments/intents#intent-statuses

---

**Autoria:** Claude Code (Avertum Frontend Builder)
**Revisão:** Sistema de QA Avertum
**Deploy:** 2025-11-14 10:52:57 UTC
