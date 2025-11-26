# Rotas e Views: Refatoração do Fluxo de Checkout

**Data:** 2025-11-02
**Versão:** 1.0
**Referência:** fe-plan.md

---

## 1. Visão Geral da Navegação

### Antes da Refatoração

```
Landing Page (/)
    └─> Click "Assinar"
         └─> Navigate to /checkout?planId=X (PÁGINA COMPLETA)
              └─> Step 1, 2, 3
                   └─> Submit → /login
```

### Depois da Refatoração

```
Landing Page (/)
    └─> Click "Assinar"
         └─> Abre CheckoutModal (MODAL) ← SEM NAVEGAÇÃO
              └─> Step 1, 2, 3
                   └─> Submit → /login
```

**Rota `/checkout` mantida como fallback:** Detecta `planId` e redireciona para landing + abre modal

---

## 2. Estrutura de Rotas

### 2.1 Rotas Públicas (Sem Autenticação)

| Path | Component | Descrição | Método de Acesso | Query Params | Estado Requerido |
|------|-----------|-----------|------------------|--------------|------------------|
| `/` | `LandingPage` | Página inicial com planos | Direto | - | Nenhum |
| `/checkout` | `CheckoutRedirect` | Fallback que redireciona para landing + modal | Direto ou link externo | `planId` (obrigatório) | Plano deve existir |
| `/login` | `LoginPage` | Login após checkout | Redirect pós-checkout | - | Nenhum |

### 2.2 Rotas Protegidas (Autenticação Requerida)

| Path | Component | Descrição | Role Requerida | Guardas |
|------|-----------|-----------|----------------|---------|
| `/admin/plans` | `PlansConfiguration` | Gerenciar planos | `SUPER_ADMIN` | `RequireAuth`, `RequireRole` |
| `/admin/plans/new` | `PlanForm` | Criar novo plano | `SUPER_ADMIN` | `RequireAuth`, `RequireRole` |
| `/admin/plans/edit/:id` | `PlanForm` | Editar plano existente | `SUPER_ADMIN` | `RequireAuth`, `RequireRole` |

### 2.3 Rotas a Deprecar

| Path | Status | Ação | Motivo |
|------|--------|------|--------|
| `/checkout` (página completa) | **Deprecado** | Manter como redirect | Substituído por modal |

---

## 3. Componentes de Rota Detalhados

### 3.1 LandingPage (`/`)

**Arquivo:** `/var/www/avertum/frontend/src/pages/landing-page.tsx`

**Props:** Nenhuma (usa hooks para auth e plans)

**State Local:**
```typescript
const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
const [plans, setPlans] = useState<Plan[]>([])
```

**Fluxo:**
1. **Mount:** Fetch planos com `PlansService.getPublicPlans()`
2. **Renderização:** Mostra cards de planos com botão "Assinar"
3. **Click "Assinar":**
   ```typescript
   const handleSubscribe = (plan: Plan) => {
     setSelectedPlan(plan)
     setIsCheckoutOpen(true)
   }
   ```
4. **Modal aberto:** Renderiza `<CheckoutModal isOpen={isCheckoutOpen} plan={selectedPlan} />`

**Query Params Tratados:**
```typescript
useEffect(() => {
  const planId = searchParams.get('planId')
  if (planId) {
    const plan = plans.find(p => p.id === planId)
    if (plan) {
      setSelectedPlan(plan)
      setIsCheckoutOpen(true)
    } else {
      toast.error('Plano não encontrado')
    }
  }
}, [searchParams, plans])
```

**Acessibilidade:**
- Botão "Assinar": `aria-label="Assinar plano [nome do plano]"`
- Modal: Gerenciado por HeadlessUI Dialog (focus trap, escape key)

---

### 3.2 CheckoutRedirect (`/checkout`)

**Arquivo:** `/var/www/avertum/frontend/src/pages/checkout-redirect.tsx` **(NOVO)**

**Propósito:** Fallback para links diretos antigos (`/checkout?planId=X`)

**Implementação:**
```typescript
export function CheckoutRedirect() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const planId = searchParams.get('planId')
    if (!planId) {
      toast.error('Plano não especificado')
      navigate('/')
      return
    }

    // Redireciona para landing page com query param
    navigate(`/?planId=${planId}`, { replace: true })
  }, [searchParams, navigate])

  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner />
    </div>
  )
}
```

