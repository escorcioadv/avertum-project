# Chat UI Implementation - Frontend

**Data:** 2025-11-13
**Status:** ✅ Implementado e Deployado
**Fase:** 3/3 (UI com WebSocket)

---

## Resumo

Interface completa de chat entre clínica e paciente no painel administrativo, com modal responsivo, badges de não lidas, integração WebSocket em tempo real, e indicador de "digitando".

---

## Arquitetura

### Serviços (`/frontend/src/services/`)

#### `complaint-chat.ts`
```typescript
class ComplaintChatService {
  // Enviar mensagem (clínica → paciente)
  sendMessage(complaintId: string, message: string): Promise<ChatMessage>

  // Listar mensagens com paginação
  getMessages(complaintId: string, options): Promise<ChatMessagesResponse>

  // Marcar mensagens como lidas
  markAsRead(complaintId: string, messageIds: string[] | 'all'): Promise<Response>

  // Obter contadores de não lidas (para badges)
  getUnreadCounts(): Promise<UnreadCountsResponse>
}
```

**Endpoints consumidos:**
- `GET /complaints/:id/messages` - Lista mensagens
- `POST /complaints/:id/messages` - Envia mensagem
- `PATCH /complaints/:id/messages/mark-read` - Marca como lidas
- `GET /complaints/unread-counts` - Contadores globais

---

### Hooks (`/frontend/src/hooks/`)

#### `use-websocket.ts`
Hook genérico para conexão socket.io-client:
- Conecta com `VITE_WEBSOCKET_URL` (default: `http://localhost:3001`)
- Auth via JWT token (`localStorage.getItem('auth_token')`)
- Reconexão automática (5 tentativas, delay 1s)
- Events: `connect`, `disconnect`, `connect_error`

#### `use-complaint-chat.ts`
Hook principal para gerenciar chat de uma reclamação:
- **State:** messages, unreadCount, isLoading, isSending, isPatientTyping
- **Actions:** sendMessage(), markAllAsRead(), reload()
- **WebSocket:**
  - Join: `join_complaint_room(complaintId)`
  - Listen: `complaint_message`, `user_typing`
  - Leave: `leave_complaint_room(complaintId)`
- **Notificações:**
  - Toast ao receber mensagem do paciente
  - Som de notificação (`/sounds/notification.mp3`)
  - Atualiza contador de não lidas

#### `use-unread-counts.ts`
Hook para gerenciar contadores globais (badges):
- Carrega contadores via API ao montar
- Atualiza em tempo real via WebSocket (`complaint_message`)
- Fornece `getCount(complaintId)` para components

---

### Componentes (`/frontend/src/features/complaints/`)

#### `chat-modal.tsx`
Modal principal do chat (HeadlessUI Dialog):
- **Header:** Avatar, título "Chat com {patientName}", protocolo
- **Body:** Histórico de mensagens (auto-scroll), loading skeleton, empty state
- **Footer:** Textarea (2 rows, resize-none), botão enviar (ícone avião)
- **Keyboard:** Enter envia, Shift+Enter nova linha
- **Estados:**
  - Loading: spinner no centro
  - Sending: botão disabled + spinner
  - Typing: `<TypingIndicator>` abaixo das mensagens
- **Lifecycle:**
  - `useEffect`: auto-scroll ao adicionar mensagem
  - `useEffect`: marcar todas como lidas ao abrir (`unreadCount > 0`)
  - `useEffect`: focus no textarea ao abrir (setTimeout 100ms)

#### `chat-message.tsx`
Bubble de mensagem individual:
- **Layout:** `justify-start` (paciente) ou `justify-end` (clínica)
- **Avatar:** Círculo com ícone UserIcon (cinza para paciente, azul para clínica)
- **Bubble:**
  - Paciente: bg-white, border-gray-200
  - Clínica: bg-blue-600, text-white
- **Conteúdo:**
  - Nome do usuário (se clínica)
  - Mensagem (text-sm)
  - Timestamp relativo (`formatDistanceToNow`, pt-BR)

#### `typing-indicator.tsx`
Indicador animado "Paciente está digitando...":
- 3 bolinhas (w-2 h-2, bg-gray-400, rounded-full)
- Animação `animate-bounce` com delays escalonados (0ms, 150ms, 300ms)
- Emoji ✍️ no avatar

#### `chat-button.tsx`
Botão com badge de não lidas:
- **Ícone:** `ChatBubbleLeftIcon` (h-5 w-5)
- **Badge:** span absoluto (-top-1 -right-1), bg-red-500, text-white
- **Contador:** mostra número (1-9) ou "9+"
- **Hover:** bg-gray-100 (light), bg-gray-700 (dark)
- Renderiza `<ChatModal>` internamente (controla `isOpen` com useState)

