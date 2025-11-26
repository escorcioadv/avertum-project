# Árvore de Componentes: Refatoração do Fluxo de Checkout

**Data:** 2025-11-02
**Versão:** 1.0
**Referências:** fe-plan.md, routes-and-views.md

---

## 1. Hierarquia de Componentes Completa

```
App
├── LandingPage
│   ├── Header
│   │   ├── Logo
│   │   └── Navigation
│   ├── HeroSection
│   ├── FeaturesSection
│   ├── PricingSection
│   │   └── PlanCard (×N planos)
│   │       └── Button "Assinar" → abre CheckoutModal
│   ├── FAQSection
│   ├── ContactSection
│   └── CheckoutModal (lazy loaded)
│       ├── Dialog (HeadlessUI)
│       │   ├── Dialog.Overlay (backdrop)
│       │   └── Dialog.Panel (modal container)
│       │       ├── CheckoutHeader
│       │       │   ├── Dialog.Title
│       │       │   └── CloseButton (X)
│       │       ├── CheckoutProgress (step indicator)
│       │       ├── CheckoutBody
│       │       │   ├── CheckoutStepOne (step === 1)
│       │       │   │   ├── PersonTypeSelector
│       │       │   │   ├── ClinicInfoForm
│       │       │   │   │   ├── Input (name)
│       │       │   │   │   ├── Input (email)
│       │       │   │   │   ├── Input (operationalEmail)
│       │       │   │   │   ├── Input (document - CPF/CNPJ)
│       │       │   │   │   ├── Input (phone)
│       │       │   │   │   └── Input (companyName - se PJ)
│       │       │   │   ├── PasswordForm
│       │       │   │   │   ├── Input (password)
│       │       │   │   │   └── Input (confirmPassword)
│       │       │   │   └── AddressForm
│       │       │   │       ├── Input (zipCode)
│       │       │   │       ├── Input (street)
│       │       │   │       ├── Input (number)
│       │       │   │       ├── Input (complement)
│       │       │   │       ├── Input (neighborhood)
│       │       │   │       ├── Input (city)
│       │       │   │       └── Select (state)
│       │       │   ├── CheckoutStepTwo (step === 2)
│       │       │   │   ├── BillingCycleDisplay (READ-ONLY)
│       │       │   │   │   └── Badge (ex: "Plano Mensal")
│       │       │   │   ├── PaymentMethodSelector
│       │       │   │   │   ├── RadioCard (Cartão)
│       │       │   │   │   ├── RadioCard (Boleto)
│       │       │   │   │   └── RadioCard (PIX)
│       │       │   │   └── CreditCardForm (se method === CREDIT_CARD)
│       │       │   │       ├── Input (cardNumber)
│       │       │   │       ├── Input (cardHolder)
│       │       │   │       ├── Select (expiryMonth)
│       │       │   │       ├── Select (expiryYear)
│       │       │   │       └── Input (cvv)
│       │       │   └── CheckoutStepThree (step === 3)
│       │       │       ├── OrderSummary
│       │       │       │   ├── PlanInfo (name, billingCycle)
│       │       │       │   ├── PaymentInfo (method)
│       │       │       │   └── PriceInfo (total)
│       │       │       └── ConsentForm
│       │       │           ├── Checkbox (acceptTerms)
│       │       │           └── Checkbox (acceptPrivacy)
│       │       ├── CheckoutSidebar (desktop only)
│       │       │   └── PlanSummaryCard
│       │       │       ├── PlanName
│       │       │       ├── PlanDescription
│       │       │       ├── BillingCycleBadge
│       │       │       ├── PriceDisplay
│       │       │       └── FeaturesList
│       │       └── CheckoutFooter
│       │           ├── Button "Voltar" (step > 1)
│       │           └── Button "Continuar" / "Confirmar"
│       │               └── LoadingSpinner (se submitting)
│
├── CheckoutRedirect (fallback page)
│   └── LoadingSpinner
│
├── PlansConfiguration (Admin)
│   ├── Header
│   │   └── Button "Novo Plano"
│   ├── ActivePlansGrid
│   │   └── PlanCard (×N)
│   │       ├── PlanHeader (name, badge)
│   │       ├── PriceDisplay (price + billingCycle)
│   │       ├── LimitsList
│   │       ├── FeaturesList
│   │       └── ActionButtons
│   │           ├── Button "Editar"
│   │           ├── Button "Desativar"
│   │           └── Button "Excluir"
│   └── InactivePlansGrid (se houver)
│       └── PlanCard (disabled style)
│
└── PlanForm (Admin - create/edit)
    ├── FormHeader (Criar/Editar Plano)
    ├── BasicInfoSection
    │   ├── Input (name)
    │   ├── Input (displayName)
    │   └── Textarea (description)
    ├── PricingSection
    │   ├── Input (price)
    │   └── Select (billingCycle) ← NOVO CAMPO
    ├── LimitsSection
    │   ├── Input (maxUsers)
    │   ├── Input (maxComplaints)
    │   ├── Input (maxDocuments)
    │   ├── Input (maxNpsSurveys)
    │   ├── Input (maxStorageGB)
    │   ├── Input (maxWhatsappSends)
    │   └── Input (maxActiveCourses)
    ├── FeaturesSection
    │   └── DynamicInputList (features)
    ├── OptionsSection
    │   ├── Input (trialDays)
    │   ├── Checkbox (popular)
    │   ├── Checkbox (enterprise)
    │   └── Checkbox (active)
    └── FormFooter
        ├── Button "Cancelar"
        └── Button "Salvar"
```