**Fluxo:**
```mermaid
flowchart TD
    A[User acessa /checkout?planId=X] --> B{planId existe?}
    B -->|Não| C[Redirect / + toast erro]
    B -->|Sim| D[Redirect /?planId=X]
    D --> E[LandingPage detecta planId]
    E --> F[Abre CheckoutModal automaticamente]
```

---

### 3.3 CheckoutModal (Componente)

**Arquivo:** `/var/www/avertum/frontend/src/components/checkout/checkout-modal.tsx` **(NOVO)**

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
const [step, setStep] = useState<1 | 2 | 3>(1)
const [formData, setFormData] = useState<CheckoutFormData>(initialState)
const [submitting, setSubmitting] = useState(false)
```

**Estrutura JSX:**
```tsx
<Dialog open={isOpen} onClose={handleClose}>
  <Transition.Child> {/* Backdrop */}
    <div className="fixed inset-0 bg-black/30" />
  </Transition.Child>

  <Transition.Child> {/* Modal Panel */}
    <Dialog.Panel className="modal-container">
      {/* Header com progress */}
      <CheckoutProgress currentStep={step} />

      {/* Body com steps */}
      {step === 1 && <CheckoutStepOne formData={formData} onChange={...} />}
      {step === 2 && <CheckoutStepTwo formData={formData} onChange={...} />}
      {step === 3 && <CheckoutStepThree formData={formData} plan={selectedPlan} />}

      {/* Footer com botões */}
      <CheckoutFooter
        step={step}
        onBack={() => setStep(step - 1)}
        onNext={handleNext}
        submitting={submitting}
      />
    </Dialog.Panel>
  </Transition.Child>
</Dialog>
```

**Navegação entre steps:**
| Ação | Step Atual | Validação | Próximo Step |
|------|------------|-----------|--------------|
| "Continuar" | 1 | `validateStepOne(formData)` | 2 |
| "Voltar" | 2 | Nenhuma | 1 |
| "Continuar" | 2 | `validateStepTwo(formData)` | 3 |
| "Voltar" | 3 | Nenhuma | 2 |
| "Confirmar" | 3 | `validateStepThree(formData)` | Submit → /login |

**Fechamento do Modal:**
```typescript
const handleClose = () => {
  // Se usuário preencheu dados, confirmar antes de fechar
  if (step > 1 || formData.name || formData.email) {
    if (!window.confirm('Tem certeza? Seus dados serão perdidos.')) {
      return
    }
  }

  // Reset state e fecha
  setStep(1)
  setFormData(initialState)
  onClose()
}
```

---

### 3.4 PlansConfiguration (`/admin/plans`)

**Arquivo:** `/var/www/avertum/frontend/src/features/admin/components/plans-configuration.tsx` **(EXISTENTE)**

**Mudanças Necessárias:**
- **Nenhuma mudança na UI de listagem**
- Apenas navegação para `/admin/plans/new` e `/admin/plans/edit/:id`

---

### 3.5 PlanForm (`/admin/plans/new` e `/admin/plans/edit/:id`)

**Arquivo:** `/var/www/avertum/frontend/src/features/admin/components/plan-form.tsx` **(NOVO ou refatorar existente)**

**Props:**
```typescript
interface PlanFormProps {
  mode: 'create' | 'edit'
  planId?: string // Apenas para mode='edit'
}
```

**Campos do Form:**
```typescript
const formFields = {
  name: string,              // Ex: "profissional-mensal"
  displayName: string,       // Ex: "Profissional Mensal"
  description: string,
  price: number,             // Preço final (ex: 199.00)
  billingCycle: BillingCycle, // NOVO CAMPO: "MONTHLY" | "YEARLY"
  maxUsers: number,
  maxComplaints: number,
  maxDocuments: number,
  maxNpsSurveys: number,
  maxStorageGB: number,
  maxWhatsappSends: number,
  maxActiveCourses: number,
  features: string[],        // Array de features
  trialDays: number,
  popular: boolean,
  enterprise: boolean,
  active: boolean,
}
```

**Validação Zod:**
```typescript
const PlanFormSchema = z.object({
  name: z.string().min(3),
  displayName: z.string().min(3),
  price: z.number().min(0),
  billingCycle: z.enum(['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY']),
  maxUsers: z.number().int().min(1),
  // ...
})
```

**UI para `billingCycle`:**
```tsx
<div>
  <label className="block text-sm font-medium text-gray-700">
    Periodicidade
  </label>
  <select
    value={formData.billingCycle}
    onChange={(e) => setFormData({ ...formData, billingCycle: e.target.value })}
    className="mt-1 block w-full rounded-md border-gray-300"
  >
    <option value="MONTHLY">Mensal</option>
    <option value="QUARTERLY">Trimestral</option>
    <option value="SEMIANNUALLY">Semestral</option>
    <option value="YEARLY">Anual</option>
  </select>
