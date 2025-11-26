# Especificação de Componentes: Billing Page

**Autor:** Frontend Architect
**Data:** 2025-11-14
**Versão:** 1.0.0

---

## Índice

1. [ClinicBillingPage (Container)](#1-clinicbillingpage)
2. [OverdueInvoicesAlert](#2-overdueinvoicesalert)
3. [CurrentPlanCard](#3-currentplancard)
4. [UsageLimitsCard](#4-usagelimitscard)
5. [PlanComparisonModal](#5-plancomparisonmodal)
6. [UpgradeConfirmationModal](#6-upgradeconfirmationmodal)
7. [PaymentHistoryTable](#7-paymenthistorytable)
8. [InvoicesTable](#8-invoicestable)
9. [PayInvoiceModal](#9-payinvoicemodal)
10. [PaymentBlockedModal](#10-paymentblockedmodal)

---

## 1. ClinicBillingPage

**Caminho:** `/src/pages/clinic-billing-page.tsx`

### Responsabilidade
Container principal que orquestra todos os componentes da página de billing.

### Props
Nenhuma (container raiz).

### State Local
```typescript
const [activeTab, setActiveTab] = useState<'plan' | 'payments' | 'invoices'>('plan')
```

### Queries/Mutations
```typescript
const { data: planData, isLoading } = useCurrentPlan()
const { data: pendingInvoices } = usePendingInvoices()
```

### Estrutura
```tsx
export const ClinicBillingPage: React.FC = () => {
  const { data: planData, isLoading } = useCurrentPlan()
  const { data: pendingInvoices } = usePendingInvoices()

  const {
    isUpgradeModalOpen,
    openUpgradeModal,
    closeUpgradeModal,
  } = usePaymentFlowStore()

  if (isLoading) {
    return <LoadingSpinner />
  }

  return (
    <DashboardLayout
      title="Planos e Pagamentos"
      subtitle="Gerencie sua assinatura e faturas"
    >
      {/* Alerta de faturas vencidas */}
      {pendingInvoices?.countOverdue > 0 && (
        <OverdueInvoicesAlert
          invoices={pendingInvoices.invoices}
          totalOverdue={pendingInvoices.totalOverdue}
        />
      )}

      {/* Tabs */}
      <Tab.Group>
        <Tab.List className="flex space-x-1 rounded-xl bg-primary-100 dark:bg-primary-900 p-1">
          <Tab className={tabClassName}>Meu Plano</Tab>
          <Tab className={tabClassName}>Histórico</Tab>
          <Tab className={tabClassName}>
            Faturas
            {pendingInvoices?.countOverdue > 0 && (
              <span className="ml-2 bg-red-600 text-white rounded-full px-2 py-0.5 text-xs">
                {pendingInvoices.countOverdue}
              </span>
            )}
          </Tab>
        </Tab.List>

        <Tab.Panels className="mt-6">
          {/* Tab 1: Meu Plano */}
          <Tab.Panel>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CurrentPlanCard
                plan={planData.plan}
                subscription={planData.subscription}
                onUpgradeClick={openUpgradeModal}
              />
              <UsageLimitsCard usage={planData.usage} />
            </div>
          </Tab.Panel>

          {/* Tab 2: Histórico */}
          <Tab.Panel>
            <PaymentHistoryTable />
          </Tab.Panel>

          {/* Tab 3: Faturas */}
          <Tab.Panel>
            <InvoicesTable />
          </Tab.Panel>
        </Tab.Panels>
      </Tab.Group>

      {/* Modais */}
      <PlanComparisonModal
        isOpen={isUpgradeModalOpen}
        currentPlan={planData.plan}
        onClose={closeUpgradeModal}
      />
      <UpgradeConfirmationModal />
      <PayInvoiceModal />
    </DashboardLayout>
  )
}
```

### Wireframe (Mermaid)

```mermaid
graph TD
    A[DashboardLayout Header]
    B[OverdueInvoicesAlert - Fixo no topo]
    C[Tabs: Meu Plano | Histórico | Faturas]

    C --> D[Tab Panel 1: Meu Plano]
    C --> E[Tab Panel 2: Histórico]
    C --> F[Tab Panel 3: Faturas]

    D --> G[Grid 2 colunas]
    G --> H[CurrentPlanCard]
    G --> I[UsageLimitsCard]

    E --> J[PaymentHistoryTable]
    F --> K[InvoicesTable]

    style B fill:#fee2e2,stroke:#dc2626
    style H fill:#dbeafe,stroke:#3b82f6
    style I fill:#dbeafe,stroke:#3b82f6
```

---

## 2. OverdueInvoicesAlert

**Caminho:** `/src/features/billing/overdue-invoices-alert.tsx`

### Responsabilidade
Alerta fixo no topo da página quando há faturas vencidas.

### Props
```typescript
interface OverdueInvoicesAlertProps {
  invoices: Array<{
    id: string
    amount: number
    dueDate: string
    daysOverdue: number
  }>
  totalOverdue: number
}
```

### State Local
Nenhum.

### Estrutura
```tsx
export const OverdueInvoicesAlert: React.FC<OverdueInvoicesAlertProps> = ({
  invoices,
  totalOverdue
}) => {
  const { openPayInvoiceModal } = usePaymentFlowStore()

  const countOverdue = invoices.filter(inv => inv.daysOverdue > 0).length

  return (
    <div
      className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-600 p-4 mb-6"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-start gap-3">
        <ExclamationTriangleIcon
          className="h-6 w-6 text-red-600 flex-shrink-0"
          aria-hidden="true"
        />
        <div className="flex-1">
          <h3 className="text-red-800 dark:text-red-200 font-medium">
            Você tem {countOverdue} fatura{countOverdue > 1 ? 's' : ''} vencida{countOverdue > 1 ? 's' : ''} ({formatCurrency(totalOverdue)})
          </h3>
          <p className="text-red-700 dark:text-red-300 text-sm mt-1">
            Regularize seu pagamento para continuar usando o sistema sem interrupções.
          </p>
          <button
            onClick={() => openPayInvoiceModal(invoices[0])}
            className="mt-3 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            aria-label="Pagar fatura vencida agora"
          >
            Pagar Agora
          </button>
        </div>
      </div>
    </div>
  )
}
```

### Visual

```
┌────────────────────────────────────────────────────────┐
│ ⚠️  Você tem 2 faturas vencidas (R$ 399,80)           │
│                                                        │
│ Regularize seu pagamento para continuar usando o      │
│ sistema sem interrupções.                             │
│                                                        │
│ [Pagar Agora]                                         │
└────────────────────────────────────────────────────────┘
```

---

## 3. CurrentPlanCard

**Caminho:** `/src/features/billing/current-plan-card.tsx`

### Responsabilidade
Exibe informações do plano atual e botão de upgrade.

### Props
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

### State Local
Nenhum.

### Estrutura
```tsx
export const CurrentPlanCard: React.FC<CurrentPlanCardProps> = ({
  plan,
  subscription,
  onUpgradeClick
}) => {
  const formatBillingCycle = (cycle: string) => {
    const labels = {
      MONTHLY: 'mês',
      QUARTERLY: 'trimestre',
      SEMIANNUALLY: 'semestre',
      YEARLY: 'ano'
    }
    return labels[cycle] || cycle
  }

  const getStatusBadge = (status: string) => {
    const config = {
      ACTIVE: {
        label: 'Ativo',
        className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      },
      TRIAL: {
        label: 'Período de Teste',
        className: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      },
      OVERDUE: {
        label: 'Vencido',
        className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
      },
      CANCELLED: {
        label: 'Cancelado',
        className: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
      }
    }
    return config[status] || config.ACTIVE
  }

  const statusBadge = getStatusBadge(subscription.status)

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white">
          Plano Atual
        </h3>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusBadge.className}`}>
          {statusBadge.label}
        </span>
      </div>

      <div className="mb-4">
        <p className="text-3xl font-bold text-gray-900 dark:text-white">
          {plan.displayName}
        </p>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          {formatCurrency(plan.price)} / {formatBillingCycle(plan.billingCycle)}
        </p>
      </div>

      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-gray-400">
            Próxima cobrança
          </span>
          <span className="font-medium text-gray-900 dark:text-white">
            {formatDate(subscription.nextBillingDate)}
          </span>
        </div>
      </div>

      {!plan.isMaxTier && (
        <button
          onClick={onUpgradeClick}
          className="mt-4 w-full flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg font-medium transition-colors"
          aria-label="Fazer upgrade de plano"
        >
          <ArrowUpIcon className="h-4 w-4" aria-hidden="true" />
          Fazer Upgrade
        </button>
      )}
    </div>
  )
}
```

### Visual

```
┌─────────────────────────────────────────┐
│ Plano Atual              [Ativo]        │
├─────────────────────────────────────────┤
│                                         │
│ Plano Premium                           │
│ R$ 199,90 / mês                         │
│                                         │
├─────────────────────────────────────────┤
│ Próxima cobrança     15/12/2025         │
├─────────────────────────────────────────┤
│ [↑ Fazer Upgrade]                       │
└─────────────────────────────────────────┘
```

---

## 4. UsageLimitsCard

**Caminho:** `/src/features/billing/usage-limits-card.tsx`

### Responsabilidade
Exibe uso atual vs limites do plano com progress bars.

### Props
```typescript
interface UsageLimitsCardProps {
  usage: {
    users: { current: number; max: number }
    complaints: { current: number; max: number }
    documents: { current: number; max: number }
    nps: { current: number; max: number }
    storage: { current: number; max: number } // MB
  }
}
```

### State Local
Nenhum.

### Estrutura
```tsx
export const UsageLimitsCard: React.FC<UsageLimitsCardProps> = ({ usage }) => {
  const limits = [
    { key: 'users', label: 'Usuários', ...usage.users },
    { key: 'complaints', label: 'Reclamações', ...usage.complaints },
    { key: 'documents', label: 'Documentos', ...usage.documents },
    { key: 'nps', label: 'Pesquisas NPS', ...usage.nps },
    {
      key: 'storage',
      label: 'Armazenamento',
      current: usage.storage.current / 1024, // MB → GB
      max: usage.storage.max / 1024,
      suffix: 'GB'
    },
  ]

  const getProgressColor = (percentage: number) => {
    if (percentage >= 91) return 'bg-red-600'
    if (percentage >= 71) return 'bg-yellow-600'
    return 'bg-green-600'
  }

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
        Uso do Plano
      </h3>

      <div className="space-y-4">
        {limits.map((limit) => {
          const percentage = (limit.current / limit.max) * 100
          const color = getProgressColor(percentage)

          return (
            <div key={limit.key}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  {limit.label}
                </span>
                <span className="text-gray-500 dark:text-gray-400">
                  {limit.suffix
                    ? `${limit.current.toFixed(1)} / ${limit.max.toFixed(1)} ${limit.suffix}`
                    : `${limit.current} / ${limit.max}`}
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${color}`}
                  style={{ width: `${Math.min(percentage, 100)}%` }}
                  role="progressbar"
                  aria-valuenow={limit.current}
                  aria-valuemin={0}
                  aria-valuemax={limit.max}
                  aria-label={`${limit.label}: ${limit.current} de ${limit.max}`}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

### Visual

```
┌─────────────────────────────────────────┐
│ Uso do Plano                            │
├─────────────────────────────────────────┤
│                                         │
│ Usuários               5 / 10           │
│ ████████████░░░░░░░░░  50%              │
│                                         │
│ Reclamações           120 / 500         │
│ ████░░░░░░░░░░░░░░░░░  24%              │
│                                         │
│ Documentos             45 / 1000        │
│ █░░░░░░░░░░░░░░░░░░░░  4.5%             │
│                                         │
│ Pesquisas NPS          10 / 50          │
│ ████░░░░░░░░░░░░░░░░░  20%              │
│                                         │
│ Armazenamento       2.5 GB / 10 GB      │
│ █████░░░░░░░░░░░░░░░░  25%              │
└─────────────────────────────────────────┘
```

**Cores:**
- Verde (0-70%): `bg-green-600`
- Amarelo (71-90%): `bg-yellow-600`
- Vermelho (91-100%): `bg-red-600`

---

## 5. PlanComparisonModal

**Caminho:** `/src/features/billing/plan-comparison-modal.tsx`

### Responsabilidade
Modal para selecionar novo plano com comparação visual.

### Props
```typescript
interface PlanComparisonModalProps {
  isOpen: boolean
  currentPlan: Plan
  onClose: () => void
}
```

### State Local
```typescript
const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null)
```

### Queries
```typescript
const { data: availablePlans } = useQuery({
  queryKey: ['plans', 'available'],
  queryFn: () => plansApi.getAvailablePlans(),
  enabled: isOpen
})
```

### Estrutura
```tsx
export const PlanComparisonModal: React.FC<PlanComparisonModalProps> = ({
  isOpen,
  currentPlan,
  onClose
}) => {
  const { data: availablePlans } = useQuery({
    queryKey: ['plans', 'available'],
    queryFn: plansApi.getAvailablePlans,
    enabled: isOpen
  })
  const { selectPlan } = usePaymentFlowStore()

  // Filtrar apenas planos com preço maior (upgrade)
  const upgradePlans = availablePlans?.filter(p => p.price > currentPlan.price)

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl">
      <div className="p-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
          Escolha seu novo plano
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {upgradePlans?.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              isCurrent={plan.id === currentPlan.id}
              onSelect={() => selectPlan(plan)}
            />
          ))}
        </div>
      </div>
    </Modal>
  )
}

// Componente interno PlanCard
const PlanCard: React.FC<{
  plan: Plan
  isCurrent: boolean
  onSelect: () => void
}> = ({ plan, isCurrent, onSelect }) => {
  return (
    <div
      className={`border-2 rounded-lg p-6 cursor-pointer transition-all ${
        isCurrent
          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
          : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'
      }`}
      onClick={onSelect}
    >
      <h3 className="text-xl font-bold text-gray-900 dark:text-white">
        {plan.displayName}
      </h3>
      <p className="text-3xl font-bold text-primary-600 dark:text-primary-400 mt-2">
        {formatCurrency(plan.price)}
        <span className="text-sm text-gray-500 dark:text-gray-400">
          /{formatBillingCycle(plan.billingCycle)}
        </span>
      </p>

      <ul className="mt-4 space-y-2 text-sm text-gray-600 dark:text-gray-400">
        <li className="flex items-center gap-2">
          <CheckIcon className="h-4 w-4 text-green-600" />
          {plan.features.users} usuários
        </li>
        <li className="flex items-center gap-2">
          <CheckIcon className="h-4 w-4 text-green-600" />
          {plan.features.complaints} reclamações/mês
        </li>
        <li className="flex items-center gap-2">
          <CheckIcon className="h-4 w-4 text-green-600" />
          {plan.features.storage / 1024} GB de armazenamento
        </li>
      </ul>

      <button
        className="mt-4 w-full bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg font-medium"
        aria-label={`Selecionar plano ${plan.displayName}`}
      >
        Selecionar
      </button>
    </div>
  )
}
```

### Visual

```
┌─────────────────────────────────────────────────────────────────┐
│ Escolha seu novo plano                                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ ┌─────────┐  ┌─────────┐  ┌─────────┐                         │
│ │ Premium │  │  Plus   │  │ Enterprise                         │
│ │         │  │         │  │         │                          │
│ │ R$ 199  │  │ R$ 399  │  │ R$ 799  │                          │
│ │  /mês   │  │  /mês   │  │  /mês   │                          │
│ │         │  │         │  │         │                          │
│ │ ✓ 10    │  │ ✓ 25    │  │ ✓ 100   │ usuários                 │
│ │ ✓ 500   │  │ ✓ 2000  │  │ ✓ 10000 │ reclamações              │
│ │ ✓ 10 GB │  │ ✓ 50 GB │  │ ✓ 500 GB│ armazenamento            │
│ │         │  │         │  │         │                          │
│ │[Selecion│  │[Selecion│  │[Selecion│                          │
│ └─────────┘  └─────────┘  └─────────┘                          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 6. UpgradeConfirmationModal

**Caminho:** `/src/features/billing/upgrade-confirmation-modal.tsx`

### Responsabilidade
Modal de confirmação com detalhes de pro-rata e escolha de método de pagamento.

### Props
Nenhuma (usa Zustand store).

### State Local
```typescript
const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('PIX')
```

### Queries/Mutations
```typescript
const { mutate: upgradePlan, isLoading } = useUpgradePlan()
```

### Estrutura
```tsx
export const UpgradeConfirmationModal: React.FC = () => {
  const {
    isConfirmUpgradeOpen,
    selectedPlan,
    closeConfirmUpgrade
  } = usePaymentFlowStore()

  const { data: planData } = useCurrentPlan()
  const { mutate: upgradePlan, isLoading } = useUpgradePlan()

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('PIX')

  // Calcular pro-rata (backend retorna isso, mas podemos calcular preview)
  const calculateProRata = () => {
    const today = new Date()
    const nextBilling = new Date(planData.subscription.nextBillingDate)
    const daysRemaining = Math.ceil((nextBilling.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    const priceDiff = selectedPlan.price - planData.plan.price
    const proRataAmount = (priceDiff / 30) * daysRemaining

    return { daysRemaining, priceDiff, proRataAmount }
  }

  const proRata = calculateProRata()

  const handleConfirm = () => {
    upgradePlan({
      planId: selectedPlan.id,
      paymentMethod: selectedMethod
    })
  }

  return (
    <Modal isOpen={isConfirmUpgradeOpen} onClose={closeConfirmUpgrade}>
      <div className="p-6">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Confirmar Upgrade
        </h2>

        {/* Comparação de planos */}
        <div className="mt-4 bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="text-center flex-1">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Plano Atual
              </p>
              <p className="font-bold text-gray-900 dark:text-white">
                {planData.plan.displayName}
              </p>
            </div>
            <ArrowRightIcon className="h-6 w-6 text-gray-400" />
            <div className="text-center flex-1">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Novo Plano
              </p>
              <p className="font-bold text-gray-900 dark:text-white">
                {selectedPlan.displayName}
              </p>
            </div>
          </div>
        </div>

        {/* Detalhes pro-rata */}
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">
              Dias restantes no ciclo
            </span>
            <span className="font-medium text-gray-900 dark:text-white">
              {proRata.daysRemaining}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500 dark:text-gray-400">
              Diferença de preço
            </span>
            <span className="font-medium text-gray-900 dark:text-white">
              {formatCurrency(proRata.priceDiff)}
            </span>
          </div>
          <div className="flex justify-between text-lg font-bold border-t pt-2 border-gray-200 dark:border-gray-700">
            <span>Valor a pagar (proporcional)</span>
            <span className="text-primary-600 dark:text-primary-400">
              {formatCurrency(proRata.proRataAmount)}
            </span>
          </div>
        </div>

        <p className="mt-4 text-xs text-gray-500 dark:text-gray-400">
          💡 Você será cobrado proporcionalmente pelos {proRata.daysRemaining} dias
          restantes do ciclo atual. A partir do próximo ciclo, pagará {formatCurrency(selectedPlan.price)}.
        </p>

        {/* Seleção de método */}
        <PaymentMethodSelector
          selectedMethod={selectedMethod}
          onChange={setSelectedMethod}
        />

        {/* Botões */}
        <div className="mt-6 flex gap-3">
          <button
            onClick={closeConfirmUpgrade}
            disabled={isLoading}
            className="btn-secondary flex-1"
          >
            Cancelar
          </button>
          <button
            onClick={handleConfirm}
            disabled={isLoading}
            className="btn-primary flex-1"
          >
            {isLoading ? 'Processando...' : 'Confirmar e Pagar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
```

### Visual

```
┌─────────────────────────────────────────┐
│ Confirmar Upgrade                       │
├─────────────────────────────────────────┤
│                                         │
│ ┌─────────────────────────────────────┐ │
│ │ Plano Atual  →  Novo Plano          │ │
│ │   Premium        Plus               │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ Dias restantes no ciclo        25      │
│ Diferença de preço          R$ 200,00  │
│ ─────────────────────────────────────  │
│ Valor a pagar (proporcional) R$ 166,67 │
│                                         │
│ 💡 Você será cobrado proporcionalmente │
│ pelos 25 dias restantes...             │
│                                         │
│ Método de Pagamento:                   │
│ ○ PIX  ○ Boleto  ○ Cartão              │
│                                         │
│ [Cancelar]  [Confirmar e Pagar]        │
└─────────────────────────────────────────┘
```

---

## 7. PaymentHistoryTable

**Caminho:** `/src/features/billing/payment-history-table.tsx`

### Responsabilidade
Tabela paginada de histórico de pagamentos.

### Props
Nenhuma (usa hooks).

### State Local
```typescript
const [filters, setFilters] = useState<PaymentFilters>({
  page: 1,
  limit: 20,
  status: undefined
})
```

### Queries
```typescript
const { data, isLoading } = usePaymentHistory(filters)
```

### Estrutura
```tsx
export const PaymentHistoryTable: React.FC = () => {
  const [filters, setFilters] = useState<PaymentFilters>({
    page: 1,
    limit: 20
  })

  const { data, isLoading } = usePaymentHistory(filters)

  const getStatusBadge = (status: string) => {
    const config = {
      PENDING: { label: 'Pendente', className: 'bg-yellow-100 text-yellow-800' },
      CONFIRMED: { label: 'Confirmado', className: 'bg-green-100 text-green-800' },
      OVERDUE: { label: 'Vencido', className: 'bg-red-100 text-red-800' },
      CANCELLED: { label: 'Cancelado', className: 'bg-gray-100 text-gray-800' },
    }
    return config[status] || config.PENDING
  }

  const getMethodIcon = (method: string) => {
    const icons = {
      PIX: <QrCodeIcon className="h-5 w-5" />,
      BOLETO: <DocumentTextIcon className="h-5 w-5" />,
      CREDIT_CARD: <CreditCardIcon className="h-5 w-5" />,
    }
    return icons[method] || null
  }

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
      {/* Filtros */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <select
          value={filters.status || ''}
          onChange={(e) => setFilters({ ...filters, status: e.target.value || undefined })}
          className="select"
        >
          <option value="">Todos os status</option>
          <option value="PENDING">Pendentes</option>
          <option value="CONFIRMED">Confirmados</option>
          <option value="OVERDUE">Vencidos</option>
        </select>
      </div>

      {/* Tabela */}
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
        <thead className="bg-gray-50 dark:bg-gray-900">
          <tr>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Data
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Valor
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Método
            </th>
            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Descrição
            </th>
            <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
              Ações
            </th>
          </tr>
        </thead>
        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
          {data?.payments.map((payment) => {
            const statusBadge = getStatusBadge(payment.status)
            return (
              <tr key={payment.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                  {formatDate(payment.dueDate)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                  {formatCurrency(payment.amount)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${statusBadge.className}`}>
                    {statusBadge.label}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  <div className="flex items-center gap-2">
                    {getMethodIcon(payment.paymentMethod)}
                    {payment.paymentMethod}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                  {payment.description}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  {payment.invoiceUrl && (
                    <a
                      href={payment.invoiceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 hover:text-primary-900"
                    >
                      Ver Fatura
                    </a>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Paginação */}
      <Pagination
        currentPage={data?.pagination.page}
        totalPages={data?.pagination.totalPages}
        onPageChange={(page) => setFilters({ ...filters, page })}
      />
    </div>
  )
}
```

---

## 8. InvoicesTable

**Caminho:** `/src/features/billing/invoices-table.tsx`

### Responsabilidade
Tabela de faturas pendentes e vencidas com botão de pagamento.

### Props
Nenhuma.

### State Local
Nenhum.

### Queries
```typescript
const { data: invoices } = usePendingInvoices()
```

### Estrutura
Similar ao `PaymentHistoryTable`, mas com coluna adicional "Dias de Atraso" e botão "Pagar" em cada linha.

```tsx
export const InvoicesTable: React.FC = () => {
  const { data: invoices } = usePendingInvoices()
  const { openPayInvoiceModal } = usePaymentFlowStore()

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
      <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
        <thead>
          <tr>
            <th>Data de Vencimento</th>
            <th>Valor</th>
            <th>Dias de Atraso</th>
            <th>Descrição</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {invoices?.invoices.map((invoice) => (
            <tr key={invoice.id}>
              <td>{formatDate(invoice.dueDate)}</td>
              <td>{formatCurrency(invoice.amount)}</td>
              <td>
                {invoice.daysOverdue > 0 ? (
                  <span className="text-red-600 font-medium">
                    {invoice.daysOverdue} dias
                  </span>
                ) : (
                  <span className="text-gray-500">-</span>
                )}
              </td>
              <td>{invoice.description}</td>
              <td>
                <button
                  onClick={() => openPayInvoiceModal(invoice)}
                  className="btn-primary-sm"
                >
                  Pagar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

---

## 9. PayInvoiceModal

**Caminho:** `/src/features/billing/pay-invoice-modal.tsx`

### Responsabilidade
Wrapper que chama `CheckoutModal` em modo `invoice`.

### Props
Nenhuma (usa Zustand).

### Estrutura
```tsx
export const PayInvoiceModal: React.FC = () => {
  const {
    isPayInvoiceModalOpen,
    selectedInvoice,
    closePayInvoiceModal
  } = usePaymentFlowStore()

  const handleSuccess = () => {
    toast.success('Pagamento processado com sucesso!')
    closePayInvoiceModal()
    // Invalidar queries
    queryClient.invalidateQueries(billingKeys.invoices())
  }

  return (
    <CheckoutModal
      isOpen={isPayInvoiceModalOpen}
      onClose={closePayInvoiceModal}
      mode="invoice"
      invoice={selectedInvoice}
      onSuccess={handleSuccess}
    />
  )
}
```

---

## 10. PaymentBlockedModal

**Caminho:** `/src/features/billing/payment-blocked-modal.tsx`

### Responsabilidade
Modal bloqueante exibido quando erro 402 é capturado globalmente.

### Props
```typescript
interface PaymentBlockedModalProps {
  isOpen: boolean
}
```

### State Local
Nenhum.

### Estrutura
```tsx
export const PaymentBlockedModal: React.FC<PaymentBlockedModalProps> = ({
  isOpen
}) => {
  const navigate = useNavigate()

  const handlePayNow = () => {
    navigate('/clinic/billing')
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {}} // Não pode fechar
      closeButton={false}
      closeOnOverlayClick={false}
    >
      <div className="p-6 bg-red-50 dark:bg-red-900/20">
        <div className="text-center">
          <ExclamationCircleIcon className="h-12 w-12 text-red-600 mx-auto" />
          <h2 className="text-xl font-bold text-red-900 dark:text-red-100 mt-4">
            Acesso Bloqueado - Pagamento Pendente
          </h2>
          <p className="text-red-700 dark:text-red-300 mt-2">
            Sua assinatura está com pagamento em atraso. Por favor, regularize
            para continuar usando o sistema.
          </p>
          <button
            onClick={handlePayNow}
            className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium"
          >
            Regularizar Pagamento
          </button>
        </div>
      </div>
    </Modal>
  )
}
```

### Visual

```
┌─────────────────────────────────────────┐
│            ⚠️  (ícone grande)           │
│                                         │
│   Acesso Bloqueado - Pagamento Pendente│
│                                         │
│ Sua assinatura está com pagamento em   │
│ atraso. Por favor, regularize para     │
│ continuar usando o sistema.            │
│                                         │
│ [Regularizar Pagamento (full width)]   │
└─────────────────────────────────────────┘
```

**Comportamento:**
- Não pode ser fechado
- Clicando no botão → Redireciona para `/clinic/billing`
- Overlay não clicável

---

## Diagrama de Interação entre Componentes

```mermaid
sequenceDiagram
    participant U as User (ADMIN)
    participant Page as ClinicBillingPage
    participant Store as PaymentFlowStore
    participant API as Backend API
    participant Modal as CheckoutModal

    U->>Page: Acessa /clinic/billing
    Page->>API: GET /billing/current-plan
    API-->>Page: Plan + Usage
    Page->>API: GET /billing/pending-invoices
    API-->>Page: Invoices[]

    alt Tem faturas vencidas
        Page->>Page: Exibe OverdueInvoicesAlert
    end

    U->>Page: Clica "Fazer Upgrade"
    Page->>Store: openUpgradeModal()
    Store->>Page: PlanComparisonModal abre

    U->>Page: Seleciona plano
    Page->>Store: selectPlan(plan)
    Store->>Page: PlanComparisonModal fecha
    Store->>Page: UpgradeConfirmationModal abre

    U->>Page: Confirma upgrade
    Page->>API: POST /billing/upgrade
    API-->>Page: Payment data + proRata
    Page->>Modal: CheckoutModal (mode: upgrade)

    alt Método: PIX
        Modal->>API: Polling /payments/:id/status
        API-->>Modal: status: RECEIVED
        Modal->>Page: onSuccess()
        Page->>API: Invalidate queries
    end

    Page->>U: Sucesso! Redirect dashboard
```

---

## Resumo de Componentes

| Componente | Caminho | Responsabilidade | Estado |
|------------|---------|------------------|--------|
| `ClinicBillingPage` | `/pages/clinic-billing-page.tsx` | Container orquestrador | React Query + Zustand |
| `OverdueInvoicesAlert` | `/features/billing/overdue-invoices-alert.tsx` | Alerta de faturas vencidas | Stateless |
| `CurrentPlanCard` | `/features/billing/current-plan-card.tsx` | Exibe plano atual | Stateless |
| `UsageLimitsCard` | `/features/billing/usage-limits-card.tsx` | Progress bars de uso | Stateless |
| `PlanComparisonModal` | `/features/billing/plan-comparison-modal.tsx` | Seleção de plano | Local state |
| `UpgradeConfirmationModal` | `/features/billing/upgrade-confirmation-modal.tsx` | Confirmação de upgrade | Zustand |
| `PaymentHistoryTable` | `/features/billing/payment-history-table.tsx` | Histórico paginado | React Query |
| `InvoicesTable` | `/features/billing/invoices-table.tsx` | Faturas pendentes | React Query |
| `PayInvoiceModal` | `/features/billing/pay-invoice-modal.tsx` | Wrapper para CheckoutModal | Zustand |
| `PaymentBlockedModal` | `/features/billing/payment-blocked-modal.tsx` | Modal bloqueante global | Props |

---

**Próximo passo:** Criar checklist de implementação para o `avertum-frontend-builder` agent.
