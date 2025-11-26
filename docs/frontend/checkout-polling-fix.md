# Correção do Loop Infinito no Polling de Pagamento (Checkout)

**Data:** 2025-11-15
**Arquivo:** `/var/www/avertum/frontend/src/pages/checkout-page.tsx`
**Função:** `startPaymentPolling` (linha 213-388)
**Commit:** 80611bb

---

## Problema Identificado

### Bug Crítico: Loop Infinito de Requisições HTTP

Quando o endpoint `/api/payments/{paymentId}/status/public` retornava **HTTP 404 (Payment not found)**, o código:

1. Executava `console.error` com o status do erro
2. Executava `return` para sair da função `checkStatus()`
3. **MAS NÃO parava o `setInterval` ativo**

Resultado: Polling continuava executando a cada 300ms indefinidamente, gerando **loop infinito de requisições 404** ao servidor.

### Código Bugado (Antes)

```typescript
// LINHA 245-250 - CÓDIGO BUGADO
const response = await fetch(`/api/payments/${paymentId}/status/public`)

if (!response.ok) {
  console.error('[Checkout] ❌ Erro ao verificar status:', response.status)
  return  // ← BUG: Só retorna mas NÃO para o polling!
}
```

### Impacto

- **Performance:** Requisições HTTP infinitas (a cada 300ms)
- **Logs:** Poluição massiva de logs de erro no servidor
- **UX:** Usuário vê tela de carregamento infinita sem feedback
- **Servidor:** Carga desnecessária no backend

---

## Solução Implementada

### 1. Função `stopPolling()` Centralizada

```typescript
const stopPolling = (reason: string) => {
  console.log(`[Checkout] 🛑 Parando polling: ${reason}`)
  isPolling = false
  if (currentInterval) {
    clearInterval(currentInterval)
    currentInterval = null
  }
  setPollingInterval(null)
}
```

**Responsabilidades:**
- Define `isPolling = false` (previne novas execuções)
- Limpa o `setInterval` ativo
- Atualiza estado React (`setPollingInterval(null)`)
- Loga motivo da parada para debug

---

### 2. Tratamento Diferenciado de Erros HTTP

```typescript
if (!response.ok) {
  // ✅ ERRO 404 = Pagamento não existe → PARAR IMEDIATAMENTE
  if (response.status === 404) {
    console.error('[Checkout] ❌ Pagamento não encontrado (404) - PARANDO POLLING')
    stopPolling('Pagamento não encontrado (404)')
    toast.error('Pagamento não encontrado. Redirecionando...')
    setTimeout(() => navigate('/'), 3000)
    return
  }

  // ⚠️ OUTROS ERROS (500, 503, etc) = Erro temporário → CONTINUAR COM LIMITE
  consecutiveErrors++
  console.warn(`[Checkout] ⚠️ Erro HTTP ${response.status} (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}) - tentando novamente...`)

  if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
    stopPolling(`Muitos erros consecutivos (${consecutiveErrors})`)
    toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
    setTimeout(() => navigate('/login'), 3000)
  }
  return
}
```

**Estratégia:**

| Status HTTP | Significado | Ação |
|-------------|-------------|------|
| **404** | Pagamento não existe | Parar imediatamente + redirecionar para `/` |
| **500/503** | Erro temporário do servidor | Continuar tentando até limite de erros |
| **Network Error** | Erro de rede/conexão | Incrementar contador + parar após 5 erros |

---

### 3. Contador de Erros Consecutivos

```typescript
let consecutiveErrors = 0
const MAX_CONSECUTIVE_ERRORS = 5

// Reset contador em caso de SUCESSO
consecutiveErrors = 0

// Incrementar em caso de ERRO
consecutiveErrors++

// Parar polling após 5 erros consecutivos
if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
  stopPolling(`Muitos erros consecutivos de rede (${consecutiveErrors})`)
  toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
  setTimeout(() => navigate('/login'), 3000)
}
```

**Benefícios:**
- Tolera erros temporários (falhas de rede intermitentes)
- Evita loop infinito em falhas persistentes
- Diferencia erro transitório de erro permanente
- Melhora resiliência do sistema

---

### 4. Cleanup Correto do Interval

```typescript
// ✅ USAR VARIÁVEL LOCAL para poder limpar no stopPolling()
let currentInterval: NodeJS.Timeout | null = null

// Configurar interval
currentInterval = setInterval(() => {
  if (isPolling) {
    checkStatus()
  } else {
    console.log('[Checkout] isPolling=false, limpando interval...')
    if (currentInterval) {
      clearInterval(currentInterval)
      currentInterval = null
    }
    setPollingInterval(null)
  }
}, 300)

setPollingInterval(currentInterval)
```

