# Especificação de Refatoração: Plans com Periodicidade Fixa

**Data:** 2025-11-02
**Status:** Pronto para implementação
**Versão:** 1.0.0
**Breaking Change:** Sim (API pública afetada)

---

## Resumo Executivo

- **Mudança central:** De preços flexíveis mensais/anuais para periodicidade FIXA definida pelo admin
- **Modelo antigo:** `monthlyPrice`, `yearlyPrice` (campos separados)
- **Modelo novo:** `pricingOptions` (JSON com MONTHLY, QUARTERLY, SEMIANNUALLY, YEARLY), `defaultCycle` (enum)
- **Impacto:** 5 arquivos backend (routes, service, types) + frontend (landing page)
- **Benefício:** Admin escolhe periodicidade fixa por plano, simplifica billing, melhora previsibilidade
- **Migração:** Necessária para planos existentes (converter monthlyPrice/yearlyPrice → pricingOptions)

---

## 1. Schema Prisma (JÁ ATUALIZADO)

**Status:** ✅ O schema Prisma já está atualizado conforme commit `241ec6a`.

```prisma
model Plan {
  id               String   @id @default(cuid())
  name             String   @unique
  displayName      String
  description      String?

  // ✅ NOVO: Preços flexíveis por ciclo de cobrança
  pricingOptions   Json     // { "MONTHLY": 197, "QUARTERLY": 550, "SEMIANNUALLY": 1050, "YEARLY": 1970 }
  defaultCycle     String   @default("MONTHLY") // Ciclo padrão sugerido

  // ❌ ANTIGO (removido no banco, mas ainda no código):
  // monthlyPrice     Decimal
  // yearlyPrice      Decimal

  currency         String   @default("BRL")
  maxUsers         Int
  maxComplaints    Int
  maxDocuments     Int
  maxNpsSurveys    Int
  maxStorageGB     Int
  maxWhatsappSends Int
  maxActiveCourses Int
  features         Json
  trialDays        Int      @default(30)
  popular          Boolean  @default(false)
  enterprise       Boolean  @default(false)
  active           Boolean  @default(true)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@map("plans")
}
```

---

## 2. Tipos TypeScript (plan-types.ts)

**Arquivo:** `/var/www/avertum/backend/src/modules/admin/plan-types.ts`

### Adicionar novos tipos

```typescript
// ================================
// BILLING TYPES (ADICIONAR)
// ================================

export enum BillingCycle {
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  SEMIANNUALLY = 'SEMIANNUALLY',
  YEARLY = 'YEARLY',
}

export interface PricingOptions {
  MONTHLY?: number
  QUARTERLY?: number
  SEMIANNUALLY?: number
  YEARLY?: number
}

// ================================
// PLAN DATA TYPES (ATUALIZAR)
// ================================

export interface PlanData {
  id: string
  name: string
  displayName: string
  description?: string

  // ❌ REMOVER:
  // monthlyPrice: number
  // yearlyPrice: number

  // ✅ ADICIONAR:
  pricingOptions: PricingOptions
  defaultCycle: BillingCycle

  currency: string
  maxUsers: number
  maxComplaints: number
  maxDocuments: number
  maxNpsSurveys: number
  maxStorageGB: number
  maxWhatsappSends: number
  maxActiveCourses: number
  features: string[]
  trialDays: number
  popular: boolean
  enterprise: boolean
  active: boolean
  createdAt: Date
  updatedAt: Date
}

// ================================
// REQUEST TYPES (ATUALIZAR)
// ================================

export interface CreatePlanRequest {
  name: string
  displayName: string
  description?: string

  // ❌ REMOVER:
  // monthlyPrice: number
  // yearlyPrice: number

  // ✅ ADICIONAR:
  pricingOptions: PricingOptions
  defaultCycle: BillingCycle

  currency?: string
  maxUsers: number
  maxComplaints: number
  maxDocuments: number
  maxNpsSurveys: number
  maxStorageGB: number
  maxWhatsappSends: number
  maxActiveCourses: number
  features: string[]
  trialDays?: number
  popular?: boolean
  enterprise?: boolean
  active?: boolean
}

export interface UpdatePlanRequest {
  displayName?: string
  description?: string

  // ❌ REMOVER:
  // monthlyPrice?: number
  // yearlyPrice?: number

  // ✅ ADICIONAR:
  pricingOptions?: PricingOptions
  defaultCycle?: BillingCycle

  currency?: string
  maxUsers?: number
  maxComplaints?: number
  maxDocuments?: number
  maxNpsSurveys?: number
  maxStorageGB?: number
  maxWhatsappSends?: number
  maxActiveCourses?: number
  features?: string[]
  trialDays?: number
  popular?: boolean
  enterprise?: boolean
  active?: boolean
}

// ================================
// RESPONSE TYPES (ATUALIZAR)
// ================================

export interface UpgradeAnalysisResponse {
  currentPlan: PlanData
  targetPlan: PlanData

  // ❌ REMOVER:
  // priceDifference: {
  //   monthly: number
  //   yearly: number
  // }

  // ✅ ADICIONAR:
  priceDifference: Record<BillingCycle, number>

  featureComparison: {
    added: string[]
    removed: string[]
  }
  limitComparison: {
    increased: Record<string, { from: number; to: number }>
    decreased: Record<string, { from: number; to: number }>
  }
  recommended: boolean
  warnings: string[]
}
```

