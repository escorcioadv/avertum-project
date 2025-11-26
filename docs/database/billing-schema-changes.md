# Database Schema Changes - Billing Module

**Versão:** 1.0.0
**Data:** 2025-11-14
**Migration:** `add_billing_audit_log_and_upgrade_fields`
**Owner:** Database Architect + Backend Architect

---

## 1. Visão Geral das Mudanças

### 1.1 Sumário

| Tabela | Ação | Motivo |
|--------|------|--------|
| `billing_audit_logs` | **CRIAR** | Auditoria LGPD Art. 37 para operações de billing |
| `payments` | **ADICIONAR CAMPOS** | Campos específicos para upgrade (pro-rata, planos) |
| `tenants` | **SEM MUDANÇAS** | Schema já possui todos campos necessários |

### 1.2 Motivação

**Problema:**
Atualmente, não há auditoria específica de operações financeiras (upgrade, pay-invoice). A tabela `AuditLog` é genérica demais e não possui campos adequados para billing (ex: proRataAmount, oldPlanId).

**Solução:**
Criar tabela dedicada `BillingAuditLog` com campos específicos para compliance LGPD e troubleshooting de operações financeiras.

---

## 2. Nova Tabela: `billing_audit_logs`

### 2.1 Schema Prisma

```prisma
model BillingAuditLog {
  id        String        @id @default(cuid())
  tenantId  String
  userId    String?       // Pode ser null se ação foi automática (ex: webhook)
  action    BillingAction // Enum com ações específicas de billing
  details   Json          // Flexível para diferentes contextos
  ip        String?
  userAgent String?
  createdAt DateTime      @default(now())

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user   User?  @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([tenantId])
  @@index([userId])
  @@index([action])
  @@index([createdAt])
  @@map("billing_audit_logs")
}

enum BillingAction {
  VIEW_CURRENT_PLAN
  VIEW_PAYMENTS
  VIEW_PENDING_INVOICES
  UPGRADE_PLAN
  PAY_INVOICE
  CANCEL_SUBSCRIPTION
  WEBHOOK_PAYMENT_RECEIVED
  WEBHOOK_PAYMENT_OVERDUE
}
```

### 2.2 Campos

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `id` | String (CUID) | Sim | ID único do log |
| `tenantId` | String | Sim | Tenant que executou a ação |
| `userId` | String? | Não | User que executou (null se automático) |
| `action` | Enum | Sim | Tipo de ação (UPGRADE_PLAN, PAY_INVOICE, etc) |
| `details` | JSON | Sim | Detalhes específicos da ação (ver exemplos abaixo) |
| `ip` | String? | Não | IP do cliente (LGPD compliance) |
| `userAgent` | String? | Não | User-Agent do navegador |
| `createdAt` | DateTime | Sim | Timestamp da ação |

### 2.3 Exemplos de `details` (JSON)

#### UPGRADE_PLAN
```json
{
  "oldPlanId": "cm1a2b3c4d5e6f7g8h9i0j",
  "oldPlanName": "Básico Mensal",
  "oldPlanPrice": 99.00,
  "newPlanId": "cm4a8b9c0d1e2f3g4h5i6j7k",
  "newPlanName": "Profissional Mensal",
  "newPlanPrice": 299.00,
  "proRataAmount": 149.50,
  "daysRemaining": 15,
  "totalDays": 30,
  "paymentMethod": "PIX",
  "paymentId": "pay_upgrade123"
}
```

#### PAY_INVOICE
```json
{
  "invoiceId": "pay_invoice456",
  "amount": 299.00,
  "paymentMethod": "BOLETO",
  "status": "PENDING",
  "dueDate": "2025-11-15T00:00:00.000Z"
}
```

#### WEBHOOK_PAYMENT_RECEIVED
```json
{
  "asaasPaymentId": "pay_abc123",
  "amount": 299.00,
  "paymentDate": "2025-11-14T10:30:45.123Z",
  "pixTransactionId": "E1234567890123456789012345678901234",
  "subscriptionActivated": true
}
```

### 2.4 Indexes

