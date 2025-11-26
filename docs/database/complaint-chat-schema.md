# Schema de Chat para Reclamacoes

## Visao Geral

O sistema de chat utiliza a tabela existente `complaint_actions` para armazenar mensagens entre clinica e paciente.

**Data:** 2025-11-13
**Versao:** 1.0.0
**Status:** Implementado

---

## Estrutura de Dados

### ActionType: CHAT_MESSAGE

Identifica que a action e uma mensagem de chat (nao uma mudanca de status, comentario, etc).

**Valores do enum ActionType:**
```sql
STATUS_CHANGE
COMMENT
ASSIGNMENT
ATTACHMENT
EMAIL_SENT
SYSTEM_ACTION
CHAT_MESSAGE  -- NOVO (2025-11-13)
```

---

## Campos Utilizados

### Tabela `complaint_actions`

```prisma
model ComplaintAction {
  id          String     @id @default(cuid())
  tenantId    String     -- Multi-tenant isolation (OBRIGATORIO)
  complaintId String     -- FK para Complaint
  userId      String?    -- null = mensagem do paciente, preenchido = usuario da clinica
  type        ActionType -- CHAT_MESSAGE para mensagens
  message     String?    -- Conteudo da mensagem de chat
  details     Json?      -- Metadados: { isRead, readAt, readBy, isFromPatient }
  createdAt   DateTime   @default(now())

  complaint   Complaint  @relation(fields: [complaintId], references: [id], onDelete: Cascade)
  tenant      Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user        User?      @relation(fields: [userId], references: [id])
}
```

---

## Uso dos Campos

### `message` (text)
- **Obrigatorio para tipo CHAT_MESSAGE**
- Conteudo da mensagem de chat
- Maximo: 2000 caracteres (validado na API)
- Exemplo: `"Ola, gostaria de mais informacoes sobre o meu tratamento."`

### `userId` (text, nullable)
- **Se preenchido:** Mensagem enviada por usuario da clinica (admin/atendente)
- **Se null:** Mensagem enviada pelo paciente
- Utilizado para diferenciar remetente na UI

### `details` (jsonb)
Estrutura JSON com metadados da mensagem:

```json
{
  "isRead": false,
  "readAt": null,
  "readBy": null,
  "isFromPatient": true
}
```

**Campos:**
- `isRead` (boolean): Se a mensagem foi lida
- `readAt` (string ISO 8601): Timestamp de quando foi lida
- `readBy` (string): ID do usuario que leu (para auditoria LGPD)
- `isFromPatient` (boolean): true = paciente, false = clinica

---

## Queries Comuns

### 1. Buscar Mensagens de Chat de uma Reclamacao

```sql
SELECT
  ca.id,
  ca.message,
  ca.createdAt,
  ca.userId,
  u.name as userName,
  u.email as userEmail,
  ca.details->>'isRead' as is_read,
  ca.details->>'isFromPatient' as is_from_patient
FROM complaint_actions ca
LEFT JOIN users u ON u.id = ca."userId"
WHERE ca."complaintId" = :complaintId
  AND ca.type = 'CHAT_MESSAGE'
  AND ca."tenantId" = :tenantId  -- OBRIGATORIO (multi-tenant)
ORDER BY ca."createdAt" ASC;
```

**Resultado esperado:**
```
| id   | message              | createdAt           | userId | userName      | is_read | is_from_patient |
|------|----------------------|---------------------|--------|---------------|---------|-----------------|
| abc1 | Ola, preciso ajuda   | 2025-11-13 10:00:00 | null   | null          | false   | true            |
| abc2 | Claro, como posso... | 2025-11-13 10:05:00 | xyz123 | Maria Silva   | true    | false           |
```

---

### 2. Contar Mensagens Nao Lidas (para badge)

```sql
SELECT COUNT(*)
FROM complaint_actions
WHERE "complaintId" = :complaintId
  AND type = 'CHAT_MESSAGE'
  AND "userId" IS NOT NULL  -- Mensagens da clinica
  AND "tenantId" = :tenantId  -- OBRIGATORIO (multi-tenant)
  AND (details->>'isRead')::boolean = false;
```

**Uso:** Exibir badge com numero de mensagens nao lidas.

---

### 3. Marcar Mensagem como Lida

