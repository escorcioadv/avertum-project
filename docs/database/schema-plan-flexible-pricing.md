# Schema Documentation - Plan Model (Flexible Pricing)

## Visão Geral

O modelo `Plan` foi refatorado para suportar preços flexíveis por periodicidade, permitindo que cada plano defina preços para diferentes ciclos de cobrança (mensal, trimestral, semestral, anual).

---

## Tabela: `plans`

### Campos

#### Identificação
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | String (CUID) | PK | Identificador único do plano |
| `name` | String | UNIQUE, NOT NULL | Identificador interno único (ex: "basic", "premium") |
| `displayName` | String | NOT NULL | Nome para exibição na UI (ex: "Plano Básico") |
| `description` | String | NULLABLE | Descrição detalhada do plano |

#### Precificação (NOVO)
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `pricingOptions` | JSON | NOT NULL | Preços por ciclo de cobrança (ver estrutura abaixo) |
| `defaultCycle` | BillingCycle (Enum) | DEFAULT: MONTHLY | Ciclo padrão sugerido na UI |
| `availableCycles` | BillingCycle[] | NOT NULL | Array de ciclos disponíveis para o plano |
| `currency` | String | DEFAULT: "BRL" | Código da moeda (ISO 4217) |

**Estrutura do JSON `pricingOptions`:**
```json
{
  "MONTHLY": 99.90,
  "QUARTERLY": 279.90,
  "SEMIANNUALLY": 529.90,
  "YEARLY": 999.90
}
```

**Regras de validação:**
- Apenas chaves presentes em `availableCycles` são válidas
- Valores devem ser números positivos com até 2 casas decimais
- Se `availableCycles = ["MONTHLY", "YEARLY"]`, então `pricingOptions` deve conter apenas essas chaves

#### Limites de Recursos
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `maxUsers` | Int | NOT NULL | Número máximo de usuários no tenant |
| `maxComplaints` | Int | NOT NULL | Número máximo de reclamações/mês |
| `maxDocuments` | Int | NOT NULL | Número máximo de documentos |
| `maxNpsSurveys` | Int | NOT NULL | Número máximo de pesquisas NPS |
| `maxStorageGB` | Int | NOT NULL | Limite de armazenamento (GB) |
| `maxWhatsappSends` | Int | NOT NULL | Limite de envios WhatsApp/mês |
| `maxActiveCourses` | Int | NOT NULL | Número máximo de cursos ativos |

#### Features Incluídas
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `features` | JSON | NOT NULL | Object com features habilitadas (ver estrutura abaixo) |

**Estrutura do JSON `features`:**
```json
{
  "aiClassification": true,
  "slaManagement": true,
  "customBranding": false,
  "apiAccess": false,
  "prioritySupport": false,
  "customReports": true,
  "whatsappIntegration": true,
  "multipleAdmins": true,
  "advancedAnalytics": false,
  "dataExport": true
}
```

#### Configurações de Vendas
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `trialDays` | Int | DEFAULT: 30 | Dias de trial gratuito |
| `popular` | Boolean | DEFAULT: false | Exibir badge "Mais Popular" na UI |
| `enterprise` | Boolean | DEFAULT: false | Se true, exibe "Entre em contato" (sem checkout) |
| `active` | Boolean | DEFAULT: true | Plano disponível para contratação |

#### Auditoria
| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `createdAt` | DateTime | DEFAULT: now() | Data de criação |
| `updatedAt` | DateTime | AUTO UPDATE | Data da última atualização |

---

## Enums

### BillingCycle
```prisma
enum BillingCycle {
  MONTHLY
  QUARTERLY
  SEMIANNUALLY
  YEARLY
}
```

**Valores e significado:**
- `MONTHLY` - Cobrança mensal
- `QUARTERLY` - Cobrança trimestral (a cada 3 meses)
- `SEMIANNUALLY` - Cobrança semestral (a cada 6 meses)
- `YEARLY` - Cobrança anual

---

## Índices

Nenhum índice adicional necessário além da primary key (`id`) e unique constraint (`name`).

**Justificativa:**
- Tabela pequena (~10 planos máximo)
- Consultas por `name` já otimizadas via UNIQUE constraint
- Listagem de planos sempre retorna todos os registros ativos

---

## Relacionamentos

