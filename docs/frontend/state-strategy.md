# Estratégia de Gerenciamento de Estado: Refatoração do Fluxo de Checkout

**Data:** 2025-11-02
**Versão:** 1.0
**Referências:** fe-plan.md, component-tree.md

---

## 1. Overview da Estratégia

### Princípios de Gerenciamento de Estado

1. **Local State First:** Estado efêmero (formulários, UI) deve ser local ao componente
2. **Server State via React Query:** Dados do backend gerenciados por React Query
3. **Global State quando necessário:** Zustand apenas para estado compartilhado entre múltiplas features
4. **Single Source of Truth:** Cada dado tem um único owner

### Stack de Estado

| Tipo de Estado | Ferramenta | Uso no Checkout |
|----------------|-----------|-----------------|
| **Local UI State** | useState | Steps do modal, form data, errors |
| **Server State** | React Query | Fetch de planos, submissão de checkout |
| **Global State** | Zustand | Auth (user, tenant, token) |
| **Form State** | React Hook Form | Validação de formulários (admin) |

---

## 2. Categorização de Estado

### 2.1 Estado Local (Component State)

**Características:**
- Efêmero (só existe enquanto componente está montado)
- Não precisa ser compartilhado entre componentes
- Pode ser perdido ao desmontar componente

**Exemplos no Checkout:**

```typescript
// CheckoutModal
const [step, setStep] = useState<1 | 2 | 3>(1)
const [formData, setFormData] = useState<CheckoutFormData>(initialState)
const [errors, setErrors] = useState<Record<string, string>>({})
const [submitting, setSubmitting] = useState(false)

// LandingPage
const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
const [plansLoading, setPlansLoading] = useState(true)
```

**Quando usar:**
- ✅ Estados de UI (modais abertos, tabs ativos)
- ✅ Dados de formulários temporários
- ✅ Loading/error states locais
- ✅ Valores de campos não validados

**Quando NÃO usar:**
- ❌ Dados que precisam persistir entre rotas
- ❌ Dados compartilhados entre múltiplos componentes distantes
- ❌ Dados vindos do backend (use React Query)

---

### 2.2 Estado de Servidor (Server State)

**Características:**
- Assíncrono (requer fetch)
- Gerenciado por React Query
- Cacheado automaticamente
- Sincronizado com backend

**React Query no Checkout:**

#### Fetch de Planos Públicos

```typescript
// services/plans.ts
export const usePlans = () => {
  return useQuery({
    queryKey: ['plans', 'public'],
    queryFn: () => PlansService.getPublicPlans(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 10 * 60 * 1000,   // 10 minutos (antes cacheTime)
    refetchOnWindowFocus: false, // Não refetch ao voltar tab
  })
}

// Uso em LandingPage
const { data: plans = [], isLoading, error } = usePlans()
```

**Configuração de Cache:**

| Query | Cache Time | Stale Time | Motivo |
|-------|------------|------------|--------|
| Planos públicos | 10 min | 5 min | Planos não mudam frequentemente |
| Admin planos | 5 min | 1 min | Admin pode editar e precisa ver mudanças |
| Checkout submission | Não cachear | - | Mutação única |

#### Mutação de Checkout

```typescript
// services/payment.ts
export const useCheckoutMutation = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CheckoutPayload) => paymentApi.checkout(data),
    onSuccess: (result) => {
      toast.success('Conta criada com sucesso!')

      // Invalida cache de planos (se houver mudança)
      queryClient.invalidateQueries({ queryKey: ['plans'] })

      // Redirect para login
      navigate('/login', {
        state: { email: result.email }
      })
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Erro ao processar pagamento'
      toast.error(message)
    },
  })
}

// Uso em CheckoutModal
const checkoutMutation = useCheckoutMutation()

const handleSubmit = async () => {
  await checkoutMutation.mutateAsync({
    planId: selectedPlan.id,
    paymentMethod: formData.paymentMethod,
    customerData: { ... },
    // billingCycle NÃO é enviado (backend pega do plano)
  })
}
```