**Justificativa:**
- `tenantId`: Consultas por tenant (dashboard de auditoria)
- `userId`: Rastrear ações de um usuário específico
- `action`: Filtrar por tipo de ação (ex: todos upgrades)
- `createdAt`: Order by timestamp (mais recentes primeiro)

**Query esperada:**
```sql
SELECT * FROM billing_audit_logs
WHERE tenant_id = 'cm123abc'
  AND action = 'UPGRADE_PLAN'
ORDER BY created_at DESC
LIMIT 50;
```

**Performance:** Todos indexes são simples (single-column), garantindo queries rápidas (<10ms).

---

## 3. Alterações na Tabela `payments`

### 3.1 Novos Campos

```prisma
model Payment {
  // ... campos existentes

  // NOVOS CAMPOS para billing module
  proRataAmount    Decimal?         @db.Decimal(10, 2) // Valor pro-rata (se for upgrade)
  upgradeFromPlan  String?          // ID do plano anterior
  upgradeToPlan    String?          // ID do plano novo
  daysRemaining    Int?             // Dias restantes no ciclo (para cálculo)

  // ... restante do modelo
}
```

### 3.2 Motivação

**Por que adicionar esses campos?**

1. **Rastreabilidade:** Saber qual payment é de upgrade vs pagamento normal
2. **Auditoria:** Verificar cálculo de pro-rata (LGPD compliance)
3. **Troubleshooting:** Debugar problemas de upgrade com dados completos
4. **Relatórios:** Dashboard de upgrades (quantos, valor médio, planos mais escolhidos)

### 3.3 Exemplo de Uso

```typescript
// Criar payment de upgrade
const payment = await prisma.payment.create({
  data: {
    tenantId: 'cm123abc',
    amount: 299.00,                   // Valor total da mensalidade
    proRataAmount: 149.50,            // ✅ NOVO - Valor pro-rata pago agora
    status: 'PENDING',
    paymentMethod: 'PIX',
    upgradeFromPlan: 'plan_basic',    // ✅ NOVO - De qual plano veio
    upgradeToPlan: 'plan_pro',        // ✅ NOVO - Para qual plano foi
    daysRemaining: 15,                // ✅ NOVO - Dias restantes no ciclo
    description: 'Upgrade Básico → Profissional (pro-rata)',
    // ... outros campos
  }
})
```

### 3.4 Query Exemplo

```typescript
// Buscar todos upgrades do tenant
const upgrades = await prisma.payment.findMany({
  where: {
    tenantId,
    upgradeToPlan: { not: null }  // ✅ Filtrar apenas upgrades
  },
  orderBy: { createdAt: 'desc' }
})
```

---

## 4. Migration SQL

### 4.1 Script Completo

```sql
-- ============================================
-- Migration: add_billing_audit_log_and_upgrade_fields
-- Date: 2025-11-14
-- ============================================

BEGIN;

-- 1. Criar enum BillingAction
CREATE TYPE "BillingAction" AS ENUM (
  'VIEW_CURRENT_PLAN',
  'VIEW_PAYMENTS',
  'VIEW_PENDING_INVOICES',
  'UPGRADE_PLAN',
  'PAY_INVOICE',
  'CANCEL_SUBSCRIPTION',
  'WEBHOOK_PAYMENT_RECEIVED',
  'WEBHOOK_PAYMENT_OVERDUE'
);

-- 2. Criar tabela billing_audit_logs
CREATE TABLE "billing_audit_logs" (
  "id"         TEXT          NOT NULL PRIMARY KEY,
  "tenant_id"  TEXT          NOT NULL,
  "user_id"    TEXT,
  "action"     "BillingAction" NOT NULL,
  "details"    JSONB         NOT NULL,
  "ip"         TEXT,
  "user_agent" TEXT,
  "created_at" TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "fk_billing_audit_logs_tenant"
    FOREIGN KEY ("tenant_id")
    REFERENCES "tenants" ("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE,

  CONSTRAINT "fk_billing_audit_logs_user"
    FOREIGN KEY ("user_id")
    REFERENCES "users" ("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE
);

-- 3. Criar indexes para billing_audit_logs
CREATE INDEX "idx_billing_audit_logs_tenant_id"
  ON "billing_audit_logs" ("tenant_id");

CREATE INDEX "idx_billing_audit_logs_user_id"
  ON "billing_audit_logs" ("user_id");

CREATE INDEX "idx_billing_audit_logs_action"
  ON "billing_audit_logs" ("action");

CREATE INDEX "idx_billing_audit_logs_created_at"
  ON "billing_audit_logs" ("created_at" DESC);

-- 4. Adicionar novos campos à tabela payments
ALTER TABLE "payments"
  ADD COLUMN "pro_rata_amount"    DECIMAL(10, 2),
  ADD COLUMN "upgrade_from_plan"  TEXT,
  ADD COLUMN "upgrade_to_plan"    TEXT,
  ADD COLUMN "days_remaining"     INTEGER;

-- 5. Criar indexes para novos campos de payments (otimizar queries de upgrade)
CREATE INDEX "idx_payments_upgrade_to_plan"
  ON "payments" ("upgrade_to_plan")
  WHERE "upgrade_to_plan" IS NOT NULL;

CREATE INDEX "idx_payments_tenant_upgrade"
  ON "payments" ("tenant_id", "upgrade_to_plan")
  WHERE "upgrade_to_plan" IS NOT NULL;

COMMIT;
```

