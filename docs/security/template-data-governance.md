# Template Multi-Tenant - Governança de Dados e LGPD

## Resumo Executivo

Este documento define políticas de governança de dados para o módulo de templates multi-tenant, garantindo conformidade com LGPD e rastreabilidade de acessos.

---

## Campos PII (Informações Pessoais Identificáveis)

### DocumentTemplate

**NÃO contém PII diretamente**, mas o campo `content` pode conter dados sensíveis quando preenchido:

| Campo | Tipo | PII? | LGPD Art. | Justificativa |
|-------|------|------|-----------|---------------|
| `id` | UUID | ❌ | - | ID técnico |
| `name` | TEXT | ❌ | - | Nome do template (genérico) |
| `description` | TEXT | ❌ | - | Descrição técnica |
| `category` | TEXT | ❌ | - | Categoria técnica |
| `content` | TEXT | ⚠️ | - | Pode conter placeholders de PII |
| `fields` | JSONB | ⚠️ | - | Define campos que podem ser PII |

**Observação:** O template em si NÃO armazena dados pessoais, apenas define ESTRUTURA. Os dados pessoais são armazenados em `DocumentSubmission`.

---

### TemplateAccess

**Campos de Auditoria:**

| Campo | Tipo | PII? | LGPD Art. | Propósito |
|-------|------|------|-----------|-----------|
| `id` | UUID | ❌ | - | ID técnico |
| `templateId` | UUID | ❌ | - | Referência ao template |
| `tenantId` | UUID | ❌ | - | Referência à clínica |
| `grantedAt` | TIMESTAMP | ❌ | - | **AUDITORIA:** Data de concessão |
| `grantedBy` | UUID | ⚠️ | Art. 6º | **AUDITORIA:** Usuário que concedeu acesso |

**PII Indireta:** O campo `grantedBy` referencia um `User`, que contém PII (nome, email). Portanto, ao exportar logs de auditoria, deve-se anonimizar ou pseudonimizar este campo.

---

## Políticas de Retenção de Dados

### DocumentTemplate

**Retenção:** **INDEFINIDA** (enquanto ativo)

**Justificativa:** Templates são recursos técnicos reutilizáveis que não contêm dados pessoais. Podem ser mantidos indefinidamente.

**Política de Exclusão:**
- Templates inativos (`isActive: false`) podem ser deletados após **2 anos** sem uso
- Exclusão SOFT (marcar como `deletedAt`) recomendada para auditoria
- Exclusão HARD somente após validação de que não há dependências (DocumentLinks, DocumentSubmissions)

---

### TemplateAccess

**Retenção:** **5 ANOS** (após revogação de acesso)

**Justificativa:** Logs de auditoria devem ser mantidos para conformidade com LGPD Art. 37 (registro de acesso).

**Política de Exclusão:**
- Quando um `Tenant` é deletado → Cascade delete remove `TemplateAccess` automaticamente
- Quando um `DocumentTemplate` é deletado → Cascade delete remove `TemplateAccess` automaticamente
- Para tenants CANCELADOS/SUSPENSOS → Arquivar logs de acesso por 5 anos antes de deletar

---

## Consentimento e Base Legal (LGPD)

### Base Legal para Processar Templates

**Artigo 7º, Inciso VI - LGPD:**
- **Base Legal:** "Execução de contrato"
- **Justificativa:** Templates são necessários para executar o serviço contratado (geração de documentos legais)
- **Consentimento:** Não é necessário consentimento explícito, pois faz parte do serviço

**Artigo 6º, Inciso I - LGPD:**
- **Princípio da Finalidade:** Templates são usados APENAS para gerar documentos contratuais
- **Minimização:** Templates só contêm estrutura/layout, não dados pessoais

---

### Auditoria de Acesso (grantedBy)

**Base Legal:** **Artigo 37 - LGPD** (Registro de operações de tratamento)

**Obrigação:**
- Registrar QUEM concedeu acesso a um template
- Registrar QUANDO o acesso foi concedido
- Manter logs por no mínimo **5 anos**

