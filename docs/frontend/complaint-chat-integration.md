# Chat Integrado na Página de Detalhes de Reclamação

**Data:** 2025-11-13
**Versão:** 1.0.0
**Status:** Implementado

---

## Resumo

Implementação de uma aba "Chat" integrada na página de detalhes de reclamação (`complaint-detail.tsx`), permitindo que administradores visualizem e respondam mensagens de pacientes diretamente na interface, sem necessidade de abrir modal separado.

---

## Arquitetura

### Componentes Criados

#### 1. `ComplaintChatSection` (`/frontend/src/features/complaints/complaint-chat-section.tsx`)

Componente standalone para exibir chat inline na página de detalhes.

**Props:**
```typescript
interface ComplaintChatSectionProps {
  complaintId: string      // ID da reclamação
  patientName: string      // Nome do paciente (para exibição)
  patientEmail?: string    // Email do paciente (opcional)
}
```

**Funcionalidades:**
- ✅ Carregamento de mensagens via hook `useComplaintChat`
- ✅ WebSocket real-time para receber novas mensagens
- ✅ Indicador de "digitando..." quando paciente está escrevendo
- ✅ Auto-scroll para última mensagem
- ✅ Input de texto com suporte a múltiplas linhas
- ✅ Envio por botão ou Enter (Shift+Enter para nova linha)
- ✅ Estados de loading e empty state
- ✅ Acessibilidade (ARIA labels, keyboard navigation)
- ✅ Dark mode support via TailwindCSS

**Estrutura Visual:**
```
┌─────────────────────────────────────┐
│ Header (Avatar + Nome + Email)      │
├─────────────────────────────────────┤
│                                     │
│ Mensagens (scrollable 500-600px)   │
│ - Paciente: esquerda, bg-blue-50   │
│ - Clínica: direita, bg-gray-100    │
│                                     │
│ [TypingIndicator quando digitando] │
│                                     │
├─────────────────────────────────────┤
│ Input (textarea) + Botão Enviar    │
│ "Enter para enviar, Shift+Enter"   │
└─────────────────────────────────────┘
```

---

### Modificações em Componentes Existentes

#### 2. `ComplaintDetail` (`/frontend/src/features/complaints/complaint-detail.tsx`)

**Mudanças:**

a) **Imports adicionados:**
```typescript
import { ChatBubbleLeftIcon } from '@heroicons/react/24/outline'
import { useComplaintChat } from '../../hooks/use-complaint-chat'
import { ComplaintChatSection } from './complaint-chat-section'
```

b) **Hook para contador de não lidas:**
```typescript
const { unreadCount: unreadChatCount } = useComplaintChat(complaintId)
```

c) **Nova aba no array `tabs`:**
```typescript
{
  name: 'Chat',
  icon: ChatBubbleLeftIcon,
  count: unreadChatCount,        // Badge com número de não lidas
  content: (
    <ComplaintChatSection
      complaintId={complaintId}
      patientName={complaint.patientName}
      patientEmail={complaint.patientEmail}
    />
  ),
}
```

**Resultado:** Página de detalhes agora tem 3 abas:
1. **Timeline** - Histórico de ações
2. **Anexos** - Arquivos anexados
3. **Chat** (NOVA) - Mensagens em tempo real

---

## Infraestrutura Reutilizada

### Hook `useComplaintChat`

**Localização:** `/frontend/src/hooks/use-complaint-chat.ts`

**Retorno:**
```typescript
{
  messages: ChatMessage[]           // Array de mensagens
  unreadCount: number               // Contador de não lidas
  isLoading: boolean                // Carregando mensagens
  isSending: boolean                // Enviando mensagem
  isPatientTyping: boolean          // Paciente está digitando
  sendMessage: (msg: string) => Promise<ChatMessage>
  markAllAsRead: () => Promise<void>
  reload: () => Promise<void>       // Recarregar mensagens
}
```

**Recursos do Hook:**
- WebSocket automático (join/leave room)
- Prevenção de duplicatas
- Notificação sonora para mensagens novas do paciente
- Toast notification
- Marcação automática de leitura

### Componentes Reutilizados