---

## 2. Componentes Detalhados

### 2.1 CheckoutModal (Novo Componente Principal)

**Arquivo:** `/var/www/avertum/frontend/src/components/checkout/checkout-modal.tsx`

**Props:**
```typescript
interface CheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  selectedPlan: Plan
}
```

**State Interno:**
```typescript
{
  step: 1 | 2 | 3
  formData: CheckoutFormData
  submitting: boolean
  errors: Record<string, string>
}
```

**Responsabilidades:**
- Gerenciar estado do formulário (3 steps)
- Validar dados em cada step
- Submeter checkout ao backend
- Mostrar loading states e erros
- Fechar modal com confirmação se dados preenchidos

**Composição:**
```tsx
<Dialog open={isOpen} onClose={handleClose} className="relative z-50">
  {/* Backdrop */}
  <div className="fixed inset-0 bg-black/30" aria-hidden="true" />

  {/* Container centralizado */}
  <div className="fixed inset-0 flex items-center justify-center p-4">
    <Dialog.Panel className="modal-panel">
      <CheckoutHeader title={`Passo ${step} de 3`} onClose={handleClose} />

      <CheckoutProgress currentStep={step} />

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2">
          <CheckoutBody step={step} formData={formData} onChange={handleChange} />
        </div>

        {/* Sidebar */}
        <div className="hidden lg:block">
          <PlanSummaryCard plan={selectedPlan} />
        </div>
      </div>

      <CheckoutFooter
        step={step}
        onBack={() => setStep(s => s - 1)}
        onNext={handleNext}
        submitting={submitting}
      />
    </Dialog.Panel>
  </div>
</Dialog>
```

**Dependências:**
- `@headlessui/react` (Dialog, Transition)
- React Hook Form (validação)
- Zod (schemas)

---

### 2.2 CheckoutStepTwo (Refatorado)

**Arquivo:** `/var/www/avertum/frontend/src/components/checkout/steps/checkout-step-two.tsx`

**Props:**
```typescript
interface CheckoutStepTwoProps {
  formData: CheckoutFormData
  selectedPlan: Plan // ← Para mostrar billingCycle
  onChange: (field: string, value: any) => void
  isFreePlan: boolean
}
```

**Mudanças principais:**
```tsx
// ANTES: Usuário escolhia periodicidade
<div>
  <label>Ciclo de Cobrança</label>
  <div className="grid grid-cols-2 gap-2">
    <button onClick={() => onChange('billingCycle', 'monthly')}>Mensal</button>
    <button onClick={() => onChange('billingCycle', 'yearly')}>Anual (20% desc)</button>
  </div>
</div>

// DEPOIS: Apenas exibe periodicidade do plano (read-only)
<BillingCycleDisplay billingCycle={selectedPlan.billingCycle} />
```