### 4.2 Rollback Script

```sql
-- ============================================
-- Rollback: add_billing_audit_log_and_upgrade_fields
-- ============================================

BEGIN;

-- 1. Remover indexes de payments
DROP INDEX IF EXISTS "idx_payments_tenant_upgrade";
DROP INDEX IF EXISTS "idx_payments_upgrade_to_plan";

-- 2. Remover campos de payments
ALTER TABLE "payments"
  DROP COLUMN IF EXISTS "pro_rata_amount",
  DROP COLUMN IF EXISTS "upgrade_from_plan",
  DROP COLUMN IF EXISTS "upgrade_to_plan",
  DROP COLUMN IF EXISTS "days_remaining";

-- 3. Remover indexes de billing_audit_logs
DROP INDEX IF EXISTS "idx_billing_audit_logs_created_at";
DROP INDEX IF EXISTS "idx_billing_audit_logs_action";
DROP INDEX IF EXISTS "idx_billing_audit_logs_user_id";
DROP INDEX IF EXISTS "idx_billing_audit_logs_tenant_id";

-- 4. Remover tabela billing_audit_logs
DROP TABLE IF EXISTS "billing_audit_logs";

-- 5. Remover enum BillingAction
DROP TYPE IF EXISTS "BillingAction";

COMMIT;
```

---

## 5. Prisma Migration Commands

### 5.1 Criar Migration

```bash
cd /var/www/avertum/backend

# 1. Atualizar schema.prisma com as mudanças
# (adicionar BillingAuditLog model + enum + campos em Payment)

# 2. Criar migration
npx prisma migrate dev --name add_billing_audit_log_and_upgrade_fields

# 3. Gerar Prisma Client atualizado
npx prisma generate

# 4. Verificar migration no banco
npx prisma migrate status

# 5. Testar em Prisma Studio
npx prisma studio
```

### 5.2 Aplicar em Produção

```bash
# IMPORTANTE: Testar em staging primeiro!

# 1. Backup do banco de produção
pg_dump juridico_saas > backup_pre_billing_migration.sql

# 2. Aplicar migration
npx prisma migrate deploy

# 3. Verificar sucesso
npx prisma migrate status

# 4. Restart backend
pm2 restart avertum-backend
```

---

## 6. Impacto e Compatibilidade

### 6.1 Breaking Changes?

**Não.** Esta migration é **backward compatible**:
- Novos campos em `payments` são **nullable** (não quebra queries existentes)
- Nova tabela `billing_audit_logs` não afeta código existente
- Enum `BillingAction` é novo (não conflita com enums existentes)

### 6.2 Performance Impact

**Mínimo:**
- Tabela `billing_audit_logs` é append-only (insert rápido)
- Indexes otimizam queries de auditoria (não afetam writes)
- Campos em `payments` são nullable (sem overhead em queries antigas)

