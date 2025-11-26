# Plano de Arquitetura Frontend: Refatoração do Fluxo de Checkout

**Data:** 2025-11-02
**Versão:** 1.0
**Autor:** Frontend Architect
**Status:** Em análise

---

## Executive Summary

### Decisões Arquiteturais Chave

1. **Transformar checkout de página completa para modal centralizado** usando HeadlessUI Dialog
2. **Remover seleção de periodicidade do usuário** - periodicidade agora é propriedade fixa do plano no backend
3. **Simplificar cálculo de preços** - backend retorna preço final baseado no `billingCycle` do plano
4. **Manter estrutura de 3 steps** mas com UI modal responsiva (90% mobile, 70% desktop)
5. **Adicionar campo `billingCycle` na administração de planos** para super admins definirem periodicidade

### Componentes Principais

- `CheckoutModal` (NOVO) - Modal principal com steps
- `CheckoutStepOne` - Dados da clínica (refatorado)
- `CheckoutStepTwo` - Forma de pagamento (simplificado)
- `CheckoutStepThree` - Confirmação (adaptado)
- `PlanSummaryCard` - Resumo lateral do plano (adaptado)

### Tecnologias e Padrões

- **Modal:** HeadlessUI Dialog com Transition
- **Forms:** React Hook Form + Zod (mantido)
- **State:** useState local + React Query para mutação
- **Estilo:** TailwindCSS com classes responsivas
- **Validação:** Zod schemas reutilizados

### Riscos Destacados

1. **MÉDIO:** Mudança no modelo de dados do Plan (backend precisa adicionar `billingCycle`)
2. **BAIXO:** Migração de página para modal pode afetar SEO (mas checkout não precisa indexação)
3. **BAIXO:** Usuários com link direto para `/checkout?planId=X` precisam ser redirecionados

### Próximos Passos

1. Validar contrato de API com backend (campo `billingCycle` no Plan)
2. Criar componente `CheckoutModal` com HeadlessUI
3. Refatorar steps para remover seleção de periodicidade
4. Adicionar campo `billingCycle` no admin de planos
5. Testar fluxo completo em mobile e desktop

---

## 1. Visão Geral da Feature

### Contexto

O fluxo de checkout atual está implementado como uma **página completa** (`/checkout`) onde o usuário:
1. Preenche dados da clínica (Step 1)
2. Escolhe **periodicidade de cobrança** (mensal/trimestral/semestral/anual) e forma de pagamento (Step 2)
3. Confirma a assinatura (Step 3)

### Problema

- **Periodicidade selecionada pelo usuário:** Cria complexidade no cálculo de preços (descontos de 5%, 10%, 20%)
- **Página inteira para checkout:** Navegação pesada, dificulta retorno rápido à landing page
- **Cálculo de preço no frontend:** Duplicação de lógica entre frontend e backend

### Solução Proposta

**Transformar checkout em modal com periodicidade pré-definida:**

1. **Planos com periodicidade fixa:** Admin define no backend se o plano é "Mensal" ou "Anual"
2. **Modal em vez de página:** Experiência mais fluida, sem navegação completa
3. **Preço final vem do backend:** Elimina cálculos complexos no frontend
4. **3 steps mantidos:** Fluxo familiar para o usuário

### Benefícios

- **Simplicidade:** Usuário não precisa escolher periodicidade
- **Performance:** Modal mais leve que página completa
- **Manutenção:** Lógica de pricing centralizada no backend
- **UX:** Transição suave sem perder contexto da landing page

---

## 2. Decisões Arquiteturais e Trade-offs

### 2.1 Modal vs Página Completa

**Decisão:** Migrar de página (`/checkout`) para modal (`CheckoutModal`)

**Justificativa:**
- Mantém contexto visual da landing page
- Reduz tempo de carregamento (sem full page reload)
- Melhora fluxo de "voltar" (fechar modal vs back navigation)

**Trade-offs:**
- ❌ SEO: Checkout não é mais indexável (aceitável - não precisa)
- ❌ Deep linking: URLs diretos precisam abrir modal programaticamente
- ✅ UX: Transição mais fluida e moderna
- ✅ Performance: Menos overhead de navegação

**Mitigação:**
- Manter rota `/checkout` como fallback que abre modal automaticamente
- Adicionar query param `?modal=true` para forçar abertura

### 2.2 Periodicidade Fixa vs Seleção Dinâmica

**Decisão:** Remover seleção de periodicidade do checkout, tornar propriedade do plano

