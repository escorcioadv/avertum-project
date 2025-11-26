# Template Multi-Tenant Schema Documentation

## Resumo das Mudanças

Esta documentação descreve as mudanças implementadas no schema Prisma para suportar:
1. **Campo `content`** - Armazenamento de HTML para templates dinâmicos
2. **Multi-Tenant Access** - Templates podem ser compartilhados com múltiplas clínicas

## Tabelas Modificadas/Criadas

### 1. DocumentTemplate

**Mudanças:**
- ✅ Adicionado campo `content` (TEXT) para HTML do template
- ✅ Campo `tenantId` marcado como DEPRECATED e nullable (para migração)
- ✅ Relação com `Tenant` marcada como opcional
- ✅ Nova relação `tenantAccess` (Many-to-Many via TemplateAccess)

**Schema:**
```prisma
model DocumentTemplate {
  id             String           @id @default(cuid())
  tenantId       String?          // DEPRECATED - Keep temporarily for data migration
  name           String
  description    String?
  category       String
  version        String           @default("1.0")
  fields         Json
  content        String?          @db.Text // HTML template with dynamic fields {{field}}
  pdfUrl         String?          // Optional - for PDF-based templates
  isActive       Boolean          @default(true)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
  links          DocumentLink[]
  tenant         Tenant?          @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  tenantAccess   TemplateAccess[] // Templates can be shared with multiple tenants

  @@map("document_templates")
}
```

**Colunas:**

| Coluna | Tipo | Nullable | Default | Descrição |
|--------|------|----------|---------|-----------|
| `id` | TEXT (UUID) | ❌ | cuid() | Primary key |
| `tenantId` | TEXT (UUID) | ✅ | NULL | **DEPRECATED** - Manter apenas para migração |
| `name` | TEXT | ❌ | - | Nome do template |
| `description` | TEXT | ✅ | NULL | Descrição detalhada |
| `category` | TEXT | ❌ | - | Categoria (ex: "procuracao", "contrato") |
| `version` | TEXT | ❌ | "1.0" | Versão do template |
| `fields` | JSONB | ❌ | - | Definição dos campos dinâmicos |
| `content` | TEXT | ✅ | NULL | **NOVO** - HTML com placeholders `{{campo}}` |
| `pdfUrl` | TEXT | ✅ | NULL | URL do PDF (para templates PDF) |
| `isActive` | BOOLEAN | ❌ | true | Template ativo |
| `createdAt` | TIMESTAMP | ❌ | now() | Data de criação |
| `updatedAt` | TIMESTAMP | ❌ | now() | Data de atualização |

**Relações:**
- `links` → `DocumentLink[]` (One-to-Many)
- `tenant` → `Tenant?` (Many-to-One - DEPRECATED)
- `tenantAccess` → `TemplateAccess[]` (One-to-Many)

---

### 2. TemplateAccess (NOVA TABELA)

**Propósito:**
Tabela de junção para permitir que um template seja compartilhado com múltiplas clínicas.

**Schema:**
```prisma
model TemplateAccess {
  id         String           @id @default(cuid())
  templateId String
  tenantId   String
  grantedAt  DateTime         @default(now())
  grantedBy  String?          // User ID who granted access (for audit)
  template   DocumentTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)
  tenant     Tenant           @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@unique([templateId, tenantId])
  @@index([templateId])
  @@index([tenantId])
  @@map("template_access")
}
```

**Colunas:**

| Coluna | Tipo | Nullable | Default | Descrição |
|--------|------|----------|---------|-----------|
| `id` | TEXT (UUID) | ❌ | cuid() | Primary key |
| `templateId` | TEXT (UUID) | ❌ | - | FK para DocumentTemplate |
| `tenantId` | TEXT (UUID) | ❌ | - | FK para Tenant |
| `grantedAt` | TIMESTAMP | ❌ | now() | Data de concessão do acesso |
| `grantedBy` | TEXT (UUID) | ✅ | NULL | ID do User que concedeu acesso (auditoria) |

**Relações:**
- `template` → `DocumentTemplate` (Many-to-One, CASCADE delete)
- `tenant` → `Tenant` (Many-to-One, CASCADE delete)

**Índices:**
- `@@unique([templateId, tenantId])` - Impede duplicação de acesso
- `@@index([templateId])` - Query eficiente: "Quais tenants têm acesso a este template?"
- `@@index([tenantId])` - Query eficiente: "Quais templates este tenant pode usar?"