### Adicionar funções helper ao final do arquivo

```typescript
// ================================
// HELPER FUNCTIONS
// ================================

/**
 * Obtém o preço de um plano para um ciclo específico
 */
export function getPriceForCycle(plan: PlanData, cycle: BillingCycle): number {
  return plan.pricingOptions[cycle] || 0
}

/**
 * Retorna todos os ciclos disponíveis para um plano (com preço > 0)
 */
export function getAvailableCycles(plan: PlanData): BillingCycle[] {
  return Object.entries(plan.pricingOptions)
    .filter(([_, price]) => price && price > 0)
    .map(([cycle]) => cycle as BillingCycle)
}

/**
 * Verifica se um ciclo específico está disponível para um plano
 */
export function isCycleAvailable(plan: PlanData, cycle: BillingCycle): boolean {
  const price = plan.pricingOptions[cycle]
  return price !== undefined && price > 0
}

/**
 * Converte preço de um ciclo para equivalente mensal (para comparações)
 */
export function normalizeToMonthly(price: number, cycle: BillingCycle): number {
  switch (cycle) {
    case BillingCycle.MONTHLY:
      return price
    case BillingCycle.QUARTERLY:
      return price / 3
    case BillingCycle.SEMIANNUALLY:
      return price / 6
    case BillingCycle.YEARLY:
      return price / 12
    default:
      return 0
  }
}

/**
 * Retorna o ciclo de cobrança recomendado com base no melhor custo-benefício
 */
export function getRecommendedCycle(plan: PlanData): BillingCycle | null {
  const availableCycles = getAvailableCycles(plan)
  if (availableCycles.length === 0) return null

  // Encontrar ciclo com menor custo mensal normalizado
  const bestCycle = availableCycles.reduce((best, cycle) => {
    const price = getPriceForCycle(plan, cycle)
    const normalized = normalizeToMonthly(price, cycle)
    const bestNormalized = normalizeToMonthly(getPriceForCycle(plan, best), best)
    return normalized < bestNormalized ? cycle : best
  })

  return bestCycle
}
```

---

## 3. Validações Zod (plan-routes.ts)

**Arquivo:** `/var/www/avertum/backend/src/modules/admin/plan-routes.ts`

### Adicionar imports

```typescript
import { z } from 'zod'
import { BillingCycle } from './plan-types'
```

### Adicionar schemas Zod (SUBSTITUIR JSON Schema antigos)