```sql
UPDATE complaint_actions
SET details = jsonb_set(
  jsonb_set(
    jsonb_set(details, '{isRead}', 'true'::jsonb),
    '{readAt}', to_jsonb(NOW()::text)
  ),
  '{readBy}', to_jsonb(:userId::text)
)
WHERE id = :messageId
  AND "tenantId" = :tenantId  -- OBRIGATORIO (multi-tenant)
  AND type = 'CHAT_MESSAGE';
```

**Uso:** Quando usuario abre o chat e visualiza mensagens.

---

### 4. Criar Nova Mensagem de Chat (Prisma)

```typescript
// Usuario da clinica enviando mensagem
await prisma.complaintAction.create({
  data: {
    tenantId: '...',
    complaintId: '...',
    userId: 'user-id-xyz',  // ID do usuario da clinica
    type: 'CHAT_MESSAGE',
    message: 'Ola, como posso ajudar?',
    details: {
      isRead: false,
      readAt: null,
      readBy: null,
      isFromPatient: false
    }
  }
})

// Paciente enviando mensagem (userId = null)
await prisma.complaintAction.create({
  data: {
    tenantId: '...',
    complaintId: '...',
    userId: null,  // Paciente nao possui userId
    type: 'CHAT_MESSAGE',
    message: 'Preciso de ajuda com meu tratamento',
    details: {
      isRead: false,
      readAt: null,
      readBy: null,
      isFromPatient: true
    }
  }
})
```

---

## Multi-Tenant Isolation

### OBRIGATORIO: Filtro por tenantId

**Todas as queries DEVEM filtrar por `tenantId`:**

```sql
-- CORRETO
WHERE ca."complaintId" = :complaintId
  AND ca."tenantId" = :tenantId  -- OBRIGATORIO
  AND ca.type = 'CHAT_MESSAGE'

-- PERIGOSO (vazamento de dados!)
WHERE ca."complaintId" = :complaintId
  AND ca.type = 'CHAT_MESSAGE'
  -- Faltou tenantId!
```

### Validacao de Acesso

**Pacientes:**
- So podem ver mensagens de suas proprias reclamacoes
- Verificar `patientEmail` da reclamacao corresponde ao email do paciente autenticado

**Usuarios da clinica:**
- So podem ver mensagens de reclamacoes do seu tenant
- Filtro por `tenantId` extraido do JWT

---

## LGPD Compliance

### Dados Pessoais Sensiveis

**Mensagens sao dados pessoais sensiveis** (Art. 11, LGPD)

**Campos de auditoria:**
- `createdAt` - Timestamp de criacao (auditoria)
- `userId` - Autor da mensagem (auditoria)
- `details.readBy` - Quem leu a mensagem (auditoria)
- `details.readAt` - Quando foi lida (auditoria)

### Direito ao Esquecimento (Art. 18, III)

**Futuro:** Implementar soft delete ou anonimizacao:

```sql
-- Opcao 1: Soft delete
UPDATE complaint_actions
SET message = '[Mensagem excluida pelo usuario]'
WHERE id = :messageId AND "tenantId" = :tenantId;

-- Opcao 2: Hard delete
DELETE FROM complaint_actions
WHERE id = :messageId AND "tenantId" = :tenantId;
```

### Retencao de Dados

**Politica sugerida:**
- Mensagens vinculadas a reclamacao ativa: Sem prazo de expiracao
- Mensagens de reclamacoes resolvidas: 5 anos (Art. 16, LGPD)
- Apos periodo: Anonimizar ou deletar

---

## Performance

### Indices Existentes

```sql
-- Indices na tabela complaint_actions
CREATE INDEX "complaint_actions_complaintId_idx" ON "complaint_actions"("complaintId");
CREATE INDEX "complaint_actions_tenantId_idx" ON "complaint_actions"("tenantId");
CREATE INDEX "complaint_actions_userId_idx" ON "complaint_actions"("userId");
```

**Cobertura:**
- Buscar mensagens por reclamacao: `complaintId_idx` (eficiente)
- Filtro multi-tenant: `tenantId_idx` (eficiente)
- Filtro por autor: `userId_idx` (eficiente)

### Otimizacoes Futuras

**Se houver 100+ mensagens por reclamacao:**

1. **Paginacao:**
```typescript
const messages = await prisma.complaintAction.findMany({
  where: { complaintId, tenantId, type: 'CHAT_MESSAGE' },
  orderBy: { createdAt: 'desc' },
  take: 20,  // 20 mensagens por pagina
  skip: page * 20
})
```

