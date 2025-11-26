# Arquitetura Frontend: Página de Planos e Pagamentos

**Autor:** Frontend Architect
**Data:** 2025-11-14
**Status:** Planning
**Versão:** 1.0.0

---

## Executive Summary

- **Nova página:** `/clinic/billing` para gestão de planos e pagamentos por clínicas (role: ADMIN)
- **5 novos endpoints backend:** `/api/billing/*` (já implementados)
- **Reutilização:** `CheckoutModal` adaptado para múltiplos contextos
- **Estado híbrido:** React Query (server state) + Zustand (payment flow)
- **Polling PIX:** 300ms com timeout de 10 minutos

---

## 1. Visão Geral da Feature

### Objetivo
Permitir que ADMINs de clínicas (tenants) possam:
- Visualizar plano atual e uso
- Fazer upgrade de plano (PIX/Boleto/Cartão)
- Ver histórico de pagamentos
- Pagar faturas pendentes/vencidas
- Receber bloqueio automático por inadimplência (erro 402)

### Personas
- **ADMIN da clínica:** Visualiza e gerencia assinatura da própria clínica
- **SUPER_ADMIN:** Não tem acesso a esta página (usam `/admin/billing` existente)

### Fluxos Principais

```mermaid
graph TD
    A[ADMIN acessa /clinic/billing] --> B{Tem faturas vencidas?}
    B -->|Sim| C[Exibe alerta vermelho fixo]
    B -->|Não| D[Exibe tabs normais]

    C --> E[ADMIN clica "Pagar Agora"]
    E --> F[Abre PayInvoiceModal]
    F --> G{Escolhe método}

    G -->|PIX| H[QR Code + Polling]
    G -->|Boleto| I[URL + Aguardar]
    G -->|Cartão| J[Form + Imediato]

    H --> K[Confirmação → Redirect Dashboard]
    I --> K
    J --> K

    D --> L[Tab: Meu Plano]
    D --> M[Tab: Histórico]
    D --> N[Tab: Faturas]

    L --> O[ADMIN clica "Fazer Upgrade"]
    O --> P[PlanComparisonModal]
    P --> Q[UpgradeConfirmationModal]
    Q --> G
```

---

## 2. Arquitetura de Componentes

### Hierarquia de Componentes

```
ClinicBillingPage (Container)
├── OverdueInvoicesAlert (se houver faturas vencidas)
├── Tabs (Headless UI)
│   ├── TabPanel: "Meu Plano"
│   │   ├── CurrentPlanCard
│   │   ├── UsageLimitsCard
│   │   └── PlanUpgradeSection
│   ├── TabPanel: "Histórico"
│   │   └── PaymentHistoryTable
│   └── TabPanel: "Faturas"
│       └── InvoicesTable
├── PlanComparisonModal
├── UpgradeConfirmationModal
├── PayInvoiceModal
│   └── CheckoutModal (adaptado)
└── PaymentBlockedModal (modal bloqueante)
```

### Props Contracts

#### `CurrentPlanCard`
```typescript
interface CurrentPlanCardProps {
  plan: {
    id: string
    name: string
    displayName: string
    price: number
    billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
    isMaxTier: boolean
  }
  subscription: {
    status: 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'CANCELLED'
    nextBillingDate: string
  }
  onUpgradeClick: () => void
}
```

#### `UsageLimitsCard`
```typescript
interface UsageLimitsCardProps {
  usage: {
    users: { current: number; max: number; label: string }
    complaints: { current: number; max: number; label: string }
    documents: { current: number; max: number; label: string }
    nps: { current: number; max: number; label: string }
    storage: { current: number; max: number; label: string } // em GB
  }
}
```

#### `PlanComparisonModal`
```typescript
interface PlanComparisonModalProps {
  isOpen: boolean
  currentPlan: Plan
  availablePlans: Plan[]
  onSelectPlan: (plan: Plan) => void
  onClose: () => void
}
```

#### `UpgradeConfirmationModal`
```typescript
interface UpgradeConfirmationModalProps {
  isOpen: boolean
  currentPlan: Plan
  newPlan: Plan
  proRataDetails: {
    daysRemaining: number
    priceDiff: number
    proRataAmount: number
  }
  onConfirm: (paymentMethod: PaymentMethod) => void
  onCancel: () => void
}
```

