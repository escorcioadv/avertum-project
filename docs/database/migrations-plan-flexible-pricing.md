# Migration Plan - Plan Model (Flexible Pricing)

## Visão Geral

Este documento descreve a estratégia de migração para refatorar o modelo `Plan` e adicionar suporte a preços flexíveis por periodicidade.

**Status:** Tabela `plans` ainda não existe no banco de dados (schema novo)

**Risco:** BAIXO - Primeira criação da tabela

**Downtime:** Zero (tabela nova, sem dependências)

---

## Mudanças no Schema

### Campos Removidos
```prisma
monthlyPrice     Decimal  @db.Decimal(10, 2)
yearlyPrice      Decimal  @db.Decimal(10, 2)
```

### Campos Adicionados
```prisma
pricingOptions   Json     @db.JsonB  // Preços por ciclo
defaultCycle     BillingCycle  @default(MONTHLY)  // Ciclo padrão
availableCycles  BillingCycle[]  // Ciclos disponíveis
```

---

## Estratégia de Migração

### Etapa 1: Atualizar Schema Prisma

**Arquivo:** `/var/www/avertum/backend/prisma/schema.prisma`

**Alterações:**
```prisma
model Plan {
  id               String   @id @default(cuid())
  name             String   @unique
  displayName      String
  description      String?

  // NOVO: Preços flexíveis por ciclo de cobrança
  pricingOptions   Json     @db.JsonB
  defaultCycle     BillingCycle  @default(MONTHLY)
  availableCycles  BillingCycle[]

  currency         String   @default("BRL")
  maxUsers         Int
  maxComplaints    Int
  maxDocuments     Int
  maxNpsSurveys    Int
  maxStorageGB     Int
  maxWhatsappSends Int
  maxActiveCourses Int
  features         Json     @db.JsonB
  trialDays        Int      @default(30)
  popular          Boolean  @default(false)
  enterprise       Boolean  @default(false)
  active           Boolean  @default(true)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@map("plans")
}
```

### Etapa 2: Criar Migration

**Comando:**
```bash
cd /var/www/avertum/backend
npx prisma migrate dev --name add_flexible_pricing_to_plans
```

**SQL Gerado (esperado):**
```sql
-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "description" TEXT,
    "pricingOptions" JSONB NOT NULL,
    "defaultCycle" "BillingCycle" NOT NULL DEFAULT 'MONTHLY',
    "availableCycles" "BillingCycle"[],
    "currency" TEXT NOT NULL DEFAULT 'BRL',
    "maxUsers" INTEGER NOT NULL,
    "maxComplaints" INTEGER NOT NULL,
    "maxDocuments" INTEGER NOT NULL,
    "maxNpsSurveys" INTEGER NOT NULL,
    "maxStorageGB" INTEGER NOT NULL,
    "maxWhatsappSends" INTEGER NOT NULL,
    "maxActiveCourses" INTEGER NOT NULL,
    "features" JSONB NOT NULL,
    "trialDays" INTEGER NOT NULL DEFAULT 30,
    "popular" BOOLEAN NOT NULL DEFAULT false,
    "enterprise" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plans_name_key" ON "plans"("name");
```

### Etapa 3: Gerar Prisma Client

**Comando:**
```bash
cd /var/www/avertum/backend
npx prisma generate
```

**Validação:**
```typescript
// Verificar que os tipos foram gerados corretamente
import { Plan, BillingCycle } from '@prisma/client'

const plan: Plan = {
  id: 'test',
  name: 'test',
  displayName: 'Test',
  description: null,
  pricingOptions: { MONTHLY: 99.90 },
  defaultCycle: 'MONTHLY',
  availableCycles: ['MONTHLY'],
  currency: 'BRL',
  // ... outros campos
}
```

### Etapa 4: Seed Data

**Arquivo:** `/var/www/avertum/backend/prisma/seed.ts`