### Plan → Tenant (Soft Reference)
- **Tipo:** 1:N (um plano pode ser usado por muitos tenants)
- **Implementação:** Campo `plan` no modelo `Tenant` referencia `Plan.name` (string)
- **Cascade:** Não aplicável (referência soft, sem FK)
- **Nota:** Usamos soft reference para permitir evolução de planos sem afetar tenants existentes

---

## Exemplos de Dados

### Plano Básico
```json
{
  "id": "clxyz123abc",
  "name": "basic",
  "displayName": "Básico",
  "description": "Ideal para clínicas pequenas",
  "pricingOptions": {
    "MONTHLY": 99.90,
    "YEARLY": 999.90
  },
  "defaultCycle": "MONTHLY",
  "availableCycles": ["MONTHLY", "YEARLY"],
  "currency": "BRL",
  "maxUsers": 5,
  "maxComplaints": 100,
  "maxDocuments": 500,
  "maxNpsSurveys": 10,
  "maxStorageGB": 10,
  "maxWhatsappSends": 500,
  "maxActiveCourses": 5,
  "features": {
    "aiClassification": true,
    "slaManagement": false,
    "customBranding": false,
    "apiAccess": false,
    "prioritySupport": false,
    "customReports": false,
    "whatsappIntegration": true,
    "multipleAdmins": false,
    "advancedAnalytics": false,
    "dataExport": true
  },
  "trialDays": 30,
  "popular": false,
  "enterprise": false,
  "active": true
}
```

### Plano Premium (Mais Popular)
```json
{
  "id": "clxyz456def",
  "name": "premium",
  "displayName": "Premium",
  "description": "Recursos avançados para crescimento",
  "pricingOptions": {
    "MONTHLY": 299.90,
    "QUARTERLY": 849.90,
    "YEARLY": 3199.90
  },
  "defaultCycle": "YEARLY",
  "availableCycles": ["MONTHLY", "QUARTERLY", "YEARLY"],
  "currency": "BRL",
  "maxUsers": 20,
  "maxComplaints": 500,
  "maxDocuments": 5000,
  "maxNpsSurveys": 50,
  "maxStorageGB": 100,
  "maxWhatsappSends": 5000,
  "maxActiveCourses": 20,
  "features": {
    "aiClassification": true,
    "slaManagement": true,
    "customBranding": true,
    "apiAccess": false,
    "prioritySupport": true,
    "customReports": true,
    "whatsappIntegration": true,
    "multipleAdmins": true,
    "advancedAnalytics": true,
    "dataExport": true
  },
  "trialDays": 30,
  "popular": true,
  "enterprise": false,
  "active": true
}
```

### Plano Enterprise (Contato Comercial)
```json
{
  "id": "clxyz789ghi",
  "name": "enterprise",
  "displayName": "Enterprise",
  "description": "Solução completa com suporte dedicado",
  "pricingOptions": {
    "MONTHLY": 999.90
  },
  "defaultCycle": "MONTHLY",
  "availableCycles": ["MONTHLY"],
  "currency": "BRL",
  "maxUsers": -1,
  "maxComplaints": -1,
  "maxDocuments": -1,
  "maxNpsSurveys": -1,
  "maxStorageGB": -1,
  "maxWhatsappSends": -1,
  "maxActiveCourses": -1,
  "features": {
    "aiClassification": true,
    "slaManagement": true,
    "customBranding": true,
    "apiAccess": true,
    "prioritySupport": true,
    "customReports": true,
    "whatsappIntegration": true,
    "multipleAdmins": true,
    "advancedAnalytics": true,
    "dataExport": true
  },
  "trialDays": 0,
  "popular": false,
  "enterprise": true,
  "active": true
}
```

**Nota:** Valores `-1` nos limites indicam "ilimitado" no plano Enterprise.

---

## Queries Comuns

### Listar planos ativos
```typescript
const plans = await prisma.plan.findMany({
  where: { active: true },
  orderBy: [
    { popular: 'desc' },
    { name: 'asc' }
  ]
})
```

### Obter plano por name
```typescript
const plan = await prisma.plan.findUnique({
  where: { name: 'premium' }
})
```

### Obter preço específico
```typescript
const plan = await prisma.plan.findUnique({
  where: { name: 'premium' }
})

const pricingOptions = plan.pricingOptions as Record<BillingCycle, number>
const monthlyPrice = pricingOptions['MONTHLY']
const yearlyPrice = pricingOptions['YEARLY']
```

