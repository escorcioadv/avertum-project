# Checklist de Implementação: Billing Page

**Destinatário:** `avertum-frontend-builder` agent
**Data:** 2025-11-14
**Status:** Ready to Implement

---

## Resumo Executivo

Este checklist guia a implementação completa da página `/clinic/billing` para gestão de planos e pagamentos. Todos os componentes, serviços e hooks devem ser criados seguindo os padrões do projeto Avertum.

**Documentos de Referência:**
- `/docs/frontend/billing-page-architecture.md` (arquitetura completa)
- `/docs/frontend/billing-components-spec.md` (especificação de componentes)

---

## Fase 1: Serviços e Types

### 1.1 Criar TypeScript Types

**Arquivo:** `/src/types/billing.ts`

```typescript
export interface Plan {
  id: string
  name: string
  displayName: string
  price: number
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
  features: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number // MB
  }
  isMaxTier: boolean
}

export interface Subscription {
  id: string
  status: 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'CANCELLED'
  startDate: string
  nextBillingDate: string
  trialEndsAt: string | null
}

export interface UsageLimit {
  current: number
  max: number
}

export interface Usage {
  users: UsageLimit
  complaints: UsageLimit
  documents: UsageLimit
  nps: UsageLimit
  storage: UsageLimit // MB
}

export interface Payment {
  id: string
  dueDate: string
  amount: number
  status: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED'
  paymentMethod: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
  description: string
  invoiceUrl: string | null
}

export interface Invoice {
  id: string
  amount: number
  dueDate: string
  daysOverdue: number
  description: string
  status: 'PENDING' | 'OVERDUE'
}

export interface ProRataDetails {
  daysRemaining: number
  priceDiff: number
  proRataAmount: number
}

export type PaymentMethod = 'PIX' | 'BOLETO' | 'CREDIT_CARD'

export interface PaymentFilters {
  page?: number
  limit?: number
  status?: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED'
}
```

**Checklist:**
- [ ] Arquivo criado em `/src/types/billing.ts`
- [ ] Todas as interfaces exportadas
- [ ] Type safety validado (sem `any`)

---

### 1.2 Criar Serviço de API

**Arquivo:** `/src/services/billing-api.ts`

```typescript
import { apiClient } from './api'
import type {
  Plan,
  Subscription,
  Usage,
  Payment,
  Invoice,
  PaymentFilters,
  PaymentMethod,
  ProRataDetails
} from '@/types/billing'

// GET /api/billing/current-plan
export const getCurrentPlan = async () => {
  const response = await apiClient.get<{
    plan: Plan
    subscription: Subscription
    usage: Usage
  }>('/billing/current-plan')
  return response.data
}

// GET /api/billing/payments
export const getPaymentHistory = async (filters?: PaymentFilters) => {
  const params = new URLSearchParams()
  if (filters?.page) params.append('page', filters.page.toString())
  if (filters?.limit) params.append('limit', filters.limit.toString())
  if (filters?.status) params.append('status', filters.status)

  const response = await apiClient.get<{
    payments: Payment[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }>(`/billing/payments?${params.toString()}`)
  return response.data
}

// GET /api/billing/pending-invoices
export const getPendingInvoices = async () => {
  const response = await apiClient.get<{
    invoices: Invoice[]
    totalOverdue: number
    countOverdue: number
  }>('/billing/pending-invoices')
  return response.data
}

// POST /api/billing/upgrade
export const upgradePlan = async (data: {
  planId: string
  paymentMethod: PaymentMethod
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}) => {
  const response = await apiClient.post<{
    subscription: Subscription
    payment: any
    proRataDetails: ProRataDetails
  }>('/billing/upgrade', data)
  return response.data
}

// POST /api/billing/pay-invoice/:invoiceId
export const payInvoice = async (
  invoiceId: string,
  data: {
    paymentMethod: PaymentMethod
    creditCard?: {
      holderName: string
      number: string
      expiryMonth: string
      expiryYear: string
      ccv: string
    }
  }
) => {
  const response = await apiClient.post(`/billing/pay-invoice/${invoiceId}`, data)
  return response.data
}

export const billingApi = {
  getCurrentPlan,
  getPaymentHistory,
  getPendingInvoices,
  upgradePlan,
  payInvoice
}
```

**Checklist:**
- [ ] Arquivo criado em `/src/services/billing-api.ts`
- [ ] Todas as funções implementadas
- [ ] TypeScript types corretos
- [ ] Importado em `/src/services/index.ts`

---

## Fase 2: Hooks e State Management

### 2.1 Criar Zustand Store