1. **`ChatMessage`** (`/frontend/src/features/complaints/chat-message.tsx`)
   - Exibe mensagem individual
   - Avatar, bubble, timestamp relativo
   - Diferenciação visual: paciente (esquerda) vs clínica (direita)

2. **`TypingIndicator`** (`/frontend/src/features/complaints/typing-indicator.tsx`)
   - Indicador animado de "digitando..."
   - 3 bolinhas com animação de bounce

---

## Fluxo de Dados

### Carregamento Inicial

```mermaid
sequenceDiagram
    participant User as Admin
    participant Component as ComplaintChatSection
    participant Hook as useComplaintChat
    participant API as /api/complaint-chat
    participant WS as WebSocket

    User->>Component: Abre aba Chat
    Component->>Hook: useComplaintChat(complaintId)
    Hook->>API: GET /api/complaint-chat/:complaintId
    API-->>Hook: { messages: [...], unreadCount: 3 }
    Hook->>WS: join_complaint_room(complaintId)
    Hook-->>Component: { messages, unreadCount, isLoading: false }
    Component->>Component: Auto-scroll para última mensagem
```

### Envio de Mensagem

```mermaid
sequenceDiagram
    participant User as Admin
    participant Component as ComplaintChatSection
    participant Hook as useComplaintChat
    participant API as /api/complaint-chat
    participant WS as WebSocket

    User->>Component: Digita mensagem + clica Enviar
    Component->>Hook: sendMessage(text)
    Hook->>API: POST /api/complaint-chat/:complaintId
    API-->>Hook: { message: {...} }
    Hook->>WS: Emit nova mensagem (broadcast)
    WS-->>Hook: complaint_message event
    Hook-->>Component: Mensagem adicionada ao array
    Component->>Component: Auto-scroll + limpar input
```

### WebSocket Real-Time

```mermaid
sequenceDiagram
    participant Patient as Paciente (mobile)
    participant WS as WebSocket Server
    participant Hook as useComplaintChat (admin)
    participant Component as ComplaintChatSection

    Patient->>WS: Envia mensagem
    WS-->>Hook: complaint_message event
    Hook->>Component: Adiciona mensagem ao array
    Component->>Component: Auto-scroll
    Hook->>Hook: Incrementa unreadCount
    Hook->>Hook: Toca som de notificação
    Hook->>Hook: Exibe toast "Nova mensagem"
```

---

## Padrões Implementados

### TypeScript

```typescript
// ✅ Props fortemente tipadas
interface ComplaintChatSectionProps {
  complaintId: string
  patientName: string
  patientEmail?: string
}

// ✅ Uso de tipos do serviço
import type { ChatMessage } from '../../services/complaint-chat'
```

### React Hooks

```typescript
// ✅ Custom hook para lógica de chat
const { messages, isSending, sendMessage } = useComplaintChat(complaintId)

// ✅ useRef para scroll e input
const messagesEndRef = useRef<HTMLDivElement>(null)
const inputRef = useRef<HTMLTextAreaElement>(null)

// ✅ useEffect para auto-scroll
useEffect(() => {
  messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
}, [messages, isPatientTyping])
```

### Estado Local

```typescript
// ✅ Estado mínimo no componente
const [inputValue, setInputValue] = useState('')

// ✅ Estado de servidor no hook (React Query)
// messages, isLoading, isSending → gerenciados pelo hook
```

### Acessibilidade

```typescript
// ✅ ARIA labels
<textarea
  aria-label="Digite sua mensagem para o paciente"
  placeholder="Digite sua mensagem..."
/>

// ✅ ARIA live region para novas mensagens
<div ref={messagesEndRef} aria-live="polite" aria-atomic="true" />

// ✅ Ícones com aria-hidden
<ChatBubbleLeftIcon className="h-5 w-5" aria-hidden="true" />
```

### TailwindCSS

```typescript
// ✅ Dark mode support
className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white"

// ✅ Responsive design
className="flex flex-col h-full min-h-[500px] max-h-[600px]"

// ✅ Estados interativos
className="hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
```

---

## Funcionalidades Detalhadas

### 1. Auto-Scroll

**Implementação:**
```typescript
const messagesEndRef = useRef<HTMLDivElement>(null)

useEffect(() => {
  messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
}, [messages, isPatientTyping])

// No JSX:
<div ref={messagesEndRef} aria-live="polite" aria-atomic="true" />
```