**Implementação:**
```typescript
// Sempre registrar grantedBy ao criar acesso
await prisma.templateAccess.create({
  data: {
    templateId,
    tenantId,
    grantedBy: request.user.userId, // ✅ OBRIGATÓRIO para auditoria
    grantedAt: new Date()
  }
})
```

---

## Anonimização e Pseudonimização

### Quando Anonimizar?

**Cenário 1: Exportação de Logs de Auditoria**

Ao exportar logs de `TemplateAccess` para análise externa:

```typescript
// ❌ NÃO exportar assim (expõe userId)
const logs = await prisma.templateAccess.findMany({
  include: { user: true }
})

// ✅ Exportar com pseudônimo
const logs = await prisma.templateAccess.findMany()
const anonymizedLogs = logs.map(log => ({
  ...log,
  grantedBy: log.grantedBy ? hashUserId(log.grantedBy) : null // SHA256
}))
```

**Função de Pseudonimização:**
```typescript
import crypto from 'crypto'

function hashUserId(userId: string): string {
  return crypto
    .createHash('sha256')
    .update(userId + process.env.ANONYMIZATION_SALT)
    .digest('hex')
    .substring(0, 16) // Reduzir tamanho
}
```

---

### Cenário 2: Tenant Solicita Exclusão (Direito ao Esquecimento)

**LGPD Art. 18, Inciso VI:**

Quando um tenant solicita exclusão completa:

1. **Deletar TemplateAccess:**
   ```sql
   DELETE FROM template_access WHERE "tenantId" = $1;
   ```

2. **Anonimizar logs em AuditLog:**
   ```sql
   UPDATE audit_logs
   SET details = jsonb_set(
     details,
     '{tenantId}',
     '"[ANONIMIZADO]"'
   )
   WHERE "tenantId" = $1;
   ```

3. **Manter agregados estatísticos:**
   ```sql
   -- Permitido manter estatísticas agregadas (não identificáveis)
   SELECT
     COUNT(*) as total_access_grants,
     DATE_TRUNC('month', "grantedAt") as month
   FROM template_access_archived
   WHERE "tenantId" = $1
   GROUP BY month;
   ```

---

## Backup e Recuperação

### Política de Backup

**DocumentTemplate:**
- Backup diário (full)
- Retenção de 30 dias
- Backup incremental a cada 6 horas

**TemplateAccess:**
- Backup diário (full)
- Retenção de **5 anos** (conformidade LGPD)
- Criptografia em repouso obrigatória

**Comando de Backup:**
```bash
# Backup apenas de templates e acessos
pg_dump -U postgres juridico_saas \
  --table=document_templates \
  --table=template_access \
  --file=/backups/templates_$(date +%Y%m%d).sql

# Criptografar backup
gpg --encrypt --recipient backup@avertum.com.br \
  /backups/templates_$(date +%Y%m%d).sql
```

---

## Estratégias de Criptografia

### Criptografia em Repouso (Database Level)

**PostgreSQL Transparent Data Encryption (TDE):**
```sql
-- Habilitar criptografia de tablespace
ALTER TABLESPACE pg_default SET (encryption = on);

-- Verificar status
SELECT spcname, spcoptions
FROM pg_tablespace
WHERE spcname = 'pg_default';
```

---

### Criptografia de Campo (Application Level)

**Se `content` contiver dados sensíveis (raro):**

```typescript
import crypto from 'crypto'

// Criptografar antes de salvar
function encryptContent(content: string): string {
  const cipher = crypto.createCipheriv(
    'aes-256-gcm',
    Buffer.from(process.env.ENCRYPTION_KEY, 'hex'),
    Buffer.from(process.env.ENCRYPTION_IV, 'hex')
  )

  let encrypted = cipher.update(content, 'utf8', 'hex')
  encrypted += cipher.final('hex')

  const authTag = cipher.getAuthTag().toString('hex')
  return `${encrypted}:${authTag}`
}

// Descriptografar ao ler
function decryptContent(encryptedContent: string): string {
  const [encrypted, authTag] = encryptedContent.split(':')

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    Buffer.from(process.env.ENCRYPTION_KEY, 'hex'),
    Buffer.from(process.env.ENCRYPTION_IV, 'hex')
  )
  decipher.setAuthTag(Buffer.from(authTag, 'hex'))

  let decrypted = decipher.update(encrypted, 'hex', 'utf8')
  decrypted += decipher.final('utf8')

  return decrypted
}
```

