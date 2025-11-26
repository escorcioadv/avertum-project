# Template Multi-Tenant - Plano de Migração

## Status da Migração

✅ **FASE 1 COMPLETA** - Schema modificado, tabela criada, dados migrados

## Fases da Migração

### Fase 1: Criação de Estrutura + Migração de Dados (COMPLETA ✅)

**Ações Executadas:**

1. ✅ Modificado schema Prisma:
   - Adicionado campo `content` (TEXT) em `DocumentTemplate`
   - Campo `tenantId` marcado como nullable e DEPRECATED
   - Criado model `TemplateAccess` com índices

2. ✅ Aplicado schema ao banco:
   ```bash
   npx prisma db push
   npx prisma generate
   ```

3. ✅ Migrado dados existentes:
   ```sql
   INSERT INTO template_access (id, "templateId", "tenantId", "grantedAt")
   SELECT gen_random_uuid()::text, id, "tenantId", "createdAt"
   FROM document_templates
   WHERE "tenantId" IS NOT NULL
   ON CONFLICT DO NOTHING;
   ```
   **Resultado:** 1 template migrado (Teste Procuração → Avertum)

4. ✅ Build bem-sucedido:
   ```bash
   npm run build
   # Successfully compiled: 156 files
   ```

---

### Fase 2: Atualização de Services/Routes (PENDENTE ⏳)

**Arquivos a Modificar:**

#### 1. `/backend/src/modules/document/document-service.ts`

**Mudanças:**
- Substituir queries de `DocumentTemplate` para usar `tenantAccess`
- Adicionar suporte ao campo `content`
- Validar acesso multi-tenant

**Antes:**
```typescript
async getTemplate(id: string, tenantId: string) {
  return this.prisma.documentTemplate.findFirst({
    where: { id, tenantId }
  })
}
```

**Depois:**
```typescript
async getTemplate(id: string, tenantId: string) {
  return this.prisma.documentTemplate.findFirst({
    where: {
      id,
      tenantAccess: { some: { tenantId } }
    },
    include: {
      tenantAccess: {
        where: { tenantId },
        include: { tenant: { select: { id: true, name: true } } }
      }
    }
  })
}
```

---

#### 2. `/backend/src/modules/document/document-routes.ts`

**Mudanças:**
- Endpoints para SUPER_ADMIN criar templates com `tenantIds[]`
- Endpoints para adicionar/remover acessos
- Validação de array `tenantIds` com Zod

**Novo Schema de Validação:**
```typescript
const CreateTemplateSchema = z.object({
  name: z.string().min(3),
  description: z.string().optional(),
  category: z.string(),
  content: z.string().optional(), // HTML do template
  fields: z.record(z.object({
    label: z.string(),
    type: z.enum(['text', 'number', 'date', 'email']),
    required: z.boolean()
  })),
  pdfUrl: z.string().url().optional(),
  tenantIds: z.array(z.string().uuid()).min(1) // Array de tenants com acesso
})
```

**Novo Endpoint:**
```typescript
app.post('/api/templates', {
  schema: {
    body: CreateTemplateSchema,
    response: { 200: TemplateResponseSchema }
  },
  preHandler: [app.authenticate, app.requireRole(['SUPER_ADMIN'])]
}, async (request, reply) => {
  const { tenantIds, ...templateData } = request.body

  const template = await prisma.documentTemplate.create({
    data: {
      ...templateData,
      tenantAccess: {
        create: tenantIds.map(tenantId => ({
          tenantId,
          grantedBy: request.user.userId
        }))
      }
    }
  })

  return reply.send(template)
})
```

---

#### 3. `/backend/src/modules/document/document-types.ts`

**Adicionar:**
```typescript
export interface DocumentTemplate {
  id: string
  name: string
  description?: string
  category: string
  version: string
  fields: Record<string, TemplateField>
  content?: string // HTML template
  pdfUrl?: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  tenantIds?: string[] // Virtual field - populated from tenantAccess
}

export interface TemplateField {
  label: string
  type: 'text' | 'number' | 'date' | 'email'
  required: boolean
  placeholder?: string
}

export interface TemplateAccess {
  id: string
  templateId: string
  tenantId: string
  grantedAt: Date
  grantedBy?: string
}
```

---

### Fase 3: Atualização do Frontend (PENDENTE ⏳)

**Arquivos a Modificar:**

#### 1. `/frontend/src/services/templates.ts`

**Mudanças:**
- Atualizar interface `DocumentTemplate` para incluir `content` e `tenantIds`
- Enviar `tenantIds` ao criar/editar templates

**Antes:**
```typescript
interface DocumentTemplate {
  id: string
  tenantId: string
  name: string
  // ...
}
```

**Depois:**
```typescript
interface DocumentTemplate {
  id: string
  name: string
  content?: string // HTML template
  tenantIds: string[] // Array de clínicas com acesso
  // ...
}

export const createTemplate = async (data: CreateTemplateInput) => {
  return api.post<DocumentTemplate>('/api/templates', {
    ...data,
    tenantIds: data.tenantIds || []
  })
}
```

---

#### 2. `/frontend/src/pages/templates/TemplateForm.tsx`

**Mudanças:**
- Adicionar campo `content` (editor HTML ou textarea)
- Adicionar campo `tenantIds` (multi-select de clínicas)
- Validar array de tenantIds

