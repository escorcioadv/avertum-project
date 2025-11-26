# HANDOFF: Billing Page - Planos e Pagamentos

**De:** Frontend Architect (Claude Code)
**Para:** Frontend Implementer (`avertum-frontend-builder` agent)
**Data:** 2025-11-14
**Status:** ✅ Ready to Implement

---

## Executive Summary

Planejamento completo da página **`/clinic/billing`** para gestão de planos e pagamentos por clínicas (role: ADMIN).

**O que foi entregue:**
- ✅ Arquitetura completa de componentes
- ✅ Especificação de 15 componentes/serviços
- ✅ Contratos de API frontend-backend
- ✅ Estratégia de estado (React Query + Zustand)
- ✅ Fluxos de usuário documentados (6 fluxos)
- ✅ Checklist de implementação passo a passo
- ✅ Tratamento de erro 402 (bloqueio por inadimplência)

---

## Artefatos Criados

### 1. Arquitetura Frontend
**Arquivo:** `/docs/frontend/billing-page-architecture.md`

**Conteúdo:**
- Visão geral da feature
- Arquitetura de componentes (hierarquia completa)
- Estrutura de rotas
- Gestão de estado (server + client)
- Contratos de API (5 endpoints backend)
- Adaptação do CheckoutModal para múltiplos modos
- Interceptor de erro 402
- Estratégia de polling PIX
- Acessibilidade (WCAG 2.1 AA)
- Performance optimizations
- Tratamento de erros
- Decisões arquiteturais
- Riscos e mitigações
- Assumptions

### 2. Especificação de Componentes
**Arquivo:** `/docs/frontend/billing-components-spec.md`

**Conteúdo:**
- 10 componentes especificados:
  1. `ClinicBillingPage` (container)
  2. `OverdueInvoicesAlert`
  3. `CurrentPlanCard`
  4. `UsageLimitsCard`
  5. `PlanComparisonModal`
  6. `UpgradeConfirmationModal`
  7. `PaymentHistoryTable`
  8. `InvoicesTable`
  9. `PayInvoiceModal`
  10. `PaymentBlockedModal`
- Props contracts
- State management
- Visual wireframes (ASCII)
- Diagrama de interação (Mermaid)

### 3. Checklist de Implementação
**Arquivo:** `/docs/frontend/billing-implementation-checklist.md`

**Conteúdo:**
- 12 fases de implementação
- 15 arquivos a criar
- Checklist detalhado por fase
- Comandos de build/deploy
- Testes (unit, integration, E2E)
- Acessibilidade e performance
- Estimativa de tempo: **7-8 horas**

### 4. Fluxos de Usuário
**Arquivo:** `/docs/frontend/billing-user-flows.md`

**Conteúdo:**
- 6 fluxos principais:
  1. Visualizar plano atual
  2. Upgrade de plano (PIX)
  3. Upgrade de plano (Cartão)
  4. Pagar fatura vencida
  5. Bloqueio por inadimplência (erro 402)
  6. Ver histórico de pagamentos
- Diagramas de sequência (Mermaid)
- Screenshots/wireframes
- Edge cases e exceções
- Métricas de sucesso (KPIs)

---

## Decisões Arquiteturais Principais

### 1. Reutilização do CheckoutModal

**Decisão:** Adaptar `CheckoutModal` existente para 3 modos: `checkout`, `upgrade`, `invoice`.

**Razões:**
- Reuso de lógica (validação de cartão, polling PIX, formatação)
- Consistência de UX
- Manutenção centralizada

**Implementação:**
```typescript
interface CheckoutModalProps {
  mode: 'checkout' | 'upgrade' | 'invoice'
  plan?: Plan
  invoice?: Invoice
  currentPlan?: Plan
  newPlan?: Plan
  proRataDetails?: ProRataDetails
  onSuccess?: () => void
}
```

---

### 2. Estado Híbrido (React Query + Zustand)

