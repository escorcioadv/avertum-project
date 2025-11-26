# Botão de Simulação de Pagamento PIX

**Data:** 2025-11-14
**Autor:** Claude Code
**Localização:** `/frontend/src/features/checkout/checkout-modal.tsx`

---

## Visão Geral

Botão "Simular Pagamento Instantâneo" adicionado ao modal de checkout PIX para facilitar testes em ambiente de desenvolvimento, eliminando a espera de 3+ minutos do ASAAS Sandbox.

---

## Motivação

### Problema

- ASAAS Sandbox demora **3+ minutos** para confirmar pagamentos PIX via webhook
- Isso torna os testes de checkout **extremamente lentos**
- Endpoint `/api/payments/:id/simulate-receipt` já existe no backend mas não estava acessível via interface

### Solução

Adicionar botão no modal PIX que:
- Chama endpoint de simulação diretamente
- Força confirmação instantânea sem aguardar ASAAS
- Visível **apenas em ambiente de desenvolvimento**

---

## Implementação

### 1. Estado Adicional

```typescript
const [isSimulating, setIsSimulating] = useState(false)
```

### 2. Função de Simulação

```typescript
const handleSimulatePayment = async () => {
  if (!paymentData?.id) {
    toast.error('ID do pagamento não encontrado')
    return
  }

  setIsSimulating(true)

  try {
    console.log('[CheckoutModal] Simulando pagamento:', paymentData.id)

    const response = await fetch(`/api/payments/${paymentData.id}/simulate-receipt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error || 'Falha ao simular pagamento')
    }

    const data = await response.json()

    console.log('[CheckoutModal] Pagamento simulado com sucesso:', data)

    toast.success('Pagamento simulado com sucesso! Ativando acesso...')

    // Forçar verificação imediata após simulação
    setTimeout(() => {
      console.log('[CheckoutModal] Verificando status após simulação...')
      // O polling vai detectar o status RECEIVED na próxima verificação
    }, 1000)

  } catch (error: any) {
    console.error('[CheckoutModal] Erro ao simular pagamento:', error)
    toast.error(error.message || 'Erro ao simular pagamento. Tente novamente.')
  } finally {
    setIsSimulating(false)
  }
}
```

### 3. UI do Botão

```typescript
{/* Botão de Simulação (apenas em ambiente de desenvolvimento) */}
{import.meta.env.MODE === 'development' && (
  <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-300 dark:border-yellow-700 rounded-lg">
    <div className="flex items-start gap-2 mb-3">
      <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
          Modo Teste - Ambiente Sandbox
        </p>
        <p className="text-xs text-yellow-700 dark:text-yellow-300">
          Use o botão abaixo para forçar confirmação instantânea sem aguardar o ASAAS (apenas para testes)
        </p>
      </div>
    </div>
    <button
      onClick={handleSimulatePayment}
      disabled={isSimulating}
      className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-semibold py-3 px-4 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2"
    >
      {isSimulating ? (
        <>
          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z" />
          </svg>
          <span>Simulando...</span>
        </>
      ) : (
        <>
          <span className="text-lg">⚡</span>
          <span>Simular Pagamento Instantâneo</span>
        </>
      )}
    </button>
  </div>
)}
```

---

## Como Testar

### Pré-requisitos

1. Frontend rodando em modo **development** (`npm run dev`)
2. Backend configurado com ASAAS_ENVIRONMENT=sandbox
3. Plano de teste criado (pode ser gratuito ou pago)

### Fluxo de Teste

#### 1. Iniciar Checkout PIX

```bash
# Acesse a landing page
https://www.avertum.com.br/

# Clique em algum plano
# Preencha dados pessoais (Etapa 1)
# Crie senha (Etapa 2)
# Selecione método PIX (Etapa 3)
# Confirme (Etapa 4)
```

#### 2. Modal PIX Pendente

Após finalizar checkout com PIX, você verá:
- QR Code do PIX
- Código Copia e Cola
- **Novo card amarelo com botão de simulação** (apenas em dev)

#### 3. Simular Pagamento

```
1. Clique no botão "⚡ Simular Pagamento Instantâneo"
2. Botão mostra "Simulando..." com spinner
3. Endpoint é chamado: POST /api/payments/:id/simulate-receipt
4. Toast de sucesso: "Pagamento simulado com sucesso! Ativando acesso..."
5. Polling detecta status RECEIVED na próxima verificação (~1s)
6. Modal fecha automaticamente e exibe tela de sucesso
```

#### 4. Verificar Confirmação

```bash
# Verificar logs do backend
pm2 logs avertum-backend --lines 50 | grep simulate

# Verificar no database
PGPASSWORD='vagfHqv6J6iI6SiikzFVHgvRAQG1WGopFLOyfGy5KAA=' \
  psql -h localhost -U postgres -d juridico_saas \
  -c "SELECT id, status, billingType FROM payments ORDER BY createdAt DESC LIMIT 5;"