</div>
```

---

## 4. Guardas de Rota (Route Guards)

### 4.1 RequireAuth

**Arquivo:** `/var/www/avertum/frontend/src/components/guards/require-auth.tsx` **(EXISTENTE)**

**Uso:**
```tsx
<Route path="/admin/*" element={<RequireAuth><AdminLayout /></RequireAuth>} />
```

**Lógica:**
- Verifica `auth.token` no context
- Se não autenticado, redirect para `/login`

### 4.2 RequireRole

**Arquivo:** `/var/www/avertum/frontend/src/components/guards/require-role.tsx` **(EXISTENTE)**

**Uso:**
```tsx
<Route
  path="/admin/plans"
  element={
    <RequireAuth>
      <RequireRole role="SUPER_ADMIN">
        <PlansConfiguration />
      </RequireRole>
    </RequireAuth>
  }
/>
```

**Lógica:**
- Verifica `auth.user.role === requiredRole`
- Se não autorizado, redirect para `/dashboard` ou mostra 403

---

## 5. Fluxo de Navegação Completo

### Cenário 1: Usuário assina plano da landing page

```mermaid
sequenceDiagram
    participant User
    participant Landing
    participant Modal
    participant API
    participant Login

    User->>Landing: Acessa /
    Landing->>API: GET /api/plans/public
    API-->>Landing: Plans com billingCycle
    Landing->>User: Mostra cards de planos

    User->>Landing: Clica "Assinar" (Plano X)
    Landing->>Modal: Abre CheckoutModal com selectedPlan

    User->>Modal: Preenche Step 1
    Modal->>Modal: Valida e avança para Step 2

    User->>Modal: Escolhe pagamento
    Modal->>Modal: Valida e avança para Step 3

    User->>Modal: Confirma termos
    Modal->>API: POST /api/checkout
    API-->>Modal: { success, redirectUrl }

    Modal->>Login: Navigate /login
    User->>Login: Faz login com credenciais
    Login->>User: Redirect /dashboard
```

### Cenário 2: Usuário usa link direto antigo

```mermaid
sequenceDiagram
    participant User
    participant Redirect
    participant Landing
    participant Modal

    User->>Redirect: Acessa /checkout?planId=X
    Redirect->>Redirect: Detecta planId
    Redirect->>Landing: Navigate /?planId=X (replace)

    Landing->>Landing: useEffect detecta planId na query
    Landing->>Landing: Busca plano nos plans[]
    Landing->>Modal: Abre CheckoutModal com plan encontrado

    Note right of Modal: Fluxo normal de checkout
```

### Cenário 3: Admin cria novo plano com periodicidade

```mermaid
sequenceDiagram
    participant Admin
    participant PlansList
    participant PlanForm
    participant API

    Admin->>PlansList: Acessa /admin/plans
    PlansList->>API: GET /api/admin/plans
    API-->>PlansList: Lista de planos

    Admin->>PlansList: Clica "Novo Plano"
    PlansList->>PlanForm: Navigate /admin/plans/new

    Admin->>PlanForm: Preenche dados
    Admin->>PlanForm: Seleciona billingCycle: "MONTHLY"
    Admin->>PlanForm: Clica "Salvar"

    PlanForm->>API: POST /api/admin/plans
    API-->>PlanForm: { success, plan }

    PlanForm->>PlansList: Navigate /admin/plans (redirect)
    PlansList->>Admin: Mostra toast "Plano criado"
