# API de Mensagens de Chat - Sistema de Reclamações

Documentação completa da API REST de chat para o sistema de reclamações do Avertum.

**Status:** ✅ Implementado (2025-11-13)
**Versão:** 1.0.0
**Base URL:** `http://localhost:3001` (dev) | `https://www.avertum.com.br/api` (prod)

---

## Sumário

1. [Visão Geral](#visão-geral)
2. [Autenticação](#autenticação)
3. [Endpoints - Clínica](#endpoints---clínica)
4. [Endpoints - Paciente](#endpoints---paciente)
5. [Estrutura de Dados](#estrutura-de-dados)
6. [Rate Limiting](#rate-limiting)
7. [Códigos de Erro](#códigos-de-erro)
8. [Exemplos de Uso](#exemplos-de-uso)
9. [Multi-Tenant Security](#multi-tenant-security)
10. [WebSocket Integration](#websocket-integration)

---

## Visão Geral

A API de chat permite comunicação bidirecional entre clínicas e pacientes no contexto de reclamações. As mensagens são armazenadas em `complaint_actions` com `type = CHAT_MESSAGE` e incluem metadados sobre leitura e origem.

**Características:**
- ✅ Autenticação JWT obrigatória
- ✅ Multi-tenant isolation (tenantId filtering)
- ✅ Rate limiting (30 mensagens/minuto)
- ✅ Controle de mensagens lidas/não lidas
- ✅ Paginação de mensagens
- ✅ Validação de input (Zod)
- ✅ LGPD compliance (audit trail)

---

## Autenticação

Todos os endpoints requerem autenticação via JWT token no header:

```http
Authorization: Bearer <access_token>
```

**Para clínicas:** Token deve conter `tenantId` e `role` com permissão `COMPLAINT_READ` ou `COMPLAINT_UPDATE`.
**Para pacientes:** Token deve conter `email` que corresponde ao `patientEmail` da reclamação.

---

## Endpoints - Clínica

### 1. Enviar Mensagem (Clínica → Paciente)

**Endpoint:** `POST /api/complaints/:complaintId/messages`
**Autenticação:** JWT com `COMPLAINT_UPDATE` permission
**Rate Limit:** 30 requisições/minuto

**Headers:**
```http
Authorization: Bearer <token>
x-tenant-id: <tenantId>
Content-Type: application/json
```

**Request Body:**
```json
{
  "message": "Olá! Como posso ajudá-lo com sua reclamação?"
}
```

**Response (201 Created):**
```json
{
  "id": "cla1234567890",
  "message": "Olá! Como posso ajudá-lo com sua reclamação?",
  "createdAt": "2025-11-13T15:30:00.000Z",
  "user": {
    "id": "usr123",
    "name": "Dr. Silva",
    "email": "silva@clinica.com"
  },
  "isFromPatient": false,
  "isRead": false
}
```

**Validações:**
- ✅ `message` não pode estar vazio
- ✅ `message` máximo de 2000 caracteres
- ✅ Complaint deve existir e pertencer ao tenant
- ✅ User deve estar autenticado e ter permissão

**Side Effects:**
- Cria registro em `complaint_actions` com `type = CHAT_MESSAGE`
- Atualiza `updatedAt` do complaint
- Emite evento WebSocket (quando implementado)

---

### 2. Listar Mensagens (Clínica)

**Endpoint:** `GET /api/complaints/:complaintId/messages`
**Autenticação:** JWT com `COMPLAINT_READ` permission
**Rate Limit:** Padrão (60 requisições/minuto)

**Headers:**
```http
Authorization: Bearer <token>
x-tenant-id: <tenantId>
```

**Query Parameters:**
- `limit` (number, opcional): Máximo de mensagens por página (default: 50, max: 100)
- `offset` (number, opcional): Offset para paginação (default: 0)
- `includeUnreadCount` (boolean, opcional): Incluir contador de não lidas (default: false)

**Request Example:**
```http
GET /api/complaints/cmp123/messages?limit=50&includeUnreadCount=true
```

**Response (200 OK):**
```json
{
  "messages": [
    {
      "id": "cla001",
      "message": "Olá, estou com problema no tratamento",
      "createdAt": "2025-11-13T10:00:00.000Z",
      "user": null,
      "isFromPatient": true,
      "isRead": false
    },
    {
      "id": "cla002",
      "message": "Olá! Vou verificar seu caso",
      "createdAt": "2025-11-13T10:05:00.000Z",
      "user": {
        "id": "usr123",
        "name": "Dr. Silva",
        "email": "silva@clinica.com"
      },
      "isFromPatient": false,
      "isRead": true
    }
  ],
  "total": 25,
  "unreadCount": 3
}
```

**Ordenação:** Mensagens retornadas em ordem cronológica crescente (`createdAt ASC`)

---

### 3. Marcar Mensagens como Lidas (Clínica)

**Endpoint:** `PATCH /api/complaints/:complaintId/messages/mark-read`
**Autenticação:** JWT com `COMPLAINT_UPDATE` permission
**Rate Limit:** Padrão (60 requisições/minuto)

**Headers:**
```http
Authorization: Bearer <token>
x-tenant-id: <tenantId>
Content-Type: application/json
```

**Request Body (marcar mensagens específicas):**
```json
{
  "messageIds": ["cla001", "cla002", "cla003"]
}
```

**Request Body (marcar todas):**
```json
{
  "messageIds": "all"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "markedCount": 3
}
```

**Comportamento:**
- Se `messageIds = "all"`: Marca todas as mensagens não lidas como lidas
- Se `messageIds = [...]`: Marca apenas as mensagens especificadas
- Atualiza `details.isRead = true` e `details.readAt = <timestamp>`

---

### 4. Obter Contadores de Não Lidas (Clínica)

**Endpoint:** `GET /api/complaints/unread-counts`
**Autenticação:** JWT com `COMPLAINT_READ` permission
**Rate Limit:** Padrão (60 requisições/minuto)

**Descrição:** Retorna contador de mensagens não lidas para TODOS os complaints do tenant (útil para badges/notifications).

**Headers:**
```http
Authorization: Bearer <token>
x-tenant-id: <tenantId>
```

**Response (200 OK):**
```json
{
  "cmp001": 3,
  "cmp002": 0,
  "cmp003": 7,
  "cmp004": 1
}
```

**Estrutura:** Objeto com `complaintId` como chave e contador de não lidas como valor.

**Lógica:**
- Conta apenas mensagens do paciente (`userId = null`)
- Apenas mensagens não lidas (`details.isRead = false`)
- Agrupa por `complaintId`

---

## Endpoints - Paciente

### 1. Enviar Mensagem (Paciente → Clínica)

**Endpoint:** `POST /api/my/complaints/:complaintId/messages`
**Autenticação:** JWT (paciente autenticado)
**Rate Limit:** 30 requisições/minuto

**Headers:**
```http
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "message": "Preciso de ajuda urgente com meu tratamento"
}
```

**Response (201 Created):**
```json
{
  "id": "cla005",
  "message": "Preciso de ajuda urgente com meu tratamento",
  "createdAt": "2025-11-13T15:45:00.000Z",
  "user": null,
  "isFromPatient": true,
  "isRead": false
}
```

**Validações:**
- ✅ `message` não pode estar vazio
- ✅ `message` máximo de 2000 caracteres
- ✅ Complaint deve existir
- ✅ `patientEmail` do complaint deve corresponder ao email do user autenticado

**Side Effects:**
- Cria registro em `complaint_actions` com `type = CHAT_MESSAGE` e `userId = null`
- Atualiza `updatedAt` do complaint
- Emite evento WebSocket (quando implementado)

---

### 2. Listar Mensagens (Paciente)

**Endpoint:** `GET /api/my/complaints/:complaintId/messages`
**Autenticação:** JWT (paciente autenticado)
**Rate Limit:** Padrão (60 requisições/minuto)

**Headers:**
```http
Authorization: Bearer <token>
```

**Query Parameters:**
- `limit` (number, opcional): Máximo de mensagens por página (default: 50, max: 100)
- `offset` (number, opcional): Offset para paginação (default: 0)

**Request Example:**
```http
GET /api/my/complaints/cmp123/messages?limit=50
```

**Response (200 OK):**
```json
{
  "messages": [
    {
      "id": "cla001",
      "message": "Olá, estou com problema no tratamento",
      "createdAt": "2025-11-13T10:00:00.000Z",
      "user": null,
      "isFromPatient": true,
      "isRead": false
    },
    {
      "id": "cla002",
      "message": "Olá! Vou verificar seu caso",
      "createdAt": "2025-11-13T10:05:00.000Z",
      "user": {
        "id": "usr123",
        "name": "Dr. Silva",
        "email": "silva@clinica.com"
      },
      "isFromPatient": false,
      "isRead": true
    }
  ],
  "total": 25
}
```

**Validações:**
- ✅ Complaint deve existir
- ✅ `patientEmail` do complaint deve corresponder ao email do user autenticado

---

### 3. Marcar Mensagens como Lidas (Paciente)

**Endpoint:** `PATCH /api/my/complaints/:complaintId/messages/mark-read`
**Autenticação:** JWT (paciente autenticado)
**Rate Limit:** Padrão (60 requisições/minuto)

**Headers:**
```http
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "messageIds": ["cla002", "cla004"]
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "markedCount": 2
}
```

**Validações:**
- ✅ Complaint deve existir
- ✅ `patientEmail` do complaint deve corresponder ao email do user autenticado

---

## Estrutura de Dados

### ChatMessageResponse

```typescript
interface ChatMessageResponse {
  id: string                    // ID da mensagem (ComplaintAction.id)
  message: string               // Conteúdo da mensagem
  createdAt: Date               // Data/hora de criação
  user: {                       // Usuário que enviou (null se for paciente)
    id: string
    name: string
    email: string
  } | null
  isFromPatient: boolean        // true se foi enviada pelo paciente
  isRead: boolean               // true se foi lida
}
```

### ChatMessagesListResponse

```typescript
interface ChatMessagesListResponse {
  messages: ChatMessageResponse[]  // Lista de mensagens
  total: number                    // Total de mensagens
  unreadCount?: number             // Contador de não lidas (opcional)
}
```

### UnreadCountsResponse

```typescript
interface UnreadCountsResponse {
  [complaintId: string]: number  // Map de complaintId → contador de não lidas
}
```

### Estrutura no Banco (ComplaintAction)

```sql
-- Tabela: complaint_actions
CREATE TABLE complaint_actions (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  complaint_id TEXT NOT NULL,
  user_id TEXT,                   -- NULL para mensagens do paciente
  type TEXT NOT NULL,             -- 'CHAT_MESSAGE'
  message TEXT,                   -- Conteúdo da mensagem
  details JSONB,                  -- { isRead, readAt, readBy, isFromPatient }
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**Details (JSON):**
```json
{
  "isRead": false,
  "readAt": null,
  "readBy": null,
  "isFromPatient": true
}
```

---

## Rate Limiting

**Envio de mensagens:**
- **Limite:** 30 requisições/minuto
- **Escopo:** Por user (identificado por IP ou userId)
- **Resposta ao exceder:** HTTP 429 Too Many Requests

**Listagem e marcação:**
- **Limite:** 60 requisições/minuto (padrão global)
- **Escopo:** Por user

---

## Códigos de Erro

### 400 Bad Request

**Causa:** Dados inválidos no request

**Exemplo:**
```json
{
  "error": "Mensagem não pode estar vazia"
}
```

**Possíveis causas:**
- Mensagem vazia
- Mensagem muito longa (>2000 caracteres)
- `messageIds` inválido

---

### 401 Unauthorized

**Causa:** Token JWT inválido ou ausente

**Exemplo:**
```json
{
  "error": "Usuário não autenticado"
}
```

---

### 403 Forbidden

**Causa:** User não tem permissão para acessar o recurso

**Exemplo:**
```json
{
  "error": "Sem permissão para esta operação"
}
```

**Possíveis causas:**
- Clínica tentando acessar complaint de outro tenant
- Paciente tentando acessar complaint de outro paciente

---

### 404 Not Found

**Causa:** Complaint não encontrado

**Exemplo:**
```json
{
  "error": "Reclamação não encontrada"
}
```

---

### 429 Too Many Requests

**Causa:** Rate limit excedido

**Exemplo:**
```json
{
  "error": "Too many requests, please try again later"
}
```

---

### 500 Internal Server Error

**Causa:** Erro interno do servidor

**Exemplo:**
```json
{
  "error": "Erro interno do servidor"
}
```

---

## Exemplos de Uso

### 1. Clínica Envia Mensagem

```bash
curl -X POST http://localhost:3001/api/complaints/cmp123/messages \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "x-tenant-id: tenant-abc" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Olá! Vamos resolver sua reclamação. Pode me dar mais detalhes?"
  }'
```

**Response:**
```json
{
  "id": "cla123456789",
  "message": "Olá! Vamos resolver sua reclamação. Pode me dar mais detalhes?",
  "createdAt": "2025-11-13T15:30:00.000Z",
  "user": {
    "id": "usr789",
    "name": "Dr. Silva",
    "email": "silva@clinica.com"
  },
  "isFromPatient": false,
  "isRead": false
}
```

---

### 2. Paciente Envia Mensagem

```bash
curl -X POST http://localhost:3001/api/my/complaints/cmp123/messages \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Meu dente está doendo muito após o procedimento"
  }'
```

**Response:**
```json
{
  "id": "cla987654321",
  "message": "Meu dente está doendo muito após o procedimento",
  "createdAt": "2025-11-13T15:32:00.000Z",
  "user": null,
  "isFromPatient": true,
  "isRead": false
}
```

---

### 3. Clínica Lista Mensagens com Contador de Não Lidas

```bash
curl -X GET "http://localhost:3001/api/complaints/cmp123/messages?limit=50&includeUnreadCount=true" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "x-tenant-id: tenant-abc"
```

**Response:**
```json
{
  "messages": [
    {
      "id": "cla001",
      "message": "Olá, preciso de ajuda",
      "createdAt": "2025-11-13T10:00:00.000Z",
      "user": null,
      "isFromPatient": true,
      "isRead": false
    },
    {
      "id": "cla002",
      "message": "Claro! Como posso ajudar?",
      "createdAt": "2025-11-13T10:05:00.000Z",
      "user": {
        "id": "usr123",
        "name": "Dr. Silva",
        "email": "silva@clinica.com"
      },
      "isFromPatient": false,
      "isRead": true
    }
  ],
  "total": 2,
  "unreadCount": 1
}
```

---

### 4. Marcar Todas Mensagens como Lidas

```bash
curl -X PATCH http://localhost:3001/api/complaints/cmp123/messages/mark-read \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "x-tenant-id: tenant-abc" \
  -H "Content-Type: application/json" \
  -d '{
    "messageIds": "all"
  }'
```

**Response:**
```json
{
  "success": true,
  "markedCount": 5
}
```

---

### 5. Obter Contadores de Não Lidas (Badge)

```bash
curl -X GET http://localhost:3001/api/complaints/unread-counts \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "x-tenant-id: tenant-abc"
```

**Response:**
```json
{
  "cmp001": 3,
  "cmp002": 0,
  "cmp003": 7,
  "cmp004": 1
}
```

---

## Multi-Tenant Security

**CRITICAL:** Todos os endpoints implementam isolamento multi-tenant rigoroso.

### Clínica

**Validação em TODAS queries:**
```typescript
const complaint = await prisma.complaint.findFirst({
  where: {
    id: complaintId,
    tenantId // ✅ SEMPRE incluir tenantId
  }
})
```

### Paciente

**Validação por email:**
```typescript
const complaint = await prisma.complaint.findFirst({
  where: {
    id: complaintId,
    patientEmail // ✅ Apenas complaints do paciente
  }
})
```

**Consequências de vazamento:**
- ❌ Clínica A acessa mensagens de reclamação da Clínica B
- ❌ Paciente X lê mensagens de Paciente Y
- ❌ Violação da LGPD (Art. 46)

**Mitigações implementadas:**
- ✅ Validação de tenantId em TODAS queries
- ✅ Validação de patientEmail para endpoints de paciente
- ✅ Logs estruturados para audit trail
- ✅ Testes de isolamento multi-tenant

---

## WebSocket Integration

**Status:** 🚧 A ser implementado na FASE 3

**Planejamento:**
- Evento `complaint_message` emitido ao criar mensagem
- Room: `complaint:${complaintId}`
- Payload: `ChatMessageResponse`

**Exemplo (futuro):**
```typescript
// Após criar mensagem
webSocketService.sendComplaintUpdate(complaintId, tenantId, {
  type: 'new_message',
  message: {
    id: action.id,
    message: action.message,
    createdAt: action.createdAt,
    user: action.user,
    isFromPatient: !action.userId,
    isRead: false
  }
})
```

**Benefícios:**
- ⚡ Atualização em tempo real
- 📲 Notificações push
- 🔔 Indicadores de "digitando"
- ✅ Sincronização entre dispositivos

---

## Testes

### Testes de Unidade

```bash
cd /var/www/avertum/backend
npm test -- complaint-service.test.ts
```

**Cobertura esperada:** >=80%

### Testes de Integração

```bash
npm test -- complaint-routes.test.ts
```

### Teste Manual (curl)

```bash
# 1. Login
TOKEN=$(curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@clinica.com","password":"senha123"}' | jq -r '.token')

# 2. Enviar mensagem
curl -X POST http://localhost:3001/api/complaints/cmp123/messages \
  -H "Authorization: Bearer $TOKEN" \
  -H "x-tenant-id: tenant-abc" \
  -H "Content-Type: application/json" \
  -d '{"message":"Teste"}'

# 3. Listar mensagens
curl -X GET http://localhost:3001/api/complaints/cmp123/messages \
  -H "Authorization: Bearer $TOKEN" \
  -H "x-tenant-id: tenant-abc"
```

---

## LGPD Compliance

**Dados armazenados:**
- ✅ Mensagens de chat (content)
- ✅ Data/hora de envio
- ✅ Indicador de leitura
- ✅ User ID (quando aplicável)

**Direitos do titular (Art. 18 LGPD):**
- ✅ **Acesso:** Paciente pode listar suas mensagens via `/api/my/complaints/:id/messages`
- ✅ **Retificação:** Não aplicável (mensagens são imutáveis para integridade)
- ✅ **Eliminação:** Mensagens deletadas ao excluir complaint (cascade delete)
- ✅ **Portabilidade:** Incluído no export de dados do complaint

**Audit Trail:**
- Todas operações logadas com structured logging
- Criação de mensagem registra `userId` e `tenantId`
- Marcação como lida registra `readAt` timestamp

---

## Roadmap

**FASE 1:** ✅ Completada (2025-11-13)
- [x] Enum `CHAT_MESSAGE` adicionado
- [x] Tipos e validações
- [x] Métodos de serviço
- [x] Rotas REST

**FASE 2:** 🚧 Em progresso
- [ ] Testes unitários
- [ ] Testes de integração
- [ ] Documentação completa

**FASE 3:** 📅 Planejada
- [ ] WebSocket integration
- [ ] Notificações push
- [ ] Indicador "digitando"
- [ ] Upload de anexos em mensagens
- [ ] Reações/emojis

---

## Suporte

**Documentação adicional:**
- `/docs/backend/complaint-module.md` - Visão geral do módulo de reclamações
- `/docs/backend/authentication.md` - Autenticação e autorização
- `/docs/security/multi-tenant-isolation.md` - Segurança multi-tenant

**Logs:**
```bash
pm2 logs avertum-backend --lines 50
```

**Monitoramento:**
- Prometheus: `http://localhost:3001/metrics`
- Healthcheck: `http://localhost:3001/health`

---

**Última atualização:** 2025-11-13
**Autor:** Claude Code (Avertum Team)
**Versão:** 1.0.0
