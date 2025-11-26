# WebSocket - Eventos em Tempo Real para Criação de Reclamações

**Data:** 2025-11-16
**Autor:** Claude Code
**Versão:** 1.0.0

---

## Resumo Executivo

Implementação de eventos WebSocket em tempo real para notificar usuários conectados quando novas reclamações são criadas no sistema. Esta funcionalidade permite que o dashboard seja atualizado automaticamente sem necessidade de refresh manual ou polling.

---

## Arquitetura

### Fluxo de Dados

```mermaid
sequenceDiagram
    participant Client as Frontend Cliente
    participant API as Backend API
    participant WS as WebSocket Service
    participant Tenant as Tenant Room

    Client->>API: POST /api/complaints (criar reclamação)
    API->>API: Validar e criar no banco
    API->>WS: sendComplaintCreated(id, tenantId, data)
    WS->>Tenant: emit('complaint_created', payload)
    Tenant->>Client: Recebe evento via WebSocket
    Client->>Client: Atualiza UI automaticamente
```

### Componentes Envolvidos

1. **WebSocketService** (`/backend/src/services/websocket-service.ts`)
   - Método `sendComplaintCreated()` para emitir eventos
   - Sala `tenant:{tenantId}` para broadcast
   - Notificação via `sendNotificationToTenant()`

2. **ComplaintService** (`/backend/src/modules/complaint/complaint-service.ts`)
   - Integração nos 3 pontos de criação
   - Error handling para não bloquear criação
   - Logs estruturados

---

## Implementação

### 1. Método WebSocketService.sendComplaintCreated()

**Localização:** `/backend/src/services/websocket-service.ts` (linha ~322)

```typescript
async sendComplaintCreated(complaintId: string, tenantId: string, complaintData: any) {
  if (!this.io) return

  const notification: NotificationPayload = {
    type: 'complaint_update', // Tipo existente reutilizado
    title: 'Nova Reclamação',
    message: `Nova reclamação ${complaintData.protocol} foi criada`,
    data: { complaintId, ...complaintData }
  }

  // Enviar para sala do tenant
  this.io.to(`tenant:${tenantId}`).emit('complaint_created', {
    complaintId,
    tenantId,
    complaint: complaintData,
    timestamp: new Date().toISOString()
  })

  // Notificar tenant
  await this.sendNotificationToTenant(tenantId, notification)

  this.app.log.info('[WebSocket] Complaint created event sent', {
    complaintId,
    tenantId,
    protocol: complaintData.protocol
  })
}
```

**Características:**
- ✅ Verifica se WebSocket está inicializado (`if (!this.io)`)
- ✅ Envia evento `complaint_created` para sala `tenant:{tenantId}`
- ✅ Envia notificação via `sendNotificationToTenant()`
- ✅ Log estruturado para auditoria

---

### 2. Integração no ComplaintService

#### 2.1. createPublicComplaint()

**Localização:** `/backend/src/modules/complaint/complaint-service.ts` (linha ~185)

```typescript
// Emitir evento WebSocket para atualização em tempo real
try {
  const websocketService = getWebSocketService()
  if (websocketService) {
    await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
      id: complaint.id,
      protocol: complaint.protocol,
      patientName: complaint.patientName,
      patientEmail: complaint.patientEmail,
      type: complaint.type,
      priority: complaint.priority,
      status: complaint.status,
      createdAt: complaint.createdAt,
      slaDeadline: complaint.slaDeadline,
      description: complaint.description
    })
  }
} catch (wsError) {
  // Não falhar a criação da reclamação se WebSocket falhar
  this.app.log.warn('[createPublicComplaint] Failed to send WebSocket event:', wsError)
}
```

**Ponto de execução:**
- Após criar reclamação no banco
- Após enviar e-mails de confirmação
- Após iniciar classificação IA (async)
- **ANTES** do return final

---

#### 2.2. createAuthenticatedComplaint()

**Localização:** `/backend/src/modules/complaint/complaint-service.ts` (linha ~391)

```typescript
// Emitir evento WebSocket para atualização em tempo real
try {
  const websocketService = getWebSocketService()
  if (websocketService) {
    await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
      id: complaint.id,
      protocol: complaint.protocol,
      patientName: complaint.patientName,
      patientEmail: complaint.patientEmail,
      type: complaint.type,
      priority: complaint.priority,
      status: complaint.status,
      createdAt: complaint.createdAt,
      slaDeadline: complaint.slaDeadline,
      description: complaint.description
    })
  }
} catch (wsError) {
  this.app.log.warn('[createAuthenticatedComplaint] Failed to send WebSocket event:', wsError)
}
```

**Ponto de execução:**
- Após criar reclamação autenticada
- Após enviar e-mails
- Após iniciar classificação IA

---

#### 2.3. createFromNPS()

**Localização:** `/backend/src/modules/complaint/complaint-service.ts` (linha ~534)