**Justificativa:**
- Simplifica decisão do usuário (um plano = um preço)
- Elimina lógica complexa de descontos progressivos
- Alinha com modelo comum de SaaS (Stripe, Shopify, etc)

**Trade-offs:**
- ❌ Flexibilidade: Usuário não pode escolher "pagar anual" no checkout
- ❌ Backend: Precisa adicionar campo `billingCycle` no model Plan
- ✅ Simplicidade: Pricing transparente e direto
- ✅ Manutenção: Uma fonte de verdade para preços

**Mitigação:**
- Admin pode criar múltiplas variantes do mesmo plano (ex: "Profissional Mensal", "Profissional Anual")
- Landing page pode mostrar toggle Mensal/Anual que filtra planos

### 2.3 State Management

**Decisão:** Manter state local (useState) dentro do modal, usar React Query para submissão

**Justificativa:**
- Estado efêmero (só existe durante checkout)
- Não precisa persistência global (Zustand)
- React Query já gerencia server state (validação, erro, loading)

**Trade-offs:**
- ✅ Simplicidade: Sem overhead de store global
- ✅ Performance: State local é mais rápido
- ❌ Debuggability: Redux DevTools não funciona

**Mitigação:**
- Adicionar logs estruturados em cada step
- useReducer se state ficar muito complexo

---

## 3. Tecnologias e Justificativas

### 3.1 HeadlessUI Dialog

**Por quê:**
- Acessibilidade (WCAG 2.1 AA) built-in
- Gerencia foco, escape key, backdrop automaticamente
- Já usado no projeto (consistência)

**Alternativas consideradas:**
- Radix UI Dialog: Muito similar, mas HeadlessUI já está no package.json
- Modal customizado: Reinventar a roda (acessibilidade complexa)

### 3.2 React Hook Form + Zod

**Por quê:**
- Já usado no CheckoutPage atual
- Validação declarativa e type-safe
- Performance otimizada (uncontrolled fields)

**Reutilização:**
- Schemas de validação podem ser reutilizados integralmente
- Apenas adaptar para remover `billingCycle` do form

### 3.3 TailwindCSS Responsive Classes

**Por quê:**
- Mobile-first approach (obrigatório no projeto)
- Classes `sm:w-11/12 lg:w-2/3` para modal responsivo
- Dark mode com `dark:` prefix

**Breakpoints:**
- Mobile (default): Modal 95% largura, padding reduzido
- Tablet (sm/md): Modal 85% largura
- Desktop (lg+): Modal 70% largura, max 800px

---

## 4. Estrutura de Dados

### 4.1 Modelo Plan (Backend)

**ANTES (Prisma schema atual):**
```prisma
model Plan {
  id               String   @id @default(cuid())
  name             String   @unique
  displayName      String
  description      String?
  pricingOptions   Json     // { MONTHLY: 99, YEARLY: 999 }
  defaultCycle     String   @default("MONTHLY")
  // ...
}
```

**DEPOIS (Proposta):**
```prisma
model Plan {
  id               String       @id @default(cuid())
  name             String       @unique
  displayName      String
  description      String?
  price            Float        // Preço final (ex: 99.00)
  billingCycle     BillingCycle // MONTHLY | YEARLY
  currency         String       @default("BRL")
  // ...
}

enum BillingCycle {
  MONTHLY
  QUARTERLY
  SEMIANNUALLY
  YEARLY
}
```

**Impacto:**
- Backend precisa criar migration para adicionar `billingCycle`
- Remover campo `pricingOptions` (ou deprecar gradualmente)
- API `/api/plans/public` retorna `billingCycle` junto com `price`

### 4.2 Contrato API GET /api/plans/public

**Response Body:**
```typescript
{
  "success": true,
  "data": [
    {
      "id": "plan_123",
      "name": "profissional",
      "displayName": "Profissional",
      "description": "Plano para clínicas de médio porte",
      "price": 199.00,              // Preço final (sem cálculos)
      "billingCycle": "MONTHLY",    // NOVO campo
      "currency": "BRL",
      "maxUsers": 10,
      "maxComplaints": 500,
      "features": ["Suporte 24/7", "API access"],
      "popular": true,
      "active": true
    }
  ]
}
```

### 4.3 Contrato API POST /api/checkout

**Request Body ANTES:**
```typescript
{
  "planId": "plan_123",
  "billingCycle": "monthly",     // Usuário escolhe
  "paymentMethod": "CREDIT_CARD",
  // ...
}
```