**Comportamento:**
- Scroll automático quando nova mensagem chega
- Scroll quando indicador de "digitando..." aparece
- Smooth scroll para melhor UX

### 2. Envio de Mensagem

**Implementação:**
```typescript
const handleSend = async () => {
  if (!inputValue.trim() || isSending) return

  try {
    await sendMessage(inputValue)
    setInputValue('')
    setTimeout(() => inputRef.current?.focus(), 100)
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error)
  }
}

const handleKeyDown = (e: React.KeyboardEvent) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}
```

**Comportamento:**
- Enter: envia mensagem
- Shift+Enter: nova linha
- Limpa input após envio
- Re-foca input para digitação contínua
- Disable durante envio

### 3. Loading States

**Estados:**
```typescript
{isLoading ? (
  <div className="flex items-center justify-center py-12">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
    <p className="mt-2 text-sm text-gray-500">Carregando mensagens...</p>
  </div>
) : messages.length === 0 ? (
  <div className="text-center py-12">
    <ChatBubbleLeftIcon className="mx-auto h-12 w-12 text-gray-400" />
    <p className="mt-2 text-sm text-gray-500">Nenhuma mensagem ainda</p>
  </div>
) : (
  // Renderizar mensagens
)}
```

### 4. Badge de Não Lidas

**Implementação:**
```typescript
// Em complaint-detail.tsx
const { unreadCount: unreadChatCount } = useComplaintChat(complaintId)

const tabs = [
  // ...
  {
    name: 'Chat',
    icon: ChatBubbleLeftIcon,
    count: unreadChatCount,  // Badge mostra número
    content: <ComplaintChatSection ... />
  }
]
```

**Comportamento:**
- Badge aparece quando `unreadChatCount > 0`
- Atualiza em tempo real via WebSocket
- Reseta quando aba é aberta (hook marca como lidas)

---

## Comparação: Modal vs Aba Integrada

| Aspecto | ChatModal (Antigo) | ComplaintChatSection (Novo) |
|---------|-------------------|----------------------------|
| **Localização** | Modal flutuante | Aba na página de detalhes |
| **Abertura** | Botão/ícone específico | Tab navigation |
| **Context Switch** | Alto (abre/fecha modal) | Baixo (switch de aba) |
| **Espaço Visual** | Limitado (max-w-2xl) | Aproveita toda área direita |
| **Workflow** | Interrompe visualização | Integrado ao fluxo |
| **Código** | Dialogs, Transitions | Tabs, inline rendering |

---

## Performance

### Otimizações Implementadas

1. **React Query no Hook:**
   - Cache automático de mensagens
   - Invalidação inteligente
   - Refetch on window focus

2. **WebSocket Eficiente:**
   - Join/leave room automático
   - Prevenção de duplicatas no hook
   - Cleanup on unmount

3. **Scroll Condicional:**
   - Apenas em novas mensagens
   - Smooth behavior para UX

4. **Memoization:**
   - Componentes ChatMessage são React.FC (memoização natural)
   - Array de mensagens imutável (React Query)

---

## Testes Sugeridos

### Manuais

- [ ] Abrir reclamação com mensagens existentes
- [ ] Enviar mensagem como admin
- [ ] Receber mensagem de paciente (WebSocket)
- [ ] Ver indicador "digitando..." quando paciente digita
- [ ] Badge de não lidas atualiza em tempo real
- [ ] Auto-scroll funciona ao receber mensagem
- [ ] Keyboard navigation: Enter envia, Shift+Enter nova linha
- [ ] Loading state ao carregar mensagens
- [ ] Empty state quando não há mensagens
- [ ] Dark mode funciona corretamente
- [ ] Responsividade em telas menores

### Automatizados (Futuro)

