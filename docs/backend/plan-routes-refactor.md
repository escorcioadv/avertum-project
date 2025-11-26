# Refatoração do plan-routes.ts

## Mudanças necessárias

### 1. Schemas de validação - SUBSTITUIR

**REMOVER schemas antigos:**
```typescript
const createPlanSchema = {
  body: {
    // ... campos com monthlyPrice, yearlyPrice
  }
}
```

**ADICIONAR novos schemas usando Zod:**

```typescript
import { z } from 'zod'

// ================================
// ZOD VALIDATION SCHEMAS
// ================================

const PricingOptionsSchema = z.object({
  MONTHLY: z.number().positive().optional(),
  QUARTERLY: z.number().positive().optional(),
  SEMIANNUALLY: z.number().positive().optional(),
  YEARLY: z.number().positive().optional(),
}).refine(data => {
  return Object.values(data).some(price => price && price > 0)
}, {
  message: 'Ao menos um ciclo de cobrança deve ter preço definido'
})

const BillingCycleSchema = z.enum(['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY'])

const CreatePlanBodySchema = z.object({
  name: z.string().min(2).max(50).regex(/^[a-z_]+$/),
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
  trialDays: z.number().int().min(0).max(365).optional(),
  popular: z.boolean().optional(),
  enterprise: z.boolean().optional(),
  active: z.boolean().optional(),
}).refine(data => {
  // O ciclo padrão deve ter preço definido
  const pricing = data.pricingOptions as any
  return pricing[data.defaultCycle] && pricing[data.defaultCycle] > 0
}, {
  message: 'O ciclo de cobrança padrão deve ter um preço definido'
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
  // Se defaultCycle é fornecido e pricingOptions também, validar
  if (data.defaultCycle && data.pricingOptions) {
    const pricing = data.pricingOptions as any
    return pricing[data.defaultCycle] && pricing[data.defaultCycle] > 0
  }
  return true
}, {
  message: 'Se alterar o ciclo padrão, ele deve ter preço definido em pricingOptions'
})
```

### 2. Adicionar validação com Zod nas rotas

**ANTES (JSON Schema):**
```typescript
fastify.post<CreatePlanRequestInterface>(
  '/admin/plans',
  {
    schema: createPlanSchema, // Fastify JSON Schema
  },
  async (request, reply) => {
    // handler
  }
)
```

**DEPOIS (Zod validation):**
```typescript
fastify.post(
  '/admin/plans',
  async (request, reply) => {
    try {
      // Validar com Zod
      const validatedData = CreatePlanBodySchema.parse(request.body)

      const adminUserId = 'system'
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
```

### 3. Atualizar rota de UPDATE

```typescript
fastify.patch(
  '/admin/plans/:planId',
  async (request: UpdatePlanRequestInterface, reply: FastifyReply) => {
    try {
      // Validar com Zod
      const validatedData = UpdatePlanBodySchema.parse(request.body)

      const adminUserId = 'system'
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

### 4. REMOVER schemas JSON antigos

Remover completamente:
- `createPlanSchema` (com monthlyPrice/yearlyPrice)
- `updatePlanSchema` (com monthlyPrice/yearlyPrice)

E manter apenas os schemas Zod novos.

## Exemplo de request/response

### POST /admin/plans

**Request body:**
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
      "id": "cm123...",
      "name": "pro",
      "displayName": "Profissional",
      "pricingOptions": {
        "MONTHLY": 197.00,
        "QUARTERLY": 550.00,
        "SEMIANNUALLY": 1050.00,
        "YEARLY": 1970.00
      },
      "defaultCycle": "MONTHLY",
      "currency": "BRL",
      "availableCycles": ["MONTHLY", "QUARTERLY", "SEMIANNUALLY", "YEARLY"],
      // ... resto dos campos
    },
    "message": "Plan created successfully"
  }
}
```

### PATCH /admin/plans/:planId

**Request body (partial update):**
```json
{
  "pricingOptions": {
    "MONTHLY": 199.00,
    "QUARTERLY": 560.00
  }
}
```

**Response 200:**
```json
{
  "success": true,
  "data": {
    "plan": {
      "id": "cm123...",
      "pricingOptions": {
        "MONTHLY": 199.00,
        "QUARTERLY": 560.00,
        "SEMIANNUALLY": 1050.00,
        "YEARLY": 1970.00
      },
      // ... resto dos campos
    },
    "message": "Plan updated successfully"
  }
}
```

### Validação de erros Zod

**Request inválido (sem ciclo padrão com preço):**
```json
{
  "pricingOptions": {
    "QUARTERLY": 550.00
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
      "_errors": ["O ciclo de cobrança padrão deve ter um preço definido"]
    }
  }
}
```