**Nova subcomponente:**
```typescript
// BillingCycleDisplay.tsx
interface BillingCycleDisplayProps {
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
}

const CYCLE_LABELS = {
  MONTHLY: 'Plano Mensal',
  QUARTERLY: 'Plano Trimestral',
  SEMIANNUALLY: 'Plano Semestral',
  YEARLY: 'Plano Anual',
}

export const BillingCycleDisplay: React.FC<BillingCycleDisplayProps> = ({ billingCycle }) => {
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600">Periodicidade de Cobrança</p>
          <p className="text-lg font-semibold text-blue-900 mt-1">
            {CYCLE_LABELS[billingCycle]}
          </p>
        </div>
        <Badge variant="blue">{CYCLE_LABELS[billingCycle]}</Badge>
      </div>
    </div>
  )
}
```

**Responsabilidades:**
- Exibir periodicidade do plano (não editável)
- Mostrar seletor de forma de pagamento
- Condicional: Se cartão, mostrar campos de cartão

---

### 2.3 PlanSummaryCard (Adaptado)

**Arquivo:** `/var/www/avertum/frontend/src/components/checkout/plan-summary-card.tsx`

**Props:**
```typescript
interface PlanSummaryCardProps {
  plan: Plan
}
```

**Mudanças:**
```tsx
// ANTES: Calculava preço baseado em billingCycle selecionado
const pricing = calculatePrice(plan, formData.billingCycle)

// DEPOIS: Apenas mostra preço fixo do plano
<div className="space-y-4">
  <div>
    <h3 className="font-bold text-xl">{plan.displayName}</h3>
    <p className="text-sm text-gray-600">{plan.description}</p>
  </div>

  {/* Periodicidade */}
  <Badge variant="blue">
    {CYCLE_LABELS[plan.billingCycle]}
  </Badge>

  {/* Preço */}
  <div className="flex items-baseline gap-2">
    <span className="text-3xl font-bold">R$ {plan.price.toFixed(2)}</span>
    <span className="text-sm text-gray-500">
      /{CYCLE_LABELS[plan.billingCycle].split(' ')[1].toLowerCase()}
    </span>
  </div>

  {/* Features */}
  <ul className="space-y-2">
    {plan.features?.map(feature => (
      <li key={feature} className="flex items-start gap-2">
        <CheckIcon className="w-5 h-5 text-green-500 mt-0.5" />
        <span className="text-sm">{feature}</span>
      </li>
    ))}
  </ul>

  {/* Garantias */}
  <div className="border-t pt-4 space-y-2">
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <CheckIcon className="w-4 h-4 text-green-500" />
      Garantia de 14 dias
    </div>
    <div className="flex items-center gap-2 text-sm text-gray-600">
      <CheckIcon className="w-4 h-4 text-green-500" />
      Pagamento seguro
    </div>
  </div>
</div>
```

---

### 2.4 PlanForm (Admin - Novo Campo)

**Arquivo:** `/var/www/avertum/frontend/src/features/admin/components/plan-form.tsx`

**Props:**
```typescript
interface PlanFormProps {
  mode: 'create' | 'edit'
  planId?: string
}
```

**Mudanças principais:**
```tsx
// Adicionar campo billingCycle na seção de pricing

<div className="space-y-6">
  <h3 className="text-lg font-semibold">Preço e Periodicidade</h3>

  <div className="grid grid-cols-2 gap-4">
    {/* Preço */}
    <div>
      <label htmlFor="price" className="block text-sm font-medium text-gray-700">
        Preço *
      </label>
      <div className="mt-1 relative">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">
          R$
        </span>
        <input
          id="price"
          type="number"
          step="0.01"
          value={formData.price}
          onChange={(e) => handleChange('price', parseFloat(e.target.value))}
          className="pl-10 w-full rounded-lg border-gray-300"
          required
          aria-describedby="price-help"
        />
      </div>
      <p id="price-help" className="mt-1 text-xs text-gray-500">
        Preço final cobrado (sem descontos)
      </p>
    </div>

    {/* Billing Cycle */}
    <div>
      <label htmlFor="billingCycle" className="block text-sm font-medium text-gray-700">
        Periodicidade *
      </label>
      <select
        id="billingCycle"
        value={formData.billingCycle}
        onChange={(e) => handleChange('billingCycle', e.target.value)}
        className="mt-1 block w-full rounded-lg border-gray-300"
        required
        aria-describedby="billing-cycle-help"
      >
        <option value="">Selecione a periodicidade</option>
        <option value="MONTHLY">Mensal</option>
        <option value="QUARTERLY">Trimestral</option>
        <option value="SEMIANNUALLY">Semestral</option>
        <option value="YEARLY">Anual</option>
      </select>
      <p id="billing-cycle-help" className="mt-1 text-xs text-gray-500">
        Define o ciclo de cobrança do plano
      </p>
    </div>
  </div>
</div>
```