**Decisão:** React Query para server state, Zustand para payment flow state.

**Razões:**
- **React Query:** Cache, invalidação, refetch automático
- **Zustand:** Estado UI persistente (modais, seleção de plano)

**Implementação:**
```typescript
// React Query: Server state
export const useCurrentPlan = () => {
  return useQuery({
    queryKey: billingKeys.currentPlan(),
    queryFn: billingApi.getCurrentPlan,
    staleTime: 5 * 60 * 1000
  })
}

// Zustand: Client state
export const usePaymentFlowStore = create<PaymentFlowState>((set) => ({
  isUpgradeModalOpen: false,
  selectedPlan: null,
  openUpgradeModal: () => set({ isUpgradeModalOpen: true }),
  // ...
}))
```

---

### 3. Polling PIX Ultra-Rápido

**Decisão:** 300ms de intervalo com exponential backoff após 1 minuto.

**Razões:**
- Detecção quase instantânea (ASAAS sandbox pode confirmar em 5-10s)
- Reduz carga após 1 minuto (usuário já pagou ou desistiu)

**Implementação:**
```typescript
const POLLING_CONFIG = {
  interval: 300, // 0.3s
  maxAttempts: 2000, // 10 min total
  backoffAfter: 60000, // Após 1 min
  backoffInterval: 1000 // 1s
}
```

---

### 4. Interceptor de Erro 402

**Decisão:** Interceptor global que captura erro 402 e redireciona + exibe modal bloqueante.

**Razões:**
- Impede uso do sistema por tenants inadimplentes
- UX clara: modal não pode ser fechado até regularização
- Implementação centralizada (funciona em qualquer request)

**Implementação:**
```typescript
apiClient.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 402) {
      window.location.href = '/clinic/billing'
      window.dispatchEvent(new CustomEvent('payment-required', {
        detail: error.response.data.metadata
      }))
    }
    return Promise.reject(error)
  }
)
```

---

## Contratos de API (Backend)

### Endpoints Esperados

| Método | Endpoint | Descrição | Auth |
|--------|----------|-----------|------|
| GET | `/api/billing/current-plan` | Plano, subscription e uso | ADMIN |
| GET | `/api/billing/payments` | Histórico paginado | ADMIN |
| GET | `/api/billing/pending-invoices` | Faturas pendentes/vencidas | ADMIN |
| POST | `/api/billing/upgrade` | Fazer upgrade de plano | ADMIN |
| POST | `/api/billing/pay-invoice/:id` | Pagar fatura específica | ADMIN |

**Nota:** Backend já implementou esses endpoints (conforme `/docs/backend/payment-simulation-endpoint.md`).

---

## Dependências

### Backend
- [ ] Endpoints `/api/billing/*` implementados e testados
- [ ] Erro 402 retornando metadata correta
- [ ] Webhook ASAAS configurado para atualizar status de pagamento
- [ ] Pro-rata calculation implementado

### Frontend (Existente)
- [x] `CheckoutModal` funcionando (PIX/Boleto/Cartão)
- [x] `ConfirmationModal` implementado
- [x] React Query configurado
- [x] Zustand configurado
- [x] Axios interceptors configurados

### Novos Pacotes
Nenhum novo pacote necessário. Todos já estão no `package.json`:
- `@tanstack/react-query`
- `zustand`
- `@headlessui/react`
- `@heroicons/react`
- `react-hook-form`
- `zod`

---

## Próximos Passos

### Para `avertum-frontend-builder` Agent

**Tarefa:** Implementar página de billing conforme checklist.

**Comando:**
```bash
# Executar checklist de implementação
cat /var/www/avertum/docs/frontend/billing-implementation-checklist.md
```

