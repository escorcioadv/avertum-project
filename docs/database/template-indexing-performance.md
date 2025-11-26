# Template Multi-Tenant - Indexação e Performance

## Índices Criados

### 1. TemplateAccess - Índice de templateId
```sql
CREATE INDEX "template_access_templateId_idx" ON "template_access"("templateId");
```

**Propósito:** Otimizar query "Quais tenants têm acesso a este template?"

**Query Otimizada:**
```sql
SELECT t.id, t.name
FROM template_access ta
JOIN tenants t ON ta."tenantId" = t.id
WHERE ta."templateId" = 'template-id';
```

**EXPLAIN ANALYZE esperado:**
```
Index Scan using template_access_templateId_idx on template_access
  Index Cond: ("templateId" = 'template-id')
→ Nested Loop
  → Index Scan using tenants_pkey on tenants
```

---

### 2. TemplateAccess - Índice de tenantId
```sql
CREATE INDEX "template_access_tenantId_idx" ON "template_access"("tenantId");
```

**Propósito:** Otimizar query "Quais templates este tenant pode usar?"

**Query Otimizada:**
```sql
SELECT dt.*, ta."grantedAt"
FROM document_templates dt
JOIN template_access ta ON dt.id = ta."templateId"
WHERE ta."tenantId" = 'tenant-id'
  AND dt."isActive" = true;
```

**EXPLAIN ANALYZE esperado:**
```
Index Scan using template_access_tenantId_idx on template_access
  Index Cond: ("tenantId" = 'tenant-id')
→ Nested Loop
  → Index Scan using document_templates_pkey on document_templates
    Filter: ("isActive" = true)
```

---

### 3. TemplateAccess - Unique Constraint (Composite)
```sql
CREATE UNIQUE INDEX "template_access_templateId_tenantId_key"
ON "template_access"("templateId", "tenantId");
```

**Propósito:**
- Impedir duplicação de acesso (mesma clínica + mesmo template)
- Otimizar lookup de acesso específico

**Query Otimizada:**
```sql
SELECT * FROM template_access
WHERE "templateId" = 'template-id'
  AND "tenantId" = 'tenant-id';
```

**EXPLAIN ANALYZE esperado:**
```
Index Scan using template_access_templateId_tenantId_key
  Index Cond: ("templateId" = 'template-id' AND "tenantId" = 'tenant-id')
```

---

## Queries Críticas e Performance

### Query 1: Listar Templates de um Tenant (Mais Frequente)

**Prisma:**
```typescript
const templates = await prisma.documentTemplate.findMany({
  where: {
    tenantAccess: { some: { tenantId } },
    isActive: true
  },
  select: {
    id: true,
    name: true,
    description: true,
    category: true,
    version: true,
    content: true,
    pdfUrl: true,
    createdAt: true
  }
})
```

**SQL Gerado:**
```sql
SELECT dt.id, dt.name, dt.description, dt.category,
       dt.version, dt.content, dt."pdfUrl", dt."createdAt"
FROM document_templates dt
WHERE EXISTS (
  SELECT 1 FROM template_access ta
  WHERE ta."templateId" = dt.id
    AND ta."tenantId" = $1
)
  AND dt."isActive" = true;
```

**Índices Usados:**
- `template_access_tenantId_idx` (para filtrar por tenant)
- `document_templates_pkey` (para buscar templates)

**Performance Esperada:**
- < 10ms para 100 templates
- < 50ms para 1000 templates

---

### Query 2: Verificar Acesso de Tenant a Template

**Prisma:**
```typescript
const hasAccess = await prisma.templateAccess.findUnique({
  where: {
    templateId_tenantId: { templateId, tenantId }
  }
})
```

**SQL Gerado:**
```sql
SELECT * FROM template_access
WHERE "templateId" = $1 AND "tenantId" = $2;
```

**Índices Usados:**
- `template_access_templateId_tenantId_key` (unique constraint)

**Performance Esperada:**
- < 1ms (index-only scan)

---

### Query 3: Listar Tenants com Acesso a um Template