**Cascade Behavior:**
- Se `DocumentTemplate` for deletado → Remove todos os acessos
- Se `Tenant` for deletado → Remove todos os acessos desse tenant

---

### 3. Tenant

**Mudanças:**
- ✅ Adicionada relação `templateAccess` → `TemplateAccess[]`
- ✅ Mantida relação `documentTemplates` (DEPRECATED, para migração)

**Schema (parcial):**
```prisma
model Tenant {
  // ... outros campos ...
  documentTemplates      DocumentTemplate[] // DEPRECATED - for data migration only
  templateAccess         TemplateAccess[]   // NEW - templates accessible by this tenant
  // ... outros campos ...
}
```

---

## Fluxo de Uso

### 1. Listar Templates de um Tenant

**Query Prisma:**
```typescript
const templates = await prisma.documentTemplate.findMany({
  where: {
    tenantAccess: {
      some: { tenantId }
    },
    isActive: true
  },
  include: {
    tenantAccess: {
      include: {
        tenant: {
          select: { id: true, name: true }
        }
      }
    }
  }
})
```

**SQL Equivalente:**
```sql
SELECT dt.*, ta.*, t.id as tenant_id, t.name as tenant_name
FROM document_templates dt
JOIN template_access ta ON dt.id = ta."templateId"
JOIN tenants t ON ta."tenantId" = t.id
WHERE ta."tenantId" = $1 AND dt."isActive" = true;
```

---

### 2. Criar Template com Acesso Multi-Tenant (SUPER_ADMIN)

**Exemplo:**
```typescript
// SUPER_ADMIN cria template e atribui a 3 clínicas
const template = await prisma.documentTemplate.create({
  data: {
    name: "Contrato de Prestação de Serviços",
    description: "Template padrão para contratos",
    category: "contrato",
    content: "<h1>Contrato</h1><p>Contratante: {{nome_cliente}}</p>",
    fields: {
      nome_cliente: { label: "Nome do Cliente", type: "text", required: true },
      cpf_cliente: { label: "CPF", type: "text", required: true }
    },
    tenantAccess: {
      create: [
        { tenantId: "clinic-1-id", grantedBy: "superadmin-user-id" },
        { tenantId: "clinic-2-id", grantedBy: "superadmin-user-id" },
        { tenantId: "clinic-3-id", grantedBy: "superadmin-user-id" }
      ]
    }
  }
})
```

---

### 3. Adicionar/Remover Acesso de Clínicas

**Adicionar Acesso:**
```typescript
await prisma.templateAccess.create({
  data: {
    templateId: "template-id",
    tenantId: "new-clinic-id",
    grantedBy: "superadmin-user-id"
  }
})
```

**Remover Acesso:**
```typescript
await prisma.templateAccess.delete({
  where: {
    templateId_tenantId: {
      templateId: "template-id",
      tenantId: "clinic-id-to-remove"
    }
  }
})
```

**Substituir Todos os Acessos (útil ao editar):**
```typescript
await prisma.$transaction([
  // Remover acessos antigos
  prisma.templateAccess.deleteMany({
    where: { templateId: "template-id" }
  }),
  // Criar novos acessos
  prisma.templateAccess.createMany({
    data: newTenantIds.map(tenantId => ({
      templateId: "template-id",
      tenantId,
      grantedBy: userId
    }))
  })
])
```

---

### 4. Renderizar Template com Dados Dinâmicos

**Exemplo:**
```typescript
// 1. Buscar template
const template = await prisma.documentTemplate.findFirst({
  where: {
    id: templateId,
    tenantAccess: { some: { tenantId } }
  }
})

if (!template?.content) {
  throw new Error('Template não possui conteúdo HTML')
}

// 2. Substituir placeholders
let html = template.content
const formData = {
  nome_cliente: "João Silva",
  cpf_cliente: "123.456.789-00"
}

Object.entries(formData).forEach(([key, value]) => {
  const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g')
  html = html.replace(regex, value)
})

// 3. Gerar PDF
const pdfBuffer = await htmlToPdf(html)
```

---

## Migração de Dados Existentes

### Dados Migrados:
```sql
-- Migrar templates existentes para TemplateAccess
INSERT INTO template_access (id, "templateId", "tenantId", "grantedAt")
SELECT
  gen_random_uuid()::text,
  id,
  "tenantId",
  "createdAt"
FROM document_templates
WHERE "tenantId" IS NOT NULL
ON CONFLICT DO NOTHING;
```