```typescript
// ================================
// ZOD VALIDATION SCHEMAS
// ================================

const PricingOptionsSchema = z.object({
  MONTHLY: z.number().positive().optional(),
  QUARTERLY: z.number().positive().optional(),
  SEMIANNUALLY: z.number().positive().optional(),
  YEARLY: z.number().positive().optional(),
}).refine(data => {
  // Pelo menos um ciclo deve ter preço definido
  return Object.values(data).some(price => price && price > 0)
}, {
  message: 'Ao menos um ciclo de cobrança deve ter preço definido'
})

const BillingCycleSchema = z.nativeEnum(BillingCycle)

const CreatePlanBodySchema = z.object({
  name: z.string().min(2).max(50).regex(/^[a-z_]+$/, 'Nome deve conter apenas letras minúsculas e underscore'),
  displayName: z.string().min(2).max(100),
  description: z.string().max(500).optional(),

  // NOVO: Validação de pricingOptions
  pricingOptions: PricingOptionsSchema,
  defaultCycle: BillingCycleSchema,

  currency: z.string().default('BRL'),
  maxUsers: z.number().int().positive(),
  maxComplaints: z.number().int().nonnegative(),
  maxDocuments: z.number().int().nonnegative(),
  maxNpsSurveys: z.number().int().nonnegative(),
  maxStorageGB: z.number().int().positive(),
  maxWhatsappSends: z.number().int().nonnegative(),
  maxActiveCourses: z.number().int().nonnegative(),
  features: z.array(z.string()),
  trialDays: z.number().int().min(0).max(365).optional().default(30),
  popular: z.boolean().optional().default(false),
  enterprise: z.boolean().optional().default(false),
  active: z.boolean().optional().default(true),
}).refine(data => {
  // O ciclo padrão deve ter preço definido
  const pricing = data.pricingOptions as any
  return pricing[data.defaultCycle] && pricing[data.defaultCycle] > 0
}, {
  message: 'O ciclo de cobrança padrão deve ter um preço definido em pricingOptions',
  path: ['pricingOptions']
})

const UpdatePlanBodySchema = z.object({
  displayName: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),

  // NOVO: Validação de pricingOptions (opcional em update)
  pricingOptions: PricingOptionsSchema.optional(),
  defaultCycle: BillingCycleSchema.optional(),

  currency: z.string().optional(),
  maxUsers: z.number().int().positive().optional(),
  maxComplaints: z.number().int().nonnegative().optional(),
  maxDocuments: z.number().int().nonnegative().optional(),
  maxNpsSurveys: z.number().int().nonnegative().optional(),
  maxStorageGB: z.number().int().positive().optional(),
  maxWhatsappSends: z.number().int().nonnegative().optional(),
  maxActiveCourses: z.number().int().nonnegative().optional(),
  features: z.array(z.string()).optional(),
  trialDays: z.number().int().min(0).max(365).optional(),
  popular: z.boolean().optional(),
  enterprise: z.boolean().optional(),
  active: z.boolean().optional(),
}).refine(data => {
  // Se defaultCycle é fornecido E pricingOptions também, validar coerência
  if (data.defaultCycle && data.pricingOptions) {
    const pricing = data.pricingOptions as any
    return pricing[data.defaultCycle] && pricing[data.defaultCycle] > 0
  }
  return true
}, {
  message: 'Se alterar o ciclo padrão, ele deve ter preço definido em pricingOptions',
  path: ['pricingOptions']
})
```

### Atualizar rotas para usar Zod (SUBSTITUIR handlers antigos)

```typescript
// ❌ REMOVER schemas JSON antigos:
// - const createPlanSchema (linhas 98-136)
// - const updatePlanSchema (linhas 138-168)

// ✅ ATUALIZAR handler de CREATE
fastify.post(
  '/admin/plans',
  async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // Validar com Zod
      const validatedData = CreatePlanBodySchema.parse(request.body)

      const adminUserId = 'system' // ID do sistema para logs
      const result = await planService.createPlan(validatedData, adminUserId)

      reply.status(201).send({
        success: true,
        data: result,
      })
    } catch (error: unknown) {
      // Tratar erros Zod
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          error: 'Dados inválidos',
          details: error.format(),
        })
      }

      reply.status(error.statusCode || 500).send({
        success: false,
        error: error.message,
      })
    }
  }
)

// ✅ ATUALIZAR handler de UPDATE
fastify.patch<{ Params: { planId: string } }>(
  '/admin/plans/:planId',
  async (request, reply: FastifyReply) => {
    try {
      // Validar com Zod
      const validatedData = UpdatePlanBodySchema.parse(request.body)

      const adminUserId = 'system' // ID do sistema para logs
      const result = await planService.updatePlan(
        request.params.planId,
        validatedData,
        adminUserId
      )

      reply.send({
        success: true,
        data: result,
      })
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          success: false,
          error: 'Dados inválidos',
          details: error.format(),
        })
      }

      reply.status(error.statusCode || 500).send({
        success: false,
        error: error.message,
      })
    }
  }
)
```

### Atualizar response schema de /plans/public

```typescript
// ✅ ATUALIZAR response schema (linhas 530-565)
fastify.get(
  '/plans/public',
  {
    schema: {
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string' },
                  displayName: { type: 'string' },
                  description: { type: 'string' },

                  // ❌ REMOVER: monthlyPrice, yearlyPrice

                  // ✅ ADICIONAR:
                  pricingOptions: {
                    type: 'object',
                    properties: {
                      MONTHLY: { type: 'number' },
                      QUARTERLY: { type: 'number' },
                      SEMIANNUALLY: { type: 'number' },
                      YEARLY: { type: 'number' },
                    }
                  },
                  defaultCycle: { type: 'string', enum: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'] },
                  availableCycles: { type: 'array', items: { type: 'string' } },

                  currency: { type: 'string' },
                  features: { type: 'array', items: { type: 'string' } },
                  popular: { type: 'boolean' },
                  enterprise: { type: 'boolean' },
                  trialDays: { type: 'number' },
                  limits: {
                    type: 'object',
                    properties: {
                      users: { type: 'number' },
                      storage: { type: 'string' }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const result = await planService.getPublicPlans()
      reply.send({
        success: true,
        data: result,
      })
    } catch (error: unknown) {
      reply.status(error.statusCode || 500).send({
        success: false,
        error: error.message,
      })
    }
  }
)
```