**Fases:**
1. **Fase 1-2:** Criar types, serviços e hooks (1h)
2. **Fase 3:** Criar componentes base (1h 30min)
3. **Fase 4:** Criar modais (1h 30min)
4. **Fase 5:** Criar página principal (45min)
5. **Fase 6:** Adaptar CheckoutModal e interceptor (45min)
6. **Fase 7:** Adicionar rota e menu (15min)
7. **Fase 8-9:** Testes e acessibilidade (2h)
8. **Fase 10:** Build e deploy (15min)

**Total estimado:** 7-8 horas

---

### Para Backend Team

**Validações necessárias:**

1. **Endpoints funcionando?**
   ```bash
   # Testar manualmente
   curl -H "Authorization: Bearer <token>" \
     https://www.avertum.com.br/api/billing/current-plan
   ```

2. **Erro 402 retorna metadata?**
   ```json
   {
     "error": "Payment Required",
     "message": "Sua assinatura está com pagamento em atraso.",
     "metadata": {
       "redirectTo": "/clinic/billing",
       "overdueAmount": 199.90,
       "daysPastDue": 14
     }
   }
   ```

3. **Webhook ASAAS ativo?**
   - Verificar logs de webhook para eventos de PIX confirmado

---

### Para QA Team

**Após implementação, testar:**

1. **Fluxo de Upgrade (PIX)**
   - [ ] QR Code exibido corretamente
   - [ ] Polling detecta confirmação
   - [ ] Plano atualizado no banco
   - [ ] Success modal exibido

2. **Fluxo de Upgrade (Cartão)**
   - [ ] Form de cartão validando (Luhn)
   - [ ] CEP auto-completa endereço
   - [ ] Processamento funciona (sandbox)
   - [ ] Cartão recusado exibe erro

3. **Fluxo de Pagamento de Fatura**
   - [ ] Alerta vermelho aparece com faturas vencidas
   - [ ] Botão "Pagar Agora" abre modal
   - [ ] Pagamento PIX funciona
   - [ ] Alerta desaparece após pagamento

4. **Bloqueio por Inadimplência**
   - [ ] Forçar erro 402 (backend)
   - [ ] Modal bloqueante aparece
   - [ ] Não pode ser fechado
   - [ ] Botão redireciona para `/clinic/billing`

5. **Histórico de Pagamentos**
   - [ ] Tabela paginada funciona
   - [ ] Filtros funcionam
   - [ ] Link "Ver Fatura" abre PDF

6. **Acessibilidade**
   - [ ] Navegação por teclado (Tab)
   - [ ] Screen reader (NVDA/JAWS)
   - [ ] Contraste de cores (axe DevTools)

---

## Riscos e Mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Backend endpoints não prontos | 🔴 Alto | Médio | Validar antes de começar implementação |
| Polling sobrecarrega backend | 🟡 Médio | Baixo | Exponential backoff implementado |
| Modal bloqueante não aparece | 🔴 Alto | Baixo | Event listener + fallback redirect |
| Dados dessincronizados | 🟡 Médio | Baixo | Invalidação agressiva de queries |

---

## Assumptions

1. **Backend pronto:** Endpoints `/api/billing/*` já implementados
2. **ASAAS configurado:** Sandbox funcionando com PIX/Boleto/Cartão
3. **Webhook ativo:** ASAAS notifica backend sobre pagamentos confirmados
4. **Multi-tenancy:** Backend filtra dados por tenantId automaticamente
5. **Role ADMIN:** Apenas ADMINs acessam a página (backend valida)
6. **Dark mode:** Todos os componentes devem suportar
7. **Responsivo:** Mobile-first approach

---

## Definition of Done

**A feature está completa quando:**

- ✅ Todos os 15 arquivos criados
- ✅ Type-check sem erros
- ✅ Build sem erros
- ✅ Deploy em produção realizado
- ✅ Testes unitários passando (cobertura > 80%)
- ✅ Testes E2E passando (fluxos principais)
- ✅ Acessibilidade validada (axe-core)
- ✅ Performance validada (Lighthouse > 90)
- ✅ QA manual concluído (checklist acima)
- ✅ Documentação atualizada
- ✅ Commit criado com mensagem convencional