**Estimativa de storage:**
- 1000 tenants × 10 audits/mês = 10,000 rows/mês
- 10,000 rows × ~500 bytes/row = **~5 MB/mês** (negligível)

---

## 7. Data Migration (Opcional)

### 7.1 Migrar Dados Históricos

**Objetivo:** Popular `billing_audit_logs` com dados históricos de `audit_logs` genérica.

```sql
-- Migrar logs de upgrade históricos (se existirem em audit_logs)
INSERT INTO billing_audit_logs (id, tenant_id, user_id, action, details, ip, user_agent, created_at)
SELECT
  gen_random_uuid(),
  tenant_id,
  user_id,
  'UPGRADE_PLAN'::BillingAction,
  jsonb_build_object(
    'migratedFrom', 'audit_logs',
    'originalAction', action,
    'originalDetails', details
  ),
  ip,
  user_agent,
  timestamp
FROM audit_logs
WHERE resource = 'subscription'
  AND action LIKE '%upgrade%'
  AND timestamp > '2025-01-01'; -- Apenas últimos dados relevantes
```

**Nota:** Executar APENAS se houver dados históricos importantes. Caso contrário, começar fresh.

---

## 8. Validação Pós-Migration

### 8.1 Checklist

```bash
# 1. Verificar que tabela foi criada
psql juridico_saas -c "\d billing_audit_logs"

# 2. Verificar enum
psql juridico_saas -c "\dT+ BillingAction"

# 3. Verificar novos campos em payments
psql juridico_saas -c "\d payments"

# 4. Inserir registro de teste
psql juridico_saas -c "
  INSERT INTO billing_audit_logs (id, tenant_id, action, details)
  VALUES ('test123', 'cm123abc', 'VIEW_CURRENT_PLAN', '{\"test\": true}');
"

# 5. Query de teste
psql juridico_saas -c "
  SELECT * FROM billing_audit_logs WHERE tenant_id = 'cm123abc';
"

# 6. Remover teste
psql juridico_saas -c "DELETE FROM billing_audit_logs WHERE id = 'test123';"
```

### 8.2 Testes de Performance

```sql
-- Teste 1: Insert em billing_audit_logs (deve ser <5ms)
EXPLAIN ANALYZE
INSERT INTO billing_audit_logs (id, tenant_id, action, details)
VALUES (gen_random_uuid(), 'cm123abc', 'UPGRADE_PLAN', '{"test": true}');

-- Teste 2: Query com índices (deve ser <10ms)
EXPLAIN ANALYZE
SELECT * FROM billing_audit_logs
WHERE tenant_id = 'cm123abc'
  AND action = 'UPGRADE_PLAN'
ORDER BY created_at DESC
LIMIT 50;

-- Teste 3: Query de upgrades em payments (deve ser <10ms)
EXPLAIN ANALYZE
SELECT * FROM payments
WHERE tenant_id = 'cm123abc'
  AND upgrade_to_plan IS NOT NULL
ORDER BY created_at DESC;
```

---

## 9. Atualização de Schema Prisma Completo

### 9.1 Adições ao `schema.prisma`

```prisma
// ============================================
// BILLING MODULE - ADDITIONS
// ============================================

model BillingAuditLog {
  id        String        @id @default(cuid())
  tenantId  String        @map("tenant_id")
  userId    String?       @map("user_id")
  action    BillingAction
  details   Json
  ip        String?
  userAgent String?       @map("user_agent")
  createdAt DateTime      @default(now()) @map("created_at")

  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user   User?  @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([tenantId])
  @@index([userId])
  @@index([action])
  @@index([createdAt])
  @@map("billing_audit_logs")
}

enum BillingAction {
  VIEW_CURRENT_PLAN
  VIEW_PAYMENTS
  VIEW_PENDING_INVOICES
  UPGRADE_PLAN
  PAY_INVOICE
  CANCEL_SUBSCRIPTION
  WEBHOOK_PAYMENT_RECEIVED
  WEBHOOK_PAYMENT_OVERDUE
}

model Payment {
  // ... campos existentes ...

  // NOVOS CAMPOS (adicionar após campos existentes)
  proRataAmount    Decimal?         @map("pro_rata_amount") @db.Decimal(10, 2)
  upgradeFromPlan  String?          @map("upgrade_from_plan")
  upgradeToPlan    String?          @map("upgrade_to_plan")
  daysRemaining    Int?             @map("days_remaining")

  // ... restante do modelo ...

  @@index([upgradeToPlan])
  @@index([tenantId, upgradeToPlan])
}

// Adicionar reverse relation em Tenant
model Tenant {
  // ... campos existentes ...
  billingAuditLogs BillingAuditLog[]
  // ... restante do modelo ...
}

// Adicionar reverse relation em User
model User {
  // ... campos existentes ...
  billingAuditLogs BillingAuditLog[]
  // ... restante do modelo ...
}
```