### Validar ciclo disponível
```typescript
const plan = await prisma.plan.findUnique({
  where: { name: 'basic' }
})

const isQuarterlyAvailable = plan.availableCycles.includes('QUARTERLY')
```

---

## Compatibilidade com Código Existente

### Migração de `monthlyPrice` e `yearlyPrice`

Se o código existente usava:
```typescript
const price = plan.monthlyPrice
```

Deve ser atualizado para:
```typescript
const pricingOptions = plan.pricingOptions as Record<BillingCycle, number>
const price = pricingOptions['MONTHLY']
```

### Helper Function (recomendado)
```typescript
function getPlanPrice(plan: Plan, cycle: BillingCycle): number {
  const pricing = plan.pricingOptions as Record<BillingCycle, number>

  if (!plan.availableCycles.includes(cycle)) {
    throw new Error(`Ciclo ${cycle} não disponível para o plano ${plan.name}`)
  }

  return pricing[cycle]
}

// Uso:
const monthlyPrice = getPlanPrice(plan, 'MONTHLY')
```

---

## Validação (Zod Schema)

### Backend Validation
```typescript
import { z } from 'zod'
import { BillingCycle } from '@prisma/client'

const PricingOptionsSchema = z.record(
  z.nativeEnum(BillingCycle),
  z.number().positive().multipleOf(0.01)
)

const PlanFeaturesSchema = z.object({
  aiClassification: z.boolean(),
  slaManagement: z.boolean(),
  customBranding: z.boolean(),
  apiAccess: z.boolean(),
  prioritySupport: z.boolean(),
  customReports: z.boolean(),
  whatsappIntegration: z.boolean(),
  multipleAdmins: z.boolean(),
  advancedAnalytics: z.boolean(),
  dataExport: z.boolean(),
})

const CreatePlanSchema = z.object({
  name: z.string().min(2).max(50),
  displayName: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  pricingOptions: PricingOptionsSchema,
  defaultCycle: z.nativeEnum(BillingCycle),
  availableCycles: z.array(z.nativeEnum(BillingCycle)).min(1),
  currency: z.string().length(3).default('BRL'),
  maxUsers: z.number().int().positive(),
  maxComplaints: z.number().int().positive(),
  maxDocuments: z.number().int().positive(),
  maxNpsSurveys: z.number().int().positive(),
  maxStorageGB: z.number().int().positive(),
  maxWhatsappSends: z.number().int().positive(),
  maxActiveCourses: z.number().int().positive(),
  features: PlanFeaturesSchema,
  trialDays: z.number().int().min(0).max(90).default(30),
  popular: z.boolean().default(false),
  enterprise: z.boolean().default(false),
  active: z.boolean().default(true),
}).refine(
  (data) => {
    // Validar que pricingOptions contém apenas ciclos em availableCycles
    const pricingKeys = Object.keys(data.pricingOptions)
    return pricingKeys.every((key) => data.availableCycles.includes(key as BillingCycle))
  },
  {
    message: 'pricingOptions deve conter apenas ciclos presentes em availableCycles'
  }
).refine(
  (data) => {
    // Validar que defaultCycle está em availableCycles
    return data.availableCycles.includes(data.defaultCycle)
  },
  {
    message: 'defaultCycle deve estar presente em availableCycles'
  }
)
```

---

## Performance

### Estimativa de Tamanho
- Registro médio: ~1 KB
- Total de planos: ~10 registros
- Tamanho total da tabela: ~10 KB

### Otimizações
- JSON fields otimizados com `@db.JsonB` (PostgreSQL)
- UNIQUE constraint em `name` permite lookups rápidos
- Tabela pequena, cache em memória recomendado (Redis)

---

## LGPD / Data Governance

**Classificação de Dados:** Públicos (não contém PII)

**Retenção:** Indefinida (dados de produto)

**Backup:** Incluído em backup completo do banco

**Anonimização:** Não aplicável

---

## Changelog

### Versão 2.0 (2025-11-02)
- Removido: `monthlyPrice`, `yearlyPrice`
- Adicionado: `pricingOptions` (JSON com preços flexíveis)
- Adicionado: `defaultCycle` (ciclo padrão)
- Adicionado: `availableCycles` (array de ciclos disponíveis)
- Breaking Change: Código que usa `plan.monthlyPrice` precisa ser refatorado

---

**Documentação gerada em:** 2025-11-02
**Versão do Schema:** 2.0
**Última revisão:** 2025-11-02