**Estratégia de Invalidação:**

```typescript
// Após criar/editar plano no admin
onSuccess: () => {
  queryClient.invalidateQueries({ queryKey: ['plans'] })
  queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
}

// Após checkout bem-sucedido
onSuccess: () => {
  // Não precisa invalidar planos (não mudou nada)
  // Apenas redireciona
}
```

---

### 2.3 Estado Global (Zustand)

**Características:**
- Persiste entre rotas
- Compartilhado entre toda aplicação
- Útil para autenticação, preferências do usuário

**Store de Autenticação (existente):**

```typescript
// store/auth-store.ts
interface AuthState {
  user: User | null
  tenant: Tenant | null
  token: string | null
  refreshToken: string | null
  isAuthenticated: boolean

  setAuth: (user: User, tenant: Tenant, token: string, refreshToken: string) => void
  clearAuth: () => void
  updateUser: (user: Partial<User>) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  tenant: null,
  token: null,
  refreshToken: null,
  isAuthenticated: false,

  setAuth: (user, tenant, token, refreshToken) =>
    set({ user, tenant, token, refreshToken, isAuthenticated: true }),

  clearAuth: () =>
    set({ user: null, tenant: null, token: null, refreshToken: null, isAuthenticated: false }),

  updateUser: (updates) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : null,
    })),
}))
```

**Checkout NÃO precisa de Zustand:**
- Formulário é efêmero (não persiste entre rotas)
- Após submissão, usuário vai para login (sem auth ainda)
- Não há necessidade de compartilhar estado entre componentes distantes

---

### 2.4 Estado de Formulário (React Hook Form)

**Características:**
- Otimizado para performance (uncontrolled fields)
- Validação integrada com Zod
- Usado apenas no Admin (PlanForm)

**PlanForm com React Hook Form:**

```typescript
// features/admin/components/plan-form.tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { PlanFormSchema } from './plan-validation'

const PlanForm: React.FC<PlanFormProps> = ({ mode, planId }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
    setValue,
    reset,
  } = useForm<PlanFormData>({
    resolver: zodResolver(PlanFormSchema),
    defaultValues: mode === 'edit' ? loadPlan(planId) : defaultValues,
  })

  const billingCycle = watch('billingCycle')

  const onSubmit = async (data: PlanFormData) => {
    if (mode === 'create') {
      await createPlanMutation.mutateAsync(data)
    } else {
      await updatePlanMutation.mutateAsync({ id: planId!, data })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <input {...register('name')} />
      {errors.name && <span>{errors.name.message}</span>}

      <select {...register('billingCycle')}>
        <option value="MONTHLY">Mensal</option>
        <option value="YEARLY">Anual</option>
      </select>
      {errors.billingCycle && <span>{errors.billingCycle.message}</span>}

      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </button>
    </form>
  )
}
```

**Schema de Validação Zod:**

```typescript
// features/admin/components/plan-validation.ts
import { z } from 'zod'

export const PlanFormSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  displayName: z.string().min(3, 'Nome de exibição obrigatório'),
  description: z.string().optional(),

  price: z.number({
    required_error: 'Preço é obrigatório',
    invalid_type_error: 'Preço deve ser um número',
  }).min(0, 'Preço não pode ser negativo'),

  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'], {
    required_error: 'Selecione a periodicidade',
    invalid_type_error: 'Periodicidade inválida',
  }),

  maxUsers: z.number().int().min(1, 'Mínimo 1 usuário'),
  maxComplaints: z.number().int().min(1, 'Mínimo 1 reclamação'),
  maxDocuments: z.number().int().min(1, 'Mínimo 1 documento'),
  maxNpsSurveys: z.number().int().min(0),
  maxStorageGB: z.number().int().min(1, 'Mínimo 1GB'),
  maxWhatsappSends: z.number().int().min(0),
  maxActiveCourses: z.number().int().min(0),

  features: z.array(z.string()).min(1, 'Adicione pelo menos 1 recurso'),

  trialDays: z.number().int().min(0).default(30),
  popular: z.boolean().default(false),
  enterprise: z.boolean().default(false),
  active: z.boolean().default(true),
})

export type PlanFormData = z.infer<typeof PlanFormSchema>
```