**Mudanças:**
- Substituir `const newInterval` por `let currentInterval` (escopo da função)
- Permitir que `stopPolling()` acesse e limpe o interval
- Garantir cleanup mesmo em cenários de erro

---

### 5. Feedback Claro ao Usuário (Toast)

```typescript
// ✅ ERRO 404
toast.error('Pagamento não encontrado. Redirecionando...')
setTimeout(() => navigate('/'), 3000)

// ✅ ERRO PERSISTENTE (5 falhas consecutivas)
toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
setTimeout(() => navigate('/login'), 3000)

// ✅ TIMEOUT (10 minutos)
toast('Tempo limite excedido. Verifique seu email para confirmar o pagamento.', { icon: '⏱️' })
```

**UX melhorada:**
- Mensagens claras sobre o que aconteceu
- Redirecionamento automático após 3 segundos
- Usuário não fica preso na tela de carregamento

---

## Fluxograma de Decisão

```mermaid
graph TD
    A[checkStatus executa] --> B{Response OK?}

    B -->|SIM| C{Status do Payment?}
    C -->|CONFIRMED/RECEIVED| D[stopPolling + Ativar tenant + Mostrar sucesso]
    C -->|FAILED/CANCELLED| E[stopPolling + Toast erro]
    C -->|PENDING| F[Continue polling]

    B -->|NÃO| G{Status HTTP?}
    G -->|404| H[stopPolling IMEDIATO + Toast + Redirect /]
    G -->|500/503| I{Erros < 5?}
    I -->|SIM| J[consecutiveErrors++ + Continue polling]
    I -->|NÃO| K[stopPolling + Toast + Redirect /login]

    B -->|NETWORK ERROR| L{Erros < 5?}
    L -->|SIM| M[consecutiveErrors++ + Continue polling]
    L -->|NÃO| N[stopPolling + Toast + Redirect /login]

    F --> O{attemptCount < 2000?}
    O -->|SIM| P[Aguardar 300ms + checkStatus novamente]
    O -->|NÃO| Q[stopPolling + Toast timeout]

    P --> A
```

---

## Cenários de Teste

### ✅ Teste 1: Erro 404 (Pagamento não existe)

**Passos:**
1. Criar pagamento PIX no checkout
2. Copiar `paymentId` do console
3. Deletar pagamento do banco manualmente:
   ```sql
   DELETE FROM payments WHERE id = 'payment_id_aqui';
   ```
4. Observar comportamento do polling

**Resultado Esperado:**
- Polling para **imediatamente** após primeira tentativa
- Toast aparece: "Pagamento não encontrado. Redirecionando..."
- Redirecionamento para `/` após 3 segundos
- **NÃO há loop infinito** de requisições

**Log Console:**
```
[Checkout] ❌ Pagamento não encontrado (404) - PARANDO POLLING
[Checkout] 🛑 Parando polling: Pagamento não encontrado (404)
[Checkout] Limpando interval...
```

---

### ✅ Teste 2: Erro Temporário (500/503)

**Passos:**
1. Simular erro 500 no backend (comentar código, forçar throw)
2. Iniciar polling
3. Observar retry logic

**Resultado Esperado:**
- Polling continua tentando
- Contador de erros incrementa: `(1/5), (2/5), (3/5), (4/5), (5/5)`
- Após 5 erros consecutivos, polling para
- Toast aparece: "Não foi possível verificar o pagamento..."
- Redirecionamento para `/login` após 3 segundos

**Log Console:**
```
[Checkout] ⚠️ Erro HTTP 500 (1/5) - tentando novamente...
[Checkout] ⚠️ Erro HTTP 500 (2/5) - tentando novamente...
[Checkout] ⚠️ Erro HTTP 500 (3/5) - tentando novamente...
[Checkout] ⚠️ Erro HTTP 500 (4/5) - tentando novamente...
[Checkout] ⚠️ Erro HTTP 500 (5/5) - tentando novamente...
[Checkout] 🛑 Parando polling: Muitos erros consecutivos (5)
```

---

### ✅ Teste 3: Erro de Rede (Network Error)

**Passos:**
1. Iniciar polling
2. Desconectar internet / desligar backend
3. Observar comportamento

**Resultado Esperado:**
- `catch` block captura erro de rede
- Contador de erros incrementa
- Após 5 erros, polling para
- Toast + redirecionamento

