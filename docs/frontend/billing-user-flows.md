# Fluxos de Usuário: Billing Page

**Autor:** Frontend Architect
**Data:** 2025-11-14
**Versão:** 1.0.0

---

## Índice

1. [Fluxo 1: Visualizar Plano Atual](#fluxo-1-visualizar-plano-atual)
2. [Fluxo 2: Upgrade de Plano (PIX)](#fluxo-2-upgrade-de-plano-pix)
3. [Fluxo 3: Upgrade de Plano (Cartão)](#fluxo-3-upgrade-de-plano-cartão)
4. [Fluxo 4: Pagar Fatura Vencida](#fluxo-4-pagar-fatura-vencida)
5. [Fluxo 5: Bloqueio por Inadimplência](#fluxo-5-bloqueio-por-inadimplência)
6. [Fluxo 6: Ver Histórico de Pagamentos](#fluxo-6-ver-histórico-de-pagamentos)

---

## Fluxo 1: Visualizar Plano Atual

**Persona:** ADMIN da clínica
**Objetivo:** Ver detalhes do plano atual e uso

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant P as ClinicBillingPage
    participant API as Backend API

    U->>P: Acessa /clinic/billing
    activate P
    P->>API: GET /billing/current-plan
    activate API
    API-->>P: { plan, subscription, usage }
    deactivate API

    P->>API: GET /billing/pending-invoices
    activate API
    API-->>P: { invoices[], totalOverdue, countOverdue }
    deactivate API

    alt Tem faturas vencidas
        P->>U: Exibe OverdueInvoicesAlert
    else Sem faturas vencidas
        P->>U: Exibe tabs normais
    end

    P->>U: Renderiza CurrentPlanCard
    P->>U: Renderiza UsageLimitsCard

    U->>P: Visualiza dados
    deactivate P
```

### Passos

1. ADMIN clica no menu "Planos e Pagamentos"
2. Sistema carrega dados do plano atual
3. Sistema carrega dados de uso
4. Sistema verifica faturas vencidas
5. **Se houver faturas vencidas:**
   - Exibe alerta vermelho fixo no topo
   - Badge vermelho na tab "Faturas"
6. **Se não houver faturas:**
   - Exibe tabs normais
7. Exibe card do plano atual (nome, preço, próxima cobrança)
8. Exibe card de uso com progress bars

### Screenshots/Wireframes

```
┌──────────────────────────────────────────────────────────┐
│ Planos e Pagamentos                                      │
├──────────────────────────────────────────────────────────┤
│                                                          │
│ [Meu Plano] [Histórico] [Faturas (2)]                   │
│                                                          │
│ ┌────────────────────┐  ┌────────────────────┐          │
│ │ Plano Atual        │  │ Uso do Plano       │          │
│ │                    │  │                    │          │
│ │ Premium      [✓]   │  │ Usuários   █████   │          │
│ │ R$ 199,90/mês      │  │ 5/10 (50%)         │          │
│ │                    │  │                    │          │
│ │ Próxima cobrança   │  │ Reclamações ██     │          │
│ │ 15/12/2025         │  │ 120/500 (24%)      │          │
│ │                    │  │                    │          │
│ │ [↑ Fazer Upgrade]  │  │ ...                │          │
│ └────────────────────┘  └────────────────────┘          │
└──────────────────────────────────────────────────────────┘
```

---

## Fluxo 2: Upgrade de Plano (PIX)

**Persona:** ADMIN da clínica
**Objetivo:** Fazer upgrade do plano pagando com PIX

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant P as Page
    participant M1 as PlanComparisonModal
    participant M2 as UpgradeConfirmationModal
    participant M3 as CheckoutModal
    participant API as Backend

    U->>P: Clica "Fazer Upgrade"
    P->>M1: Abre modal
    M1->>API: GET /plans (available)
    API-->>M1: Plans[]
    M1->>U: Exibe planos disponíveis

    U->>M1: Seleciona "Plano Plus"
    M1->>M2: Abre modal de confirmação
    M2->>U: Exibe cálculo pro-rata

    U->>M2: Escolhe "PIX"
    U->>M2: Clica "Confirmar e Pagar"

    M2->>API: POST /billing/upgrade
    activate API
    API-->>M2: { payment, proRataDetails }
    deactivate API

    M2->>M3: Abre CheckoutModal (mode: upgrade)
    M3->>U: Exibe QR Code PIX

    loop Polling (300ms)
        M3->>API: GET /payments/:id/status
        API-->>M3: { status: 'PENDING' }
    end

    U->>U: Paga PIX no app bancário

    M3->>API: GET /payments/:id/status
    API-->>M3: { status: 'RECEIVED' }

    M3->>API: POST /payments/:id/confirm
    API-->>M3: { tenant: ACTIVE }

    M3->>U: Exibe Success Modal
    U->>M3: Clica "Acessar Área de Membros"
    M3->>P: Redirect → /dashboard
```

### Passos Detalhados

1. ADMIN clica em "Fazer Upgrade" no `CurrentPlanCard`
2. Abre `PlanComparisonModal` com grid de planos
3. Sistema filtra apenas planos com preço maior (upgrade)
4. ADMIN seleciona novo plano (ex: "Plano Plus")
5. Fecha `PlanComparisonModal`
6. Abre `UpgradeConfirmationModal`
7. Sistema calcula **pro-rata**:
   - Dias restantes no ciclo: 25
   - Diferença de preço: R$ 200,00
   - Valor proporcional: R$ 166,67
8. ADMIN escolhe método "PIX"
9. ADMIN clica "Confirmar e Pagar"
10. Sistema chama `POST /billing/upgrade`
11. Backend retorna dados de pagamento PIX
12. Abre `CheckoutModal` em modo `upgrade`
13. Exibe **QR Code PIX** e código copia-e-cola
14. Sistema inicia **polling ultra-rápido** (300ms)
15. ADMIN abre app bancário e paga PIX
16. Backend recebe webhook do ASAAS
17. Polling detecta `status: RECEIVED`
18. Sistema chama endpoint de confirmação
19. Tenant é ativado com novo plano
20. Exibe modal de sucesso
21. ADMIN clica "Acessar Área de Membros"
22. Redirect para `/dashboard`

### Tempo Esperado
- **Ideal:** 10-30 segundos (PIX instantâneo)
- **Máximo:** 10 minutos (timeout)

### Screenshots

**Modal de Comparação:**
```
┌─────────────────────────────────────────────────────────┐
│ Escolha seu novo plano                                  │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ ┌─────────┐  ┌─────────┐  ┌──────────┐                │
│ │ Premium │  │  Plus   │  │ Enterprise                 │
│ │ (Atual) │  │         │  │          │                 │
│ │ R$ 199  │  │ R$ 399  │  │ R$ 799   │                 │
│ │  /mês   │  │  /mês   │  │  /mês    │                 │
│ │         │  │         │  │          │                 │
│ │[Atual]  │  │[Selecio]│  │[Selecio] │                 │
│ └─────────┘  └─────────┘  └──────────┘                 │
└─────────────────────────────────────────────────────────┘
```

**Modal de Confirmação:**
```
┌─────────────────────────────────────────────────────────┐
│ Confirmar Upgrade                                       │
├─────────────────────────────────────────────────────────┤
│                                                         │
│ Premium  →  Plus                                        │
│                                                         │
│ Dias restantes no ciclo              25                │
│ Diferença de preço                R$ 200,00             │
│ ────────────────────────────────────────────            │
│ Valor a pagar (proporcional)      R$ 166,67             │
│                                                         │
│ 💡 Cobrança proporcional aos 25 dias restantes          │
│                                                         │
│ Método: ◉ PIX  ○ Boleto  ○ Cartão                      │
│                                                         │
│ [Cancelar]  [Confirmar e Pagar]                         │
└─────────────────────────────────────────────────────────┘
```

**Modal PIX:**
```
┌─────────────────────────────────────────────────────────┐
│ 🕐 Pague com PIX                                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│         ┌───────────────┐                               │
│         │               │                               │
│         │   QR CODE     │                               │
│         │   ████████    │                               │
│         │               │                               │
│         └───────────────┘                               │
│                                                         │
│ Código PIX: 00020126...                 [Copiar]       │
│                                                         │
│ Valor a pagar: R$ 166,67                                │
│                                                         │
│ ⏳ Aguardando confirmação...                            │
│                                                         │
│ [Fechar e Aguardar Email]                               │
└─────────────────────────────────────────────────────────┘
```

---

## Fluxo 3: Upgrade de Plano (Cartão)

**Persona:** ADMIN da clínica
**Objetivo:** Fazer upgrade pagando com Cartão de Crédito

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant M as UpgradeConfirmationModal
    participant CM as CheckoutModal
    participant API as Backend

    U->>M: Seleciona "Cartão de Crédito"
    U->>M: Clica "Confirmar e Pagar"

    M->>API: POST /billing/upgrade
    API-->>M: { payment }

    M->>CM: Abre CheckoutModal (mode: upgrade)

    CM->>U: Exibe formulário de cartão
    U->>CM: Preenche número, nome, validade, CVV
    U->>CM: Preenche endereço (CEP → auto-fill)
    U->>CM: Clica "Finalizar"

    CM->>API: POST /billing/upgrade (com dados cartão)
    activate API
    Note over API: Processa com ASAAS<br/>(pode levar 60s)
    API-->>CM: { status: 'CONFIRMED' }
    deactivate API

    CM->>U: Exibe Success Modal
    U->>CM: Clica "Acessar Área de Membros"
    CM->>U: Redirect → /dashboard
```

### Passos Detalhados

1. ADMIN segue até `UpgradeConfirmationModal`
2. Escolhe método **"Cartão de Crédito"**
3. Clica "Confirmar e Pagar"
4. Abre `CheckoutModal` com form de cartão
5. ADMIN preenche:
   - Número do cartão (validação Luhn)
   - Nome no cartão
   - Mês/Ano de validade
   - CVV
6. ADMIN preenche endereço:
   - CEP (busca automática ViaCEP)
   - Rua, número, complemento, bairro, cidade, UF
7. ADMIN clica "Finalizar"
8. Sistema exibe loader: "Processando... pode levar até 60s"
9. Backend processa com ASAAS
10. **Se aprovado:**
    - Status muda para `CONFIRMED`
    - Tenant ativado imediatamente
    - Exibe Success Modal
11. **Se rejeitado:**
    - Exibe erro: "Cartão recusado. Tente outro método."
    - Volta para form

### Tempo Esperado
- **Processamento:** 5-60 segundos
- **Feedback:** Imediato após processamento

---

## Fluxo 4: Pagar Fatura Vencida

**Persona:** ADMIN da clínica com fatura vencida
**Objetivo:** Regularizar pagamento de fatura

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant P as Page
    participant A as OverdueInvoicesAlert
    participant M as PayInvoiceModal
    participant CM as CheckoutModal
    participant API as Backend

    U->>P: Acessa /clinic/billing

    P->>API: GET /billing/pending-invoices
    API-->>P: { invoices: [2 vencidas], totalOverdue: 399.80 }

    P->>A: Exibe alerta vermelho
    A->>U: "Você tem 2 faturas vencidas (R$ 399,80)"

    U->>A: Clica "Pagar Agora"
    A->>M: openPayInvoiceModal(invoice[0])

    M->>CM: Abre CheckoutModal (mode: invoice)
    CM->>U: Exibe seletor de método

    U->>CM: Escolhe PIX
    U->>CM: Confirma pagamento

    CM->>API: POST /billing/pay-invoice/:id
    API-->>CM: { payment: PIX }

    CM->>U: Exibe QR Code

    loop Polling
        CM->>API: GET /payments/:id/status
        API-->>CM: { status: 'PENDING' }
    end

    U->>U: Paga PIX

    CM->>API: GET /payments/:id/status
    API-->>CM: { status: 'RECEIVED' }

    CM->>U: Success Modal
    U->>CM: Fecha modal

    CM->>P: Invalidate queries
    P->>API: GET /billing/pending-invoices
    API-->>P: { invoices: [1 vencida], totalOverdue: 199.90 }

    P->>U: Atualiza alerta (1 fatura restante)
```

### Passos Detalhados

1. ADMIN acessa `/clinic/billing`
2. Sistema detecta **2 faturas vencidas**
3. Exibe alerta vermelho fixo no topo:
   ```
   ⚠️ Você tem 2 faturas vencidas (R$ 399,80)
   Regularize seu pagamento para continuar usando o sistema.
   [Pagar Agora]
   ```
4. ADMIN clica "Pagar Agora"
5. Abre `PayInvoiceModal` (wrapper para `CheckoutModal`)
6. Exibe detalhes da fatura:
   - Valor: R$ 199,90
   - Vencimento: 01/11/2025
   - Dias de atraso: 14
7. ADMIN escolhe método (PIX/Boleto/Cartão)
8. Sistema processa pagamento
9. Após confirmação:
   - Fecha modal
   - Invalidate queries
   - Recarrega faturas pendentes
   - Atualiza alerta (agora 1 fatura)

### Edge Cases

**E se pagar todas as faturas?**
- Alerta desaparece
- Badge vermelho na tab "Faturas" desaparece

**E se houver erro no pagamento?**
- Exibe toast de erro
- Mantém modal aberto
- User pode tentar outro método

---

## Fluxo 5: Bloqueio por Inadimplência

**Persona:** ADMIN com assinatura OVERDUE
**Objetivo:** Sistema bloqueia acesso até regularização

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant D as Dashboard
    participant API as Backend
    participant I as Interceptor
    participant BM as PaymentBlockedModal

    U->>D: Tenta acessar /dashboard
    D->>API: GET /api/complaints

    activate API
    Note over API: Tenant status: OVERDUE<br/>Bloqueia request
    API-->>D: 402 Payment Required
    deactivate API

    D->>I: Intercepta erro 402
    I->>I: Dispatch event 'payment-required'
    I->>BM: Exibe modal bloqueante

    BM->>U: "Acesso Bloqueado - Pagamento Pendente"
    U->>BM: Tenta fechar (não funciona)
    U->>BM: Clica "Regularizar Pagamento"

    BM->>U: Redirect → /clinic/billing
    U->>U: Segue fluxo de pagamento de fatura
```

### Passos Detalhados

1. ADMIN tenta acessar qualquer rota protegida (ex: `/dashboard`)
2. Frontend faz request para backend
3. Backend verifica status do tenant: **OVERDUE**
4. Backend retorna erro **402 Payment Required** com metadata:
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
5. Interceptor captura erro 402
6. Redireciona para `/clinic/billing`
7. Dispara evento global `payment-required`
8. `PaymentBlockedModal` abre (modal **bloqueante**)
9. ADMIN **não consegue fechar** o modal
10. ADMIN clica "Regularizar Pagamento"
11. Modal fecha
12. Página `/clinic/billing` já está carregada
13. ADMIN vê alerta de faturas vencidas
14. ADMIN segue fluxo de pagamento

### Comportamento do Modal Bloqueante

**Características:**
- **Não pode ser fechado** (sem X, sem overlay clicável)
- **Não responde a ESC**
- **Único botão:** "Regularizar Pagamento"
- **Estilo:** Fundo vermelho, ícone de alerta grande

### Screenshots

```
┌─────────────────────────────────────────────────────────┐
│             🛑 (ícone grande vermelho)                  │
│                                                         │
│      Acesso Bloqueado - Pagamento Pendente              │
│                                                         │
│ Sua assinatura está com pagamento em atraso. Por       │
│ favor, regularize para continuar usando o sistema.     │
│                                                         │
│                                                         │
│ ┌───────────────────────────────────────────────────┐   │
│ │     [Regularizar Pagamento (full width)]         │   │
│ └───────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

---

## Fluxo 6: Ver Histórico de Pagamentos

**Persona:** ADMIN da clínica
**Objetivo:** Visualizar todos os pagamentos já realizados

### Diagrama de Sequência

```mermaid
sequenceDiagram
    participant U as ADMIN
    participant P as Page
    participant T as PaymentHistoryTable
    participant API as Backend

    U->>P: Acessa tab "Histórico"
    P->>T: Renderiza tabela

    T->>API: GET /billing/payments?page=1&limit=20
    activate API
    API-->>T: { payments[], pagination }
    deactivate API

    T->>U: Exibe tabela (20 linhas)

    U->>T: Filtra por status "Confirmados"
    T->>API: GET /billing/payments?status=CONFIRMED
    API-->>T: { payments[] filtrados }
    T->>U: Atualiza tabela

    U->>T: Navega para página 2
    T->>API: GET /billing/payments?page=2&limit=20
    API-->>T: { payments[], pagination }
    T->>U: Atualiza tabela

    U->>T: Clica "Ver Fatura"
    T->>U: Abre URL em nova aba
```

### Passos Detalhados

1. ADMIN acessa tab "Histórico"
2. Sistema carrega histórico (paginado)
3. Exibe tabela com colunas:
   - Data de vencimento
   - Valor
   - Status (badge colorido)
   - Método (ícone + texto)
   - Descrição
   - Ações (ver fatura)
4. ADMIN pode filtrar por status:
   - Todos
   - Pendentes
   - Confirmados
   - Vencidos
5. ADMIN pode navegar entre páginas (20 itens/página)
6. ADMIN pode clicar "Ver Fatura" → Abre PDF em nova aba

### Screenshots

```
┌──────────────────────────────────────────────────────────────────┐
│ Histórico de Pagamentos                                          │
│                                                                  │
│ Filtrar: [Todos ▼]                                              │
│                                                                  │
├──────┬────────┬────────┬────────┬─────────────────┬──────────┤
│ Data │ Valor  │ Status │ Método │ Descrição       │ Ações    │
├──────┼────────┼────────┼────────┼─────────────────┼──────────┤
│15/11 │R$199,90│[✓]     │💳 PIX  │Mensalidade Nov  │Ver Fatura│
│15/10 │R$199,90│[✓]     │📄 Boleto│Mensalidade Out│Ver Fatura│
│15/09 │R$199,90│[✓]     │💳 Cartão│Mensalidade Set│Ver Fatura│
│...   │...     │...     │...     │...              │...       │
├──────┴────────┴────────┴────────┴─────────────────┴──────────┤
│ [◀ Anterior] Página 1 de 5 [Próxima ▶]                        │
└──────────────────────────────────────────────────────────────────┘
```

---

## Casos de Uso Resumidos

| Fluxo | Persona | Trigger | Tempo Médio | Resultado |
|-------|---------|---------|-------------|-----------|
| 1. Visualizar Plano | ADMIN | Menu → Billing | 2s | Dados exibidos |
| 2. Upgrade (PIX) | ADMIN | Botão Upgrade | 10-30s | Plano atualizado |
| 3. Upgrade (Cartão) | ADMIN | Botão Upgrade | 5-60s | Plano atualizado |
| 4. Pagar Fatura | ADMIN | Alerta vermelho | 10-30s | Fatura quitada |
| 5. Bloqueio 402 | ADMIN | Request bloqueado | Imediato | Redirect billing |
| 6. Ver Histórico | ADMIN | Tab Histórico | 2s | Tabela exibida |

---

## Decision Trees

### Quando Exibir Alerta de Faturas Vencidas?

```mermaid
graph TD
    A[GET /billing/pending-invoices] --> B{countOverdue > 0?}
    B -->|Sim| C[Exibir OverdueInvoicesAlert]
    B -->|Não| D[Não exibir alerta]

    C --> E[Badge vermelho na tab Faturas]
    D --> F[Tabs normais]
```

### Qual Modal Abrir ao Clicar "Fazer Upgrade"?

```mermaid
graph TD
    A[User clica Fazer Upgrade] --> B[Abrir PlanComparisonModal]
    B --> C{User seleciona plano?}
    C -->|Sim| D[Abrir UpgradeConfirmationModal]
    C -->|Não| E[Fechar modal]

    D --> F{User escolhe método?}
    F -->|PIX| G[POST /billing/upgrade]
    F -->|Boleto| G
    F -->|Cartão| G

    G --> H[Abrir CheckoutModal mode: upgrade]
    H --> I{Método?}
    I -->|PIX| J[Polling status]
    I -->|Boleto| K[Exibir URL]
    I -->|Cartão| L[Processamento imediato]

    J --> M{Status RECEIVED?}
    M -->|Sim| N[Success Modal]
    M -->|Não| J

    L --> O{Aprovado?}
    O -->|Sim| N
    O -->|Não| P[Erro: Cartão recusado]
```

---

## Edge Cases e Exceções

### 1. Timeout de Polling PIX

**Cenário:** User paga PIX, mas polling não detecta em 10 minutos.

**Comportamento:**
- Exibir toast: "Tempo limite excedido. Verifique seu email para confirmar o pagamento."
- Fechar modal de polling
- Manter fatura como PENDING
- Webhook do ASAAS vai ativar depois

**Código:**
```typescript
if (attemptCount >= MAX_ATTEMPTS) {
  toast('Tempo limite excedido. Verifique seu email.', { icon: '⏱️' })
  setShowPaymentPending(false)
}
```

---

### 2. User Fecha Modal Durante Polling

**Cenário:** User fecha modal enquanto polling está ativo.

**Comportamento:**
- Limpar interval
- Não bloquear fechamento
- Invalidar queries (caso já tenha sido pago)

**Código:**
```typescript
useEffect(() => {
  return () => {
    if (pollingInterval) {
      clearInterval(pollingInterval)
    }
  }
}, [pollingInterval])
```

---

### 3. Erro 402 em Múltiplas Requisições

**Cenário:** Backend retorna 402 em várias requests simultâneas.

**Comportamento:**
- Interceptor captura primeiro erro 402
- Dispara evento global uma única vez
- Redireciona para `/clinic/billing`
- Próximos erros 402 são ignorados (já redirecionou)

**Código:**
```typescript
let alreadyRedirected = false

if (error.response?.status === 402 && !alreadyRedirected) {
  alreadyRedirected = true
  window.location.href = '/clinic/billing'
}
```

---

### 4. Cartão Rejeitado

**Cenário:** ASAAS rejeita cartão por saldo insuficiente.

**Comportamento:**
- Backend retorna erro 400 com mensagem específica
- Frontend exibe toast: "Cartão recusado. Tente outro método."
- Modal permanece aberto
- User pode tentar outro cartão ou outro método

**Código:**
```typescript
try {
  await upgradePlan({ planId, paymentMethod: 'CREDIT_CARD', creditCard })
} catch (error) {
  toast.error(error.response.data.error || 'Cartão recusado.')
  // Não fechar modal
}
```

---

### 5. Plano Já é o Mais Caro (isMaxTier)

**Cenário:** User tem plano Enterprise (mais caro).

**Comportamento:**
- Botão "Fazer Upgrade" **não aparece**
- Mensagem: "Você já está no plano mais avançado!"

**Código:**
```typescript
{!plan.isMaxTier && (
  <button onClick={onUpgradeClick}>
    Fazer Upgrade
  </button>
)}
{plan.isMaxTier && (
  <p className="text-gray-500 text-sm mt-4">
    Você já está no plano mais avançado!
  </p>
)}
```

---

## Métricas de Sucesso

### KPIs para Monitorar

1. **Taxa de Conversão de Upgrade**
   - Meta: 15% dos usuários que abrem PlanComparisonModal completam upgrade
   - Medição: Google Analytics events

2. **Tempo Médio de Pagamento PIX**
   - Meta: < 30 segundos
   - Medição: Logs de polling (timestamp início → timestamp confirmação)

3. **Taxa de Abandono no Checkout**
   - Meta: < 10%
   - Medição: Users que abrem CheckoutModal mas não confirmam

4. **Taxa de Regularização após Bloqueio 402**
   - Meta: 80% pagam em até 24h após bloqueio
   - Medição: Logs de erro 402 → Logs de pagamento confirmado

---

**Última Atualização:** 2025-11-14
**Status:** Flows Documented