---

## 3. Fluxo de Dados Detalhado

### 3.1 LandingPage: Fetch de Planos

```mermaid
sequenceDiagram
    participant Component as LandingPage
    participant Hook as usePlans()
    participant ReactQuery as React Query
    participant API as Backend API
    participant Cache as Query Cache

    Component->>Hook: usePlans()
    Hook->>ReactQuery: useQuery(['plans', 'public'])

    alt Cache hit (não stale)
        ReactQuery->>Cache: Busca cache
        Cache-->>ReactQuery: Plans cached
        ReactQuery-->>Hook: { data, isLoading: false }
    else Cache miss ou stale
        ReactQuery->>API: GET /api/plans/public
        API-->>ReactQuery: Plans com billingCycle
        ReactQuery->>Cache: Armazena cache
        ReactQuery-->>Hook: { data, isLoading: false }
    end

    Hook-->>Component: plans[]
    Component->>Component: Renderiza PlanCards
```

**Estado resultante:**

```typescript
// LandingPage state
{
  plans: [
    { id: '1', name: 'basic', billingCycle: 'MONTHLY', price: 99, ... },
    { id: '2', name: 'pro', billingCycle: 'MONTHLY', price: 199, ... },
    { id: '3', name: 'pro-yearly', billingCycle: 'YEARLY', price: 1990, ... },
  ],
  isLoading: false,
  error: null,
}
```

---

### 3.2 CheckoutModal: Gerenciamento de Form State

```mermaid
stateDiagram-v2
    [*] --> Idle: Modal fecha
    Idle --> Step1: Modal abre

    state Step1 {
        [*] --> Typing: User preenche campos
        Typing --> Validating: Click "Continuar"
        Validating --> Valid: Validação OK
        Validating --> Invalid: Erro validação
        Invalid --> Typing: User corrige
        Valid --> [*]
    }

    Step1 --> Step2: Valid

    state Step2 {
        [*] --> SelectingPayment
        SelectingPayment --> FillingCard: Escolhe Cartão
        FillingCard --> Validating2: Click "Continuar"
        Validating2 --> Valid2: Validação OK
        Validating2 --> Invalid2: Erro
        Invalid2 --> FillingCard
        Valid2 --> [*]
    }

    Step2 --> Step3: Valid2
    Step2 --> Step1: Back

    state Step3 {
        [*] --> ReviewingOrder
        ReviewingOrder --> AcceptingTerms: User revisa
        AcceptingTerms --> Submitting: Click "Confirmar"
        Submitting --> Success: API 200
        Submitting --> Error: API 4xx/5xx
        Error --> ReviewingOrder: Retry
        Success --> [*]
    }

    Step3 --> Step2: Back
    Step3 --> [*]: Success (navigate /login)
```

**Form State Structure:**

```typescript
interface CheckoutFormData {
  // Step 1: Dados da Clínica
  name: string
  email: string
  operationalEmail: string
  password: string
  confirmPassword: string
  personType: 'PF' | 'PJ'
  document: string // CPF ou CNPJ
  phone: string
  companyName: string // Apenas se PJ

  // Step 1: Endereço
  address: {
    zipCode: string
    street: string
    number: string
    complement: string
    neighborhood: string
    city: string
    state: string
  }

  // Step 2: Pagamento
  paymentMethod: 'CREDIT_CARD' | 'BOLETO' | 'PIX'
  // billingCycle REMOVIDO (vem do plano)

  // Step 2: Cartão (condicional)
  cardNumber: string
  cardHolder: string
  expiryMonth: string
  expiryYear: string
  cvv: string

  // Step 3: Consentimentos
  acceptTerms: boolean
  acceptPrivacy: boolean

  // Metadados
  timezone: string
  locale: string
}
```

