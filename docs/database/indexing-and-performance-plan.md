# Indexing and Performance Strategy - Plan Model

## Visão Geral

Este documento define a estratégia de indexação e otimização de performance para o modelo `Plan` com preços flexíveis.

---

## Análise de Queries

### Queries Esperadas

#### Q1: Listar todos os planos ativos
```typescript
const plans = await prisma.plan.findMany({
  where: { active: true },
  orderBy: [
    { popular: 'desc' },
    { name: 'asc' }
  ]
})
```

**Frequência:** Alta (página de pricing, onboarding)
**Volume:** ~4-10 registros
**Índice necessário:** Nenhum (tabela pequena, full scan aceitável)

#### Q2: Buscar plano por name
```typescript
const plan = await prisma.plan.findUnique({
  where: { name: 'premium' }
})
```

**Frequência:** Alta (validação de tenant, checkout)
**Volume:** 1 registro
**Índice necessário:** UNIQUE constraint em `name` (já existe)

#### Q3: Buscar plano por id
```typescript
const plan = await prisma.plan.findUnique({
  where: { id: 'clxyz123abc' }
})
```

**Frequência:** Média (relações, admin dashboard)
**Volume:** 1 registro
**Índice necessário:** PRIMARY KEY em `id` (já existe)

#### Q4: Filtrar planos enterprise
```typescript
const enterprisePlans = await prisma.plan.findMany({
  where: { enterprise: true, active: true }
})
```

**Frequência:** Baixa (admin, relatórios)
**Volume:** ~1-2 registros
**Índice necessário:** Nenhum (tabela pequena)

---

## Índices Existentes

### Índices Automáticos (Prisma)

#### 1. PRIMARY KEY (id)
```sql
CREATE UNIQUE INDEX "plans_pkey" ON "plans"("id");
```

**Tipo:** B-tree (default PostgreSQL)
**Uso:** Lookups por ID
**Tamanho estimado:** ~1 KB
**Selectividade:** 100% (cada ID é único)

#### 2. UNIQUE (name)
```sql
CREATE UNIQUE INDEX "plans_name_key" ON "plans"("name");
```

**Tipo:** B-tree
**Uso:** Lookups por name (mais comum)
**Tamanho estimado:** ~500 bytes
**Selectividade:** 100% (cada name é único)

---

## Índices Adicionais

### Análise de Necessidade

**Conclusão:** NENHUM índice adicional necessário

**Justificativa:**
1. Tabela muito pequena (~10 registros, ~10 KB)
2. Consultas sempre retornam todos os planos (página de pricing)
3. Filtros (active, popular, enterprise) são booleanos com baixa seletividade
4. PostgreSQL faz full table scan em < 1ms para tabelas desse tamanho
5. Índices adicionais aumentariam overhead de write sem benefício de read

### Simulação de Performance

```sql
-- Query mais complexa esperada
EXPLAIN ANALYZE
SELECT * FROM plans
WHERE active = true
ORDER BY popular DESC, name ASC;
```

**Resultado esperado (estimado):**
```
Seq Scan on plans  (cost=0.00..10.50 rows=10 width=512) (actual time=0.015..0.025 rows=10 loops=1)
  Filter: (active = true)
  Rows Removed by Filter: 0
Planning Time: 0.050 ms
Execution Time: 0.035 ms
```

**Conclusão:** < 1ms, índice não necessário.

---

## JSON Field Optimization

### Campo: pricingOptions

**Tipo PostgreSQL:** JSONB (binário, indexável, comprimido)

**Vantagens do JSONB:**
- Parsing mais rápido que JSON (formato binário)
- Suporta indexação GIN para queries dentro do JSON
- Compressão automática para valores repetidos

**Query dentro do JSON (se necessário no futuro):**
```typescript
// Buscar planos com preço mensal abaixo de R$ 200
const plans = await prisma.$queryRaw`
  SELECT * FROM plans
  WHERE (pricingOptions->>'MONTHLY')::numeric < 200
`
```

**Performance:** ~1-2ms para 10 registros (sem índice)