**Request Body DEPOIS:**
```typescript
{
  "planId": "plan_123",
  // billingCycle removido (vem do plano)
  "paymentMethod": "CREDIT_CARD",
  // ...
}
```

Backend busca o `billingCycle` do plano automaticamente.

---

## 5. Fluxo de Dados

### 5.1 Carregamento de Planos

```mermaid
sequenceDiagram
    participant User
    participant LandingPage
    participant API
    participant DB

    User->>LandingPage: Acessa landing page
    LandingPage->>API: GET /api/plans/public
    API->>DB: SELECT * FROM plans WHERE active=true
    DB-->>API: Plans with billingCycle
    API-->>LandingPage: { data: [...plans] }
    LandingPage->>User: Renderiza cards de planos
    User->>LandingPage: Clica "Assinar" no plano
    LandingPage->>CheckoutModal: Abre modal com selectedPlan
```

### 5.2 Fluxo de Checkout (3 Steps)

```mermaid
stateDiagram-v2
    [*] --> Step1_Dados
    Step1_Dados --> Step2_Pagamento: Validação OK
    Step2_Pagamento --> Step1_Dados: Voltar
    Step2_Pagamento --> Step3_Confirmacao: Validação OK
    Step3_Confirmacao --> Step2_Pagamento: Voltar
    Step3_Confirmacao --> Submitting: Confirmar
    Submitting --> Success: 200 OK
    Submitting --> Error: 4xx/5xx
    Success --> [*]: Redirect /login ou /setup
    Error --> Step3_Confirmacao: Retry
```

### 5.3 Integração com Backend

```mermaid
flowchart TD
    A[User preenche Step 3] --> B{Validar termos}
    B -->|Aceito| C[POST /api/checkout]
    B -->|Não aceito| D[Mostrar erro]
    C --> E{Status code?}
    E -->|200| F[Tenant + User criados]
    E -->|400| G[Erro validação]
    E -->|409| H[Email já existe]
    E -->|5xx| I[Erro servidor]
    F --> J[Redirect /login]
    G --> K[Mostrar erro no form]
    H --> K
    I --> K
```

---

## 6. Estratégia de Migração

### Fase 1: Backend (Prerequisite)

1. **Database Migration:**
   ```sql
   ALTER TABLE plans ADD COLUMN billing_cycle VARCHAR(20) DEFAULT 'MONTHLY';
   ALTER TABLE plans ADD COLUMN price DECIMAL(10,2);
   -- Migrar dados de pricingOptions.MONTHLY para price
   -- Definir billing_cycle baseado em lógica de negócio
   ```

2. **API Adaptation:**
   - Atualizar `GET /api/plans/public` para incluir `billingCycle`
   - Atualizar `POST /api/checkout` para ler `billingCycle` do plano

3. **Admin Panel:**
   - Adicionar campo `billingCycle` no form de criar/editar plano

### Fase 2: Frontend (Implementação)

1. **Criar CheckoutModal:**
   - Estrutura base com HeadlessUI Dialog
   - Props: `isOpen`, `onClose`, `selectedPlan`

2. **Refatorar Steps:**
   - Step 1: Manter como está
   - Step 2: Remover seleção de `billingCycle` (linhas 1127-1149)
   - Step 3: Adaptar resumo para mostrar periodicidade do plano

3. **Integrar Landing Page:**
   - Botão "Assinar" abre modal
   - Passar `plan` como prop

4. **Deprecar CheckoutPage:**
   - Manter rota `/checkout` como fallback
   - Redirecionar para landing + abrir modal

### Fase 3: Testes e Deploy

1. **Testes unitários:**
   - CheckoutModal rendering
   - Form validation em cada step

2. **Testes E2E (Playwright):**
   - Fluxo completo de checkout (3 steps)
   - Edge cases (plano grátis, erro de pagamento)

3. **Deploy faseado:**
   - Backend primeiro (backward compatible)
   - Frontend depois (com feature flag se necessário)

---

## 7. Riscos e Mitigação

### Risco 1: Usuários com links diretos para `/checkout?planId=X`

**Probabilidade:** ALTA
**Impacto:** MÉDIO

**Mitigação:**
- Manter rota `/checkout` existente
- Detectar `planId` na query string
- Redirecionar para landing page e abrir modal automaticamente

**Código:**
```typescript
// Em landing-page.tsx
useEffect(() => {
  const planId = searchParams.get('planId')
  if (planId) {
    const plan = plans.find(p => p.id === planId)
    if (plan) {
      setSelectedPlan(plan)
      setIsCheckoutOpen(true)
    }
  }
}, [searchParams, plans])
```