```

---

## 6. Query Parameters

### 6.1 Landing Page (`/`)

| Param | Tipo | Obrigatório | Descrição | Exemplo |
|-------|------|-------------|-----------|---------|
| `planId` | string (cuid) | Não | ID do plano para abrir checkout automaticamente | `/?planId=plan_abc123` |

**Comportamento:**
- Se `planId` existe: Busca plano, abre modal
- Se `planId` inválido: Toast erro, ignora param

### 6.2 Checkout Redirect (`/checkout`)

| Param | Tipo | Obrigatório | Descrição | Exemplo |
|-------|------|-------------|-----------|---------|
| `planId` | string (cuid) | **Sim** | ID do plano para checkout | `/checkout?planId=plan_abc123` |

**Comportamento:**
- Se `planId` falta: Redirect `/` + toast erro
- Se `planId` existe: Redirect `/?planId=X`

---

## 7. Redirects e Fallbacks

### 7.1 Após Checkout Bem-Sucedido

**Origem:** `CheckoutModal` (após POST /api/checkout)

**Destino:** `/login` (sempre)

**Motivo:** Usuário precisa fazer login com credenciais criadas no checkout

**Código:**
```typescript
const result = await paymentApi.checkout(checkoutData)

if (result.success) {
  toast.success('Conta criada com sucesso!')
  navigate('/login', {
    state: { email: formData.email } // Pre-preenche email
  })
}
```

### 7.2 Após Login Bem-Sucedido

**Origem:** `LoginPage`

**Destino:** `/dashboard` (rota protegida do tenant)

### 7.3 Usuário Não Autenticado em Rota Protegida

**Origem:** Qualquer rota `/admin/*` sem auth

**Destino:** `/login` (com `redirect` query param)

**Exemplo:** `/admin/plans` → `/login?redirect=/admin/plans`

**Após login:** Redirect de volta para rota original

---

## 8. Estado de Carregamento (Loading States)

### 8.1 Landing Page - Carregando Planos

```tsx
{plansLoading ? (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    {[1, 2, 3].map(i => <PlanCardSkeleton key={i} />)}
  </div>
) : (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    {plans.map(plan => <PlanCard key={plan.id} plan={plan} />)}
  </div>
)}
```

### 8.2 CheckoutModal - Submetendo Checkout

```tsx
<button
  type="submit"
  disabled={submitting}
  className="btn-primary"
>
  {submitting ? (
    <>
      <Spinner className="mr-2" />
      Processando...
    </>
  ) : (
    'Confirmar Assinatura'
  )}
</button>
```

### 8.3 CheckoutRedirect - Redirecionando

```tsx
<div className="min-h-screen flex flex-col items-center justify-center">
  <Spinner size="lg" />
  <p className="mt-4 text-gray-600">Redirecionando...</p>
</div>
```

---

## 9. Error States

### 9.1 Plano Não Encontrado (Landing Page)

**Cenário:** `/?planId=invalid_id`

**UI:**
```tsx
useEffect(() => {
  const planId = searchParams.get('planId')
  if (planId) {
    const plan = plans.find(p => p.id === planId)
    if (!plan) {
      toast.error('Plano não encontrado. Por favor, selecione um plano disponível.')
      // Não abre modal
    }
  }
}, [searchParams, plans])
```

### 9.2 Erro ao Submeter Checkout

**Cenário:** API retorna 400/500

**UI:**
```tsx
try {
  await paymentApi.checkout(data)
} catch (error: any) {
  const message = error.response?.data?.message || 'Erro ao processar pagamento'
  toast.error(message)

  // Mantém modal aberto no Step 3 para retry
  setSubmitting(false)
}
```

### 9.3 Network Error

**Cenário:** Perda de conexão

**UI:**
```tsx
catch (error: any) {
  if (error.code === 'ERR_NETWORK') {
    toast.error('Sem conexão com a internet. Verifique sua conexão e tente novamente.')
  }
}
```

---

## 10. Responsividade do Modal

### 10.1 Mobile (< 640px)

```tsx
<Dialog.Panel className="
  w-[95vw]           /* 95% da largura */
  max-h-[90vh]       /* 90% da altura */
  overflow-y-auto    /* Scroll vertical */
  rounded-lg
  p-4                /* Padding reduzido */