---

## 4. Service Logic (plan-service.ts)

**Arquivo:** `/var/www/avertum/backend/src/modules/admin/plan-service.ts`

### Adicionar imports

```typescript
import {
  BillingCycle,
  type PricingOptions,
  getPriceForCycle,
  getAvailableCycles,
  normalizeToMonthly,
} from './plan-types'
```

### Atualizar método `mapToPlanData()` (linha 628)

```typescript
// ❌ REMOVER (linhas 634-635):
// monthlyPrice: Number(plan.monthlyPrice),
// yearlyPrice: Number(plan.yearlyPrice),

// ✅ ADICIONAR (após linha 633):
pricingOptions: plan.pricingOptions as PricingOptions,
defaultCycle: plan.defaultCycle as BillingCycle,
```

### Atualizar método `createPlan()` (linhas 98-119)

```typescript
// ❌ REMOVER (linhas 103-104):
// monthlyPrice: data.monthlyPrice,
// yearlyPrice: data.yearlyPrice,

// ✅ ADICIONAR (após linha 102):
pricingOptions: data.pricingOptions,
defaultCycle: data.defaultCycle,
```

### Atualizar método `updatePlan()` (linhas 148-169)

```typescript
// ❌ REMOVER (linhas 153-154):
// monthlyPrice: data.monthlyPrice,
// yearlyPrice: data.yearlyPrice,

// ✅ ADICIONAR (após linha 152):
...(data.pricingOptions && { pricingOptions: data.pricingOptions }),
...(data.defaultCycle && { defaultCycle: data.defaultCycle }),
```

### Atualizar método `getPlanById()` (linhas 44-68)

```typescript
// ❌ REMOVER (linhas 60-61):
// monthly: tenantCount * Number(plan.monthlyPrice),
// yearly: tenantCount * Number(plan.yearlyPrice),

// ✅ ADICIONAR:
const planData = this.mapToPlanData(plan)
const avgMonthlyPrice = normalizeToMonthly(
  getPriceForCycle(planData, planData.defaultCycle),
  planData.defaultCycle
)

const revenue = {
  monthly: tenantCount * avgMonthlyPrice,
  yearly: tenantCount * avgMonthlyPrice * 12,
}
```

### Atualizar método `getPublicPlans()` (linhas 691-817)

```typescript
// ✅ ATUALIZAR formatação de retorno (linhas 719-735):
return plans.map(plan => ({
  id: plan.id,
  name: plan.name,
  displayName: plan.displayName,
  description: plan.description,

  // ❌ REMOVER:
  // monthlyPrice: plan.monthlyPrice,
  // yearlyPrice: plan.yearlyPrice,

  // ✅ ADICIONAR:
  pricingOptions: plan.pricingOptions as PricingOptions,
  defaultCycle: plan.defaultCycle as BillingCycle,
  availableCycles: getAvailableCycles(this.mapToPlanData(plan)),

  currency: plan.currency,
  features: plan.features as string[],
  popular: plan.popular || false,
  enterprise: plan.enterprise || false,
  trialDays: plan.trialDays,
  limits: {
    users: plan.maxUsers,
    storage: `${plan.maxStorageGB}GB`
  }
}))
```

### Atualizar método `upgradeTenant()` (linhas 231-293)

```typescript
// ❌ REMOVER (linhas 248-253):
// if (newPlan.monthlyPrice <= currentPlan.monthlyPrice) {
//   throw this.createPlanError(
//     PlanErrorCode.DOWNGRADE_NOT_ALLOWED,
//     'Target plan is not an upgrade',
//     400
//   )
// }

// ✅ ADICIONAR:
// Verificar se é upgrade (comparar preços normalizados)
const currentPrice = normalizeToMonthly(
  getPriceForCycle(currentPlan, currentPlan.defaultCycle),
  currentPlan.defaultCycle
)
const newPrice = normalizeToMonthly(
  getPriceForCycle(newPlan, newPlan.defaultCycle),
  newPlan.defaultCycle
)

if (newPrice <= currentPrice) {
  throw this.createPlanError(
    PlanErrorCode.DOWNGRADE_NOT_ALLOWED,
    'Target plan is not an upgrade',
    400
  )
}
```

### Atualizar método `getUpgradeAnalysis()` (linhas 367-428)