**Arquivo:** `/src/store/payment-flow.ts`

```typescript
import { create } from 'zustand'
import type { Plan, Invoice } from '@/types/billing'

interface PaymentFlowState {
  // Upgrade flow
  isUpgradeModalOpen: boolean
  selectedPlan: Plan | null
  isConfirmUpgradeOpen: boolean

  // Invoice payment flow
  isPayInvoiceModalOpen: boolean
  selectedInvoice: Invoice | null

  // Actions
  openUpgradeModal: () => void
  closeUpgradeModal: () => void
  selectPlan: (plan: Plan) => void
  openConfirmUpgrade: () => void
  closeConfirmUpgrade: () => void
  openPayInvoiceModal: (invoice: Invoice) => void
  closePayInvoiceModal: () => void
  resetPaymentFlow: () => void
}

export const usePaymentFlowStore = create<PaymentFlowState>((set) => ({
  isUpgradeModalOpen: false,
  selectedPlan: null,
  isConfirmUpgradeOpen: false,
  isPayInvoiceModalOpen: false,
  selectedInvoice: null,

  openUpgradeModal: () => set({ isUpgradeModalOpen: true }),
  closeUpgradeModal: () => set({
    isUpgradeModalOpen: false,
    selectedPlan: null
  }),
  selectPlan: (plan) => set({
    selectedPlan: plan,
    isUpgradeModalOpen: false,
    isConfirmUpgradeOpen: true
  }),
  openConfirmUpgrade: () => set({ isConfirmUpgradeOpen: true }),
  closeConfirmUpgrade: () => set({
    isConfirmUpgradeOpen: false,
    selectedPlan: null
  }),
  openPayInvoiceModal: (invoice) => set({
    isPayInvoiceModalOpen: true,
    selectedInvoice: invoice
  }),
  closePayInvoiceModal: () => set({
    isPayInvoiceModalOpen: false,
    selectedInvoice: null
  }),
  resetPaymentFlow: () => set({
    isUpgradeModalOpen: false,
    selectedPlan: null,
    isConfirmUpgradeOpen: false,
    isPayInvoiceModalOpen: false,
    selectedInvoice: null,
  }),
}))
```

**Checklist:**
- [ ] Arquivo criado em `/src/store/payment-flow.ts`
- [ ] Store implementado com Zustand
- [ ] Todas as actions definidas

---

### 2.2 Criar Custom Hooks (React Query)

**Arquivo:** `/src/hooks/useBilling.ts`

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { billingApi } from '@/services/billing-api'
import type { PaymentFilters } from '@/types/billing'

// Query Keys
export const billingKeys = {
  all: ['billing'] as const,
  currentPlan: () => [...billingKeys.all, 'current-plan'] as const,
  payments: () => [...billingKeys.all, 'payments'] as const,
  paymentsFiltered: (filters: PaymentFilters) =>
    [...billingKeys.payments(), filters] as const,
  invoices: () => [...billingKeys.all, 'invoices'] as const,
  pendingInvoices: () => [...billingKeys.invoices(), 'pending'] as const,
}

// Hook: Current Plan
export const useCurrentPlan = () => {
  return useQuery({
    queryKey: billingKeys.currentPlan(),
    queryFn: billingApi.getCurrentPlan,
    staleTime: 5 * 60 * 1000, // 5 min
    cacheTime: 10 * 60 * 1000, // 10 min
    retry: 3,
  })
}

// Hook: Payment History
export const usePaymentHistory = (filters?: PaymentFilters) => {
  return useQuery({
    queryKey: billingKeys.paymentsFiltered(filters || {}),
    queryFn: () => billingApi.getPaymentHistory(filters),
    staleTime: 2 * 60 * 1000, // 2 min
    keepPreviousData: true, // Para paginação suave
  })
}

// Hook: Pending Invoices
export const usePendingInvoices = () => {
  return useQuery({
    queryKey: billingKeys.pendingInvoices(),
    queryFn: billingApi.getPendingInvoices,
    staleTime: 30 * 1000, // 30s (mais agressivo)
    refetchInterval: 60 * 1000, // Refetch a cada 1 min
  })
}

// Mutation: Upgrade Plan
export const useUpgradePlan = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: billingApi.upgradePlan,
    onSuccess: () => {
      queryClient.invalidateQueries(billingKeys.currentPlan())
      queryClient.invalidateQueries(billingKeys.payments())
      queryClient.invalidateQueries(billingKeys.invoices())
      toast.success('Plano atualizado com sucesso!')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Erro ao atualizar plano')
    }
  })
}