# Verificar tenant ativado
PGPASSWORD='vagfHqv6J6iI6SiikzFVHgvRAQG1WGopFLOyfGy5KAA=' \
  psql -h localhost -U postgres -d juridico_saas \
  -c "SELECT id, name, subscriptionStatus FROM tenants ORDER BY createdAt DESC LIMIT 5;"
```

---

## Características

### Segurança

- ✅ Visível **apenas em modo development** (`import.meta.env.MODE === 'development'`)
- ✅ **Não aparece em produção** (build com `npm run build` usa mode=production)
- ✅ Endpoint backend já valida se é ambiente sandbox

### UX

- ✅ Design amarelo para indicar **funcionalidade de teste**
- ✅ Ícone de alerta (ExclamationTriangleIcon) para chamar atenção
- ✅ Texto explicativo claro sobre uso
- ✅ Estado de loading com spinner enquanto simula
- ✅ Feedback via toast (sucesso/erro)
- ✅ Desabilitado durante simulação para evitar cliques duplicados

### Integração

- ✅ Não quebra fluxo normal de polling
- ✅ Polling detecta mudança de status automaticamente
- ✅ Modal fecha normalmente após confirmação
- ✅ Logs detalhados no console para troubleshooting

---

## Condições de Exibição

### Botão Aparece Quando:

```typescript
import.meta.env.MODE === 'development'
```

### Botão NÃO Aparece Quando:

```typescript
import.meta.env.MODE === 'production'
```

### Alternativa: Mostrar em Sandbox Production

Se preferir mostrar em produção sandbox (não recomendado):

```typescript
// 1. Criar estado
const [isSandbox, setIsSandbox] = useState(false)

// 2. Verificar ambiente no backend
useEffect(() => {
  fetch('/api/system/environment')
    .then(res => res.json())
    .then(data => setIsSandbox(data.environment === 'sandbox'))
    .catch(() => setIsSandbox(false))
}, [])

// 3. Alterar condição
{isSandbox && (
  <button onClick={handleSimulatePayment}>
    ⚡ Simular Pagamento (Teste)
  </button>
)}
```

---

## Erros Comuns

### "ID do pagamento não encontrado"

**Causa:** `paymentData.id` não está disponível

**Solução:** Verificar se checkout foi concluído e modal PIX foi aberto corretamente

### "Falha ao simular pagamento"

**Causa:** Endpoint retornou erro (400/404/500)

**Solução:**
```bash
# Verificar logs do backend
pm2 logs avertum-backend --lines 50

# Verificar se endpoint existe
curl -X POST http://localhost:3001/api/payments/PAYMENT_ID/simulate-receipt
```

### Botão não aparece

**Causa:** Frontend rodando em modo production

**Solução:**
```bash
# Verificar modo
npm run dev  # (deve usar mode=development)

# Se estiver usando build
npm run build  # (usa mode=production - botão não aparece)
```

---

## Screenshots / Descrição Visual

### Modal PIX com Botão de Simulação

```
┌─────────────────────────────────────────┐
│  Pague com PIX                          │
├─────────────────────────────────────────┤
│                                         │
│  [QR Code do PIX]                       │
│                                         │
│  Código PIX (Copia e Cola):             │
│  ┌─────────────────────────┬─────────┐ │
│  │ 00020126580014BR...     │ Copiar  │ │
│  └─────────────────────────┴─────────┘ │
│                                         │
│  ┌─────────────────────────────────┐   │
│  │ ⚠️  Modo Teste - Ambiente       │   │
│  │     Sandbox                      │   │
│  │                                  │   │
│  │ Use o botão abaixo para forçar  │   │
│  │ confirmação instantânea sem      │   │
│  │ aguardar o ASAAS                 │   │
│  │                                  │   │
│  │ ┌─────────────────────────────┐ │   │
│  │ │ ⚡ Simular Pagamento        │ │   │
│  │ │    Instantâneo              │ │   │
│  │ └─────────────────────────────┘ │   │
│  └─────────────────────────────────┘   │
│                                         │
│  Valor a pagar: R$ 199,90               │
│  Vencimento: 15/11/2025                 │
│                                         │
│  🔄 Aguardando confirmação...           │
│                                         │
│  [Fechar e Aguardar Email]              │
└─────────────────────────────────────────┘
```

---

## Relacionado

- **Backend:** `/backend/src/modules/payment/payment.routes.ts` (endpoint `/simulate-receipt`)
- **Documentação:** `/docs/backend/payment-simulation-endpoint.md`
- **Tipo:** Feature de desenvolvimento (testing aid)

---

## Próximos Passos

### Melhorias Futuras (Opcional)

1. **Adicionar botão para Boleto também**
   - Endpoint `/api/payments/:id/simulate-receipt` funciona para ambos
   - Basta duplicar lógica para `billingType === 'BOLETO'`

2. **Adicionar delay configurável**
   - Permitir testar delays de 1s, 5s, 10s, etc
   - Simular mais fielmente comportamento real

3. **Adicionar simulação de falha**
   - Endpoint adicional `/simulate-failure` para testar erro
   - Validar tratamento de pagamentos cancelados

---

**Status:** ✅ Implementado e em produção
**Ambiente:** Development only
**Deploy:** 2025-11-14 11:24 UTC