**Validação por Step:**

```typescript
const validateStepOne = (data: CheckoutFormData): Record<string, string> => {
  const errors: Record<string, string> = {}

  if (!data.name.trim()) errors.name = 'Nome é obrigatório'
  if (!data.email.trim()) errors.email = 'Email é obrigatório'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = 'Email inválido'
  }

  const docDigits = data.document.replace(/\D/g, '')
  if (data.personType === 'PF' && docDigits.length !== 11) {
    errors.document = 'CPF deve ter 11 dígitos'
  }
  if (data.personType === 'PJ' && docDigits.length !== 14) {
    errors.document = 'CNPJ deve ter 14 dígitos'
  }

  if (data.password.length < 8) {
    errors.password = 'Senha deve ter pelo menos 8 caracteres'
  }
  if (data.password !== data.confirmPassword) {
    errors.confirmPassword = 'Senhas não conferem'
  }

  return errors
}

const validateStepTwo = (data: CheckoutFormData): Record<string, string> => {
  const errors: Record<string, string> = {}

  if (data.paymentMethod === 'CREDIT_CARD') {
    const cardDigits = data.cardNumber.replace(/\s/g, '')
    if (cardDigits.length < 13) {
      errors.cardNumber = 'Número de cartão inválido'
    }
    if (!data.cardHolder.trim()) {
      errors.cardHolder = 'Nome do titular é obrigatório'
    }
    if (!data.expiryMonth || !data.expiryYear) {
      errors.expiry = 'Data de validade é obrigatória'
    }
    if (data.cvv.length < 3) {
      errors.cvv = 'CVV deve ter 3 ou 4 dígitos'
    }
  }

  return errors
}

const validateStepThree = (data: CheckoutFormData): Record<string, string> => {
  const errors: Record<string, string> = {}

  if (!data.acceptTerms) {
    errors.acceptTerms = 'Você deve aceitar os termos de uso'
  }
  if (!data.acceptPrivacy) {
    errors.acceptPrivacy = 'Você deve aceitar a política de privacidade'
  }

  return errors
}
```

---

### 3.3 Checkout Submission (Mutação)

```mermaid
sequenceDiagram
    participant User
    participant Modal as CheckoutModal
    participant Mutation as useCheckoutMutation
    participant API as Backend API
    participant Navigation as React Router

    User->>Modal: Click "Confirmar Assinatura"
    Modal->>Modal: validateStepThree()

    alt Validação OK
        Modal->>Mutation: mutateAsync(checkoutData)
        Mutation->>Mutation: setSubmitting(true)
        Mutation->>API: POST /api/checkout

        alt Success (200)
            API-->>Mutation: { success, user, redirectUrl }
            Mutation->>Mutation: toast.success()
            Mutation->>Navigation: navigate('/login', { state: { email } })
            Navigation-->>User: Página de Login
        else Error (4xx/5xx)
            API-->>Mutation: { error, message }
            Mutation->>Mutation: toast.error(message)
            Mutation->>Modal: Mantém em Step 3 para retry
            Modal-->>User: Mostra erro
        end
    else Validação Falhou
        Modal->>Modal: setErrors(validationErrors)
        Modal-->>User: Mostra erros inline
    end
```

**Payload de Checkout:**

```typescript
// ANTES (com billingCycle selecionado pelo usuário)
{
  planId: "plan_123",
  billingCycle: "monthly", // ← Usuário escolhia
  paymentMethod: "CREDIT_CARD",
  customerData: { ... },
  creditCard: { ... },
}

// DEPOIS (billingCycle vem do plano)
{
  planId: "plan_123",
  // billingCycle REMOVIDO (backend pega do plano)
  paymentMethod: "CREDIT_CARD",
  customerData: { ... },
  consents: {
    termsOfUse: true,
    privacyPolicy: true,
  },
  creditCard: { ... }, // Se paymentMethod === CREDIT_CARD
}
```