// Mutation: Pay Invoice
export const usePayInvoice = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ invoiceId, data }: any) =>
      billingApi.payInvoice(invoiceId, data),
    onSuccess: () => {
      queryClient.invalidateQueries(billingKeys.invoices())
      queryClient.invalidateQueries(billingKeys.payments())
      toast.success('Pagamento iniciado com sucesso!')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Erro ao processar pagamento')
    }
  })
}
```

**Checklist:**
- [ ] Arquivo criado em `/src/hooks/useBilling.ts`
- [ ] Todos os hooks implementados
- [ ] Query keys bem definidos
- [ ] Invalidação de queries correta

---

## Fase 3: Componentes Base

### 3.1 OverdueInvoicesAlert

**Arquivo:** `/src/features/billing/overdue-invoices-alert.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Props tipadas corretamente
- [ ] ARIA attributes implementados
- [ ] Dark mode suportado
- [ ] Botão "Pagar Agora" funcional

---

### 3.2 CurrentPlanCard

**Arquivo:** `/src/features/billing/current-plan-card.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Status badges com cores corretas
- [ ] Formatação de moeda e data
- [ ] Botão "Fazer Upgrade" condicionado a `isMaxTier`
- [ ] Dark mode suportado

---

### 3.3 UsageLimitsCard

**Arquivo:** `/src/features/billing/usage-limits-card.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Progress bars com cores dinâmicas (verde/amarelo/vermelho)
- [ ] ARIA progressbar attributes
- [ ] Conversão MB → GB para storage
- [ ] Dark mode suportado

---

### 3.4 PaymentHistoryTable

**Arquivo:** `/src/features/billing/payment-history-table.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Tabela responsiva
- [ ] Filtro por status
- [ ] Paginação funcional
- [ ] Badges de status
- [ ] Ícones de método de pagamento
- [ ] Link para invoice URL
- [ ] Dark mode suportado

---

### 3.5 InvoicesTable

**Arquivo:** `/src/features/billing/invoices-table.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Coluna "Dias de Atraso" destacada em vermelho
- [ ] Botão "Pagar" em cada linha
- [ ] Dark mode suportado

---

## Fase 4: Modais

### 4.1 PlanComparisonModal

**Arquivo:** `/src/features/billing/plan-comparison-modal.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Grid de 3 colunas (responsivo)
- [ ] Filtro de planos (só upgrades)
- [ ] Cards de plano clicáveis
- [ ] Integração com Zustand `selectPlan()`
- [ ] Dark mode suportado

---

### 4.2 UpgradeConfirmationModal

**Arquivo:** `/src/features/billing/upgrade-confirmation-modal.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Comparação visual de planos (atual → novo)
- [ ] Cálculo de pro-rata
- [ ] Seletor de método de pagamento
- [ ] Botão "Confirmar e Pagar"
- [ ] Integração com mutation `useUpgradePlan()`
- [ ] Dark mode suportado

---

### 4.3 PayInvoiceModal

**Arquivo:** `/src/features/billing/pay-invoice-modal.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Wrapper para `CheckoutModal` (mode: invoice)
- [ ] Integração com Zustand
- [ ] Callback `onSuccess` invalidando queries

---

### 4.4 PaymentBlockedModal

**Arquivo:** `/src/features/billing/payment-blocked-modal.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] Modal bloqueante (não pode fechar)
- [ ] Ícone de alerta vermelho
- [ ] Botão redireciona para `/clinic/billing`
- [ ] Dark mode suportado

---

## Fase 5: Página Principal

### 5.1 ClinicBillingPage

**Arquivo:** `/src/pages/clinic-billing-page.tsx`

**Checklist:**
- [ ] Componente criado
- [ ] DashboardLayout wrapper
- [ ] Tabs (Headless UI)
- [ ] Tab 1: Meu Plano (grid 2 colunas)
- [ ] Tab 2: Histórico
- [ ] Tab 3: Faturas (com badge de notificação)
- [ ] Alerta de faturas vencidas (se houver)
- [ ] Loading state
- [ ] Error boundary
- [ ] Dark mode suportado

---

## Fase 6: Adaptações e Integrações

### 6.1 Adaptar CheckoutModal

**Arquivo:** `/src/features/checkout/checkout-modal.tsx`

**Mudanças necessárias:**

```typescript
// ANTES
interface CheckoutModalProps {
  isOpen: boolean
  plan: Plan | null
  onClose: () => void
}

// DEPOIS
interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  mode: 'checkout' | 'upgrade' | 'invoice'

  // Checkout
  plan?: Plan

  // Upgrade
  currentPlan?: Plan
  newPlan?: Plan
  proRataDetails?: ProRataDetails

  // Invoice
  invoice?: Invoice

  // Callback
  onSuccess?: () => void
}
```