**Exemplo:**
```tsx
<FormField
  label="Conteúdo HTML (opcional)"
  name="content"
  as="textarea"
  rows={10}
  placeholder="<h1>Título</h1><p>Parágrafo com {{campo_dinamico}}</p>"
/>

<FormField
  label="Clínicas com Acesso"
  name="tenantIds"
  as="select"
  multiple
  required
  options={tenants.map(t => ({ value: t.id, label: t.name }))}
/>
```

---

### Fase 4: Testes (PENDENTE ⏳)

**Cenários de Teste:**

1. **Criar Template Multi-Tenant (SUPER_ADMIN)**
   - ✅ Criar template com `tenantIds: [clinic1, clinic2]`
   - ✅ Verificar que `TemplateAccess` foi criado corretamente
   - ✅ Verificar que ambas clínicas conseguem listar o template

2. **Listar Templates (ADMIN/EQUIPE)**
   - ✅ Listar templates deve retornar apenas os que o tenant tem acesso
   - ✅ Tenants sem acesso NÃO devem ver o template

3. **Editar Template**
   - ✅ Editar `tenantIds` deve remover acessos antigos e criar novos
   - ✅ Validar que clínicas removidas não têm mais acesso

4. **Renderizar Template com Content**
   - ✅ Template com `content` deve gerar HTML substituindo `{{campos}}`
   - ✅ Template sem `content` deve usar `pdfUrl` (comportamento antigo)

5. **Segurança**
   - ✅ Tenant sem acesso ao template deve receber 403 Forbidden
   - ✅ Apenas SUPER_ADMIN pode criar/editar templates globais

---

### Fase 5: Remoção do tenantId (FUTURO 🔮)

**Quando:** Após validar que tudo funciona em produção por 1-2 semanas

**Ações:**

1. Remover coluna `tenantId` de `document_templates`:
   ```prisma
   model DocumentTemplate {
     // REMOVER:
     // tenantId String?
     // tenant   Tenant? @relation(...)
   }
   ```

2. Criar migration:
   ```bash
   npx prisma migrate dev --name remove_template_deprecated_tenantid
   ```

3. Remover relação `documentTemplates` de `Tenant`:
   ```prisma
   model Tenant {
     // REMOVER:
     // documentTemplates DocumentTemplate[]
   }
   ```

---

## Rollback Plan

**Se houver problemas críticos:**

### Rollback de Schema:
```sql
-- 1. Copiar dados de template_access de volta para tenantId
UPDATE document_templates dt
SET "tenantId" = (
  SELECT ta."tenantId"
  FROM template_access ta
  WHERE ta."templateId" = dt.id
  LIMIT 1
)
WHERE dt."tenantId" IS NULL;

-- 2. Remover tabela template_access
DROP TABLE template_access;

-- 3. Restaurar schema anterior no Prisma
-- (fazer git revert do commit)

-- 4. Executar prisma db push
```

---

## Comandos de Deploy

### Backend (após mudanças em services/routes):
```bash
cd /var/www/avertum/backend

# Build
npm run build

# Restart PM2
pm2 restart avertum-backend-dev

# Verificar logs
pm2 logs avertum-backend-dev --lines 100
```

### Frontend (após mudanças no template form):
```bash
cd /var/www/avertum/frontend

# Build
npm run build

# Restart PM2
pm2 restart avertum-frontend-dev

# Verificar logs
pm2 logs avertum-frontend-dev --lines 100
```

---

## Verificação Pós-Deploy

**Checklist:**

- [ ] `GET /api/templates` retorna templates com acesso do tenant
- [ ] `POST /api/templates` (SUPER_ADMIN) cria template com `tenantAccess`
- [ ] `PUT /api/templates/:id` atualiza acessos corretamente
- [ ] Template com `content` renderiza HTML com campos substituídos
- [ ] Tenant sem acesso recebe 403 ao tentar acessar template
- [ ] Frontend exibe campo `tenantIds` no formulário
- [ ] Frontend exibe campo `content` no formulário
- [ ] Build frontend/backend sem erros de compilação

---

## Impacto em Endpoints Existentes

### Endpoints Afetados:

| Endpoint | Método | Mudanças |
|----------|--------|----------|
| `/api/templates` | GET | Substituir filtro `tenantId` por `tenantAccess` |
| `/api/templates/:id` | GET | Substituir filtro `tenantId` por `tenantAccess` |
| `/api/templates` | POST | Aceitar `tenantIds[]` e criar `TemplateAccess` |
| `/api/templates/:id` | PUT | Atualizar `tenantAccess` (delete + create) |
| `/api/templates/:id` | DELETE | Cascade delete remove `TemplateAccess` automaticamente |

---

## Zero-Downtime Considerations

**Compatibilidade Retroativa:**
- ✅ Campo `tenantId` mantido temporariamente
- ✅ Dados migrados antes de remover coluna
- ✅ API pode continuar funcionando durante deploy

**Estratégia de Deploy:**
1. Deploy backend com schema novo (Fase 1) ✅
2. Deploy backend services/routes (Fase 2)
3. Deploy frontend (Fase 3)
4. Validar em produção por 1-2 semanas
5. Remover `tenantId` (Fase 5)

---

## Métricas de Sucesso

**Performance:**
- Queries de templates devem usar índices de `template_access`
- Tempo de resposta < 100ms para `GET /api/templates`

**Segurança:**
- Zero vazamentos de templates entre tenants
- Auditoria completa de quem concedeu acessos

**Funcionalidade:**
- Templates podem ser compartilhados com N clínicas
- Campo `content` permite templates HTML dinâmicos

---

**Data da Migração:** 2025-11-03
**Status:** Fase 1 Completa ✅
**Próximos Passos:** Fase 2 (Backend Services/Routes)