**Backend busca billingCycle automaticamente:**

```typescript
// Backend: modules/payment/payment-service.ts
async checkout(data: CheckoutPayload) {
  const plan = await this.prisma.plan.findUnique({
    where: { id: data.planId }
  })

  // Usa billingCycle do plano (não do payload)
  const billingCycle = plan.billingCycle // "MONTHLY" | "YEARLY" | etc

  // Cria subscription com periodicidade do plano
  const subscription = await this.createSubscription({
    planId: plan.id,
    price: plan.price,
    billingCycle: billingCycle, // ← Do plano, não do form
    paymentMethod: data.paymentMethod,
  })

  return { success: true, subscription }
}
```

---

## 4. Cache Strategy (React Query)

### 4.1 Configuração de Cache por Query

```typescript
// services/plans.ts
export const usePlans = () => {
  return useQuery({
    queryKey: ['plans', 'public'],
    queryFn: () => PlansService.getPublicPlans(),

    // Cache settings
    staleTime: 5 * 60 * 1000,      // 5 min - Dados considerados "frescos"
    gcTime: 10 * 60 * 1000,        // 10 min - Tempo antes de remover do cache

    // Refetch settings
    refetchOnWindowFocus: false,   // Não refetch ao voltar para tab
    refetchOnReconnect: true,      // Refetch ao reconectar internet
    refetchOnMount: 'stale',       // Refetch apenas se stale

    // Error handling
    retry: 2,                      // Tenta 2x antes de falhar
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  })
}
```

### 4.2 Invalidação de Cache

**Quando invalidar:**

| Ação | Queries Invalidadas | Motivo |
|------|---------------------|--------|
| Criar plano (admin) | `['plans']`, `['admin', 'plans']` | Novo plano disponível |
| Editar plano (admin) | `['plans']`, `['admin', 'plans']` | Dados do plano mudaram |
| Deletar plano (admin) | `['plans']`, `['admin', 'plans']` | Plano não existe mais |
| Checkout bem-sucedido | Nenhuma | Não afeta dados de planos |

**Implementação:**

```typescript
// Admin: Criar Plano
const createPlanMutation = useMutation({
  mutationFn: (data: PlanFormData) => planApi.create(data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['plans'] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
    toast.success('Plano criado com sucesso!')
    navigate('/admin/plans')
  },
})

// Admin: Editar Plano
const updatePlanMutation = useMutation({
  mutationFn: ({ id, data }: { id: string; data: PlanFormData }) =>
    planApi.update(id, data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['plans'] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
    toast.success('Plano atualizado!')
    navigate('/admin/plans')
  },
})

// Admin: Deletar Plano
const deletePlanMutation = useMutation({
  mutationFn: (id: string) => planApi.delete(id),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['plans'] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
    toast.success('Plano excluído!')
  },
})
```

### 4.3 Optimistic Updates (Opcional)

**Não implementado inicialmente, mas possível para admin:**

```typescript
const updatePlanMutation = useMutation({
  mutationFn: ({ id, data }: { id: string; data: PlanFormData }) =>
    planApi.update(id, data),

  // Optimistic update
  onMutate: async ({ id, data }) => {
    // Cancel queries em andamento
    await queryClient.cancelQueries({ queryKey: ['admin', 'plans'] })

    // Snapshot do cache atual
    const previousPlans = queryClient.getQueryData(['admin', 'plans'])

    // Atualiza cache otimisticamente
    queryClient.setQueryData(['admin', 'plans'], (old: Plan[]) =>
      old.map(plan => plan.id === id ? { ...plan, ...data } : plan)
    )

    // Retorna contexto para rollback
    return { previousPlans }
  },

  // Rollback em caso de erro
  onError: (err, variables, context) => {
    if (context?.previousPlans) {
      queryClient.setQueryData(['admin', 'plans'], context.previousPlans)
    }
    toast.error('Erro ao atualizar plano')
  },

  // Sempre refetch após mutação
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] })
  },
})
```