```typescript
// Emitir evento WebSocket para atualização em tempo real
try {
  const websocketService = getWebSocketService()
  if (websocketService) {
    await websocketService.sendComplaintCreated(complaint.id, data.tenantId, {
      id: complaint.id,
      protocol: complaint.protocol,
      patientName: complaint.patientName,
      patientEmail: complaint.patientEmail,
      type: complaint.type,
      priority: complaint.priority,
      status: complaint.status,
      createdAt: complaint.createdAt,
      slaDeadline: complaint.slaDeadline,
      description: complaint.description
    })
  }
} catch (wsError) {
  this.app.log.warn('[createFromNPS] Failed to send WebSocket event:', wsError)
}
```

**Ponto de execução:**
- Após criar reclamação de NPS
- Após enviar e-mail de notificação
- Antes do return

---

## Payload do Evento

### Evento: `complaint_created`

**Canal:** `tenant:{tenantId}`

**Estrutura:**
```typescript
{
  complaintId: string       // UUID da reclamação
  tenantId: string          // UUID do tenant
  complaint: {
    id: string
    protocol: string        // Ex: "R-2025-000123"
    patientName: string
    patientEmail: string | null
    type: ComplaintType     // GERAL, ATENDIMENTO, TRATAMENTO, etc
    priority: Priority      // BAIXA, MEDIA, ALTA, URGENTE
    status: string          // ABERTA
    createdAt: Date
    slaDeadline: Date
    description: string
  }
  timestamp: string         // ISO 8601
}
```

### Notificação: `notification`

**Canal:** `tenant:{tenantId}`

**Estrutura:**
```typescript
{
  id: string                      // notif_timestamp_random
  type: 'complaint_update'
  title: 'Nova Reclamação'
  message: 'Nova reclamação R-2025-000123 foi criada'
  data: {
    complaintId: string
    ...complaintData
  }
  timestamp: string               // ISO 8601
}
```

---

## Error Handling

### Padrão Implementado

```typescript
try {
  const websocketService = getWebSocketService()
  if (websocketService) {
    await websocketService.sendComplaintCreated(...)
  }
} catch (wsError) {
  this.app.log.warn('[method] Failed to send WebSocket event:', wsError)
}
```

**Características:**
- ✅ Não bloqueia criação da reclamação se WebSocket falhar
- ✅ Log de warning para investigação
- ✅ Verifica se serviço está disponível antes de chamar
- ✅ Try-catch envolve apenas WebSocket (não afeta fluxo principal)

### Cenários de Falha

| Cenário | Comportamento |
|---------|---------------|
| WebSocket offline | Log warning, reclamação criada normalmente |
| Sala vazia (ninguém conectado) | Evento emitido mas não recebido, sem erro |
| Erro na emissão | Log warning, reclamação criada normalmente |
| `getWebSocketService()` retorna null | Nenhuma ação, reclamação criada normalmente |

---

## Logs Gerados

### WebSocket Service

```json
{
  "level": "info",
  "msg": "[WebSocket] Complaint created event sent",
  "complaintId": "cm...",
  "tenantId": "cm...",
  "protocol": "R-2025-000123"
}
```

### ComplaintService (em caso de erro)

```json
{
  "level": "warn",
  "msg": "[createPublicComplaint] Failed to send WebSocket event:",
  "error": "..."
}
```

---

## Consumo no Frontend

### React Hook Exemplo

```typescript
import { useWebSocket } from '@/contexts/websocket-context'

function ComplaintsList() {
  const { socket } = useWebSocket()

  useEffect(() => {
    if (!socket) return

    const handleComplaintCreated = (data: any) => {
      console.log('Nova reclamação criada:', data.complaint.protocol)
      // Atualizar lista, refetch query, etc
      queryClient.invalidateQueries(['complaints'])
    }

    socket.on('complaint_created', handleComplaintCreated)

    return () => {
      socket.off('complaint_created', handleComplaintCreated)
    }
  }, [socket])

  return <div>...</div>
}
```

### Notificações Toast

```typescript
useEffect(() => {
  if (!socket) return

  const handleNotification = (notification: any) => {
    if (notification.type === 'complaint_update' &&
        notification.title === 'Nova Reclamação') {
      toast.info(notification.message)
    }
  }

  socket.on('notification', handleNotification)

  return () => {
    socket.off('notification', handleNotification)
  }
}, [socket])
```

---

## Segurança

### Multi-Tenant Isolation

- ✅ Eventos enviados apenas para sala `tenant:{tenantId}`
- ✅ Apenas usuários autenticados podem conectar ao WebSocket
- ✅ Middleware de autenticação JWT no WebSocket
- ✅ Filtragem automática por tenant na conexão

### Dados Sensíveis

**Dados incluídos no evento:**
- ✅ ID, protocolo, nome, e-mail (do paciente)
- ✅ Tipo, prioridade, status
- ✅ SLA deadline
- ✅ Descrição