```typescript
// Vitest + Testing Library
describe('ComplaintChatSection', () => {
  it('carrega mensagens ao montar', async () => {
    render(<ComplaintChatSection complaintId="123" patientName="João" />)
    await waitFor(() => {
      expect(screen.getByText('Olá, preciso de ajuda')).toBeInTheDocument()
    })
  })

  it('envia mensagem ao clicar Enviar', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText(/Digite sua mensagem/), 'Resposta')
    await user.click(screen.getByText('Enviar'))
    await waitFor(() => {
      expect(screen.getByText('Resposta')).toBeInTheDocument()
    })
  })

  it('envia mensagem ao pressionar Enter', async () => {
    const { user } = setup()
    const input = screen.getByLabelText(/Digite sua mensagem/)
    await user.type(input, 'Teste{Enter}')
    await waitFor(() => {
      expect(screen.getByText('Teste')).toBeInTheDocument()
    })
  })
})
```

### Playwright E2E (Futuro)

```typescript
test('admin pode enviar mensagem para paciente', async ({ page }) => {
  await page.goto('/complaints/abc123')
  await page.click('text=Chat')
  await page.fill('[aria-label*="Digite sua mensagem"]', 'Olá, como posso ajudar?')
  await page.click('text=Enviar')
  await expect(page.locator('text=Olá, como posso ajudar?')).toBeVisible()
})
```

---

## Próximos Passos

### Melhorias Futuras

1. **Upload de Anexos no Chat:**
   - Permitir envio de imagens/documentos inline
   - Drag-and-drop support

2. **Rich Text no Chat:**
   - Formatação básica (negrito, itálico, links)
   - Preview de URLs

3. **Histórico Paginado:**
   - Carregar mensagens antigas sob demanda
   - "Carregar mais mensagens" no topo

4. **Notificações Desktop:**
   - API de notificações do navegador
   - Solicitação de permissão

5. **Status de Leitura:**
   - Mostrar se mensagem foi lida pelo paciente
   - Double check marks (WhatsApp style)

6. **Busca em Mensagens:**
   - Input de busca na aba Chat
   - Highlight resultados

7. **Exportação de Chat:**
   - Incluir histórico de chat no PDF do dossiê
   - Opção de exportar apenas chat

---

## Troubleshooting

### Problema: Mensagens não carregam

**Causas:**
- API endpoint não responde
- Token JWT inválido
- TenantId incorreto

**Debug:**
```typescript
// Verificar no console:
console.log('Hook state:', { messages, isLoading, error })

// Verificar network tab (DevTools):
// GET /api/complaint-chat/:complaintId
// Status: 200 OK
// Response: { messages: [...], unreadCount: 0 }
```

### Problema: WebSocket não conecta

**Causas:**
- Servidor WebSocket offline
- CORS bloqueando conexão
- Token não enviado no handshake

**Debug:**
```typescript
// Em use-websocket.ts:
useEffect(() => {
  console.log('WebSocket status:', { isConnected, error })
}, [isConnected, error])
```

### Problema: Auto-scroll não funciona

**Causas:**
- `messagesEndRef.current` é null
- Scroll manual do usuário conflita

**Solução:**
```typescript
// Verificar ref está anexado:
<div ref={messagesEndRef} /> // OK
<div ref={undefined} />       // Erro

// Forçar scroll:
messagesEndRef.current?.scrollIntoView({
  behavior: 'smooth',
  block: 'end'
})
```

---

## Referências

### Arquivos Relacionados

- `/frontend/src/features/complaints/complaint-chat-section.tsx` - Componente principal
- `/frontend/src/features/complaints/complaint-detail.tsx` - Página de detalhes (modificada)
- `/frontend/src/hooks/use-complaint-chat.ts` - Hook de lógica de chat
- `/frontend/src/services/complaint-chat.ts` - API client
- `/frontend/src/features/complaints/chat-message.tsx` - Componente de mensagem
- `/frontend/src/features/complaints/typing-indicator.tsx` - Indicador de digitação

### Documentação Relacionada

- `/docs/backend/complaint-chat-api.md` - API de chat (backend)
- `/docs/frontend/websocket-integration.md` - Integração WebSocket
- `/docs/frontend/confirmation-modal.md` - Padrões de modal

### Dependências

- `@headlessui/react` - Tabs component
- `@heroicons/react` - Ícones
- `date-fns` - Formatação de datas
- `react-hot-toast` - Notificações
- `socket.io-client` - WebSocket

---

**Implementado por:** Claude Code (Avertum Frontend Builder)
**Data:** 2025-11-13
**Commit:** `feat(frontend): adicionar aba de chat integrada na página de detalhes de reclamação`