### Risco 2: Backend não implementa `billingCycle` a tempo

**Probabilidade:** BAIXA
**Impacto:** BLOQUEANTE

**Mitigação:**
- Criar mock temporário no frontend:
```typescript
const mockPlan = {
  ...plan,
  billingCycle: 'MONTHLY' // fallback
}
```
- Coordenar com backend architect antes de iniciar implementação

### Risco 3: Modal não funciona bem em mobile

**Probabilidade:** BAIXA
**Impacto:** ALTO

**Mitigação:**
- Testar em dispositivos reais desde o início
- Usar classes TailwindCSS específicas:
  - `max-h-[90vh] overflow-y-auto` para scroll
  - `touch-action: manipulation` para touch gestures
  - Testar em iOS Safari (quirks de viewport)

### Risco 4: Perda de dados ao fechar modal acidentalmente

**Probabilidade:** MÉDIA
**Impacto:** ALTO

**Mitigação:**
- Adicionar confirmação antes de fechar:
```typescript
const handleClose = () => {
  if (step > 1 && formData.name) {
    if (confirm('Tem certeza? Seus dados serão perdidos.')) {
      onClose()
    }
  } else {
    onClose()
  }
}
```
- Opcional: Salvar draft no localStorage

---

## 8. Assumptions (Premissas)

1. **Backend adiciona campo `billingCycle` no Plan antes da implementação frontend**
2. **Admin pode criar múltiplos planos da mesma "tier" com periodicidades diferentes** (ex: "Pro Mensal" e "Pro Anual")
3. **Landing page terá toggle Mensal/Anual que filtra planos** (não implementado nesta feature, mas futuro)
4. **Usuários free trials não são afetados** (planos grátis não têm billing cycle)
5. **Checkout modal é compatível com IE11** (FALSO - projeto usa React 18, não suporta IE11)
6. **API de pagamento (ASAAS) aceita billing cycle no nível do plano** (backend valida)

---

## 9. Performance e Otimizações

### 9.1 Code Splitting

Carregar modal sob demanda:
```typescript
const CheckoutModal = lazy(() => import('./components/checkout-modal'))

// Em landing-page.tsx
{isCheckoutOpen && (
  <Suspense fallback={<LoadingSpinner />}>
    <CheckoutModal isOpen={isCheckoutOpen} onClose={...} />
  </Suspense>
)}
```

**Benefício:** Reduz bundle inicial em ~50KB (estimativa)

### 9.2 Memoization

Evitar re-renders desnecessários:
```typescript
const PlanSummaryCard = memo(({ plan, pricing }) => {
  // ...
})
```

### 9.3 Prefetch de Planos

Landing page já carrega planos no mount (useEffect), mas pode adicionar prefetch:
```typescript
// Em App.tsx ou router
<link rel="prefetch" href="/api/plans/public" />
```

---

## 10. Acessibilidade (WCAG 2.1 AA)

### Modal

- ✅ **Focus trap:** HeadlessUI gerencia automaticamente
- ✅ **Escape key:** Fecha modal
- ✅ **Backdrop click:** Fecha modal (com confirmação se dados preenchidos)
- ✅ **ARIA labels:** `role="dialog"`, `aria-modal="true"`, `aria-labelledby`

### Navegação por Teclado

- ✅ Tab order natural (Step 1 → Step 2 → Step 3)
- ✅ Botões "Voltar" e "Continuar" navegáveis
- ✅ Enter submete form em cada step

### Screen Readers

- ✅ Anunciar mudanças de step: `aria-live="polite"`
- ✅ Labels descritivos: "Passo 1 de 3: Dados da Clínica"
- ✅ Erros de validação anunciados: `aria-describedby` para mensagens

### Contraste de Cores

- ✅ Botões primários: Blue 600 (contraste 4.5:1)
- ✅ Texto em fundos claros: Gray 900 (contraste 7:1)
- ✅ Dark mode: Validar contraste invertido

---

## 11. Testes

### Unit Tests (Vitest + Testing Library)

```typescript
describe('CheckoutModal', () => {
  it('renders step 1 on open', () => {
    render(<CheckoutModal isOpen={true} selectedPlan={mockPlan} />)
    expect(screen.getByText(/Dados da Clínica/i)).toBeInTheDocument()
  })

  it('validates email format', async () => {
    // ...
  })

  it('advances to step 2 on valid step 1', async () => {
    // ...
  })

  it('displays plan billing cycle as read-only', () => {
    // Verifica que não há select de periodicidade
  })
})
```