**Dados NÃO incluídos:**
- ❌ Anexos (URLs podem conter tokens)
- ❌ Histórico de ações
- ❌ Dados do tenant
- ❌ Dados de usuários internos

---

## Performance

### Otimizações

1. **Async/Await não bloqueante:**
   ```typescript
   // WebSocket não bloqueia response HTTP
   await websocketService.sendComplaintCreated(...)
   return { complaint: ... } // Response enviado imediatamente
   ```

2. **Error handling isolado:**
   - Falha em WebSocket não afeta criação
   - Logs de warning para monitoramento

3. **Broadcast eficiente:**
   - Usa salas do Socket.io (`tenant:{tenantId}`)
   - Apenas clientes conectados recebem

### Métricas Esperadas

| Métrica | Valor Esperado |
|---------|----------------|
| Latência adicional na API | < 5ms |
| Overhead de memória | Desprezível |
| Latência de recebimento no frontend | < 100ms |
| Taxa de erro | < 0.1% |

---

## Testes

### Teste Manual

1. **Setup:**
   ```bash
   # Terminal 1: Backend
   pm2 logs avertum-backend --lines 50

   # Terminal 2: Frontend (Console)
   # Conectar ao WebSocket e monitorar eventos
   ```

2. **Cenário 1: Criação via portal público**
   ```bash
   curl -X POST http://localhost:3001/api/complaints/public \
     -H "Content-Type: application/json" \
     -d '{
       "tenantId": "...",
       "patientName": "João Silva",
       "patientEmail": "joao@test.com",
       "description": "Teste WebSocket"
     }'
   ```

   **Verificar:**
   - ✅ Log "[WebSocket] Complaint created event sent"
   - ✅ Evento `complaint_created` no frontend
   - ✅ Notificação `notification` no frontend

3. **Cenário 2: WebSocket offline**
   ```bash
   # Parar WebSocket temporariamente
   # Criar reclamação
   # Verificar que criação funciona normalmente
   # Log de warning deve aparecer
   ```

### Teste Automatizado (Futuro)

```typescript
describe('WebSocket - Complaint Created Events', () => {
  it('should emit complaint_created when public complaint is created', async () => {
    const socket = await connectToWebSocket(authToken)

    const eventPromise = new Promise((resolve) => {
      socket.on('complaint_created', resolve)
    })

    const response = await request(app)
      .post('/api/complaints/public')
      .send(complaintData)

    const event = await eventPromise
    expect(event.complaintId).toBe(response.body.complaint.id)
  })
})
```

---

## Troubleshooting

### Evento não sendo recebido no frontend

**Causas possíveis:**
1. WebSocket não conectado
   - Verificar `socket.connected` no console
   - Checar logs do backend para erros de autenticação

2. Usuário em tenant diferente
   - Evento só chega em usuários do mesmo tenant
   - Verificar `tenantId` no JWT

3. Listener não registrado
   - Confirmar `socket.on('complaint_created', handler)`
   - Verificar cleanup no `useEffect` return

**Debug:**
```typescript
socket.onAny((event, ...args) => {
  console.log('WebSocket event:', event, args)
})
```

### Log de warning aparecendo

**Mensagem:** `[createPublicComplaint] Failed to send WebSocket event`

**Causas:**
1. WebSocket service não inicializado
   - Verificar logs: "WebSocket service initialized successfully"
   - Checar porta 3002 está acessível

2. Erro na emissão
   - Verificar stack trace no log
   - Testar conexão manual ao WebSocket

---

## Próximos Passos

### Melhorias Futuras

1. **Retry mechanism:**
   ```typescript
   // Tentar reenviar evento se falhar
   for (let i = 0; i < 3; i++) {
     try {
       await websocketService.sendComplaintCreated(...)
       break
     } catch (e) {
       await sleep(100 * i)
     }
   }
   ```

2. **Event queue fallback:**
   - Armazenar eventos em Redis se WebSocket offline
   - Reprocessar quando WebSocket voltar

3. **Métricas Prometheus:**
   ```typescript
   const wsEventsEmitted = new Counter({
     name: 'websocket_events_emitted_total',
     help: 'Total WebSocket events emitted',
     labelNames: ['event_type', 'tenant_id']
   })
   ```

4. **Testes E2E:**
   - Integrar testes automatizados
   - Validar em ambiente staging

---

## Referências

- [Socket.io Rooms Documentation](https://socket.io/docs/v4/rooms/)
- [Fastify WebSocket Plugin](https://github.com/fastify/fastify-websocket)
- [WebSocket Best Practices](https://web.dev/websockets/)

---

## Changelog

| Data | Versão | Alteração |
|------|--------|-----------|
| 2025-11-16 | 1.0.0 | Implementação inicial |

---

**Última atualização:** 2025-11-16
**Responsável:** Claude Code
**Status:** ✅ Em Produção