**Validação Zod:**
```typescript
const PlanFormSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  displayName: z.string().min(3),
  description: z.string().optional(),
  price: z.number().min(0, 'Preço não pode ser negativo'),
  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'], {
    required_error: 'Selecione a periodicidade',
  }),
  maxUsers: z.number().int().min(1),
  // ...
})
```

---

## 3. Componentes Compartilhados (Reutilizáveis)

### 3.1 Input (com ícone)

**Arquivo:** `/var/www/avertum/frontend/src/components/ui/input.tsx`

**Props:**
```typescript
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  icon?: React.ComponentType<{ className?: string }>
  error?: string
  helpText?: string
}
```

**Uso:**
```tsx
<Input
  label="Nome completo"
  icon={UserIcon}
  value={formData.name}
  onChange={(e) => handleChange('name', e.target.value)}
  error={errors.name}
  required
/>
```

---

### 3.2 Select (customizado)

**Arquivo:** `/var/www/avertum/frontend/src/components/ui/select.tsx`

**Props:**
```typescript
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: Array<{ value: string; label: string }>
  error?: string
}
```

**Uso:**
```tsx
<Select
  label="Estado (UF)"
  options={brazilStates}
  value={formData.address.state}
  onChange={(e) => handleChange('address.state', e.target.value)}
/>
```

---

### 3.3 Badge

**Arquivo:** `/var/www/avertum/frontend/src/components/ui/badge.tsx`

**Props:**
```typescript
interface BadgeProps {
  variant: 'blue' | 'green' | 'yellow' | 'red' | 'gray'
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}
```

**Uso:**
```tsx
<Badge variant="blue">Plano Mensal</Badge>
<Badge variant="green" size="sm">Popular</Badge>
```

---

### 3.4 LoadingSpinner

**Arquivo:** `/var/www/avertum/frontend/src/components/ui/loading-spinner.tsx`

**Props:**
```typescript
interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}
```

**Uso:**
```tsx
<LoadingSpinner size="lg" />

<button disabled={loading}>
  {loading ? <LoadingSpinner size="sm" /> : 'Continuar'}
</button>
```

---

## 4. Fluxo de Dados entre Componentes

### 4.1 LandingPage → CheckoutModal

```mermaid
sequenceDiagram
    participant User
    participant LandingPage
    participant PlanCard
    participant CheckoutModal

    User->>PlanCard: Clica "Assinar"
    PlanCard->>LandingPage: handleSubscribe(plan)
    LandingPage->>LandingPage: setSelectedPlan(plan)
    LandingPage->>LandingPage: setIsCheckoutOpen(true)
    LandingPage->>CheckoutModal: Renderiza com props {isOpen, plan}
    CheckoutModal->>User: Mostra Step 1
```

### 4.2 CheckoutModal Steps

```mermaid
stateDiagram-v2
    [*] --> Step1
    Step1 --> Step2: Validação OK → handleNext()
    Step2 --> Step1: handleBack()
    Step2 --> Step3: Validação OK → handleNext()
    Step3 --> Step2: handleBack()
    Step3 --> Submit: Validação OK → handleSubmit()
    Submit --> Success: API 200
    Submit --> Error: API 4xx/5xx
    Success --> [*]: navigate('/login')
    Error --> Step3: Mostrar erro
```

### 4.3 CheckoutModal → API

```mermaid
flowchart LR
    A[CheckoutModal] -->|formData| B[paymentApi.checkout]
    B -->|POST /api/checkout| C[Backend]
    C -->|200 OK| D[Response {success, redirectUrl}]
    C -->|400| E[Erro validação]
    C -->|500| F[Erro servidor]
    D --> G[navigate /login]
    E --> H[toast.error + mantém modal]
    F --> H
```

---

## 5. Props Contracts (Contratos de Props)

### CheckoutModal

```typescript
interface CheckoutModalProps {
  isOpen: boolean              // Se modal está visível
  onClose: () => void          // Handler para fechar modal
  selectedPlan: Plan           // Plano selecionado (com billingCycle)
}
```

### CheckoutStepOne