```typescript
// ❌ REMOVER (linhas 382-385):
// const priceDifference = {
//   monthly: targetPlan.monthlyPrice - currentPlan.monthlyPrice,
//   yearly: targetPlan.yearlyPrice - currentPlan.yearlyPrice,
// }

// ✅ ADICIONAR:
// Calcular diferença para cada ciclo disponível
const priceDifference: Record<BillingCycle, number> = {} as any

const allCycles: BillingCycle[] = [
  BillingCycle.MONTHLY,
  BillingCycle.QUARTERLY,
  BillingCycle.SEMIANNUALLY,
  BillingCycle.YEARLY,
]

for (const cycle of allCycles) {
  const currentPrice = getPriceForCycle(currentPlan, cycle)
  const targetPrice = getPriceForCycle(targetPlan, cycle)

  // Só adicionar se pelo menos um dos planos oferecer esse ciclo
  if (currentPrice > 0 || targetPrice > 0) {
    priceDifference[cycle] = targetPrice - currentPrice
  }
}

// ❌ REMOVER (linha 413):
// const recommended = targetPlan.monthlyPrice > currentPlan.monthlyPrice

// ✅ ADICIONAR:
const recommended = normalizeToMonthly(
  getPriceForCycle(targetPlan, targetPlan.defaultCycle),
  targetPlan.defaultCycle
) > normalizeToMonthly(
  getPriceForCycle(currentPlan, currentPlan.defaultCycle),
  currentPlan.defaultCycle
)
```

### Atualizar método `getPlanAnalytics()` (linhas 431-502)

```typescript
// ❌ REMOVER (linhas 467-471):
// const revenue = {
//   monthly: activeTenants * Number(plan.monthlyPrice),
//   yearly: activeTenants * Number(plan.yearlyPrice),
//   total: activeTenants * Number(plan.monthlyPrice) * 12,
// }

// ✅ ADICIONAR:
// Calcular receita baseado no ciclo de cada tenant
let monthlyRevenue = 0
let yearlyRevenue = 0

for (const tenant of tenants) {
  if (tenant.status !== 'ACTIVE') continue

  const planData = this.mapToPlanData(plan)
  const tenantCycle = (tenant.billingCycle as BillingCycle) || planData.defaultCycle
  const price = getPriceForCycle(planData, tenantCycle)

  // Normalizar para mensal para comparação
  const monthlyEquivalent = normalizeToMonthly(price, tenantCycle)

  monthlyRevenue += monthlyEquivalent
  yearlyRevenue += monthlyEquivalent * 12
}

const revenue = {
  monthly: monthlyRevenue,
  yearly: yearlyRevenue,
  total: yearlyRevenue,
}
```

### Atualizar método `getPlanComparison()` (linhas 505-563)

```typescript
// ❌ REMOVER (linha 554):
// plans.sort((a, b) => a.monthlyPrice / a.maxUsers - b.monthlyPrice / b.maxUsers)[0]?.name || ''

// ✅ ADICIONAR:
plans.sort((a, b) => {
  const aNormalized = normalizeToMonthly(
    getPriceForCycle(a, a.defaultCycle),
    a.defaultCycle
  )
  const bNormalized = normalizeToMonthly(
    getPriceForCycle(b, b.defaultCycle),
    b.defaultCycle
  )
  return aNormalized / a.maxUsers - bNormalized / b.maxUsers
})[0]?.name || ''
```

### Atualizar fallback plans do getPublicPlans() (linhas 740-815)

```typescript
// ✅ SUBSTITUIR fallback plans com novo formato:
return [
  {
    id: 'basic',
    name: 'basic',
    displayName: 'Básico',
    description: 'Ideal para consultórios pequenos e individuais',
    pricingOptions: {
      MONTHLY: 97,
      QUARTERLY: 270,
      YEARLY: 970,
    },
    defaultCycle: 'MONTHLY' as BillingCycle,
    availableCycles: ['MONTHLY', 'QUARTERLY', 'YEARLY'] as BillingCycle[],
    currency: 'BRL',
    features: [
      'Até 3 usuários',
      'Reclamações ilimitadas',
      'Documentos básicos',
      'Suporte por email',
      '5GB de armazenamento'
    ],
    popular: false,
    enterprise: false,
    trialDays: 14,
    limits: {
      users: 3,
      storage: '5GB'
    }
  },
  {
    id: 'pro',
    name: 'pro',
    displayName: 'Profissional',
    description: 'Perfeito para clínicas em crescimento',
    pricingOptions: {
      MONTHLY: 197,
      QUARTERLY: 550,
      SEMIANNUALLY: 1050,
      YEARLY: 1970,
    },
    defaultCycle: 'MONTHLY' as BillingCycle,
    availableCycles: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'] as BillingCycle[],
    currency: 'BRL',
    features: [
      'Até 10 usuários',
      'Reclamações ilimitadas',
      'Todos os documentos',
      'NPS e relatórios avançados',
      'Suporte prioritário',
      '50GB de armazenamento',
      'Integrações avançadas'
    ],
    popular: true,
    enterprise: false,
    trialDays: 14,
    limits: {
      users: 10,
      storage: '50GB'
    }
  },
  {
    id: 'enterprise',
    name: 'enterprise',
    displayName: 'Empresarial',
    description: 'Para redes de clínicas e grandes grupos',
    pricingOptions: {
      MONTHLY: 397,
      QUARTERLY: 1100,
      SEMIANNUALLY: 2100,
      YEARLY: 3970,
    },
    defaultCycle: 'YEARLY' as BillingCycle,
    availableCycles: ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'] as BillingCycle[],
    currency: 'BRL',
    features: [
      'Usuários ilimitados',
      'Reclamações ilimitadas',
      'Todos os recursos premium',
      'API e webhooks',
      'Suporte dedicado',
      'Armazenamento ilimitado',
      'Customizações',
      'Treinamento incluído'
    ],
    popular: false,
    enterprise: true,
    trialDays: 30,
    limits: {
      users: 999999,
      storage: 'Ilimitado'
    }
  }
]
```