---

## 5. Error Handling

### 5.1 Error States por Componente

**CheckoutModal:**

```typescript
const [errors, setErrors] = useState<Record<string, string>>({})

// Erros de validação local
const handleNext = () => {
  const validationErrors = validateStep(step, formData)

  if (Object.keys(validationErrors).length > 0) {
    setErrors(validationErrors)
    return
  }

  // Limpa erros e avança
  setErrors({})
  setStep(step + 1)
}

// Erros de submissão (API)
const handleSubmit = async () => {
  try {
    await checkoutMutation.mutateAsync(payload)
  } catch (error: any) {
    // Erro genérico (não-validação)
    setErrors({
      submit: error.response?.data?.message || 'Erro ao processar pagamento'
    })
  }
}
```

**Display de Erros:**

```tsx
{/* Erro inline em campo */}
<input
  name="email"
  value={formData.email}
  onChange={handleChange}
  aria-invalid={!!errors.email}
  aria-describedby={errors.email ? 'email-error' : undefined}
  className={errors.email ? 'border-red-500' : 'border-gray-300'}
/>
{errors.email && (
  <p id="email-error" className="text-sm text-red-600 mt-1">
    {errors.email}
  </p>
)}

{/* Erro geral de submissão */}
{errors.submit && (
  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
    <p className="text-sm text-red-800">{errors.submit}</p>
  </div>
)}
```

### 5.2 React Query Error Handling

```typescript
const { data: plans, isLoading, error, isError } = usePlans()

// Loading state
if (isLoading) {
  return <PlanCardSkeleton />
}

// Error state
if (isError) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6">
      <h3 className="font-semibold text-red-900">Erro ao carregar planos</h3>
      <p className="text-sm text-red-700 mt-1">
        {error?.message || 'Ocorreu um erro. Tente novamente.'}
      </p>
      <button
        onClick={() => queryClient.invalidateQueries({ queryKey: ['plans'] })}
        className="mt-4 btn-primary"
      >
        Tentar Novamente
      </button>
    </div>
  )
}

// Success state
return <PlansList plans={plans} />
```

---

## 6. Performance Optimizations

### 6.1 Evitar Re-renders Desnecessários

```typescript
// CheckoutModal - Memoizar handlers
const handleChange = useCallback((field: string, value: any) => {
  setFormData(prev => ({ ...prev, [field]: value }))
  setErrors(prev => ({ ...prev, [field]: undefined }))
}, [])

// PlanSummaryCard - Memoizar componente
export const PlanSummaryCard = memo(({ plan }: PlanSummaryCardProps) => {
  return (
    // ... JSX
  )
}, (prevProps, nextProps) => prevProps.plan.id === nextProps.plan.id)
```

### 6.2 Code Splitting e Lazy Loading

```typescript
// App.tsx ou LandingPage.tsx
const CheckoutModal = lazy(() => import('./components/checkout/checkout-modal'))

// Uso com Suspense
{isCheckoutOpen && (
  <Suspense fallback={<LoadingSpinner />}>
    <CheckoutModal
      isOpen={isCheckoutOpen}
      onClose={handleCloseModal}
      selectedPlan={selectedPlan}
    />
  </Suspense>
)}
```

### 6.3 React Query Optimizations

```typescript
// Prefetch planos antes de usuário clicar
const queryClient = useQueryClient()

const handlePlanHover = (planId: string) => {
  // Prefetch detalhes do plano (se houver endpoint específico)
  queryClient.prefetchQuery({
    queryKey: ['plan', planId],
    queryFn: () => PlansService.getPlanById(planId),
  })
}

// Uso
<PlanCard
  plan={plan}
  onMouseEnter={() => handlePlanHover(plan.id)}
  onClick={() => handleSubscribe(plan)}
/>
```