**Checklist:**
- [ ] Prop `mode` adicionada
- [ ] Lógica condicional para título
- [ ] Lógica condicional para API endpoint
- [ ] Lógica condicional para valores exibidos
- [ ] Callback `onSuccess` implementado

---

### 6.2 Atualizar Interceptor 402

**Arquivo:** `/src/services/api.ts`

```typescript
apiClient.interceptors.response.use(
  response => response,
  error => {
    // Erro 402 Payment Required
    if (error.response?.status === 402) {
      const { redirectTo, message } = error.response.data.metadata || {}

      // Redirecionar para billing
      window.location.href = redirectTo || '/clinic/billing'

      // Exibir toast
      toast.error(message || 'Pagamento pendente. Regularize sua assinatura.')

      // Disparar evento global
      window.dispatchEvent(new CustomEvent('payment-required', {
        detail: error.response.data.metadata
      }))
    }

    return Promise.reject(error)
  }
)
```

**Checklist:**
- [ ] Interceptor implementado
- [ ] Redirect funcional
- [ ] Toast exibido
- [ ] Event dispatch funcionando

---

### 6.3 Hook Global para Payment Required

**Arquivo:** `/src/hooks/usePaymentRequired.ts`

```typescript
import { useState, useEffect } from 'react'

export const usePaymentRequired = () => {
  const [isBlocked, setIsBlocked] = useState(false)
  const [metadata, setMetadata] = useState<any>(null)

  useEffect(() => {
    const handlePaymentRequired = (event: CustomEvent) => {
      setIsBlocked(true)
      setMetadata(event.detail)
    }

    window.addEventListener('payment-required', handlePaymentRequired as EventListener)

    return () => {
      window.removeEventListener('payment-required', handlePaymentRequired as EventListener)
    }
  }, [])

  return { isBlocked, metadata }
}
```

**Checklist:**
- [ ] Hook criado
- [ ] Event listener implementado
- [ ] State management correto

---

### 6.4 Integrar Modal Bloqueante em App.tsx

**Arquivo:** `/src/app.tsx`

```typescript
import { usePaymentRequired } from '@/hooks/usePaymentRequired'
import { PaymentBlockedModal } from '@/features/billing/payment-blocked-modal'

function App() {
  const { isBlocked } = usePaymentRequired()

  return (
    <>
      <Router>...</Router>
      <PaymentBlockedModal isOpen={isBlocked} />
    </>
  )
}
```

**Checklist:**
- [ ] Hook importado
- [ ] Modal adicionado
- [ ] Testado com erro 402

---

## Fase 7: Routing e Navigation

### 7.1 Adicionar Rota

**Arquivo:** `/src/app.tsx` (ou onde estão as rotas)

```typescript
<ProtectedRoute
  path="/clinic/billing"
  element={<ClinicBillingPage />}
  requiredRoles={['ADMIN']}
  redirectTo="/dashboard"
/>
```

**Checklist:**
- [ ] Rota criada
- [ ] Role guard implementado (ADMIN only)
- [ ] Redirect correto

---

### 7.2 Adicionar Menu Lateral

**Arquivo:** `/src/layouts/dashboard-layout.tsx` (ou componente de navegação)

```typescript
{
  name: 'Planos e Pagamentos',
  path: '/clinic/billing',
  icon: CreditCardIcon,
  roles: ['ADMIN']
}
```

**Checklist:**
- [ ] Item de menu adicionado
- [ ] Ícone correto (CreditCardIcon)
- [ ] Visível apenas para ADMIN

---

## Fase 8: Testes

### 8.1 Testes Unitários

**Checklist:**
- [ ] `CurrentPlanCard.test.tsx` criado
- [ ] `UsageLimitsCard.test.tsx` criado
- [ ] `OverdueInvoicesAlert.test.tsx` criado
- [ ] `useBilling.test.ts` criado (hooks)
- [ ] `payment-flow.test.ts` criado (store)

---

### 8.2 Testes de Integração

**Checklist:**
- [ ] Fluxo de upgrade testado
- [ ] Fluxo de pagamento de fatura testado
- [ ] Interceptor 402 testado

---

### 8.3 Testes E2E (Playwright)

**Checklist:**
- [ ] `billing-upgrade.spec.ts` criado
- [ ] `billing-invoice-payment.spec.ts` criado
- [ ] `billing-blocked-modal.spec.ts` criado