---

## 5. Exemplos de API

### POST /admin/plans (CREATE)

**Request:**
```json
{
  "name": "pro",
  "displayName": "Profissional",
  "description": "Plano para clínicas em crescimento",
  "pricingOptions": {
    "MONTHLY": 197.00,
    "QUARTERLY": 550.00,
    "SEMIANNUALLY": 1050.00,
    "YEARLY": 1970.00
  },
  "defaultCycle": "MONTHLY",
  "currency": "BRL",
  "maxUsers": 10,
  "maxComplaints": 500,
  "maxDocuments": 200,
  "maxNpsSurveys": 50,
  "maxStorageGB": 50,
  "maxWhatsappSends": 1000,
  "maxActiveCourses": 10,
  "features": [
    "Reclamações ilimitadas",
    "NPS avançado",
    "Relatórios completos"
  ],
  "trialDays": 14,
  "popular": true,
  "enterprise": false,
  "active": true
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "plan": {
      "id": "cm123abc",
      "name": "pro",
      "displayName": "Profissional",
      "description": "Plano para clínicas em crescimento",
      "pricingOptions": {
        "MONTHLY": 197,
        "QUARTERLY": 550,
        "SEMIANNUALLY": 1050,
        "YEARLY": 1970
      },
      "defaultCycle": "MONTHLY",
      "currency": "BRL",
      "maxUsers": 10,
      "features": ["..."],
      "popular": true,
      "createdAt": "2025-11-02T10:00:00Z",
      "updatedAt": "2025-11-02T10:00:00Z"
    },
    "message": "Plan created successfully"
  }
}
```

### PATCH /admin/plans/:planId (UPDATE)

**Request (partial):**
```json
{
  "pricingOptions": {
    "MONTHLY": 199.00,
    "QUARTERLY": 560.00
  },
  "description": "Plano atualizado com novos preços"
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "plan": {
      "id": "cm123abc",
      "pricingOptions": {
        "MONTHLY": 199,
        "QUARTERLY": 560,
        "SEMIANNUALLY": 1050,
        "YEARLY": 1970
      },
      "description": "Plano atualizado com novos preços",
      "updatedAt": "2025-11-02T11:00:00Z"
    },
    "message": "Plan updated successfully"
  }
}
```

### GET /plans/public (LANDING PAGE)

**Response 200:**
```json
{
  "success": true,
  "data": [
    {
      "id": "cm123abc",
      "name": "pro",
      "displayName": "Profissional",
      "description": "Plano para clínicas em crescimento",
      "pricingOptions": {
        "MONTHLY": 197,
        "QUARTERLY": 550,
        "SEMIANNUALLY": 1050,
        "YEARLY": 1970
      },
      "defaultCycle": "MONTHLY",
      "availableCycles": ["MONTHLY", "QUARTERLY", "SEMIANNUALLY", "YEARLY"],
      "currency": "BRL",
      "features": ["..."],
      "popular": true,
      "enterprise": false,
      "trialDays": 14,
      "limits": {
        "users": 10,
        "storage": "50GB"
      }
    }
  ]
}
```

### Validação de Erro Zod

**Request inválido:**
```json
{
  "name": "test",
  "pricingOptions": {
    "QUARTERLY": 550
  },
  "defaultCycle": "MONTHLY"
}
```

**Response 400:**
```json
{
  "success": false,
  "error": "Dados inválidos",
  "details": {
    "_errors": [],
    "pricingOptions": {
      "_errors": ["O ciclo de cobrança padrão deve ter um preço definido em pricingOptions"]
    }
  }
}
```

---

## 6. Migration Path (Dados Existentes)

**Se existirem planos com `monthlyPrice` e `yearlyPrice` no banco:**

### Script SQL de migração