**Índice GIN (não recomendado agora):**
```sql
-- Apenas se queries JSON se tornarem frequentes (improvável)
CREATE INDEX idx_plans_pricing_gin ON plans USING GIN (pricingOptions);
```

### Campo: features

**Tipo PostgreSQL:** JSONB

**Uso:** Filtrar planos por feature específica (raro)

**Query exemplo:**
```typescript
// Buscar planos com API access
const plans = await prisma.$queryRaw`
  SELECT * FROM plans
  WHERE (features->>'apiAccess')::boolean = true
`
```

**Performance:** ~1-2ms (aceitável sem índice)

---

## Partitioning Strategy

**Recomendação:** NÃO implementar partitioning

**Justificativa:**
- Tabela pequena (~10 registros)
- Crescimento lento (1-2 novos planos por ano)
- Overhead de partitioning > benefício

**Reavaliação:** Apenas se tabela atingir > 10.000 registros (improvável)

---

## Caching Strategy

### Redis Cache (RECOMENDADO)

**Padrão:** Cache-Aside (Lazy Loading)

**TTL:** 1 hora (planos mudam raramente)

**Implementação:**

```typescript
// services/plan-cache.service.ts
import Redis from 'ioredis'
import { PrismaClient, Plan } from '@prisma/client'

export class PlanCacheService {
  private redis: Redis
  private prisma: PrismaClient
  private readonly CACHE_KEY = 'plans:active'
  private readonly CACHE_TTL = 3600 // 1 hora

  async getActivePlans(): Promise<Plan[]> {
    // 1. Tentar buscar do cache
    const cached = await this.redis.get(this.CACHE_KEY)

    if (cached) {
      console.log('[PlanCache] Cache HIT')
      return JSON.parse(cached)
    }

    console.log('[PlanCache] Cache MISS, fetching from database')

    // 2. Buscar do banco
    const plans = await this.prisma.plan.findMany({
      where: { active: true },
      orderBy: [
        { popular: 'desc' },
        { name: 'asc' }
      ]
    })

    // 3. Armazenar no cache
    await this.redis.setex(
      this.CACHE_KEY,
      this.CACHE_TTL,
      JSON.stringify(plans)
    )

    return plans
  }

  async invalidateCache(): Promise<void> {
    await this.redis.del(this.CACHE_KEY)
    console.log('[PlanCache] Cache invalidated')
  }

  async getPlanByName(name: string): Promise<Plan | null> {
    const cacheKey = `plan:${name}`
    const cached = await this.redis.get(cacheKey)

    if (cached) {
      return JSON.parse(cached)
    }

    const plan = await this.prisma.plan.findUnique({
      where: { name }
    })

    if (plan) {
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(plan))
    }

    return plan
  }
}
```

**Invalidação de cache:**
```typescript
// Invalidar ao atualizar plano
app.put('/api/admin/plans/:id', async (request, reply) => {
  const updatedPlan = await planService.update(request.params.id, request.body)
  await planCacheService.invalidateCache()
  return reply.send(updatedPlan)
})
```

### Cache em Memória (Alternativa)

**Para aplicações single-instance:**

```typescript
// In-memory cache com TTL
let plansCache: Plan[] | null = null
let cacheTimestamp: number = 0
const CACHE_TTL_MS = 3600 * 1000 // 1 hora

async function getActivePlans(): Promise<Plan[]> {
  const now = Date.now()

  if (plansCache && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return plansCache
  }

  plansCache = await prisma.plan.findMany({
    where: { active: true }
  })
  cacheTimestamp = now

  return plansCache
}
```

**Limitação:** Não funciona em ambientes multi-instance (Kubernetes, PM2 cluster)

---

## Query Optimization Best Practices

### 1. Select apenas campos necessários

```typescript
// ❌ BAD: Retorna todo o JSON features (pode ser grande)
const plans = await prisma.plan.findMany()

// ✅ GOOD: Seleciona apenas campos necessários
const plans = await prisma.plan.findMany({
  select: {
    id: true,
    name: true,
    displayName: true,
    pricingOptions: true,
    defaultCycle: true,
    availableCycles: true,
    features: true,
    popular: true,
  }
})
```