---

### Integrações

#### `complaint-list.tsx`
```tsx
// Import
import { ChatButton } from './chat-button'
import { useUnreadCounts } from '../../hooks/use-unread-counts'

// Hook
const { counts, getCount } = useUnreadCounts()

// Coluna Ações (dentro do map de complaints)
<td className="px-4 py-3 whitespace-nowrap text-right">
  <div className="flex items-center justify-end gap-2">
    <ChatButton
      complaintId={complaint.id}
      complaintProtocol={complaint.protocol}
      patientName={complaint.patientName}
      unreadCount={getCount(complaint.id)}
    />
    {/* Menu dropdown existente */}
  </div>
</td>
```

#### `complaint-kanban.tsx`
```tsx
// Import
import { useUnreadCounts } from '../../hooks/use-unread-counts'

// Hook
const { counts, getCount } = useUnreadCounts()

// Passar para colunas
<KanbanColumn
  status={status}
  complaints={complaintsByStatus[status]}
  onOpenDetail={(id) => setSelectedComplaintId(id)}
  getUnreadCount={getCount}  // ← Nova prop
/>
```

#### `kanban-column.tsx`
```tsx
interface KanbanColumnProps {
  getUnreadCount?: (complaintId: string) => number  // ← Nova prop
}

// Passar para cards
<ComplaintCardV2
  complaint={complaint}
  onOpenDetail={onOpenDetail}
  unreadCount={getUnreadCount ? getUnreadCount(complaint.id) : 0}
/>
```

#### `complaint-card-v2.tsx`
```tsx
// Import
import { ChatBubbleLeftIcon } from '@heroicons/react/24/outline'
import { ChatModal } from './chat-modal'
import { useState } from 'react'

// Props
interface ComplaintCardV2Props {
  unreadCount?: number  // ← Nova prop
}

// State
const [isChatModalOpen, setIsChatModalOpen] = useState(false)

// Footer (antes do botão "Ver detalhes")
<button
  type="button"
  data-no-dnd="true"  // ← Evita conflito com drag-and-drop
  onClick={(e) => {
    e.stopPropagation()
    setIsChatModalOpen(true)
  }}
  onPointerDown={(e) => e.stopPropagation()}  // ← Evita ativar drag
  className="relative p-1 rounded-md hover:bg-blue-50 transition-colors"
>
  <ChatBubbleLeftIcon className="h-3.5 w-3.5 text-gray-600" />
  {unreadCount > 0 && (
    <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-red-500 text-white text-[8px]">
      {unreadCount > 9 ? '9+' : unreadCount}
    </span>
  )}
</button>

{/* Renderizar modal */}
<ChatModal
  isOpen={isChatModalOpen}
  onClose={() => setIsChatModalOpen(false)}
  complaintId={complaint.id}
  complaintProtocol={complaint.protocol}
  patientName={complaint.patientName}
/>
```

---

## WebSocket Events

### Cliente → Servidor

#### `join_complaint_room`
```typescript
socket.emit('join_complaint_room', complaintId)
```
- Entra na room específica da reclamação
- Permite receber atualizações em tempo real

#### `leave_complaint_room`
```typescript
socket.emit('leave_complaint_room', complaintId)
```
- Sai da room ao desmontar o hook
- Evita memory leaks

---

### Servidor → Cliente

#### `complaint_message`
```typescript
socket.on('complaint_message', (data) => {
  // data.complaintId: string
  // data.message: ChatMessage
  // data.message.isFromPatient: boolean
})
```
- Disparado quando nova mensagem é enviada (clínica ou paciente)
- Hook adiciona mensagem ao state local
- Se `isFromPatient === true`:
  - Incrementa `unreadCount`
  - Exibe toast: "Nova mensagem do paciente"
  - Toca som: `/sounds/notification.mp3`

#### `user_typing`
```typescript
socket.on('user_typing', (data) => {
  // data.roomId: string (complaintId)
  // data.isTyping: boolean
  // data.userId?: string (undefined para paciente)
})
```
- Disparado quando paciente começa/para de digitar
- Hook atualiza `isPatientTyping` se `!data.userId` (paciente anônimo)
- Exibe `<TypingIndicator>` no chat

---

## Fluxo de Uso

### 1. Clínica abre chat
```
Usuario clica ChatButton
  → setState(isModalOpen = true)
  → useComplaintChat(complaintId) mount
  → socket.emit('join_complaint_room', complaintId)
  → loadMessages() via API
  → markAllAsRead() se unreadCount > 0
  → auto-focus textarea
```