**Observação:** Criptografia de campo tem trade-offs:
- ❌ Não permite busca no conteúdo
- ❌ Maior latência (encrypt/decrypt)
- ✅ Proteção mesmo com backup exposto

---

## Controle de Acesso

### Permissões por Role

| Operação | SUPER_ADMIN | ADMIN | EQUIPE | PACIENTE |
|----------|-------------|-------|--------|----------|
| Criar Template | ✅ | ❌ | ❌ | ❌ |
| Editar Template | ✅ | ❌ | ❌ | ❌ |
| Deletar Template | ✅ | ❌ | ❌ | ❌ |
| Conceder Acesso | ✅ | ❌ | ❌ | ❌ |
| Revogar Acesso | ✅ | ❌ | ❌ | ❌ |
| Listar Templates (próprio tenant) | ✅ | ✅ | ✅ | ❌ |
| Ver Template (próprio tenant) | ✅ | ✅ | ✅ | ❌ |
| Usar Template (gerar documento) | ✅ | ✅ | ✅ | ❌ |

**Implementação:**
```typescript
// Middleware de autorização
async function requireSuperAdmin(request: FastifyRequest, reply: FastifyReply) {
  if (request.user.role !== 'SUPER_ADMIN') {
    throw new ForbiddenException('Apenas SUPER_ADMIN pode criar templates')
  }
}

// Uso em rota
app.post('/api/templates', {
  preHandler: [app.authenticate, requireSuperAdmin]
}, createTemplateHandler)
```

---

## Auditoria e Logs

### Eventos a Auditar

**Criar em AuditLog:**

| Evento | Action | Resource | Details |
|--------|--------|----------|---------|
| Template criado | `template.create` | `template` | `{ templateId, name, tenantIds }` |
| Template editado | `template.update` | `template` | `{ templateId, changes }` |
| Template deletado | `template.delete` | `template` | `{ templateId, name }` |
| Acesso concedido | `template.grant_access` | `template_access` | `{ templateId, tenantId, grantedBy }` |
| Acesso revogado | `template.revoke_access` | `template_access` | `{ templateId, tenantId, revokedBy }` |
| Template visualizado | `template.view` | `template` | `{ templateId, tenantId }` |
| Template usado | `template.use` | `template` | `{ templateId, tenantId, documentId }` |

**Exemplo de Implementação:**
```typescript
async function createTemplate(data: CreateTemplateInput, userId: string) {
  const template = await prisma.documentTemplate.create({ data })

  // ✅ Auditar criação
  await auditLog.create({
    action: 'template.create',
    resource: 'template',
    resourceId: template.id,
    userId,
    details: JSON.stringify({
      templateId: template.id,
      name: template.name,
      tenantIds: data.tenantIds
    }),
    severity: 'INFO'
  })

  return template
}
```

---

### Relatórios de Auditoria

**Query: Templates criados por usuário**
```sql
SELECT
  u.name as user_name,
  u.email,
  COUNT(al.id) as templates_created,
  MIN(al.timestamp) as first_created,
  MAX(al.timestamp) as last_created
FROM audit_logs al
JOIN users u ON al."userId" = u.id
WHERE al.action = 'template.create'
GROUP BY u.id, u.name, u.email
ORDER BY templates_created DESC;
```