**Prisma:**
```typescript
const tenants = await prisma.templateAccess.findMany({
  where: { templateId },
  include: {
    tenant: {
      select: { id: true, name: true, email: true }
    }
  }
})
```

**SQL Gerado:**
```sql
SELECT ta.*, t.id, t.name, t.email
FROM template_access ta
JOIN tenants t ON ta."tenantId" = t.id
WHERE ta."templateId" = $1;
```

**Índices Usados:**
- `template_access_templateId_idx` (para filtrar por template)
- `tenants_pkey` (para JOIN)

**Performance Esperada:**
- < 5ms para 10 tenants
- < 20ms para 100 tenants

---

### Query 4: Criar Template com Múltiplos Acessos

**Prisma:**
```typescript
await prisma.documentTemplate.create({
  data: {
    name: "Template",
    category: "contrato",
    fields: {},
    tenantAccess: {
      create: tenantIds.map(tenantId => ({
        tenantId,
        grantedBy: userId
      }))
    }
  }
})
```

**SQL Gerado:**
```sql
BEGIN;

INSERT INTO document_templates (id, name, category, fields, ...)
VALUES ($1, $2, $3, $4, ...);

INSERT INTO template_access (id, "templateId", "tenantId", "grantedBy")
VALUES
  ($5, $1, $6, $7),
  ($8, $1, $9, $10),
  ($11, $1, $12, $13);

COMMIT;
```

**Performance Esperada:**
- < 10ms para 5 tenants
- < 50ms para 50 tenants

---

## Recomendações de Otimização

### 1. Índice Composto em DocumentTemplate (Futuro)

**Se queries de listagem com filtros de categoria/status forem frequentes:**

```prisma
model DocumentTemplate {
  // ...
  @@index([isActive, category])
}
```

**SQL:**
```sql
CREATE INDEX "document_templates_isActive_category_idx"
ON "document_templates"("isActive", "category");
```

**Benefício:**
```sql
-- Query otimizada para "templates ativos de categoria X"
SELECT * FROM document_templates
WHERE "isActive" = true AND category = 'contrato';
-- Usará índice composto ao invés de filter
```

---

### 2. Materialized View para Templates Populares (Futuro)

**Se houver muitas queries de "templates mais usados":**

```sql
CREATE MATERIALIZED VIEW template_usage_stats AS
SELECT
  dt.id,
  dt.name,
  COUNT(DISTINCT dl.id) as link_count,
  COUNT(DISTINCT ds.id) as submission_count,
  MAX(dl."createdAt") as last_used_at
FROM document_templates dt
LEFT JOIN document_links dl ON dt.id = dl."templateId"
LEFT JOIN document_submissions ds ON dl.id = ds."linkId"
GROUP BY dt.id, dt.name;

-- Atualizar view a cada 1 hora
REFRESH MATERIALIZED VIEW template_usage_stats;
```

---

### 3. Particionamento de TemplateAccess (se >1M registros)

**Estratégia de Particionamento por Tenant:**

```sql
CREATE TABLE template_access_partitioned (
  id TEXT PRIMARY KEY,
  "templateId" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "grantedBy" TEXT
) PARTITION BY LIST ("tenantId");

-- Criar partições por tenant
CREATE TABLE template_access_tenant_1 PARTITION OF template_access_partitioned
FOR VALUES IN ('tenant-1-id');

CREATE TABLE template_access_tenant_2 PARTITION OF template_access_partitioned
FOR VALUES IN ('tenant-2-id');
```

**Benefício:**
- Queries filtradas por `tenantId` só escaneiam partição específica
- Reduz I/O e melhora cache hit rate

---

## Estratégias de Cache

### 1. Cache Redis - Templates de um Tenant

**Chave:** `templates:tenant:{tenantId}`
**TTL:** 5 minutos
**Invalidação:** Ao criar/atualizar/deletar template ou acesso