**Adicionar função:**
```typescript
async function seedPlans() {
  console.log('Seeding plans...')

  const plans = [
    {
      name: 'basic',
      displayName: 'Básico',
      description: 'Ideal para clínicas pequenas que estão começando',
      pricingOptions: {
        MONTHLY: 99.90,
        YEARLY: 999.90,
      },
      defaultCycle: 'MONTHLY',
      availableCycles: ['MONTHLY', 'YEARLY'],
      currency: 'BRL',
      maxUsers: 5,
      maxComplaints: 100,
      maxDocuments: 500,
      maxNpsSurveys: 10,
      maxStorageGB: 10,
      maxWhatsappSends: 500,
      maxActiveCourses: 5,
      features: {
        aiClassification: true,
        slaManagement: false,
        customBranding: false,
        apiAccess: false,
        prioritySupport: false,
        customReports: false,
        whatsappIntegration: true,
        multipleAdmins: false,
        advancedAnalytics: false,
        dataExport: true,
      },
      trialDays: 30,
      popular: false,
      enterprise: false,
      active: true,
    },
    {
      name: 'professional',
      displayName: 'Profissional',
      description: 'Para clínicas em crescimento que precisam de recursos avançados',
      pricingOptions: {
        MONTHLY: 199.90,
        QUARTERLY: 569.90,
        YEARLY: 2149.90,
      },
      defaultCycle: 'MONTHLY',
      availableCycles: ['MONTHLY', 'QUARTERLY', 'YEARLY'],
      currency: 'BRL',
      maxUsers: 15,
      maxComplaints: 300,
      maxDocuments: 2000,
      maxNpsSurveys: 30,
      maxStorageGB: 50,
      maxWhatsappSends: 2000,
      maxActiveCourses: 15,
      features: {
        aiClassification: true,
        slaManagement: true,
        customBranding: true,
        apiAccess: false,
        prioritySupport: false,
        customReports: true,
        whatsappIntegration: true,
        multipleAdmins: true,
        advancedAnalytics: true,
        dataExport: true,
      },
      trialDays: 30,
      popular: false,
      enterprise: false,
      active: true,
    },
    {
      name: 'premium',
      displayName: 'Premium',
      description: 'Recursos completos para clínicas que buscam excelência operacional',
      pricingOptions: {
        MONTHLY: 299.90,
        QUARTERLY: 849.90,
        SEMIANNUALLY: 1649.90,
        YEARLY: 3199.90,
      },
      defaultCycle: 'YEARLY',
      availableCycles: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'],
      currency: 'BRL',
      maxUsers: 30,
      maxComplaints: 1000,
      maxDocuments: 10000,
      maxNpsSurveys: 100,
      maxStorageGB: 200,
      maxWhatsappSends: 10000,
      maxActiveCourses: 50,
      features: {
        aiClassification: true,
        slaManagement: true,
        customBranding: true,
        apiAccess: true,
        prioritySupport: true,
        customReports: true,
        whatsappIntegration: true,
        multipleAdmins: true,
        advancedAnalytics: true,
        dataExport: true,
      },
      trialDays: 30,
      popular: true,
      enterprise: false,
      active: true,
    },
    {
      name: 'enterprise',
      displayName: 'Enterprise',
      description: 'Solução completa com suporte dedicado e recursos ilimitados',
      pricingOptions: {
        MONTHLY: 999.90,
      },
      defaultCycle: 'MONTHLY',
      availableCycles: ['MONTHLY'],
      currency: 'BRL',
      maxUsers: -1, // Ilimitado
      maxComplaints: -1,
      maxDocuments: -1,
      maxNpsSurveys: -1,
      maxStorageGB: -1,
      maxWhatsappSends: -1,
      maxActiveCourses: -1,
      features: {
        aiClassification: true,
        slaManagement: true,
        customBranding: true,
        apiAccess: true,
        prioritySupport: true,
        customReports: true,
        whatsappIntegration: true,
        multipleAdmins: true,
        advancedAnalytics: true,
        dataExport: true,
      },
      trialDays: 0,
      popular: false,
      enterprise: true,
      active: true,
    },
  ]

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { name: plan.name },
      update: plan,
      create: plan,
    })
    console.log(`✓ Plan "${plan.displayName}" seeded`)
  }

  console.log('Plans seeded successfully!')
}

// Adicionar ao main:
async function main() {
  // ... código existente ...
  await seedPlans()
}
```

**Executar seed:**
```bash
cd /var/www/avertum/backend
npx prisma db seed
```

---

## Rollback Procedure

### Se migration falhar:

**Opção 1: Reset database (DEV only)**
```bash
cd /var/www/avertum/backend
npx prisma migrate reset
```

**Opção 2: Reverter migration específica**
```bash
cd /var/www/avertum/backend
npx prisma migrate resolve --rolled-back add_flexible_pricing_to_plans
```