**Query: Acessos concedidos nos últimos 30 dias**
```sql
SELECT
  dt.name as template_name,
  t.name as tenant_name,
  u.name as granted_by_user,
  ta."grantedAt"
FROM template_access ta
JOIN document_templates dt ON ta."templateId" = dt.id
JOIN tenants t ON ta."tenantId" = t.id
LEFT JOIN users u ON ta."grantedBy" = u.id
WHERE ta."grantedAt" >= NOW() - INTERVAL '30 days'
ORDER BY ta."grantedAt" DESC;
```

---

## Checklist de Conformidade LGPD

### Documentação

- [x] **Art. 6º (Adequação):** Templates usados apenas para finalidade contratual
- [x] **Art. 6º (Minimização):** Templates não armazenam dados pessoais desnecessários
- [x] **Art. 6º (Transparência):** Tenants sabem quais templates estão disponíveis
- [x] **Art. 37 (Registro):** Logs de auditoria registram concessão de acesso
- [x] **Art. 46 (Segurança):** Cascade delete impede acesso após exclusão de tenant

### Direitos do Titular

- [x] **Art. 18, III (Correção):** Tenant pode solicitar correção de template (via SUPER_ADMIN)
- [x] **Art. 18, VI (Exclusão):** Cascade delete remove acessos ao deletar tenant
- [x] **Art. 18, VII (Portabilidade):** Templates podem ser exportados (JSON/SQL)
- [x] **Art. 18, VIII (Informação):** Logs de auditoria mostram quem acessou/usou template

### Segurança

- [x] **Art. 46 (Medidas Técnicas):** Índices únicos impedem duplicação
- [x] **Art. 46 (Controle de Acesso):** RBAC implementado (SUPER_ADMIN only)
- [x] **Art. 48 (Notificação):** Incidentes de segurança devem ser registrados em AuditLog
- [x] **Art. 49 (Sanções):** Violações de acesso multi-tenant são tratadas como críticas

---

## Exemplos de Queries de Governança

### 1. Listar todos os acessos de um tenant específico
```sql
SELECT
  dt.name as template_name,
  ta."grantedAt",
  u.name as granted_by
FROM template_access ta
JOIN document_templates dt ON ta."templateId" = dt.id
LEFT JOIN users u ON ta."grantedBy" = u.id
WHERE ta."tenantId" = 'tenant-id'
ORDER BY ta."grantedAt" DESC;
```

---

### 2. Identificar templates sem uso nos últimos 6 meses
```sql
SELECT
  dt.id,
  dt.name,
  dt.category,
  dt."createdAt",
  COUNT(dl.id) as total_links,
  MAX(dl."createdAt") as last_used
FROM document_templates dt
LEFT JOIN document_links dl ON dt.id = dl."templateId"
WHERE dt."isActive" = true
GROUP BY dt.id, dt.name, dt.category, dt."createdAt"
HAVING MAX(dl."createdAt") < NOW() - INTERVAL '6 months'
   OR COUNT(dl.id) = 0;
```

---

### 3. Relatório de concessões de acesso (últimos 90 dias)
```sql
SELECT
  DATE_TRUNC('week', ta."grantedAt") as week,
  COUNT(*) as total_grants,
  COUNT(DISTINCT ta."templateId") as unique_templates,
  COUNT(DISTINCT ta."tenantId") as unique_tenants
FROM template_access ta
WHERE ta."grantedAt" >= NOW() - INTERVAL '90 days'
GROUP BY week
ORDER BY week DESC;
```

---

## Responsáveis e Contatos

**DPO (Data Protection Officer):**
- Nome: [A definir]
- Email: dpo@avertum.com.br
- Telefone: [A definir]

**Encarregado de Segurança:**
- Nome: [A definir]
- Email: security@avertum.com.br

**Reportar Incidente:**
- Email: security@avertum.com.br
- Slack: #security-incidents

---

## Revisão e Atualização

**Frequência de Revisão:** Semestral
**Próxima Revisão:** 2025-05-03
**Versão:** 1.0.0

**Alterações desde última versão:**
- [2025-11-03] Versão inicial criada

---

**Data:** 2025-11-03
**Status:** ✅ Política Definida
**Aprovação Necessária:** DPO + Legal