---

## 7. Debugging e DevTools

### 7.1 React Query DevTools

```typescript
// App.tsx
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>{/* ... */}</Routes>
      </Router>

      {/* Apenas em desenvolvimento */}
      {process.env.NODE_ENV === 'development' && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  )
}
```

**Funcionalidades:**
- Ver queries ativas e estado (loading, success, error)
- Inspecionar cache e stale time
- Forçar refetch manual
- Ver histórico de invalidações

### 7.2 Console Logging (Estruturado)

```typescript
const CheckoutModal: React.FC<CheckoutModalProps> = ({ selectedPlan, ... }) => {
  // Log ao abrir modal
  useEffect(() => {
    if (isOpen) {
      console.log('[CheckoutModal] Opened', {
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        billingCycle: selectedPlan.billingCycle,
      })
    }
  }, [isOpen, selectedPlan])

  // Log ao mudar step
  useEffect(() => {
    console.log('[CheckoutModal] Step changed', { step })
  }, [step])

  // Log ao submeter
  const handleSubmit = async () => {
    console.log('[CheckoutModal] Submitting', {
      planId: selectedPlan.id,
      paymentMethod: formData.paymentMethod,
      timestamp: new Date().toISOString(),
    })

    try {
      const result = await checkoutMutation.mutateAsync(payload)
      console.log('[CheckoutModal] Success', { result })
    } catch (error) {
      console.error('[CheckoutModal] Error', { error })
    }
  }
}
```

---

## 8. Testing Strategy

### 8.1 Testando State Local

```typescript
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CheckoutModal } from './checkout-modal'

describe('CheckoutModal State Management', () => {
  it('initializes with step 1', () => {
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={jest.fn()} />)

    expect(screen.getByText(/Passo 1 de 3/i)).toBeInTheDocument()
  })

  it('advances to step 2 on valid step 1', async () => {
    const user = userEvent.setup()
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={jest.fn()} />)

    // Preenche campos obrigatórios
    await user.type(screen.getByLabelText(/Nome/i), 'João Silva')
    await user.type(screen.getByLabelText(/Email/i), 'joao@example.com')
    // ...

    await user.click(screen.getByText('Continuar'))

    expect(screen.getByText(/Passo 2 de 3/i)).toBeInTheDocument()
  })

  it('shows validation errors on invalid step 1', async () => {
    const user = userEvent.setup()
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={jest.fn()} />)

    // Clica continuar sem preencher
    await user.click(screen.getByText('Continuar'))

    expect(screen.getByText(/Nome é obrigatório/i)).toBeInTheDocument()
    expect(screen.getByText(/Passo 1 de 3/i)).toBeInTheDocument() // Não avançou
  })
})
```

### 8.2 Testando React Query

```typescript
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { usePlans } from './services/plans'
import { server } from './mocks/server'
import { rest } from 'msw'

// Setup MSW (Mock Service Worker)
beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('usePlans Hook', () => {
  it('fetches plans successfully', async () => {
    const queryClient = new QueryClient()
    const wrapper = ({ children }: any) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )

    const { result } = renderHook(() => usePlans(), { wrapper })

    expect(result.current.isLoading).toBe(true)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual([
      expect.objectContaining({ id: expect.any(String), billingCycle: expect.any(String) })
    ])
  })

  it('handles API errors', async () => {
    // Mock API error
    server.use(
      rest.get('/api/plans/public', (req, res, ctx) => {
        return res(ctx.status(500), ctx.json({ error: 'Server error' }))
      })
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } } // Não retry em testes
    })
    const wrapper = ({ children }: any) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )

    const { result } = renderHook(() => usePlans(), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
  })
})
```

### 8.3 Testando Mutações