### 2. Evitar N+1 queries

```typescript
// ❌ BAD: N+1 se buscar tenants relacionados
const plans = await prisma.plan.findMany()
for (const plan of plans) {
  const tenants = await prisma.tenant.findMany({
    where: { plan: plan.name }
  })
}

// ✅ GOOD: Single query com count
const plans = await prisma.plan.findMany({
  include: {
    _count: {
      select: {
        tenants: true // Se adicionarmos relação explícita no futuro
      }
    }
  }
})
```

**Nota:** Atualmente não há relação explícita `Plan → Tenant` (soft reference), mas se implementarmos no futuro, usar `include` para evitar N+1.

### 3. Usar transações apenas quando necessário

```typescript
// ❌ BAD: Transação desnecessária para read-only
await prisma.$transaction(async (tx) => {
  const plans = await tx.plan.findMany()
  return plans
})

// ✅ GOOD: Query direta
const plans = await prisma.plan.findMany()
```

### 4. Paginar resultados (não aplicável agora)

Como temos apenas ~10 planos, paginação não é necessária. Mas se a tabela crescer:

```typescript
// Para tabelas grandes (> 1000 registros)
const plans = await prisma.plan.findMany({
  skip: page * pageSize,
  take: pageSize,
  orderBy: { name: 'asc' }
})
```

---

## Monitoring and Metrics

### Queries a Monitorar

#### 1. Slow Query Log (PostgreSQL)

**Configuração:**
```sql
-- Habilitar slow query log (queries > 100ms)
ALTER DATABASE postgres SET log_min_duration_statement = 100;
```

**Verificar logs:**
```bash
# Logs do PostgreSQL
tail -f /var/log/postgresql/postgresql-15-main.log | grep "duration:"
```

#### 2. Query Metrics no Backend

```typescript
// Instrumentar queries com logging
import { performance } from 'perf_hooks'

async function getActivePlansWithMetrics() {
  const start = performance.now()

  const plans = await prisma.plan.findMany({
    where: { active: true }
  })

  const duration = performance.now() - start

  console.log(`[Metrics] plan.findMany duration: ${duration.toFixed(2)}ms`)

  if (duration > 50) {
    console.warn(`[Performance] Slow query detected: ${duration}ms`)
  }

  return plans
}
```

#### 3. Cache Hit Rate (Redis)

```typescript
// Calcular hit rate
let cacheHits = 0
let cacheMisses = 0

async function getActivePlans() {
  const cached = await redis.get('plans:active')

  if (cached) {
    cacheHits++
  } else {
    cacheMisses++
  }

  const hitRate = (cacheHits / (cacheHits + cacheMisses)) * 100
  console.log(`[Cache] Hit rate: ${hitRate.toFixed(1)}%`)

  // ... rest of implementation
}
```

**Meta de performance:**
- Cache hit rate: > 95%
- Query duration (sem cache): < 10ms
- Query duration (com cache): < 1ms

---

## Performance Benchmarks

### Estimativas de Performance (10 registros)

| Operação | Sem Cache | Com Cache (Redis) | Com Cache (Memory) |
|----------|-----------|-------------------|-------------------|
| findMany (active) | 3-5 ms | 0.5-1 ms | < 0.1 ms |
| findUnique (name) | 1-2 ms | 0.3-0.5 ms | < 0.1 ms |
| findUnique (id) | 1-2 ms | 0.3-0.5 ms | < 0.1 ms |
| create | 5-10 ms | N/A | N/A |
| update | 5-10 ms | N/A | N/A |

### Projeção de Crescimento

| Registros | Tamanho da Tabela | findMany Duration | Cache Recomendado? |
|-----------|-------------------|-------------------|-------------------|
| 10 | ~10 KB | 3-5 ms | Opcional |
| 100 | ~100 KB | 5-10 ms | Recomendado |
| 1.000 | ~1 MB | 20-50 ms | Obrigatório |
| 10.000 | ~10 MB | 100-200 ms | Obrigatório + Paginação |