2. **Indice composto:**
```sql
CREATE INDEX "complaint_actions_chat_idx"
ON "complaint_actions"("complaintId", "type", "tenantId")
WHERE type = 'CHAT_MESSAGE';
```

3. **Cache (Redis):**
```typescript
// Cachear ultimas 50 mensagens por 5 minutos
const cacheKey = `chat:${complaintId}`
const cached = await redis.get(cacheKey)
if (cached) return JSON.parse(cached)

const messages = await prisma.complaintAction.findMany(...)
await redis.setex(cacheKey, 300, JSON.stringify(messages))
```

---

## Validacoes Recomendadas (API)

### Schema Zod (Backend)

```typescript
import { z } from 'zod'

export const CreateChatMessageSchema = z.object({
  complaintId: z.string().cuid(),
  message: z.string()
    .min(1, 'Mensagem nao pode ser vazia')
    .max(2000, 'Mensagem muito longa (max 2000 caracteres)')
})

export const MarkAsReadSchema = z.object({
  messageId: z.string().cuid()
})
```

### Endpoint Exemplo

```typescript
// POST /api/complaints/:complaintId/chat
app.post('/api/complaints/:complaintId/chat', {
  schema: {
    body: CreateChatMessageSchema,
    response: { 200: ChatMessageResponseSchema }
  },
  preHandler: [app.authenticate, app.tenantContext]
}, async (request, reply) => {
  const { complaintId } = request.params
  const { message } = request.body
  const { tenantId, userId } = request.user

  // Verificar se reclamacao pertence ao tenant
  const complaint = await prisma.complaint.findFirst({
    where: { id: complaintId, tenantId }
  })

  if (!complaint) {
    return reply.status(404).send({ error: 'Reclamacao nao encontrada' })
  }

  // Criar mensagem
  const chatMessage = await prisma.complaintAction.create({
    data: {
      tenantId,
      complaintId,
      userId,  // Usuario da clinica
      type: 'CHAT_MESSAGE',
      message,
      details: {
        isRead: false,
        readAt: null,
        readBy: null,
        isFromPatient: false
      }
    }
  })

  return reply.send(chatMessage)
})
```

---

## Exemplo de UI (Frontend)

### Timeline de Mensagens

```tsx
<div className="chat-timeline">
  {messages.map((msg) => (
    <div key={msg.id} className={msg.isFromPatient ? 'patient' : 'clinic'}>
      <div className="message-header">
        <span>{msg.userName || 'Paciente'}</span>
        <span>{formatDate(msg.createdAt)}</span>
      </div>
      <div className="message-body">
        {msg.message}
      </div>
      {!msg.isRead && <Badge>Nao lida</Badge>}
    </div>
  ))}
</div>
```

### Badge de Mensagens Nao Lidas

```tsx
<button onClick={openChat}>
  Chat
  {unreadCount > 0 && (
    <Badge variant="danger">{unreadCount}</Badge>
  )}
</button>
```

---

## Proximos Passos

### Backend
1. Criar endpoint `POST /api/complaints/:id/chat` (enviar mensagem)
2. Criar endpoint `GET /api/complaints/:id/chat` (listar mensagens)
3. Criar endpoint `PATCH /api/complaints/:id/chat/:messageId/read` (marcar como lida)
4. Adicionar validacoes Zod
5. Implementar rate limiting (evitar spam)

### Frontend
1. Criar componente `ChatTimeline.tsx`
2. Adicionar badge de mensagens nao lidas
3. Implementar auto-refresh (polling ou WebSocket)
4. Adicionar notificacao sonora para novas mensagens
5. Implementar scroll automatico para ultima mensagem

### Testes
1. Unit tests: Criar mensagem, marcar como lida
2. Integration tests: Multi-tenant isolation
3. E2E tests: Fluxo completo de chat

---

## Referencias

- **Prisma Docs:** https://www.prisma.io/docs
- **LGPD (Lei 13.709/2018):** http://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm
- **OWASP Top 10:** https://owasp.org/www-project-top-ten/

---

**Ultima Atualizacao:** 2025-11-13
**Versao:** 1.0.0
**Status:** Implementado
**Autor:** Database Architect (Claude Code)