```typescript
interface CheckoutStepOneProps {
  formData: CheckoutFormData   // Dados do formulário
  onChange: (field: keyof CheckoutFormData, value: any) => void
  errors: Record<string, string>  // Erros de validação
}
```

### CheckoutStepTwo

```typescript
interface CheckoutStepTwoProps {
  formData: CheckoutFormData
  selectedPlan: Plan           // ← Necessário para mostrar billingCycle
  onChange: (field: keyof CheckoutFormData, value: any) => void
  errors: Record<string, string>
  isFreePlan: boolean          // Se é plano grátis (esconde cartão)
}
```

### CheckoutStepThree

```typescript
interface CheckoutStepThreeProps {
  formData: CheckoutFormData
  selectedPlan: Plan
  pricing: {                   // Preço calculado (ou direto do plano)
    total: number
    discount: number
    finalPrice: number
  }
}
```

### PlanSummaryCard

```typescript
interface PlanSummaryCardProps {
  plan: Plan                   // Plano com price e billingCycle
}
```

### PlanForm (Admin)

```typescript
interface PlanFormProps {
  mode: 'create' | 'edit'
  planId?: string              // ID do plano (apenas em edit)
}
```

---

## 6. State Management por Componente

### CheckoutModal (State Local)

```typescript
const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, selectedPlan }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [formData, setFormData] = useState<CheckoutFormData>({
    // ... initial state
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  // Handler para mudança de campos
  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Limpar erro do campo ao editar
    setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  // Validação de step
  const validateStep = (step: number): boolean => {
    // ... lógica de validação
  }

  // Avançar para próximo step
  const handleNext = () => {
    if (!validateStep(step)) return
    setStep(step + 1 as 1 | 2 | 3)
  }

  // Submit final
  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      await paymentApi.checkout(formData, selectedPlan.id)
      navigate('/login')
    } catch (error) {
      setErrors({ submit: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    // ... JSX
  )
}
```

### LandingPage (State Local)

```typescript
const LandingPage: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  useEffect(() => {
    // Fetch plans on mount
    const fetchPlans = async () => {
      try {
        const data = await PlansService.getPublicPlans()
        setPlans(data)
      } finally {
        setPlansLoading(false)
      }
    }
    fetchPlans()
  }, [])

  const handleSubscribe = (plan: Plan) => {
    setSelectedPlan(plan)
    setIsCheckoutOpen(true)
  }

  return (
    // ... JSX
  )
}
```

### PlanForm (React Hook Form)

```typescript
const PlanForm: React.FC<PlanFormProps> = ({ mode, planId }) => {
  const { register, handleSubmit, formState: { errors }, watch, setValue } = useForm<PlanFormData>({
    resolver: zodResolver(PlanFormSchema),
    defaultValues: mode === 'edit' ? loadedPlan : defaultValues,
  })

  const onSubmit = async (data: PlanFormData) => {
    if (mode === 'create') {
      await planApi.create(data)
    } else {
      await planApi.update(planId!, data)
    }
    navigate('/admin/plans')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* ... fields */}
    </form>
  )
}
```

---

## 7. Composition Patterns

### Compound Components (CheckoutModal)

```tsx
// Componente principal
<CheckoutModal isOpen={isOpen} onClose={onClose} plan={selectedPlan}>
  <CheckoutModal.Header />
  <CheckoutModal.Body>
    {step === 1 && <CheckoutModal.StepOne />}
    {step === 2 && <CheckoutModal.StepTwo />}
    {step === 3 && <CheckoutModal.StepThree />}
  </CheckoutModal.Body>
  <CheckoutModal.Footer />
</CheckoutModal>

// Implementação interna usando Context
const CheckoutModalContext = createContext<CheckoutModalContextValue>(null)

const CheckoutModal: React.FC<CheckoutModalProps> & {
  Header: typeof CheckoutHeader
  Body: typeof CheckoutBody
  Footer: typeof CheckoutFooter
  // ...
} = ({ children, ...props }) => {
  const value = { step, formData, handleChange, ... }

  return (
    <CheckoutModalContext.Provider value={value}>
      <Dialog open={props.isOpen} onClose={props.onClose}>
        {children}
      </Dialog>
    </CheckoutModalContext.Provider>
  )
}

CheckoutModal.Header = CheckoutHeader
CheckoutModal.Body = CheckoutBody
// ...
```

### Render Props (Conditional Rendering)