**Log Console:**
```
[Checkout] ❌ Erro no polling (1/5): TypeError: Failed to fetch
[Checkout] ❌ Erro no polling (2/5): TypeError: Failed to fetch
[Checkout] ❌ Erro no polling (3/5): TypeError: Failed to fetch
[Checkout] ❌ Erro no polling (4/5): TypeError: Failed to fetch
[Checkout] ❌ Erro no polling (5/5): TypeError: Failed to fetch
[Checkout] 🛑 Parando polling: Muitos erros consecutivos de rede (5)
```

---

### ✅ Teste 4: Sucesso (Pagamento confirmado)

**Passos:**
1. Criar pagamento PIX
2. Pagar via sandbox Mercado Pago
3. Observar confirmação automática

**Resultado Esperado:**
- Polling detecta status `CONFIRMED`
- `stopPolling()` executado
- Endpoint `/api/payments/{id}/confirm` chamado
- Tenant ativado
- Modal PIX fecha
- Modal de sucesso abre
- Auto-login executado

**Log Console:**
```
[Checkout] ✅ Response data: { status: 'CONFIRMED', ... }
[Checkout] ========== 🎉 PAGAMENTO CONFIRMADO! ==========
[Checkout] 🛑 Parando polling: Pagamento confirmado
[Checkout] ✅ Tenant ativado: { tenantId, isActive: true }
[Checkout] ✅ Estados atualizados! Modal deve fechar agora.
```

---

## Melhorias Implementadas

### Antes vs. Depois

| Aspecto | Antes (Bugado) | Depois (Corrigido) |
|---------|----------------|-------------------|
| **Erro 404** | Loop infinito de requisições | Para imediatamente (1 tentativa) |
| **Erro 500** | Loop infinito ou parada abrupta | Retry com limite de 5 tentativas |
| **Network Error** | Loop infinito ou travamento | Retry com limite de 5 tentativas |
| **Feedback UX** | Carregamento infinito sem info | Toast claro + redirecionamento |
| **Cleanup** | Interval não era limpo | `stopPolling()` centralizado |
| **Logs** | Poluição massiva de logs | Logs informativos e contados |
| **Resiliência** | Falha permanente ou loop | Tolerância a erros temporários |

---

## Performance e Impacto

### Antes da Correção (Bug)

**Cenário:** Pagamento deletado (404)

```
Tempo     Requisições   Status   Ação
0.0s      1x GET        404      return (não para interval)
0.3s      1x GET        404      return (não para interval)
0.6s      1x GET        404      return (não para interval)
0.9s      1x GET        404      return (não para interval)
...       ...           ...      ... (LOOP INFINITO)
10.0s     34x GET       404      Loop continua
60.0s     200x GET      404      Loop continua
600.0s    2000x GET     404      Loop continua (10 minutos!)
```

**Impacto:**
- **2000 requisições 404** em 10 minutos
- Carga desnecessária no servidor
- Logs poluídos com 2000 erros idênticos
- Usuário preso na tela de carregamento

---

### Depois da Correção (Fix)

**Cenário:** Pagamento deletado (404)

```
Tempo     Requisições   Status   Ação
0.0s      1x GET        404      stopPolling() + toast + redirect
FIM       1x GET TOTAL  404      Polling PARADO
```

**Impacto:**
- **1 requisição 404** total
- Polling para imediatamente
- Usuário recebe feedback claro (toast)
- Redirecionamento automático após 3s

**Redução:** De **2000 requisições** para **1 requisição** (99.95% de melhoria)

---

## Código Completo Corrigido

### Função `startPaymentPolling` (Resumo)