">
```

**Ajustes:**
- Steps horizontais viram verticais
- Botões "Voltar" e "Continuar" ocupam largura total
- Font sizes reduzidos (text-sm → text-xs)

### 10.2 Tablet (640px - 1024px)

```tsx
<Dialog.Panel className="
  sm:w-11/12         /* 91% da largura */
  md:w-4/5           /* 80% da largura */
  max-h-[85vh]
  p-6
">
```

### 10.3 Desktop (> 1024px)

```tsx
<Dialog.Panel className="
  lg:w-2/3           /* 66% da largura */
  lg:max-w-4xl       /* Máximo 896px */
  max-h-[80vh]
  p-8
">
```

---

## 11. Acessibilidade por Rota

### Landing Page

- ✅ Skip link para conteúdo principal
- ✅ Botões "Assinar" com `aria-label` descritivo
- ✅ Cards de planos com `role="article"`

### CheckoutModal

- ✅ `role="dialog"` e `aria-modal="true"`
- ✅ `aria-labelledby` aponta para título do modal
- ✅ Focus trap (gerenciado por HeadlessUI)
- ✅ Escape fecha modal (com confirmação)
- ✅ Anúncio de mudança de step: `<div role="status" aria-live="polite">`

### PlanForm (Admin)

- ✅ Labels associados a inputs via `htmlFor`
- ✅ Erros de validação com `aria-describedby`
- ✅ Select de `billingCycle` com label descritivo

---

## 12. Performance: Lazy Loading

### Landing Page

```tsx
// CheckoutModal carregado sob demanda
const CheckoutModal = lazy(() => import('@/components/checkout/checkout-modal'))

// No JSX:
{isCheckoutOpen && (
  <Suspense fallback={<LoadingSpinner />}>
    <CheckoutModal isOpen={isCheckoutOpen} onClose={...} plan={selectedPlan} />
  </Suspense>
)}
```

**Benefício:** Bundle da landing page reduz ~50KB (CheckoutModal é pesado)

### Admin Routes

```tsx
const PlansConfiguration = lazy(() => import('@/features/admin/components/plans-configuration'))
const PlanForm = lazy(() => import('@/features/admin/components/plan-form'))