### E2E Tests (Playwright)

```typescript
test('complete checkout flow', async ({ page }) => {
  await page.goto('/')
  await page.click('text=Assinar') // Abre modal

  // Step 1
  await page.fill('input[name="name"]', 'Clínica Teste')
  await page.fill('input[name="email"]', 'teste@clinica.com')
  // ...
  await page.click('button:has-text("Continuar")')

  // Step 2
  await page.click('text=Cartão de Crédito')
  await page.fill('input[name="cardNumber"]', '4111 1111 1111 1111')
  // ...
  await page.click('button:has-text("Continuar")')

  // Step 3
  await page.check('input[type="checkbox"][name="acceptTerms"]')
  await page.check('input[type="checkbox"][name="acceptPrivacy"]')
  await page.click('button:has-text("Confirmar")')

  // Validar redirect
  await expect(page).toHaveURL('/login')
})
```

---

## 12. Critérios de Aceite

### Funcional

- [ ] Modal abre ao clicar em "Assinar" na landing page
- [ ] Modal mostra 3 steps distintos com progresso visual
- [ ] Step 1 valida dados da clínica (nome, email, CPF/CNPJ, telefone)
- [ ] Step 2 mostra forma de pagamento SEM seleção de periodicidade
- [ ] Step 2 mostra periodicidade do plano como read-only (ex: "Plano Mensal")
- [ ] Step 3 mostra resumo correto com preço final do plano
- [ ] Submissão cria tenant + user no backend
- [ ] Redirect para `/login` após sucesso
- [ ] Errors de validação são mostrados inline

### Não-Funcional

- [ ] Modal responsivo (funciona em mobile 320px+)
- [ ] Navegação por teclado funciona (Tab, Enter, Escape)
- [ ] Screen readers anunciam steps e erros
- [ ] Loading states visíveis durante submissão
- [ ] Modal fecha com Escape ou backdrop click (com confirmação)
- [ ] Contraste de cores WCAG AA (verificar com axe-core)

### Backend Dependencies

- [ ] API `/api/plans/public` retorna campo `billingCycle`
- [ ] API `/api/checkout` aceita payload sem `billingCycle` (usa do plano)
- [ ] Admin panel tem campo para definir `billingCycle` ao criar plano

---

## 13. Timeline Estimado

### Fase 1: Backend (2-3 dias)
- [ ] Migration Prisma: 1 dia
- [ ] Atualizar endpoints: 1 dia
- [ ] Testes backend: 1 dia

### Fase 2: Frontend (3-4 dias)
- [ ] Criar CheckoutModal base: 1 dia
- [ ] Refatorar steps (remover billing cycle): 1 dia
- [ ] Integrar landing page: 0.5 dia
- [ ] Testes E2E: 1 dia
- [ ] Fixes e polish: 0.5 dia

### Fase 3: QA e Deploy (1-2 dias)
- [ ] Testes manuais em devices: 0.5 dia
- [ ] Ajustes de acessibilidade: 0.5 dia
- [ ] Deploy staging: 0.5 dia
- [ ] Deploy produção: 0.5 dia

**Total estimado:** 6-9 dias úteis

---

## 14. Referências Técnicas

- [HeadlessUI Dialog](https://headlessui.com/react/dialog)
- [React Hook Form](https://react-hook-form.com/)
- [Zod](https://zod.dev/)
- [TailwindCSS Responsive Design](https://tailwindcss.com/docs/responsive-design)
- [WCAG 2.1 AA Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Prisma Migrations](https://www.prisma.io/docs/concepts/components/prisma-migrate)

---

## Notas Finais

**Pontos de Atenção:**
1. Coordenar com backend architect ANTES de iniciar implementação
2. Validar contrato de API em staging antes de deploy
3. Garantir que admin panel está atualizado com campo `billingCycle`
4. Testar fluxo completo em iOS Safari (quirks de modal)

**Próximos Documentos:**
- `routes-and-views.md` - Estrutura de rotas e navegação
- `component-tree.md` - Hierarquia de componentes
- `state-strategy.md` - Gerenciamento de estado
- `a11y.md` - Checklist detalhado de acessibilidade

---

**Aprovação necessária de:**
- [ ] Product Owner (validar remoção de seleção de periodicidade)
- [ ] Backend Architect (validar contrato de API)
- [ ] UX Designer (validar modal vs página)
- [ ] Tech Lead (validar arquitetura geral)