```typescript
describe('useCheckoutMutation', () => {
  it('submits checkout successfully', async () => {
    const queryClient = new QueryClient()
    const mockNavigate = jest.fn()

    jest.mock('react-router-dom', () => ({
      useNavigate: () => mockNavigate,
    }))

    const wrapper = ({ children }: any) => (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )

    const { result } = renderHook(() => useCheckoutMutation(), { wrapper })

    const checkoutData = {
      planId: 'plan_123',
      paymentMethod: 'CREDIT_CARD',
      customerData: { ... },
    }

    await act(async () => {
      await result.current.mutateAsync(checkoutData)
    })

    expect(mockNavigate).toHaveBeenCalledWith('/login', expect.any(Object))
  })
})
```

---

## 9. Migração de CheckoutPage para CheckoutModal

### Diferenças de State Management

**CheckoutPage (ANTES - página completa):**

```typescript
// Estado gerenciado na própria página
const CheckoutPage = () => {
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState<FormState>({ ... })
  const [plan, setPlan] = useState<Plan | null>(null)

  // Busca plano via query param
  useEffect(() => {
    const loadPlan = async () => {
      const plans = await PlansService.getPublicPlans()
      const selectedPlan = plans.find(p => p.id === planId)
      setPlan(selectedPlan)
    }
    loadPlan()
  }, [planId])

  // Cálculo de preço baseado em billingCycle SELECIONADO
  const calculatePrice = () => {
    const multiplier = multipliers[formData.billingCycle]
    const discount = discounts[formData.billingCycle]
    return plan.monthlyPrice * multiplier * (1 - discount)
  }

  return <div>...</div>
}
```

**CheckoutModal (DEPOIS - modal):**

```typescript
// Estado gerenciado no modal, plano vem como prop
const CheckoutModal: React.FC<CheckoutModalProps> = ({ selectedPlan }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [formData, setFormData] = useState<CheckoutFormData>({ ... })

  // Plano já vem selecionado (não precisa buscar)
  // Preço final vem direto do plano (não precisa calcular)

  const finalPrice = selectedPlan.price // Simples!
  const billingCycle = selectedPlan.billingCycle // Read-only

  return (
    <Dialog open={isOpen} onClose={onClose}>
      {/* ... */}
    </Dialog>
  )
}
```

**Mudanças principais:**
1. ❌ **Removido:** `calculatePrice()` (preço vem do plano)
2. ❌ **Removido:** Seleção de `billingCycle` pelo usuário
3. ✅ **Adicionado:** Plano vem como prop (não query param)
4. ✅ **Simplificado:** State menor (sem lógica de pricing)

---

## 10. Checklist de Implementação

### Estado Local
- [ ] Criar state `isCheckoutOpen` em `LandingPage`
- [ ] Criar state `selectedPlan` em `LandingPage`
- [ ] Criar state `step`, `formData`, `errors`, `submitting` em `CheckoutModal`
- [ ] Implementar handlers de mudança de step

### React Query
- [ ] Criar hook `usePlans()` com cache de 5min
- [ ] Criar hook `useCheckoutMutation()` com invalidação
- [ ] Configurar React Query DevTools (dev only)
- [ ] Testar cache hit/miss

### Formulários (Admin)
- [ ] Configurar React Hook Form em `PlanForm`
- [ ] Adicionar schema Zod com campo `billingCycle`
- [ ] Implementar validação inline

### Error Handling
- [ ] Adicionar error states em todos componentes
- [ ] Implementar retry logic em mutações
- [ ] Adicionar toasts de erro/sucesso

### Performance
- [ ] Implementar lazy loading de `CheckoutModal`
- [ ] Memoizar `PlanSummaryCard`
- [ ] Adicionar `useCallback` em handlers frequentes

### Testing
- [ ] Testes unitários de state management
- [ ] Testes de integração com React Query
- [ ] Mocks de API com MSW

---

**Próximo documento:** `a11y.md` (Checklist completo de acessibilidade)