### 2. Clínica envia mensagem
```
Usuario digita texto + Enter
  → sendMessage(inputValue)
  → POST /complaints/:id/messages
  → Backend salva mensagem
  → Backend emite 'complaint_message' via WebSocket
  → Hook recebe evento e adiciona à lista local
  → Auto-scroll para nova mensagem
  → Limpar input
```

### 3. Paciente envia mensagem (enquanto modal aberto)
```
Paciente envia no portal público
  → Backend emite 'complaint_message' com isFromPatient=true
  → Hook recebe evento
  → Adiciona mensagem à lista
  → Incrementa unreadCount (mas imediatamente marca como lida)
  → Exibe toast "Nova mensagem do paciente"
  → Toca som notification.mp3
  → Auto-scroll
```

### 4. Paciente está digitando
```
Paciente digita no portal (debounce 500ms)
  → Backend emite 'user_typing' com isTyping=true
  → Hook atualiza isPatientTyping = true
  → Renderiza <TypingIndicator>
  → Após 3s sem digitar: isTyping=false
  → TypingIndicator desaparece
```

### 5. Fechar modal
```
Usuario clica X ou fora do modal
  → setState(isModalOpen = false)
  → useComplaintChat unmount
  → socket.emit('leave_complaint_room', complaintId)
```

---

## Estilos e Responsividade

### Modal
- Max-width: `max-w-2xl`
- Max-height: `max-h-[80vh]`
- Flex column: header fixo, body scroll, footer fixo
- Backdrop: `bg-black/30`
- z-index: `z-[100]` (acima de tudo)

### Mensagens
- Max-width bubble: `max-w-[70%]`
- Scroll suave: `scroll-behavior: smooth`
- Padding consistente: `p-4` (body), `px-4 py-2` (bubbles)

### Badge
- Tamanho absoluto: `h-5 w-5` (lista), `h-3 w-3` (kanban)
- Background: `bg-red-500` (sempre vermelho)
- Text: `text-white`, `text-xs` ou `text-[8px]`
- Position: `-top-1 -right-1` (ajustar conforme context)

### Dark Mode
- Todos componentes suportam `dark:` classes
- Modal: `dark:bg-gray-800`
- Mensagens: `dark:bg-gray-800` (paciente), `bg-blue-600` (clínica)
- Textarea: `dark:bg-gray-700`, `dark:text-white`

---

## Variáveis de Ambiente

### Frontend (.env)
```bash
VITE_WEBSOCKET_URL=http://localhost:3001  # URL do servidor WebSocket
```

**Produção:**
- Backend e frontend no mesmo domínio (reverse proxy)
- WebSocket usa mesma URL base (`https://www.avertum.com.br`)
- CORS configurado no backend para permitir origin

---

## Dependências Instaladas

### `socket.io-client`
```bash
npm install socket.io-client
```
- Versão: 4.x
- Biblioteca oficial do Socket.IO para cliente
- Suporta: WebSocket, polling, reconexão, auth

---

## Testes Manuais

### Checklist QA

- [ ] **Badge aparece com contador correto:**
  - Criar mensagens do paciente via backend/script
  - Verificar badge vermelho com número certo
  - Abrir modal → badge deve zerar

- [ ] **Modal abre e lista mensagens:**
  - Clicar botão chat
  - Modal abre centralmente
  - Mensagens carregam em ordem cronológica
  - Auto-scroll para última mensagem

- [ ] **Enviar mensagem:**
  - Digitar texto no textarea
  - Pressionar Enter → mensagem enviada
  - Mensagem aparece imediatamente (bubble azul, direita)
  - Input limpo após envio

- [ ] **Receber mensagem em tempo real:**
  - Abrir chat
  - Enviar mensagem como paciente (outro dispositivo/tab)
  - Mensagem aparece instantaneamente (bubble cinza, esquerda)
  - Toast "Nova mensagem do paciente"
  - Som toca (se arquivo existe)

- [ ] **Indicador "digitando":**
  - Abrir chat
  - Paciente começa digitar (outro dispositivo)
  - Indicador "Paciente está digitando..." aparece
  - 3s após parar, indicador some

- [ ] **Marcar como lidas:**
  - Badge com contador > 0
  - Abrir modal
  - Badge zera imediatamente
  - Backend registra isRead=true

- [ ] **Dark mode:**
  - Alternar tema no sistema
  - Todos componentes do chat respeitam dark mode
  - Contraste legível

- [ ] **Responsividade:**
  - Mobile: modal ocupa 100% width (com padding)
  - Tablet: max-w-2xl
  - Desktop: centralizado

---

## Melhorias Futuras