**Opção 3: SQL manual**
```sql
DROP TABLE IF EXISTS "plans";
```

---

## Data Transformation Strategy

**Cenário:** Se a tabela `plans` já existisse com dados usando `monthlyPrice` e `yearlyPrice`

**Script de migração de dados (não aplicável agora, mas documentado para referência futura):**

```typescript
// migrations/transform-plan-pricing.ts
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function migrateExistingPlans() {
  const plans = await prisma.$queryRaw<any[]>`
    SELECT id, name, "monthlyPrice", "yearlyPrice"
    FROM plans
  `

  for (const plan of plans) {
    const pricingOptions: any = {}
    const availableCycles: string[] = []

    if (plan.monthlyPrice) {
      pricingOptions.MONTHLY = parseFloat(plan.monthlyPrice)
      availableCycles.push('MONTHLY')
    }

    if (plan.yearlyPrice) {
      pricingOptions.YEARLY = parseFloat(plan.yearlyPrice)
      availableCycles.push('YEARLY')
    }

    await prisma.plan.update({
      where: { id: plan.id },
      data: {
        pricingOptions,
        availableCycles,
        defaultCycle: 'MONTHLY',
      },
    })

    console.log(`✓ Migrated plan: ${plan.name}`)
  }
}

migrateExistingPlans()
  .then(() => console.log('Migration completed!'))
  .catch((e) => console.error('Migration failed:', e))
  .finally(() => prisma.$disconnect())
```

---

## Zero-Downtime Considerations

Como a tabela ainda não existe, não há preocupações de downtime. Porém, documentamos aqui a estratégia caso precisemos adicionar essa feature em produção no futuro:

### Estratégia de Deploy Seguro (para produção futura)

**Fase 1: Adicionar novos campos (mantendo antigos)**
```prisma
model Plan {
  // Campos antigos (mantidos temporariamente)
  monthlyPrice     Decimal?  @db.Decimal(10, 2)
  yearlyPrice      Decimal?  @db.Decimal(10, 2)

  // Campos novos
  pricingOptions   Json?     @db.JsonB
  defaultCycle     BillingCycle?
  availableCycles  BillingCycle[]?
}
```

**Fase 2: Popular novos campos com script de migração**
```bash
npx ts-node migrations/transform-plan-pricing.ts
```

**Fase 3: Atualizar código da aplicação para usar novos campos**
- Deploy do backend com lógica que lê de `pricingOptions`
- Manter compatibilidade retroativa lendo `monthlyPrice` como fallback

**Fase 4: Remover campos antigos (após validação em prod)**
```prisma
model Plan {
  // Campos antigos removidos
  pricingOptions   Json     @db.JsonB  // Tornar obrigatório
  defaultCycle     BillingCycle  @default(MONTHLY)
  availableCycles  BillingCycle[]
}
```

**Fase 5: Criar nova migration removendo colunas antigas**
```bash
npx prisma migrate dev --name remove_old_plan_pricing_fields
```

---

## Validação Pós-Migration

### Checklist de Validação

```bash
# 1. Verificar que migration foi aplicada
cd /var/www/avertum/backend
npx prisma migrate status

# 2. Verificar estrutura da tabela no PostgreSQL
PGPASSWORD=postgres123 psql -h localhost -U postgres -d postgres -c "\d plans"

# 3. Verificar tipos gerados pelo Prisma
cat backend/src/generated/prisma/index.d.ts | grep "export type Plan"

# 4. Testar query básica
npx prisma studio
# Abrir tabela "plans" e verificar dados seedados

# 5. Testar via código TypeScript
cat <<'EOF' > test-plan.ts
import { PrismaClient } from './src/generated/prisma'

const prisma = new PrismaClient()

async function test() {
  const plans = await prisma.plan.findMany()
  console.log('Plans:', JSON.stringify(plans, null, 2))

  const premium = await prisma.plan.findUnique({
    where: { name: 'premium' }
  })

  if (premium) {
    const pricing = premium.pricingOptions as Record<string, number>
    console.log('Premium monthly price:', pricing.MONTHLY)
    console.log('Premium yearly price:', pricing.YEARLY)
  }
}

test().finally(() => prisma.$disconnect())
EOF

npx tsx test-plan.ts
rm test-plan.ts
```

### Queries de Validação SQL