**Resultado:**
- ✅ 1 template migrado: "Teste Procuração" → Tenant "Avertum"

---

## Próximos Passos (Remoção do tenantId)

**Após validar que tudo funciona:**

1. Remover coluna `tenantId` de `DocumentTemplate`
2. Remover relação `tenant` de `DocumentTemplate`
3. Remover relação `documentTemplates` de `Tenant`

**Schema Final:**
```prisma
model DocumentTemplate {
  id             String           @id @default(cuid())
  name           String
  description    String?
  category       String
  version        String           @default("1.0")
  fields         Json
  content        String?          @db.Text
  pdfUrl         String?
  isActive       Boolean          @default(true)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt
  links          DocumentLink[]
  tenantAccess   TemplateAccess[]

  @@map("document_templates")
}
```

---

## Segurança Multi-Tenant

### ✅ Validações Obrigatórias

**Sempre verificar acesso antes de permitir operação:**
```typescript
// ❌ PERIGOSO - Não valida se tenant tem acesso
const template = await prisma.documentTemplate.findUnique({
  where: { id: templateId }
})

// ✅ CORRETO - Valida acesso
const template = await prisma.documentTemplate.findFirst({
  where: {
    id: templateId,
    tenantAccess: { some: { tenantId } }
  }
})

if (!template) {
  throw new ForbiddenException('Acesso negado a este template')
}
```

---

## Performance

### Índices Criados:
- `@@index([templateId])` em `TemplateAccess`
- `@@index([tenantId])` em `TemplateAccess`

### Queries Otimizadas:
```typescript
// Query eficiente - usa índice tenantId
const templates = await prisma.documentTemplate.findMany({
  where: {
    tenantAccess: { some: { tenantId } }
  }
})
```

**EXPLAIN ANALYZE esperado:**
```
Index Scan using template_access_tenantId_idx on template_access
→ Nested Loop
  → Index Scan using document_templates_pkey on document_templates
```

---

## LGPD e Auditoria

**Campo `grantedBy`:**
- Registra qual usuário concedeu acesso ao template
- Permite auditoria de quem compartilhou templates com clínicas
- Útil para compliance e investigação de acessos indevidos

**Exemplo de Auditoria:**
```typescript
// Quem concedeu acesso a este template para esta clínica?
const access = await prisma.templateAccess.findUnique({
  where: {
    templateId_tenantId: { templateId, tenantId }
  },
  include: {
    user: { select: { name: true, email: true } }
  }
})

console.log(`Acesso concedido por: ${access.user.name} em ${access.grantedAt}`)
```

---

## Diagrama de Fluxo

```mermaid
sequenceDiagram
    participant SUPER_ADMIN
    participant API
    participant DB
    participant Tenant1
    participant Tenant2

    SUPER_ADMIN->>API: POST /templates (create)
    API->>DB: Create DocumentTemplate
    API->>DB: Create TemplateAccess [Tenant1, Tenant2]
    DB-->>API: Template + Access created
    API-->>SUPER_ADMIN: Success

    Tenant1->>API: GET /templates
    API->>DB: Query with tenantAccess filter
    DB-->>API: Only templates with access
    API-->>Tenant1: Templates list

    Tenant2->>API: GET /templates/:id
    API->>DB: Check TemplateAccess
    DB-->>API: Access verified
    API-->>Tenant2: Template details
```

---

## Comandos Úteis

### Verificar Acessos de um Template:
```sql
SELECT
  dt.name as template_name,
  t.name as tenant_name,
  ta."grantedAt",
  u.name as granted_by_user
FROM template_access ta
JOIN document_templates dt ON ta."templateId" = dt.id
JOIN tenants t ON ta."tenantId" = t.id
LEFT JOIN users u ON ta."grantedBy" = u.id
WHERE dt.id = 'template-id';
```

### Verificar Templates de um Tenant:
```sql
SELECT
  dt.id,
  dt.name,
  dt.category,
  ta."grantedAt"
FROM document_templates dt
JOIN template_access ta ON dt.id = ta."templateId"
WHERE ta."tenantId" = 'tenant-id'
  AND dt."isActive" = true;
```

---

**Data da Migração:** 2025-11-03
**Status:** ✅ Completo
**Versão do Schema:** 2.0.0