**Nota:** Improvável atingir > 100 planos (planos são criados pela equipe interna, não por usuários).

---

## Database Configuration

### PostgreSQL Tuning (Geral)

**Arquivo:** `/etc/postgresql/15/main/postgresql.conf`

```ini
# Shared buffers (25% da RAM disponível)
shared_buffers = 256MB

# Effective cache size (50-75% da RAM disponível)
effective_cache_size = 1GB

# Work memory (RAM / max_connections)
work_mem = 16MB

# Maintenance work memory
maintenance_work_mem = 128MB

# Random page cost (SSD)
random_page_cost = 1.1

# Effective IO concurrency (SSD)
effective_io_concurrency = 200

# WAL buffers
wal_buffers = 16MB

# Checkpoint completion target
checkpoint_completion_target = 0.9

# Max WAL size
max_wal_size = 2GB
```

**Aplicar configurações:**
```bash
sudo systemctl restart postgresql
```

---

## Troubleshooting

### Problema: Query lenta (> 100ms)

**Diagnóstico:**
```sql
EXPLAIN ANALYZE
SELECT * FROM plans WHERE active = true;
```

**Causas possíveis:**
1. Tabela grande demais (> 10.000 registros) → Improvável
2. Lock contention → Verificar `pg_locks`
3. Checkpoint em andamento → Tunar `checkpoint_completion_target`
4. Disk I/O lento → Mover para SSD

**Solução:**
- Adicionar cache Redis
- Otimizar configuração do PostgreSQL
- Verificar logs do servidor

### Problema: Cache hit rate baixo (< 80%)

**Causas possíveis:**
1. TTL muito curto → Aumentar para 1 hora
2. Cache invalidado com frequência → Revisar lógica de invalidação
3. Cold start (aplicação reiniciada) → Warm-up cache no startup

**Solução:**
```typescript
// Warm-up cache no startup da aplicação
async function warmUpCache() {
  console.log('[Cache] Warming up plans cache...')
  await planCacheService.getActivePlans()
  console.log('[Cache] Warm-up completed')
}

// Em app.ts (depois de conectar ao Redis)
await warmUpCache()
```

---

## Comandos Úteis

### Análise de Performance

```sql
-- Verificar tamanho da tabela
SELECT
  pg_size_pretty(pg_total_relation_size('plans')) AS total_size,
  pg_size_pretty(pg_relation_size('plans')) AS table_size,
  pg_size_pretty(pg_indexes_size('plans')) AS indexes_size;

-- Verificar índices
SELECT
  indexname,
  indexdef,
  pg_size_pretty(pg_relation_size(indexrelid::regclass)) AS index_size
FROM pg_indexes
WHERE tablename = 'plans';

-- Estatísticas de uso da tabela
SELECT
  schemaname,
  tablename,
  seq_scan,
  seq_tup_read,
  idx_scan,
  idx_tup_fetch
FROM pg_stat_user_tables
WHERE tablename = 'plans';

-- VACUUM e ANALYZE (manutenção)
VACUUM ANALYZE plans;
```

### Redis Cache

```bash
# Verificar cache no Redis
redis-cli GET "plans:active"

# Verificar todas as chaves de planos
redis-cli KEYS "plan:*"

# Limpar cache manualmente
redis-cli DEL "plans:active"

# Verificar TTL de uma chave
redis-cli TTL "plans:active"

# Estatísticas do Redis
redis-cli INFO stats
```

---

## Próximas Otimizações (Se Necessário)

1. **Connection pooling** - Configurar PgBouncer para reduzir overhead de conexões
2. **Read replicas** - Separar reads/writes se carga aumentar
3. **Materialized views** - Se queries complexas com JOINs se tornarem comuns
4. **Database sharding** - Apenas se multi-region (improvável)

---

**Documentação gerada em:** 2025-11-02
**Última revisão:** 2025-11-02
**Próxima revisão:** Após 6 meses em produção