```sql
-- Verificar que tabela foi criada
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_name = 'plans';

-- Verificar colunas
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'plans'
ORDER BY ordinal_position;

-- Verificar índices
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'plans';

-- Contar registros seedados
SELECT COUNT(*) FROM plans;

-- Verificar estrutura de pricingOptions
SELECT name, pricingOptions, availableCycles, defaultCycle
FROM plans;
```

---

## Comandos Essenciais

### Development
```bash
# Criar migration
cd /var/www/avertum/backend
npx prisma migrate dev --name add_flexible_pricing_to_plans

# Gerar Prisma Client
npx prisma generate

# Executar seed
npx prisma db seed

# Abrir Prisma Studio
npx prisma studio

# Verificar status das migrations
npx prisma migrate status
```

### Production
```bash
# Aplicar migrations em produção
cd /var/www/avertum/backend
npx prisma migrate deploy

# Verificar status
npx prisma migrate status

# Rollback (caso necessário)
npx prisma migrate resolve --rolled-back <migration_name>
```

### Database Direct Access
```bash
# Conectar ao PostgreSQL
PGPASSWORD=postgres123 psql -h localhost -U postgres -d postgres

# Queries úteis
\dt                          # Listar tabelas
\d plans                     # Descrever estrutura da tabela plans
SELECT * FROM plans;         # Ver dados
SELECT * FROM _prisma_migrations;  # Ver histórico de migrations
```

---

## Riscos Identificados

### Risco 1: Sincronização de Array vs JSON
**Descrição:** Campo `availableCycles` (array) deve estar sincronizado com chaves em `pricingOptions` (JSON)

**Mitigação:**
- Validação via Zod schema no backend (ver documentação)
- Criar helper function que valida consistência
- Adicionar database constraint via Prisma (após confirmar sintaxe)

**Exemplo de validação:**
```typescript
function validatePlanPricing(plan: Plan): boolean {
  const pricing = plan.pricingOptions as Record<BillingCycle, number>
  const pricingKeys = Object.keys(pricing)

  // Validar que todas as chaves de pricing estão em availableCycles
  const allKeysValid = pricingKeys.every(key =>
    plan.availableCycles.includes(key as BillingCycle)
  )

  // Validar que defaultCycle está em availableCycles
  const defaultCycleValid = plan.availableCycles.includes(plan.defaultCycle)

  return allKeysValid && defaultCycleValid
}
```

### Risco 2: Breaking Change no Frontend
**Descrição:** Frontend pode estar usando `plan.monthlyPrice` diretamente

**Mitigação:**
- Buscar todas as referências no código: `grep -r "monthlyPrice" frontend/`
- Criar helper function para extrair preço: `getPlanPrice(plan, cycle)`
- Atualizar componentes de listagem de planos
- Testar páginas de pricing e checkout

**Exemplo de refatoração:**
```typescript
// ❌ ANTES
const monthlyPrice = plan.monthlyPrice

// ✅ DEPOIS
const pricing = plan.pricingOptions as Record<BillingCycle, number>
const monthlyPrice = pricing.MONTHLY
```

### Risco 3: Seed Data com Valores Incorretos
**Descrição:** Preços seedados podem não refletir valores reais de negócio

**Mitigação:**
- Revisar preços com equipe de produto antes do seed
- Documentar que valores são exemplos (não preços finais)
- Adicionar flag `active: false` em planos não finalizados

---

## Timeline Estimado

| Etapa | Duração | Status |
|-------|---------|--------|
| Atualizar schema Prisma | 5 min | Pendente |
| Criar migration | 2 min | Pendente |
| Gerar Prisma Client | 1 min | Pendente |
| Criar seed data | 10 min | Pendente |
| Executar seed | 1 min | Pendente |
| Validar dados no Prisma Studio | 5 min | Pendente |
| Documentar mudanças | Concluído | ✓ |
| **Total** | **~25 min** | - |

---

## Próximos Passos (Após Migration)

1. Atualizar código do backend que manipula planos
2. Criar endpoints REST para CRUD de planos (se ainda não existirem)
3. Atualizar frontend para exibir preços flexíveis
4. Criar componente de seleção de ciclo de cobrança
5. Implementar lógica de desconto por ciclo anual
6. Adicionar testes unitários para validação de pricing
7. Documentar API de planos no Swagger/OpenAPI

---

**Documentação gerada em:** 2025-11-02
**Última revisão:** 2025-11-02
**Status:** Ready for execution
