# Optimistic Update - Chat do Paciente

**Data:** 2025-11-13
**Autor:** Claude Code
**Arquivo modificado:** `/var/www/avertum/frontend/src/hooks/use-patient-chat.ts`

## Problema

O chat do paciente não mostrava a mensagem enviada **imediatamente** após o clique no botão "Enviar". A mensagem só aparecia após:
- Reload da página, OU
- Mensagem do WebSocket (que atualmente não está habilitado)

**Resultado:** UX ruim, feedback lento, paciente não sabe se a mensagem foi enviada.

---

## Solução Implementada

### 1. Optimistic Update no `sendMessage`

**Antes:**
```typescript
const sendMessage = useCallback(async (message: string) => {
  if (!message.trim()) return

  try {
    setIsSending(true)
    await patientComplaintChatService.sendMessage(complaintId, message)
    // WebSocket vai adicionar a mensagem automaticamente ← NÃO FUNCIONA
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error)
    toast.error('Erro ao enviar mensagem')
    throw error
  } finally {
    setIsSending(false)
  }
}, [complaintId])
```

**Depois:**
```typescript
const sendMessage = useCallback(async (message: string) => {
  if (!message.trim()) return

  try {
    setIsSending(true)
    const newMessage = await patientComplaintChatService.sendMessage(complaintId, message)

    // Optimistic update: adicionar mensagem imediatamente na UI
    setMessages(prev => [...prev, newMessage])
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error)
    toast.error('Erro ao enviar mensagem')
    throw error
  } finally {
    setIsSending(false)
  }
}, [complaintId])
```

**Mudança principal:**
- API `sendMessage` retorna a mensagem criada (tipo `ChatMessage`)
- Adicionamos imediatamente no estado local: `setMessages(prev => [...prev, newMessage])`

---

### 2. Lógica Anti-Duplicatas no WebSocket Handler

**Antes:**
```typescript
const handleNewMessage = (data: any) => {
  if (data.complaintId === complaintId && data.message) {
    setMessages(prev => [...prev, data.message])
    // ... notificações ...
  }
}
```

**Depois:**
```typescript
const handleNewMessage = (data: any) => {
  if (data.complaintId === complaintId && data.message) {
    // Prevenir duplicatas: só adicionar se não existir no array
    setMessages(prev => {
      const exists = prev.some(msg => msg.id === data.message.id)
      return exists ? prev : [...prev, data.message]
    })

    // ... notificações ...
  }
}
```

**Por que é importante:**
- Quando o WebSocket for habilitado, ele vai emitir a mensagem após criação
- Sem esta lógica, a mensagem apareceria **duas vezes** (optimistic + WebSocket)
- Com `some()`, verificamos se a mensagem já existe pelo ID antes de adicionar

---

## Benefícios

✅ **Feedback instantâneo:** Mensagem aparece imediatamente após envio
✅ **Melhor UX:** Paciente sabe que a mensagem foi enviada
✅ **Auto-scroll:** Já existe `useEffect` que faz scroll automático quando `messages` muda
✅ **Compatível com WebSocket:** Quando habilitado, funcionará corretamente sem duplicatas
✅ **Sem breaking changes:** Código existente continua funcionando

---

## Como Testar

1. Acessar https://www.avertum.com.br/paciente/reclamacoes
2. Abrir detalhes de uma reclamação
3. Enviar uma mensagem no chat
4. **Resultado esperado:** Mensagem aparece IMEDIATAMENTE (sem esperar reload)
5. Verificar que não há mensagens duplicadas

---

## Próximos Passos (Futuro)

- Habilitar WebSocket no backend (já está configurado no frontend)
- Testar fluxo completo com WebSocket ativo
- Garantir que notificações em tempo real funcionam corretamente
- Adicionar indicador visual de "mensagem enviando..." (caso erro na API)

---

## Arquivos Relacionados

- **Hook modificado:** `/var/www/avertum/frontend/src/hooks/use-patient-chat.ts`
- **API service:** `/var/www/avertum/frontend/src/services/patient-complaint-chat.ts`
- **Componente que usa:** `/var/www/avertum/frontend/src/pages/patient-complaint-detail-page.tsx`

---

## Commit

```
feat(frontend): adicionar optimistic update no chat do paciente

- Modificar método sendMessage para adicionar mensagem imediatamente no estado local
- Implementar lógica anti-duplicatas no handler do WebSocket
- Garantir feedback instantâneo ao paciente após envio de mensagem
- Manter compatibilidade com WebSocket futuro
```

**Commit hash:** `8028980`

---

## Referências

- **Pattern:** Optimistic UI Updates (React best practices)
- **Docs React Query:** https://tanstack.com/query/latest/docs/react/guides/optimistic-updates
- **Hook WebSocket:** `/var/www/avertum/frontend/src/hooks/use-websocket.ts`