```sql
-- Converter planos existentes para novo formato
UPDATE plans
SET
  "pricingOptions" = jsonb_build_object(
    'MONTHLY', CAST("monthlyPrice" AS NUMERIC),
    'YEARLY', CAST("yearlyPrice" AS NUMERIC)
  ),
  "defaultCycle" = 'MONTHLY'
WHERE "pricingOptions" IS NULL OR "pricingOptions" = '{}';

-- Verificar migração
SELECT
  id,
  name,
  "pricingOptions",
  "defaultCycle"
FROM plans;
```

**OU via Prisma migration (recomendado):**

```typescript
// backend/prisma/migrations/XXXXXX_migrate_plan_prices/migration.sql
-- AlterTable
ALTER TABLE "plans" ALTER COLUMN "pricingOptions" SET DEFAULT '{}';
ALTER TABLE "plans" ALTER COLUMN "defaultCycle" SET DEFAULT 'MONTHLY';

-- Migrar dados existentes
UPDATE "plans"
SET
  "pricingOptions" = jsonb_build_object(
    'MONTHLY', CAST("monthlyPrice" AS NUMERIC),
    'YEARLY', CAST("yearlyPrice" AS NUMERIC)
  ),
  "defaultCycle" = 'MONTHLY'
WHERE "pricingOptions" IS NULL OR "pricingOptions"::text = '{}';
```

---

## 7. Breaking Changes e Backward Compatibility

### Endpoints afetados

| Endpoint | Mudança | Impacto |
|----------|---------|---------|
| `POST /admin/plans` | Request body alterado | ⚠️ BREAKING (admin-only) |
| `PATCH /admin/plans/:id` | Request body alterado | ⚠️ BREAKING (admin-only) |
| `GET /admin/plans` | Response alterado | ⚠️ BREAKING (admin-only) |
| `GET /admin/plans/:id` | Response alterado | ⚠️ BREAKING (admin-only) |
| `GET /plans/public` | Response alterado | ⚠️ BREAKING (público) |

### Frontend afetado

- **Landing page** (`/var/www/avertum/frontend/src/pages/LandingPage.tsx`)
- **Admin dashboard** (se existir UI de gestão de planos)

### Estratégia de migração

**Opção 1: Big Bang (Recomendado)**
- Deploy backend + frontend simultaneamente
- Executar migration SQL
- Rodar testes de integração
- Validar landing page

**Opção 2: Dual Support (Complexo)**
- Backend suporta AMBOS formatos (antigo + novo)
- Deprecar endpoints antigos
- Migrar frontend gradualmente
- ❌ NÃO RECOMENDADO (overhead de manutenção)

---

## 8. Testes Necessários

### Unit tests (plan-service.test.ts)

```typescript
describe('PlanService', () => {
  describe('createPlan', () => {
    it('should create plan with pricingOptions', async () => {
      const data = {
        name: 'test',
        pricingOptions: { MONTHLY: 100, YEARLY: 1000 },
        defaultCycle: BillingCycle.MONTHLY,
        // ...
      }
      const result = await planService.createPlan(data, 'admin-id')
      expect(result.plan.pricingOptions).toEqual(data.pricingOptions)
    })

    it('should fail if defaultCycle has no price', async () => {
      const data = {
        pricingOptions: { QUARTERLY: 300 },
        defaultCycle: BillingCycle.MONTHLY, // Sem preço!
      }
      await expect(planService.createPlan(data, 'admin-id')).rejects.toThrow()
    })
  })

  describe('getPriceForCycle', () => {
    it('should return correct price for available cycle', () => {
      const plan = { pricingOptions: { MONTHLY: 100, YEARLY: 1000 } }
      expect(getPriceForCycle(plan, BillingCycle.MONTHLY)).toBe(100)
    })

    it('should return 0 for unavailable cycle', () => {
      const plan = { pricingOptions: { MONTHLY: 100 } }
      expect(getPriceForCycle(plan, BillingCycle.QUARTERLY)).toBe(0)
    })
  })
})
```

### Integration tests (plan-routes.test.ts)

```typescript
describe('POST /admin/plans', () => {
  it('should create plan with valid pricingOptions', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/admin/plans',
      headers: { authorization: 'Bearer admin-token' },
      payload: {
        name: 'test',
        pricingOptions: { MONTHLY: 100, YEARLY: 1000 },
        defaultCycle: 'MONTHLY',
        // ...
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().data.plan.pricingOptions).toBeDefined()
  })

  it('should reject if defaultCycle has no price', async () => {
    const response = await fastify.inject({
      method: 'POST',
      url: '/admin/plans',
      payload: {
        pricingOptions: { QUARTERLY: 300 },
        defaultCycle: 'MONTHLY',
      },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().error).toContain('inválidos')
  })
})
```

### E2E tests