#### `PayInvoiceModal`
```typescript
interface PayInvoiceModalProps {
  isOpen: boolean
  invoice: {
    id: string
    amount: number
    dueDate: string
    description: string
  }
  onSuccess: () => void
  onClose: () => void
}
```

---

## 3. Estrutura de Rotas

### Nova Rota

| Path | Component | Role Required | Layout |
|------|-----------|---------------|--------|
| `/clinic/billing` | `ClinicBillingPage` | `ADMIN` | `DashboardLayout` |

**Route Guard:**
```typescript
<ProtectedRoute
  path="/clinic/billing"
  element={<ClinicBillingPage />}
  requiredRoles={['ADMIN']}
  redirectTo="/dashboard"
/>
```

**Navegação:**
- Adicionar item no menu lateral (apenas para ADMIN):
  ```typescript
  {
    name: 'Planos e Pagamentos',
    path: '/clinic/billing',
    icon: CreditCardIcon,
    roles: ['ADMIN']
  }
  ```

---

## 4. Gestão de Estado

### Server State (React Query)

#### Query Keys Strategy
```typescript
// Query keys hierarchy
const billingKeys = {
  all: ['billing'] as const,
  currentPlan: () => [...billingKeys.all, 'current-plan'] as const,
  payments: () => [...billingKeys.all, 'payments'] as const,
  paymentsFiltered: (filters: PaymentFilters) =>
    [...billingKeys.payments(), filters] as const,
  invoices: () => [...billingKeys.all, 'invoices'] as const,
  pendingInvoices: () => [...billingKeys.invoices(), 'pending'] as const,
}
```

#### Queries

**1. Current Plan Query**
```typescript
export const useCurrentPlan = () => {
  return useQuery({
    queryKey: billingKeys.currentPlan(),
    queryFn: billingApi.getCurrentPlan,
    staleTime: 5 * 60 * 1000, // 5 min
    cacheTime: 10 * 60 * 1000, // 10 min
    retry: 3,
  })
}
```

**2. Payment History Query**
```typescript
export const usePaymentHistory = (filters?: PaymentFilters) => {
  return useQuery({
    queryKey: billingKeys.paymentsFiltered(filters || {}),
    queryFn: () => billingApi.getPaymentHistory(filters),
    staleTime: 2 * 60 * 1000, // 2 min
    keepPreviousData: true, // Para paginação suave
  })
}
```

**3. Pending Invoices Query**
```typescript
export const usePendingInvoices = () => {
  return useQuery({
    queryKey: billingKeys.pendingInvoices(),
    queryFn: billingApi.getPendingInvoices,
    staleTime: 30 * 1000, // 30s (mais agressivo)
    refetchInterval: 60 * 1000, // Refetch a cada 1 min
  })
}
```

#### Mutations

**1. Upgrade Plan Mutation**
```typescript
export const useUpgradePlan = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: billingApi.upgradePlan,
    onSuccess: () => {
      // Invalidar queries relacionadas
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
```

**2. Pay Invoice Mutation**
```typescript
export const usePayInvoice = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ invoiceId, data }: PayInvoiceParams) =>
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

### Client State (Zustand)

**Payment Flow Store**
```typescript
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

---

## 5. Contratos de API (Frontend Perspective)

### Novos Endpoints (Backend)

**Base URL:** `/api/billing`

#### 1. GET `/api/billing/current-plan`
**Response:**
```typescript
{
  plan: {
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
  }
  subscription: {
    id: string
    status: 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'CANCELLED'
    startDate: string
    nextBillingDate: string
    trialEndsAt: string | null
  }
  usage: {
    users: { current: number; max: number }
    complaints: { current: number; max: number }
    documents: { current: number; max: number }
    nps: { current: number; max: number }
    storage: { current: number; max: number } // MB
  }
}
```