```tsx
// CheckoutBody renderiza step correto baseado em prop
<CheckoutBody
  step={step}
  renderStep={(currentStep) => {
    switch (currentStep) {
      case 1:
        return <CheckoutStepOne {...props} />
      case 2:
        return <CheckoutStepTwo {...props} />
      case 3:
        return <CheckoutStepThree {...props} />
    }
  }}
/>
```

---

## 8. Component Reusability Matrix

| Componente | Usado em | Reutilizável? | Compartilhado? |
|------------|----------|---------------|----------------|
| CheckoutModal | LandingPage | Não | Não (específico checkout) |
| CheckoutStepOne | CheckoutModal | Não | Não |
| CheckoutStepTwo | CheckoutModal | Não | Não |
| CheckoutStepThree | CheckoutModal | Não | Não |
| PlanSummaryCard | CheckoutModal | Sim | Potencialmente (landing?) |
| Input | Múltiplos | **Sim** | **Sim** (ui/) |
| Select | Múltiplos | **Sim** | **Sim** (ui/) |
| Badge | Múltiplos | **Sim** | **Sim** (ui/) |
| LoadingSpinner | Múltiplos | **Sim** | **Sim** (ui/) |
| PlanCard | LandingPage, PlansConfiguration | Sim | Parcial (props diferentes) |
| BillingCycleDisplay | CheckoutStepTwo, PlanSummaryCard | Sim | Sim |

---

## 9. Acessibilidade por Componente

### CheckoutModal

- ✅ `role="dialog"`
- ✅ `aria-modal="true"`
- ✅ `aria-labelledby` aponta para título
- ✅ Focus trap (gerenciado por HeadlessUI)
- ✅ Escape fecha modal

### CheckoutProgress

- ✅ `role="progressbar"`
- ✅ `aria-valuenow={step}`, `aria-valuemin={1}`, `aria-valuemax={3}`
- ✅ `aria-label="Progresso do checkout: Passo 1 de 3"`

### Input

- ✅ `<label htmlFor={id}>` associado ao input
- ✅ `aria-describedby` para mensagens de erro
- ✅ `aria-invalid={!!error}`
- ✅ `required` quando obrigatório

### Select

- ✅ `<label htmlFor={id}>` associado ao select
- ✅ `aria-describedby` para help text
- ✅ Primeira opção vazia ("Selecione...") para clareza

### Button

- ✅ `aria-label` descritivo para botões com ícone apenas
- ✅ `disabled` quando submitting
- ✅ `aria-busy={submitting}`

---

## 10. Performance Optimizations

### Lazy Loading

```tsx
// LandingPage.tsx
const CheckoutModal = lazy(() => import('./components/checkout/checkout-modal'))

// No JSX:
{isCheckoutOpen && (
  <Suspense fallback={<LoadingSpinner />}>
    <CheckoutModal isOpen={isCheckoutOpen} onClose={...} plan={selectedPlan} />
  </Suspense>
)}
```

### Memoization

```tsx
// PlanSummaryCard.tsx - Evita re-render se plan não muda
export const PlanSummaryCard = memo(({ plan }: PlanSummaryCardProps) => {
  // ...
}, (prevProps, nextProps) => prevProps.plan.id === nextProps.plan.id)

// CheckoutStepTwo - Cálculos pesados
const isFreePlan = useMemo(() => {
  return Number(selectedPlan.price) === 0
}, [selectedPlan.price])
```

### useCallback para Handlers

```tsx
const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose, selectedPlan }) => {
  const handleChange = useCallback((field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }, [])

  const handleNext = useCallback(() => {
    if (validateStep(step)) {
      setStep(s => s + 1)
    }
  }, [step])

  return (
    <CheckoutStepOne formData={formData} onChange={handleChange} />
  )
}
```

---

## 11. Testes por Componente

### CheckoutModal

```typescript
describe('CheckoutModal', () => {
  it('renders step 1 on open', () => {
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={jest.fn()} />)
    expect(screen.getByText(/Passo 1 de 3/i)).toBeInTheDocument()
  })

  it('closes modal on Escape key', async () => {
    const onClose = jest.fn()
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={onClose} />)

    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
  })

  it('validates step 1 before advancing', async () => {
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} onClose={jest.fn()} />)

    await user.click(screen.getByText('Continuar'))

    // Deve mostrar erro de validação
    expect(screen.getByText(/nome é obrigatório/i)).toBeInTheDocument()
  })
})
```