```bash
# Testar landing page
curl http://localhost:5173/plans/public | jq '.data[0].pricingOptions'

# Testar criação de plano
curl -X POST http://localhost:3001/admin/plans \
  -H "Content-Type: application/json" \
  -d '{"pricingOptions": {"MONTHLY": 100}, "defaultCycle": "MONTHLY", ...}'
```

---

## 9. Checklist de Implementação

### Backend

- [ ] **plan-types.ts**
  - [ ] Adicionar `enum BillingCycle`
  - [ ] Adicionar `interface PricingOptions`
  - [ ] Atualizar `PlanData` (remover monthlyPrice/yearlyPrice, adicionar pricingOptions/defaultCycle)
  - [ ] Atualizar `CreatePlanRequest`
  - [ ] Atualizar `UpdatePlanRequest`
  - [ ] Atualizar `UpgradeAnalysisResponse`
  - [ ] Adicionar funções helper (`getPriceForCycle`, `getAvailableCycles`, etc)

- [ ] **plan-routes.ts**
  - [ ] Adicionar imports Zod
  - [ ] Criar `PricingOptionsSchema`
  - [ ] Criar `CreatePlanBodySchema`
  - [ ] Criar `UpdatePlanBodySchema`
  - [ ] Substituir handler POST /admin/plans (usar Zod)
  - [ ] Substituir handler PATCH /admin/plans/:id (usar Zod)
  - [ ] Atualizar response schema de GET /plans/public

- [ ] **plan-service.ts**
  - [ ] Adicionar imports de helpers
  - [ ] Atualizar `mapToPlanData()`
  - [ ] Atualizar `createPlan()`
  - [ ] Atualizar `updatePlan()`
  - [ ] Atualizar `getPlanById()`
  - [ ] Atualizar `getPublicPlans()`
  - [ ] Atualizar `upgradeTenant()`
  - [ ] Atualizar `getUpgradeAnalysis()`
  - [ ] Atualizar `getPlanAnalytics()`
  - [ ] Atualizar `getPlanComparison()`
  - [ ] Atualizar fallback plans

### Database

- [ ] Executar migration SQL (converter monthlyPrice/yearlyPrice → pricingOptions)
- [ ] Validar dados migrados

### Frontend

- [ ] Atualizar landing page para usar `pricingOptions` e `availableCycles`
- [ ] Adicionar seletor de billing cycle (MONTHLY/QUARTERLY/SEMIANNUALLY/YEARLY)
- [ ] Atualizar UI de planos admin (se existir)

### Testes

- [ ] Unit tests de plan-service
- [ ] Integration tests de plan-routes
- [ ] E2E da landing page
- [ ] Validar erros Zod

### Deploy

- [ ] Build backend (`npm run build`)
- [ ] Executar migration
- [ ] Deploy backend
- [ ] Deploy frontend
- [ ] Smoke test em produção

---

## 10. Riscos Identificados

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Landing page quebrar | Alta | Alto | Deploy simultâneo backend+frontend |
| Dados antigos sem pricingOptions | Média | Alto | Migration SQL obrigatória antes do deploy |
| Validações Zod falharem em edge cases | Baixa | Médio | Testes de validação abrangentes |
| Frontend admin não atualizado | Baixa | Médio | Verificar todos consumers da API |

---

## HANDOFF

**Destinatários:**
- **avertum-api-builder** (implementar backend)
- **database-architect** (validar migration)
- **Frontend Developer** (atualizar landing page)
- **QA Engineer** (executar testes)

**Próximos Passos:**
1. [ ] Implementar mudanças em `plan-types.ts` (5 min)
2. [ ] Atualizar `plan-routes.ts` com Zod schemas (15 min)
3. [ ] Refatorar `plan-service.ts` para usar pricingOptions (30 min)
4. [ ] Executar migration SQL no banco (2 min)
5. [ ] Atualizar frontend landing page (20 min)
6. [ ] Rodar testes de integração (10 min)
7. [ ] Build + deploy backend (5 min)
8. [ ] Deploy frontend (3 min)
9. [ ] Smoke test em produção (5 min)

**Artefatos Gerados:**
- `/var/www/avertum/docs/backend/plan-refactor-spec.md` (este documento)

**Dependências:**
- ✅ Schema Prisma já atualizado (commit 241ec6a)
- ✅ Enum `BillingCycle` existe no Prisma
- ⚠️ Migration SQL pendente (se houver dados antigos)

**Riscos Identificados:**
- Landing page pública será afetada (breaking change)
- Necessário deploy coordenado backend + frontend
- Migration de dados obrigatória antes do deploy

---

**Status:** ✅ Pronto para implementação
**Estimativa total:** ~2 horas
**Complexidade:** Média (refatoração de API com breaking changes)