#### 2. GET `/api/billing/payments`
**Query Params:**
- `page` (default: 1)
- `limit` (default: 20)
- `status` (optional: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED')

**Response:**
```typescript
{
  payments: Array<{
    id: string
    dueDate: string
    amount: number
    status: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED'
    paymentMethod: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
    description: string
    invoiceUrl: string | null
  }>
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
```

#### 3. GET `/api/billing/pending-invoices`
**Response:**
```typescript
{
  invoices: Array<{
    id: string
    amount: number
    dueDate: string
    daysOverdue: number
    description: string
    status: 'PENDING' | 'OVERDUE'
  }>
  totalOverdue: number
  countOverdue: number
}
```

#### 4. POST `/api/billing/upgrade`
**Request:**
```typescript
{
  planId: string
  paymentMethod: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}
```

**Response:**
```typescript
{
  subscription: {
    id: string
    planId: string
    status: 'ACTIVE'
  }
  payment: {
    id: string
    status: 'PENDING' | 'CONFIRMED'
    amount: number
    billingType: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
    pixQrCode?: string // Base64
    pixCopyPaste?: string
    invoiceUrl?: string
    bankSlipUrl?: string
  }
  proRataDetails: {
    daysRemaining: number
    priceDiff: number
    proRataAmount: number
  }
}
```

#### 5. POST `/api/billing/pay-invoice/:invoiceId`
**Request:**
```typescript
{
  paymentMethod: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}
```

**Response:** (igual ao upgrade)

---

## 6. Adaptação do CheckoutModal

### Novo Modo: `mode` prop

**Interface Atualizada:**
```typescript
interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  mode: 'checkout' | 'upgrade' | 'invoice'

  // Para checkout (signup)
  plan?: Plan

  // Para upgrade
  currentPlan?: Plan
  newPlan?: Plan
  proRataDetails?: ProRataDetails

  // Para invoice
  invoice?: Invoice

  // Callbacks
  onSuccess?: () => void
}
```

**Lógica Condicional:**
```typescript
// No CheckoutModal
const getTitle = () => {
  switch (mode) {
    case 'checkout': return 'Finalizar Assinatura'
    case 'upgrade': return 'Confirmar Upgrade de Plano'
    case 'invoice': return 'Pagar Fatura'
  }
}

const getApiEndpoint = () => {
  switch (mode) {
    case 'checkout': return paymentApi.checkout
    case 'upgrade': return billingApi.upgradePlan
    case 'invoice': return billingApi.payInvoice
  }
}
```

---

## 7. Interceptor de Erro 402 (Payment Required)

### Implementação no `api.ts`

```typescript
// /src/services/api.ts
import { toast } from 'react-hot-toast'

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

      // Opcional: Disparar evento global para modal bloqueante
      window.dispatchEvent(new CustomEvent('payment-required', {
        detail: error.response.data.metadata
      }))
    }

    return Promise.reject(error)
  }
)
```

### Modal Bloqueante Global

**Hook para escutar evento:**
```typescript
// /src/hooks/usePaymentRequired.ts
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

**Modal em App.tsx:**
```typescript
// /src/app.tsx
const { isBlocked } = usePaymentRequired()

return (
  <>
    <Router>...</Router>
    <PaymentBlockedModal isOpen={isBlocked} />
  </>
)
```

---

## 8. Estratégia de Polling PIX

### Configuração

```typescript
interface PollingConfig {
  interval: number // 300ms
  maxAttempts: number // 2000 (10 min)
  backoffAfter: number // 60s (aumentar intervalo)
  backoffInterval: number // 1s
}

const POLLING_CONFIG: PollingConfig = {
  interval: 300, // 0.3s
  maxAttempts: 2000, // 10 min total
  backoffAfter: 60000, // Após 1 min
  backoffInterval: 1000, // 1s
}
```

### Implementação com React Query

```typescript
// Hook customizado para polling
export const usePaymentStatus = (
  paymentId: string | null,
  enabled: boolean
) => {
  const [attemptCount, setAttemptCount] = useState(0)

  return useQuery({
    queryKey: ['payment-status', paymentId],
    queryFn: () => {
      setAttemptCount(prev => prev + 1)
      return paymentApi.checkPaymentStatusPublic(paymentId!)
    },
    enabled: enabled && !!paymentId,
    refetchInterval: (data) => {
      // Parar polling se confirmado ou falhou
      if (data?.status === 'RECEIVED' ||
          data?.status === 'CONFIRMED' ||
          data?.status === 'FAILED') {
        return false
      }

      // Exponential backoff após 1 minuto
      if (attemptCount * POLLING_CONFIG.interval > POLLING_CONFIG.backoffAfter) {
        return POLLING_CONFIG.backoffInterval
      }

      return POLLING_CONFIG.interval
    },
    onSuccess: (data) => {
      if (data.status === 'RECEIVED' || data.status === 'CONFIRMED') {
        toast.success('Pagamento confirmado!')
        // Invalidar queries
        queryClient.invalidateQueries(billingKeys.all)
      }
    }
  })
}
```

---

## 9. Acessibilidade

### WCAG 2.1 AA Compliance

**Requisitos:**

1. **Keyboard Navigation**
   - Tab order lógico em todos os modais
   - Focus trap em modais (Headless UI já fornece)
   - Esc para fechar (exceto modal bloqueante)

2. **Screen Reader Support**
   - `aria-label` em todos os botões de ícone
   - `aria-describedby` para explicações de campos
   - `role="alert"` para alertas de faturas vencidas
   - `aria-live="polite"` para updates de polling

3. **Color Contrast**
   - Badges de status com contraste 4.5:1
   - Progress bars com labels textuais
   - Botões danger/warning com ícones + texto

4. **Forms**
   - Labels explícitos em todos os inputs
   - Mensagens de erro associadas com `aria-describedby`
   - Validação em tempo real com feedback visual

**Exemplo:**
```typescript
<button
  aria-label="Fazer upgrade de plano"
  aria-describedby="upgrade-description"
>
  <ArrowUpIcon className="h-4 w-4" aria-hidden="true" />
  Fazer Upgrade
</button>
<span id="upgrade-description" className="sr-only">
  Abre modal para selecionar novo plano e processar pagamento
</span>
```

---

## 10. Performance Optimizations

### 1. Code Splitting
```typescript
// Lazy load da página
const ClinicBillingPage = lazy(() => import('@/pages/clinic-billing-page'))

// Lazy load de modais pesados
const CheckoutModal = lazy(() => import('@/features/checkout/checkout-modal'))
```

### 2. Memoization
```typescript
// Memoizar componentes pesados
export const PaymentHistoryTable = memo(PaymentHistoryTableComponent)

// useMemo para cálculos complexos
const usagePercentages = useMemo(() => {
  return Object.entries(usage).map(([key, limit]) => ({
    key,
    percentage: (limit.current / limit.max) * 100
  }))
}, [usage])
```

### 3. Virtualization
**Para tabela de histórico com muitos registros:**
```typescript
import { useVirtualizer } from '@tanstack/react-virtual'

const rowVirtualizer = useVirtualizer({
  count: payments.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 60, // altura da linha
})
```

---

## 11. Tratamento de Erros

### Estratégias por Cenário

**1. Erro 402 (Payment Required)**
```typescript
// Capturado pelo interceptor → Redirect automático
// Modal bloqueante exibido globalmente
```

**2. Erro 400 (Validação)**
```typescript
// Exibir mensagem específica no formulário
toast.error(error.response.data.error)
```

**3. Erro 500 (Server Error)**
```typescript
// Retry automático (React Query)
// Fallback UI após 3 tentativas
<ErrorBoundary fallback={<ErrorFallback />}>
  <ClinicBillingPage />
</ErrorBoundary>
```

**4. Timeout de Polling**
```typescript
// Após 10 minutos sem confirmação
toast('Tempo limite excedido. Verifique seu email para confirmar o pagamento.', {
  icon: '⏱️',
  duration: 10000
})
```

---

## 12. Testes

### Estratégia de Testes

**Unit Tests (Vitest + Testing Library)**
- [ ] `CurrentPlanCard` renderiza dados corretamente
- [ ] `UsageLimitsCard` calcula percentuais
- [ ] `PlanComparisonModal` filtra planos disponíveis
- [ ] Hooks customizados (useCurrentPlan, usePaymentHistory)

**Integration Tests**
- [ ] Fluxo de upgrade: modal → confirmação → pagamento
- [ ] Fluxo de pagamento de fatura
- [ ] Interceptor de erro 402

**E2E Tests (Playwright)**
- [ ] Upgrade de plano com PIX (com simulação)
- [ ] Upgrade de plano com Cartão
- [ ] Pagamento de fatura vencida
- [ ] Bloqueio por inadimplência

---

## 13. Decisões Arquiteturais

### 1. Por que adaptar CheckoutModal ao invés de criar novo?

**Razões:**
- **Reuso de lógica:** Validação de cartão, polling PIX, formatação já implementados
- **Consistência:** Mesma UX para checkout e upgrade
- **Manutenção:** Uma única fonte de verdade para payment flows

**Trade-off:**
- **Complexidade:** Modal fica mais complexo com 3 modos
- **Mitigação:** Props bem definidas e lógica condicional clara

### 2. Por que Zustand para payment flow ao invés de useState local?

**Razões:**
- **Persistência:** Estado sobrevive entre re-renders e navegação
- **Debug:** DevTools do Zustand para inspecionar estado
- **Testing:** Mais fácil mockar store do que props drilling

**Trade-off:**
- **Overhead:** Store global para estado que poderia ser local
- **Mitigação:** Store pequeno e focado apenas em payment flow

### 3. Por que React Query ao invés de useEffect + useState?

**Razões:**
- **Cache automático:** Evita requests duplicados
- **Invalidação declarativa:** Fácil sincronizar dados
- **Loading/Error states:** Já gerenciados pela lib
- **Polling built-in:** `refetchInterval` nativo

**Trade-off:**
- **Bundle size:** +13kb gzipped
- **Mitigação:** Já está no projeto (usado em outras features)

---

## 14. Riscos e Mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Polling PIX sobrecarrega backend | Alto | Médio | Exponential backoff + timeout |
| User fecha modal durante polling | Médio | Alto | Limpar interval no unmount |
| Dados de plano dessincronizados | Alto | Baixo | Invalidação agressiva de queries |
| Modal bloqueante não aparece | Alto | Baixo | Event listener + fallback redirect |
| Cartão rejeitado sem feedback claro | Médio | Médio | Mensagens de erro específicas |

---

## 15. Assumptions

1. **Backend já implementado:** Endpoints `/api/billing/*` estão prontos
2. **ASAAS configurado:** Sandbox e produção funcionando
3. **Webhook ativo:** Para confirmação de pagamentos assíncronos
4. **Multi-tenancy:** User só vê dados do próprio tenant
5. **Role ADMIN:** Apenas ADMINs de clínicas acessam a página
6. **CEP API:** ViaCEP disponível para buscar endereço
7. **Dark mode:** Todos os componentes devem suportar

---

## 16. Definition of Done

### Arquitetura
- [x] Todos os componentes mapeados com props
- [x] Hierarquia de componentes definida
- [x] Estratégia de estado clara (React Query + Zustand)
- [x] Contratos de API especificados
- [x] Fluxos de navegação documentados

### Implementação (próximo passo)
- [ ] Página `/clinic/billing` criada
- [ ] Todos os componentes implementados
- [ ] Serviço `billing.ts` criado
- [ ] Hooks customizados criados
- [ ] Interceptor 402 implementado
- [ ] Modal bloqueante implementado

### QA
- [ ] Testes unitários passando
- [ ] Testes E2E passando
- [ ] Acessibilidade validada (axe-core)
- [ ] Performance validada (Lighthouse)
- [ ] Dark mode testado

### Deploy
- [ ] Build sem erros
- [ ] Deploy em staging testado
- [ ] Deploy em produção

---

## 17. Next Steps

1. **Implementar serviço de API** (`billing-api.ts`)
2. **Implementar hooks customizados** (`useBilling.ts`)
3. **Implementar componentes base** (Cards, Alerts)
4. **Implementar modais** (PlanComparison, UpgradeConfirmation)
5. **Adaptar CheckoutModal** (adicionar prop `mode`)
6. **Implementar página principal** (`ClinicBillingPage`)
7. **Implementar interceptor 402**
8. **Criar testes**
9. **Deploy**

---

## Referências

- [Documentação CheckoutModal](/var/www/avertum/frontend/src/features/checkout/checkout-modal.tsx)
- [Documentação ConfirmationModal](/docs/frontend/confirmation-modal.md)
- [Backend Billing Endpoints](/docs/backend/payment-simulation-endpoint.md)
- [React Query Docs](https://tanstack.com/query/latest)
- [Zustand Docs](https://docs.pmnd.rs/zustand)
- [WCAG 2.1 AA](https://www.w3.org/WAI/WCAG21/quickref/?versions=2.1&levels=aa)

---

**Última Atualização:** 2025-11-14
**Status:** Planning Complete → Ready for Implementation