---

## Fase 9: Acessibilidade e Performance

### 9.1 Acessibilidade (WCAG 2.1 AA)

**Checklist:**
- [ ] Todos os botões têm `aria-label`
- [ ] Progress bars têm atributos `aria-*`
- [ ] Modais têm `aria-labelledby` e `aria-describedby`
- [ ] Alertas têm `role="alert"`
- [ ] Navegação por teclado funcional
- [ ] Foco visível em todos os elementos interativos
- [ ] Contraste de cores validado (min 4.5:1)

**Ferramenta:** axe-core DevTools

---

### 9.2 Performance

**Checklist:**
- [ ] Lazy loading da página implementado
- [ ] Componentes pesados memoizados
- [ ] React Query com staleTime otimizado
- [ ] Lighthouse score > 90 (Performance)

---

## Fase 10: Deploy e Validação

### 10.1 Build e Deploy

**Comandos:**
```bash
cd /var/www/avertum/frontend
npm run type-check
npm run build
docker compose build --no-cache frontend
docker compose up -d --force-recreate frontend
```

**Checklist:**
- [ ] Type-check sem erros
- [ ] Build concluído sem erros
- [ ] Docker rebuild concluído
- [ ] Container reiniciado
- [ ] Logs verificados (sem erros)

---

### 10.2 Validação Manual

**Checklist:**
- [ ] Acessar https://www.avertum.com.br/clinic/billing
- [ ] Login como ADMIN
- [ ] Testar cada tab
- [ ] Testar upgrade de plano (sandbox)
- [ ] Testar pagamento de fatura (sandbox)
- [ ] Testar modal bloqueante (forçar erro 402)
- [ ] Testar dark mode
- [ ] Testar responsividade (mobile/tablet)

---

## Fase 11: Commit e Documentação

### 11.1 Commit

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

**Checklist:**
- [ ] Commit criado com mensagem descritiva
- [ ] Conventional Commits format

---

## Fase 12: Handoff

### 12.1 Documentação Atualizada

**Checklist:**
- [ ] `/docs/frontend/billing-page-architecture.md` revisado
- [ ] `/docs/frontend/billing-components-spec.md` revisado
- [ ] Screenshots adicionados (opcional)

---

### 12.2 Comunicação com Backend

**Checklist:**
- [ ] Validar se endpoints `/api/billing/*` estão implementados
- [ ] Validar contratos de API (request/response)
- [ ] Validar erro 402 com metadata correto

---

## Resumo de Arquivos a Criar

| Arquivo | Tipo | Status |
|---------|------|--------|
| `/src/types/billing.ts` | Types | ⏳ Pendente |
| `/src/services/billing-api.ts` | Service | ⏳ Pendente |
| `/src/store/payment-flow.ts` | Store | ⏳ Pendente |
| `/src/hooks/useBilling.ts` | Hooks | ⏳ Pendente |
| `/src/hooks/usePaymentRequired.ts` | Hook | ⏳ Pendente |
| `/src/features/billing/overdue-invoices-alert.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/current-plan-card.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/usage-limits-card.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/payment-history-table.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/invoices-table.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/plan-comparison-modal.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/upgrade-confirmation-modal.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/pay-invoice-modal.tsx` | Component | ⏳ Pendente |
| `/src/features/billing/payment-blocked-modal.tsx` | Component | ⏳ Pendente |
| `/src/pages/clinic-billing-page.tsx` | Page | ⏳ Pendente |

**Total:** 15 arquivos

---

## Estimativa de Tempo

| Fase | Duração Estimada |
|------|------------------|
| Fase 1: Serviços e Types | 30 min |
| Fase 2: Hooks e State | 30 min |
| Fase 3: Componentes Base | 1h 30min |
| Fase 4: Modais | 1h 30min |
| Fase 5: Página Principal | 45 min |
| Fase 6: Adaptações | 45 min |
| Fase 7: Routing | 15 min |
| Fase 8: Testes | 1h 30min |
| Fase 9: A11y/Performance | 30 min |
| Fase 10: Deploy | 15 min |
| **TOTAL** | **~7-8 horas** |

---

## Próximos Passos

1. **Backend:** Validar se endpoints `/api/billing/*` estão implementados
2. **Frontend:** Executar este checklist com `avertum-frontend-builder` agent
3. **QA:** Criar plano de testes com `quality-assurance-architect` agent
4. **Deploy:** Build + Deploy conforme Fase 10

---

**Última Atualização:** 2025-11-14
**Status:** Ready to Execute