### Funcionalidades
- [ ] Upload de anexos no chat (imagens, PDF)
- [ ] Markdown support para formatação básica
- [ ] Emoji picker
- [ ] Confirmação de leitura (double check)
- [ ] Histórico paginado (carregar mais mensagens antigas)
- [ ] Busca de mensagens (ctrl+F dentro do chat)
- [ ] Exportar conversa (PDF/TXT)

### Performance
- [ ] Virtualização de mensagens (react-window) para chats longos
- [ ] Debounce no "digitando" (500ms)
- [ ] Cache local de mensagens (IndexedDB)
- [ ] Lazy loading de imagens/anexos

### UX
- [ ] Notificação de desktop (Notification API)
- [ ] Som customizável
- [ ] Badge animado (pulse) ao receber mensagem
- [ ] Indicador de mensagens não enviadas (retry)
- [ ] "Rolar para o fim" button quando não está no bottom

### Segurança
- [ ] Rate limiting no frontend (max 10 msgs/min)
- [ ] XSS protection em mensagens (DOMPurify)
- [ ] Criptografia E2E (opcional, para mensagens sensíveis)

---

## Troubleshooting

### Badge não aparece
**Problema:** Contador sempre 0
**Causa:** API `/unread-counts` não retorna dados
**Solução:**
```bash
# Verificar backend logs
pm2 logs avertum-backend --lines 50

# Testar endpoint direto
curl -H "Authorization: Bearer <token>" \
  http://localhost:3001/api/complaints/unread-counts

# Verificar console do browser
# DevTools → Network → XHR → verificar response
```

### WebSocket não conecta
**Problema:** `isConnected = false`, sem eventos em tempo real
**Causa:** URL incorreto ou CORS
**Solução:**
```bash
# Verificar VITE_WEBSOCKET_URL
echo $VITE_WEBSOCKET_URL

# Testar conexão manualmente
node
> const io = require('socket.io-client')
> const socket = io('http://localhost:3001', { auth: { token: 'seu_jwt' } })
> socket.on('connect', () => console.log('✅ Connected'))
> socket.on('connect_error', (err) => console.error('❌ Error:', err))

# Verificar CORS no backend
# backend/src/plugins/cors.ts → origins deve incluir frontend URL
```

### Mensagens duplicadas
**Problema:** Cada mensagem aparece 2x
**Causa:** Hook montou 2x (React StrictMode) sem cleanup
**Solução:**
```typescript
// use-complaint-chat.ts
useEffect(() => {
  if (!socket || !isConnected) return

  socket.emit('join_complaint_room', complaintId)

  const handleNewMessage = (data) => { /* ... */ }
  socket.on('complaint_message', handleNewMessage)

  return () => {
    socket.emit('leave_complaint_room', complaintId)
    socket.off('complaint_message', handleNewMessage)  // ← CRUCIAL
  }
}, [socket, isConnected, complaintId])
```

### "Digitando" nunca desaparece
**Problema:** Indicador fica travado em "está digitando"
**Causa:** Backend não enviou `isTyping=false`
**Solução:**
- Backend deve enviar evento após 3s sem `user_typing` input
- Adicionar timeout no frontend:
```typescript
useEffect(() => {
  if (isPatientTyping) {
    const timeout = setTimeout(() => setIsPatientTyping(false), 5000)
    return () => clearTimeout(timeout)
  }
}, [isPatientTyping])
```

---

## Arquivos Criados/Modificados

### Criados
```
frontend/src/services/complaint-chat.ts
frontend/src/hooks/use-websocket.ts
frontend/src/hooks/use-complaint-chat.ts
frontend/src/hooks/use-unread-counts.ts
frontend/src/features/complaints/chat-modal.tsx
frontend/src/features/complaints/chat-message.tsx
frontend/src/features/complaints/chat-button.tsx
frontend/src/features/complaints/typing-indicator.tsx
```

### Modificados
```
frontend/src/features/complaints/complaint-list.tsx         (+ ChatButton)
frontend/src/features/complaints/complaint-kanban.tsx       (+ useUnreadCounts)
frontend/src/features/complaints/kanban-column.tsx          (+ getUnreadCount prop)
frontend/src/features/complaints/complaint-card-v2.tsx      (+ ChatButton + modal)
frontend/package.json                                        (+ socket.io-client)
frontend/package-lock.json                                   (updated)
```

---

## Referências

- [Socket.IO Client Docs](https://socket.io/docs/v4/client-api/)
- [HeadlessUI Dialog](https://headlessui.com/react/dialog)
- [React Hook Form](https://react-hook-form.com/)
- [date-fns formatDistanceToNow](https://date-fns.org/docs/formatDistanceToNow)

---

**Documentação gerada em:** 2025-11-13
**Última atualização:** 2025-11-13
**Responsável:** Claude (Avertum Frontend Builder)