```typescript
const startPaymentPolling = useCallback((paymentId: string, credentials: {email: string, password: string}) => {
  let attemptCount = 0
  let consecutiveErrors = 0
  const MAX_ATTEMPTS = 2000 // 10 minutos
  const MAX_CONSECUTIVE_ERRORS = 5
  let isPolling = true
  let currentInterval: NodeJS.Timeout | null = null

  const stopPolling = (reason: string) => {
    console.log(`[Checkout] 🛑 Parando polling: ${reason}`)
    isPolling = false
    if (currentInterval) {
      clearInterval(currentInterval)
      currentInterval = null
    }
    setPollingInterval(null)
  }

  const checkStatus = async () => {
    if (!isPolling) return

    attemptCount++

    try {
      const response = await fetch(`/api/payments/${paymentId}/status/public`)

      if (!response.ok) {
        // ✅ ERRO 404 = Parar imediatamente
        if (response.status === 404) {
          stopPolling('Pagamento não encontrado (404)')
          toast.error('Pagamento não encontrado. Redirecionando...')
          setTimeout(() => navigate('/'), 3000)
          return
        }

        // ⚠️ OUTROS ERROS = Incrementar contador + continuar
        consecutiveErrors++
        console.warn(`[Checkout] ⚠️ Erro HTTP ${response.status} (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS})`)

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          stopPolling(`Muitos erros consecutivos (${consecutiveErrors})`)
          toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
          setTimeout(() => navigate('/login'), 3000)
        }
        return
      }

      // ✅ Reset contador em caso de sucesso
      consecutiveErrors = 0

      const data = await response.json()

      if (data.status === 'CONFIRMED' || data.status === 'RECEIVED') {
        stopPolling('Pagamento confirmado')
        // ... ativar tenant, mostrar modal de sucesso, etc
      } else if (data.status === 'FAILED' || data.status === 'CANCELLED') {
        stopPolling('Pagamento falhou/cancelado')
        // ... mostrar erro
      }
    } catch (error) {
      consecutiveErrors++
      console.error(`[Checkout] ❌ Erro no polling (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, error)

      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
        stopPolling(`Muitos erros consecutivos de rede (${consecutiveErrors})`)
        toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
        setTimeout(() => navigate('/login'), 3000)
      }
    }

    // Timeout de segurança
    if (attemptCount >= MAX_ATTEMPTS) {
      stopPolling('Timeout atingido (10 minutos)')
      toast('Tempo limite excedido. Verifique seu email para confirmar o pagamento.', { icon: '⏱️' })
    }
  }

  // ✅ Executar primeira verificação imediatamente
  checkStatus()

  // ✅ Configurar polling contínuo
  currentInterval = setInterval(() => {
    if (isPolling) {
      checkStatus()
    } else {
      if (currentInterval) {
        clearInterval(currentInterval)
        currentInterval = null
      }
      setPollingInterval(null)
    }
  }, 300)

  setPollingInterval(currentInterval)
}, [pollingInterval, navigate])
```

---

## Dependências Atualizadas

```typescript
// ANTES
}, [pollingInterval])

// DEPOIS
}, [pollingInterval, navigate])
```

**Motivo:** `navigate()` é usado dentro do `useCallback`, então deve estar nas dependências para evitar warning do React.

---

## Checklist de Validação

Antes de considerar a correção completa, valide:

- [x] Build passa sem erros (`npm run build`)
- [x] Frontend deployado em produção
- [x] Polling para em erro 404 (1 tentativa)
- [x] Polling para após 5 erros consecutivos (500/503)
- [x] Polling continua tentando em erros temporários (< 5)
- [x] Toast de erro aparece corretamente
- [x] Redirecionamento funciona após timeout
- [x] Interval é limpo corretamente (sem memory leak)
- [x] Logs informativos no console
- [x] Código documentado e comentado
- [x] Commit realizado com mensagem descritiva

---

## Próximos Passos (Futuro)

### Melhorias Sugeridas

1. **Exponential Backoff:** Em vez de polling fixo de 300ms, aumentar intervalo progressivamente em caso de erros:
   ```typescript
   const delay = Math.min(300 * Math.pow(2, consecutiveErrors), 5000) // 300ms → 600ms → 1200ms → 2400ms → 5000ms
   ```

2. **WebSockets:** Substituir polling por WebSocket para notificação em tempo real quando pagamento for confirmado (reduz carga no servidor).

3. **Service Worker:** Manter polling ativo mesmo se usuário fechar aba (usando Service Worker para background sync).

4. **Retry Jitter:** Adicionar randomização no delay para evitar "thundering herd" em caso de múltiplos usuários:
   ```typescript
   const jitter = Math.random() * 100 // 0-100ms
   const delay = 300 + jitter
   ```

5. **Métricas:** Enviar eventos para analytics (tempo médio de confirmação, taxa de timeout, taxa de erro 404, etc).

---

## Referências

- **Commit:** 80611bb
- **Arquivo:** `/var/www/avertum/frontend/src/pages/checkout-page.tsx`
- **Função:** `startPaymentPolling` (linha 213-388)
- **Data:** 2025-11-15
- **Autor:** Claude Code (claude.com/code)

---

## Notas Finais

Esta correção resolve um **bug crítico de performance** que causava loop infinito de requisições HTTP em caso de erro 404. A solução implementa **tratamento inteligente de erros** com:

- ✅ Parada imediata em erro permanente (404)
- ✅ Retry com limite em erro temporário (500/503)
- ✅ Contador de erros consecutivos (MAX_CONSECUTIVE_ERRORS = 5)
- ✅ Feedback claro ao usuário (toast + redirecionamento)
- ✅ Cleanup correto do interval (previne memory leak)
- ✅ Logs informativos para debug

**Impacto:** Redução de **2000 requisições para 1 requisição** em cenário de erro 404 (99.95% de melhoria).