---

## 10. Monitoramento Pós-Deployment

### 10.1 Métricas

```typescript
// Contador de audits criados
const billingAuditsTotal = new Counter({
  name: 'billing_audits_total',
  help: 'Total de registros em billing_audit_logs',
  labelNames: ['action', 'tenant_id']
})

// Tamanho da tabela (monitorar crescimento)
const billingAuditTableSize = new Gauge({
  name: 'billing_audit_table_size_mb',
  help: 'Tamanho da tabela billing_audit_logs em MB'
})

// Query no banco para atualizar métrica a cada 5 minutos
setInterval(async () => {
  const result = await prisma.$queryRaw`
    SELECT pg_total_relation_size('billing_audit_logs') / 1024 / 1024 as size_mb
  `
  billingAuditTableSize.set(result[0].size_mb)
}, 5 * 60 * 1000)
```

### 10.2 Alertas

```yaml
# Prometheus Alert Rules
groups:
  - name: billing_audit_alerts
    rules:
      - alert: BillingAuditTableGrowing
        expr: billing_audit_table_size_mb > 1000
        for: 1h
        annotations:
          summary: "Tabela billing_audit_logs > 1GB"
          description: "Considerar implementar data retention policy"
```

---

## 11. Data Retention Policy

### 11.1 Recomendação

**Objetivo:** Manter tabela `billing_audit_logs` com tamanho gerenciável.

**Policy:**
- Manter últimos **2 anos** de auditoria (compliance LGPD Art. 16)
- Após 2 anos: **arquivar em S3** (formato Parquet comprimido)
- Deletar dados arquivados do banco

### 11.2 Job Automatizado (opcional)

```typescript
// Executar mensalmente via cron job
async function archiveBillingAuditLogs() {
  const twoYearsAgo = new Date()
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2)

  // 1. Buscar logs antigos
  const oldLogs = await prisma.billingAuditLog.findMany({
    where: { createdAt: { lt: twoYearsAgo } }
  })

  if (oldLogs.length === 0) return

  // 2. Exportar para S3
  const parquetFile = createParquetFile(oldLogs)
  await s3.upload({
    Bucket: 'avertum-billing-audit-archive',
    Key: `billing-audit-${twoYearsAgo.toISOString().split('T')[0]}.parquet`,
    Body: parquetFile
  })

  // 3. Deletar do banco
  await prisma.billingAuditLog.deleteMany({
    where: { createdAt: { lt: twoYearsAgo } }
  })

  app.log.info({
    msg: '[billing] Audit logs archived',
    count: oldLogs.length,
    date: twoYearsAgo
  })
}
```

---

## RESUMO EXECUTIVO

**Mudanças:**
- ✅ Nova tabela `billing_audit_logs` para compliance LGPD
- ✅ 4 novos campos em `payments` (pro-rata, upgrade tracking)
- ✅ Enum `BillingAction` com 8 ações específicas
- ✅ 6 indexes para performance

**Impacto:**
- ✅ Backward compatible (não quebra código existente)
- ✅ Performance mínima (5-10ms por query)
- ✅ Storage ~5 MB/mês

**Próximos Passos:**
1. Revisar schema Prisma
2. Executar `prisma migrate dev`
3. Testar em staging
4. Aplicar em produção com `prisma migrate deploy`
5. Validar com queries de teste

---

**Versão:** 1.0.0
**Última atualização:** 2025-11-14
**Responsável:** Database Architect + Backend Architect