### BillingCycleDisplay

```typescript
describe('BillingCycleDisplay', () => {
  it('displays monthly cycle correctly', () => {
    render(<BillingCycleDisplay billingCycle="MONTHLY" />)
    expect(screen.getByText('Plano Mensal')).toBeInTheDocument()
  })

  it('displays yearly cycle correctly', () => {
    render(<BillingCycleDisplay billingCycle="YEARLY" />)
    expect(screen.getByText('Plano Anual')).toBeInTheDocument()
  })
})
```

### PlanForm

```typescript
describe('PlanForm', () => {
  it('renders billing cycle select', () => {
    render(<PlanForm mode="create" />)
    const select = screen.getByLabelText(/Periodicidade/i)
    expect(select).toBeInTheDocument()
    expect(select).toHaveValue('') // Valor vazio por padrão
  })

  it('validates required fields', async () => {
    render(<PlanForm mode="create" />)

    await user.click(screen.getByText('Salvar'))

    expect(screen.getByText(/nome é obrigatório/i)).toBeInTheDocument()
    expect(screen.getByText(/selecione a periodicidade/i)).toBeInTheDocument()
  })

  it('submits form with billing cycle', async () => {
    const mockCreate = jest.fn()
    jest.spyOn(planApi, 'create').mockImplementation(mockCreate)

    render(<PlanForm mode="create" />)

    await user.type(screen.getByLabelText(/Nome/i), 'Pro Mensal')
    await user.type(screen.getByLabelText(/Preço/i), '199')
    await user.selectOptions(screen.getByLabelText(/Periodicidade/i), 'MONTHLY')
    // ... preencher demais campos

    await user.click(screen.getByText('Salvar'))

    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        billingCycle: 'MONTHLY',
      })
    )
  })
})
```

---

## 12. Estrutura de Arquivos

```
frontend/src/
├── components/
│   ├── checkout/
│   │   ├── checkout-modal.tsx           ← Componente principal
│   │   ├── checkout-header.tsx
│   │   ├── checkout-progress.tsx
│   │   ├── checkout-body.tsx
│   │   ├── checkout-footer.tsx
│   │   ├── plan-summary-card.tsx
│   │   ├── billing-cycle-display.tsx    ← NOVO componente
│   │   └── steps/
│   │       ├── checkout-step-one.tsx
│   │       ├── checkout-step-two.tsx    ← Refatorado
│   │       └── checkout-step-three.tsx
│   ├── ui/
│   │   ├── input.tsx
│   │   ├── select.tsx
│   │   ├── badge.tsx
│   │   ├── button.tsx
│   │   └── loading-spinner.tsx
│   └── guards/
│       ├── require-auth.tsx
│       └── require-role.tsx
├── features/
│   └── admin/
│       └── components/
│           ├── plans-configuration.tsx
│           └── plan-form.tsx            ← Refatorado
├── pages/
│   ├── landing-page.tsx                 ← Integra CheckoutModal
│   ├── checkout-redirect.tsx            ← NOVO fallback
│   └── login-page.tsx
├── services/
│   ├── plans.ts
│   └── payment.ts
└── types/
    ├── admin.ts                         ← Atualizar Plan type
    └── checkout.ts
```

---

## 13. Checklist de Implementação

### Novos Componentes
- [ ] Criar `BillingCycleDisplay` com variants por tipo
- [ ] Criar `CheckoutRedirect` page
- [ ] Criar `CheckoutModal` base com HeadlessUI Dialog

### Refatorações
- [ ] Refatorar `CheckoutStepTwo` para remover seleção de billing cycle
- [ ] Adaptar `PlanSummaryCard` para mostrar preço fixo do plano
- [ ] Adicionar campo `billingCycle` em `PlanForm` (admin)

### Integrações
- [ ] Integrar `CheckoutModal` na `LandingPage`
- [ ] Adicionar handler de query param `planId` na `LandingPage`
- [ ] Configurar rotas no `App.tsx` (incluir `/checkout` redirect)

### Testes
- [ ] Testes unitários de `BillingCycleDisplay`
- [ ] Testes de integração de `CheckoutModal` (3 steps)
- [ ] Testes E2E do fluxo completo (landing → modal → login)

---

**Próximo documento:** `state-strategy.md` (Estratégia detalhada de gerenciamento de estado)