// Em routes:
<Route path="/admin/plans" element={<Suspense><PlansConfiguration /></Suspense>} />
```

---

## 13. Testes de Rotas

### Teste E2E: Fluxo Completo de Checkout

```typescript
test('user can complete checkout from landing page', async ({ page }) => {
  // 1. Acessa landing page
  await page.goto('/')
  await expect(page).toHaveTitle(/OdontoGest Pro/)

  // 2. Clica em "Assinar" no plano Profissional
  await page.click('button:has-text("Assinar"):near(:text("Profissional"))')

  // 3. Valida que modal abriu
  await expect(page.locator('[role="dialog"]')).toBeVisible()
  await expect(page.locator('text=Passo 1 de 3')).toBeVisible()

  // 4. Preenche Step 1
  await page.fill('input[name="name"]', 'Clínica Teste')
  await page.fill('input[name="email"]', 'teste@clinica.com')
  // ...
  await page.click('button:has-text("Continuar")')

  // 5. Valida Step 2
  await expect(page.locator('text=Passo 2 de 3')).toBeVisible()
  await expect(page.locator('text=Plano Mensal')).toBeVisible() // ← Periodicidade read-only
  await page.click('text=Cartão de Crédito')
  await page.click('button:has-text("Continuar")')

  // 6. Valida Step 3
  await expect(page.locator('text=Passo 3 de 3')).toBeVisible()
  await page.check('input[name="acceptTerms"]')
  await page.check('input[name="acceptPrivacy"]')
  await page.click('button:has-text("Confirmar Assinatura")')

  // 7. Valida redirect para login
  await page.waitForURL('/login')
  await expect(page.locator('input[name="email"]')).toHaveValue('teste@clinica.com')
})
```

### Teste E2E: Link Direto para Checkout

```typescript
test('direct link to /checkout redirects to landing with modal', async ({ page }) => {
  // 1. Acessa /checkout?planId=X
  await page.goto('/checkout?planId=plan_profissional_mensal')

  // 2. Valida redirect para landing
  await page.waitForURL(/\/?planId=/)

  // 3. Valida que modal abriu automaticamente
  await expect(page.locator('[role="dialog"]')).toBeVisible()
  await expect(page.locator('text=Profissional')).toBeVisible()
})
```

### Teste E2E: Fechar Modal com Confirmação

```typescript
test('closing modal with data prompts confirmation', async ({ page }) => {
  await page.goto('/')
  await page.click('button:has-text("Assinar")')

  // Preenche dados
  await page.fill('input[name="name"]', 'Teste')

  // Tenta fechar com Escape
  page.on('dialog', dialog => {
    expect(dialog.message()).toContain('Tem certeza')
    dialog.accept() // Confirma fechamento
  })
  await page.keyboard.press('Escape')

  // Valida que modal fechou
  await expect(page.locator('[role="dialog"]')).not.toBeVisible()
})
```

---

## 14. Configuração de Rotas (React Router v6)

### Arquivo: `/var/www/avertum/frontend/src/App.tsx` (ou routes.tsx)

```tsx
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { LandingPage } from './pages/landing-page'
import { CheckoutRedirect } from './pages/checkout-redirect'
import { LoginPage } from './pages/login-page'
import { PlansConfiguration } from './features/admin/components/plans-configuration'
import { PlanForm } from './features/admin/components/plan-form'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/checkout" element={<CheckoutRedirect />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Admin Routes */}
        <Route
          path="/admin/plans"
          element={
            <RequireAuth>
              <RequireRole role="SUPER_ADMIN">
                <PlansConfiguration />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/plans/new"
          element={
            <RequireAuth>
              <RequireRole role="SUPER_ADMIN">
                <PlanForm mode="create" />
              </RequireRole>
            </RequireAuth>
          }
        />
        <Route
          path="/admin/plans/edit/:id"
          element={
            <RequireAuth>
              <RequireRole role="SUPER_ADMIN">
                <PlanForm mode="edit" />
              </RequireRole>
            </RequireAuth>
          }
        />

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}
```

---

## 15. Resumo de Dependências de Rotas

| Rota | Depende de | Bloqueia |
|------|-----------|----------|
| `/` (Landing) | API `/api/plans/public` retornar `billingCycle` | Nenhum |
| `/checkout` (Redirect) | Landing page existir | Nenhum |
| CheckoutModal | API `/api/checkout` aceitar payload sem `billingCycle` | Submissão de checkout |
| `/admin/plans/new` | Backend `billingCycle` no Prisma | Criação de planos novos |
| `/admin/plans/edit/:id` | Backend `billingCycle` no Prisma | Edição de planos existentes |

---

## 16. Checklist de Implementação

### Landing Page
- [ ] Adicionar state `isCheckoutOpen` e `selectedPlan`
- [ ] Implementar handler `handleSubscribe(plan)`
- [ ] Adicionar `useEffect` para detectar `planId` na query string
- [ ] Renderizar `CheckoutModal` com `Suspense`
- [ ] Testar abertura do modal ao clicar "Assinar"

### CheckoutRedirect
- [ ] Criar arquivo `checkout-redirect.tsx`
- [ ] Implementar lógica de redirect com `useNavigate`
- [ ] Adicionar validação de `planId`
- [ ] Testar redirect de `/checkout?planId=X` para `/?planId=X`

### CheckoutModal
- [ ] Criar componente base com HeadlessUI Dialog
- [ ] Implementar navegação entre steps
- [ ] Adicionar confirmação antes de fechar
- [ ] Testar responsividade (mobile, tablet, desktop)
- [ ] Testar acessibilidade (keyboard, screen reader)

### PlanForm (Admin)
- [ ] Adicionar campo `billingCycle` no form
- [ ] Atualizar schema Zod de validação
- [ ] Adicionar select com opções (MONTHLY, QUARTERLY, etc)
- [ ] Testar criação de plano com `billingCycle`
- [ ] Testar edição de plano existente

### Rotas (React Router)
- [ ] Adicionar rota `/checkout` para CheckoutRedirect
- [ ] Adicionar rotas admin `/admin/plans/new` e `/admin/plans/edit/:id`
- [ ] Configurar guardas RequireAuth e RequireRole
- [ ] Testar navegação completa (landing → modal → login → dashboard)

---

**Próximo documento:** `component-tree.md` (Hierarquia detalhada de componentes)