**Implementação:**
```typescript
async getTemplatesByTenant(tenantId: string): Promise<DocumentTemplate[]> {
  const cacheKey = `templates:tenant:${tenantId}`

  // 1. Tentar cache
  const cached = await redis.get(cacheKey)
  if (cached) return JSON.parse(cached)

  // 2. Query database
  const templates = await prisma.documentTemplate.findMany({
    where: {
      tenantAccess: { some: { tenantId } },
      isActive: true
    }
  })

  // 3. Salvar no cache
  await redis.setex(cacheKey, 300, JSON.stringify(templates))

  return templates
}

// Invalidar cache ao modificar
async updateTemplateAccess(templateId: string, tenantIds: string[]) {
  await prisma.templateAccess.deleteMany({ where: { templateId } })
  await prisma.templateAccess.createMany({
    data: tenantIds.map(tenantId => ({ templateId, tenantId }))
  })

  // Invalidar cache de todos os tenants afetados
  await Promise.all(
    tenantIds.map(tenantId =>
      redis.del(`templates:tenant:${tenantId}`)
    )
  )
}
```

**Benefício:**
- Reduz queries ao banco em 90%+
- Response time < 5ms (cache hit)

---

### 2. Cache Redis - Verificação de Acesso

**Chave:** `template-access:{templateId}:{tenantId}`
**TTL:** 10 minutos
**Invalidação:** Ao modificar acesso

**Implementação:**
```typescript
async hasAccess(templateId: string, tenantId: string): Promise<boolean> {
  const cacheKey = `template-access:${templateId}:${tenantId}`

  const cached = await redis.get(cacheKey)
  if (cached !== null) return cached === '1'

  const access = await prisma.templateAccess.findUnique({
    where: { templateId_tenantId: { templateId, tenantId } }
  })

  const hasAccess = !!access
  await redis.setex(cacheKey, 600, hasAccess ? '1' : '0')

  return hasAccess
}
```

**Benefício:**
- Validação de acesso instantânea (< 1ms)
- Reduz load no banco para validações frequentes

---

## Monitoramento de Performance

### Queries a Monitorar (pg_stat_statements)

```sql
-- Top 5 queries mais lentas relacionadas a templates
SELECT
  query,
  calls,
  mean_exec_time,
  max_exec_time,
  stddev_exec_time
FROM pg_stat_statements
WHERE query LIKE '%template_access%'
   OR query LIKE '%document_templates%'
ORDER BY mean_exec_time DESC
LIMIT 5;
```

---

### Métricas de Índices

```sql
-- Índices não utilizados (candidatos para remoção)
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND (tablename = 'template_access' OR tablename = 'document_templates')
ORDER BY idx_scan ASC;
```

---

### Cache Hit Rate (Redis)

```bash
# Monitorar hit rate do Redis
redis-cli INFO stats | grep keyspace_hits

# Alvo: >90% hit rate
```

---

## Testes de Performance

### Benchmark 1: Listar Templates de um Tenant

**Cenário:**
- 100 templates no sistema
- Tenant tem acesso a 20 templates

**Comando:**
```bash
# Apache Bench
ab -n 1000 -c 10 \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3001/api/templates
```

**Resultado Esperado:**
- 95th percentile < 100ms
- 99th percentile < 200ms

---

### Benchmark 2: Verificar Acesso (com cache)

**Cenário:**
- 1000 verificações de acesso
- Cache hit rate > 90%

**Resultado Esperado:**
- Mean response time < 5ms
- Max response time < 50ms

---

## Conclusão

**Índices Críticos Implementados:**
- ✅ `template_access_templateId_idx`
- ✅ `template_access_tenantId_idx`
- ✅ `template_access_templateId_tenantId_key` (unique)

**Performance Esperada:**
- Queries de listagem: < 50ms
- Queries de verificação: < 1ms (com cache)
- Criação de template: < 50ms

**Próximos Passos:**
1. Implementar cache Redis (Fase 2)
2. Monitorar queries com pg_stat_statements
3. Avaliar necessidade de índices compostos adicionais
4. Considerar particionamento se > 1M registros

---

**Data:** 2025-11-03
**Status:** ✅ Índices Implementados
