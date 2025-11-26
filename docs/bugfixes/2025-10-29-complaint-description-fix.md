# Bugfix: Correção de exibição de descrição no modal de reclamações

**Data:** 2025-10-29
**Tipo:** Bugfix crítico
**Afetado:** Frontend - Modal de detalhes de reclamações
**Commit:** 62aafad

---

## Problema Identificado

Usuários não conseguiam visualizar a descrição das reclamações ao abrir o modal de detalhes (ícone de "olho").

### Causa Raiz

O método `getComplaint()` em `/var/www/avertum/frontend/src/services/complaint.ts` estava retornando o objeto completo `response.data`, que contém a estrutura:

```typescript
{
  complaint: { id, protocol, description, ... },
  actions: [...]
}
```

Porém, o hook `useComplaint` em `use-complaints.ts` esperava receber apenas o objeto `complaint`, resultando em:

- `complaint.description` → `undefined`
- `complaint.protocol` → `undefined`
- Outros campos também inacessíveis

### Fluxo do Erro

```
API Backend (complaint-service.ts)
  ↓ Retorna: { complaint: {...}, actions: [...] }
Frontend Service (complaint.ts)
  ↓ Retornava: response.data (objeto inteiro) ❌
Hook (use-complaints.ts)
  ↓ Esperava: apenas objeto complaint
  ↓ Recebia: { complaint: {...}, actions: [...] }
  ↓ Resultado: complaint.description = undefined
Modal (complaint-detail-modal.tsx)
  ↓ Não exibia description
```

---

## Correção Aplicada

### Arquivo Modificado

`/var/www/avertum/frontend/src/services/complaint.ts` (linhas 93-101)

### Código ANTES (incorreto)

```typescript
/**
 * Get complaint details
 */
async getComplaint(complaintId: string): Promise<Complaint> {
  const response = await apiClient.get<Complaint>(`${this.apiPrefix}/${complaintId}`)
  return response.data  // ❌ Retorna objeto inteiro
}
```

### Código DEPOIS (correto)

```typescript
/**
 * Get complaint details
 */
async getComplaint(complaintId: string): Promise<Complaint> {
  const response = await apiClient.get<{ complaint: Complaint; actions: any[] }>(
    `${this.apiPrefix}/${complaintId}`
  )
  return response.data.complaint  // ✅ Retorna apenas complaint
}
```

### Mudanças Realizadas

1. **Tipo do response:** Alterado de `<Complaint>` para `<{ complaint: Complaint; actions: any[] }>`
2. **Retorno:** Alterado de `response.data` para `response.data.complaint`
3. **Alinhamento:** Agora está alinhado com `ComplaintDetailResponse` do backend

---

## Validação

### Build

```bash
cd /var/www/avertum/frontend
npm run build
# ✅ Build completo sem erros
```

### Verificações Realizadas

- ✅ Tipo `ComplaintDetailResponse` confirmado no backend (`backend/src/modules/complaint/complaint-types.ts`)
- ✅ Service `getComplaint()` no backend retorna `{ complaint: {...}, actions: [...] }`
- ✅ Hook `useComplaint` agora recebe objeto `Complaint` correto
- ✅ Modal `ComplaintDetailModal` terá acesso a `complaint.description`

---

## Impacto

### Antes da Correção

- ❌ Descrição não era exibida no modal
- ❌ Protocol não era exibido
- ❌ Outros campos do complaint inacessíveis
- ❌ Modal praticamente vazio

### Depois da Correção

- ✅ Descrição exibida corretamente
- ✅ Protocol exibido corretamente
- ✅ Todos os campos do complaint acessíveis
- ✅ Modal totalmente funcional

---

## Arquivos Relacionados

### Frontend

- **Serviço:** `/var/www/avertum/frontend/src/services/complaint.ts`
- **Hook:** `/var/www/avertum/frontend/src/hooks/use-complaints.ts`
- **Modal:** `/var/www/avertum/frontend/src/features/complaints/complaint-detail-modal.tsx`

### Backend (referência)

- **Service:** `/var/www/avertum/backend/src/modules/complaint/complaint-service.ts` (linha 571-633)
- **Types:** `/var/www/avertum/backend/src/modules/complaint/complaint-types.ts` (linha 192-195)
- **Routes:** `/var/www/avertum/backend/src/modules/complaint/complaint-routes.ts` (linha 410-446)

---

## Tipo Backend (ComplaintDetailResponse)

```typescript
export interface ComplaintDetailResponse {
  complaint: ComplaintData
  actions?: ComplaintAction[] | PublicComplaintAction[]
}
```

O backend sempre retorna esse formato para o endpoint `GET /api/complaints/:complaintId`.

---

## Próximos Passos

### Deploy

```bash
# Rebuild frontend
cd /var/www/avertum/frontend
npm run build

# Se usando Docker
docker compose build frontend
docker compose up -d --force-recreate frontend

# Se usando PM2
pm2 restart <frontend-process-name>
```

### Testes

1. **Teste funcional:**
   - Abrir dashboard de reclamações
   - Clicar no ícone de "olho" em qualquer reclamação
   - Verificar se a descrição é exibida no modal

2. **Teste de API:**
   ```bash
   curl -X GET "http://localhost:3001/api/complaints/{complaintId}" \
     -H "Authorization: Bearer $TOKEN"
   # Deve retornar: { complaint: {...}, actions: [...] }
   ```

3. **Teste de integração:**
   - Verificar console do navegador (não deve haver erros)
   - Verificar que `complaint.description` não é undefined

---

## Lições Aprendidas

1. **Sempre verificar tipos de retorno da API** antes de mapear no frontend
2. **Usar tipagem TypeScript estrita** para detectar inconsistências
3. **Testar fluxos completos** (API → Service → Hook → Component)
4. **Documentar contratos de API** claramente no backend

---

## Responsáveis

- **Identificação do bug:** User reportou "não consigo ver a descrição"
- **Diagnóstico:** Claude Code (avertum-frontend-builder)
- **Correção:** Claude Code
- **Commit:** 62aafad

---

## Tags

`bugfix` `frontend` `complaints` `modal` `description` `typescript` `api-integration`

---

**Status:** ✅ Corrigido e commitado
**Pendente:** Deploy em produção