---

## Commit Template

```bash
git add -A
git commit -m "feat(billing): adicionar página de planos e pagamentos para clínicas

- Criar página /clinic/billing com tabs (Meu Plano, Histórico, Faturas)
- Implementar serviço billing-api.ts
- Criar hooks customizados useBilling.ts
- Criar Zustand store payment-flow.ts
- Implementar componentes: CurrentPlanCard, UsageLimitsCard, OverdueInvoicesAlert
- Implementar modais: PlanComparisonModal, UpgradeConfirmationModal, PayInvoiceModal, PaymentBlockedModal
- Adaptar CheckoutModal para modo 'invoice'
- Implementar interceptor de erro 402
- Adicionar rota protegida para ADMIN
- Adicionar menu lateral (apenas ADMIN)
- Testes unitários e E2E
- Acessibilidade WCAG 2.1 AA

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Recursos de Referência

### Documentação do Projeto
- `/var/www/avertum/CLAUDE.md` (regras gerais)
- `/var/www/avertum/frontend/CLAUDE.md` (regras frontend)
- `/docs/frontend/confirmation-modal.md` (padrão de modais)
- `/docs/backend/payment-simulation-endpoint.md` (backend billing)

### Componentes Existentes (para referência)
- `/src/features/checkout/checkout-modal.tsx` (modal de pagamento)
- `/src/components/ui/confirmation-modal.tsx` (modal de confirmação)
- `/src/services/payment.ts` (serviço de pagamento existente)

### Links Externos
- [React Query Docs](https://tanstack.com/query/latest)
- [Zustand Docs](https://docs.pmnd.rs/zustand)
- [Headless UI Docs](https://headlessui.com/)
- [WCAG 2.1 AA](https://www.w3.org/WAI/WCAG21/quickref/?versions=2.1&levels=aa)

---

## Perguntas Frequentes (FAQ)

### 1. Por que não criar um novo modal ao invés de adaptar CheckoutModal?

**Resposta:** Reutilizar `CheckoutModal` evita duplicação de lógica complexa (validação de cartão, polling PIX, formatação). A prop `mode` permite customização sem duplicar código.

---

### 2. Por que usar Zustand ao invés de useState local?

**Resposta:** Zustand persiste estado entre re-renders e permite debug com DevTools. É mais fácil testar e depurar do que props drilling.

---

### 3. O que acontece se o polling PIX não detectar confirmação em 10 minutos?

**Resposta:** Sistema exibe toast de timeout e fecha modal. Webhook do ASAAS ainda vai ativar o tenant quando o pagamento for confirmado. User recebe email.

---

### 4. Como testar o erro 402 em desenvolvimento?

**Resposta:** Backend precisa implementar lógica para forçar erro 402. Ou alterar temporariamente o status do tenant para `OVERDUE` no banco.

---

### 5. O que fazer se backend não tiver pro-rata implementado?

**Resposta:** Frontend pode calcular pro-rata localmente (preview), mas backend deve retornar valor oficial ao processar upgrade.

---

## Contato e Suporte

**Dúvidas sobre arquitetura:**
- Consultar `/docs/frontend/billing-page-architecture.md`

**Dúvidas sobre componentes:**
- Consultar `/docs/frontend/billing-components-spec.md`

**Dúvidas sobre implementação:**
- Consultar `/docs/frontend/billing-implementation-checklist.md`

**Dúvidas sobre fluxos:**
- Consultar `/docs/frontend/billing-user-flows.md`

---

**Data de Entrega:** 2025-11-14
**Status:** ✅ Ready to Implement
**Próxima Ação:** Executar checklist com `avertum-frontend-builder` agent

---

## Assinaturas

**Planejado por:** Frontend Architect (Claude Code)
**Revisado por:** (pending)
**Aprovado para implementação:** ✅ Yes

---

**Boa implementação!** 🚀
