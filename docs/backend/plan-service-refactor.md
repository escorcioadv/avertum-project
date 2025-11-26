# Refatoração do plan-service.ts

## Mudanças necessárias

### 1. Método `mapToPlanData()` - ATUALIZAR

**Antes:**
```typescript
private mapToPlanData(plan: Plan): PlanData {
  return {
    monthlyPrice: Number(plan.monthlyPrice),
    yearlyPrice: Number(plan.yearlyPrice),
    // ...
  }
}
```

**Depois:**
```typescript
private mapToPlanData(plan: Plan): PlanData {
  return {
    id: plan.id,
    name: plan.name,
    displayName: plan.displayName,
    description: plan.description,

    // NOVO: Parse pricingOptions JSON
    pricingOptions: plan.pricingOptions as PricingOptions,
    defaultCycle: plan.defaultCycle as BillingCycle,

    currency: plan.currency,
    maxUsers: plan.maxUsers,
    maxComplaints: plan.maxComplaints,
    maxDocuments: plan.maxDocuments,
    maxNpsSurveys: plan.maxNpsSurveys,
    maxStorageGB: plan.maxStorageGB,
    maxWhatsappSends: plan.maxWhatsappSends,
    maxActiveCourses: plan.maxActiveCourses,
    features: plan.features as string[],
    trialDays: plan.trialDays,
    popular: plan.popular,
    enterprise: plan.enterprise,
    active: plan.active,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  }
}
```

### 2. Método `createPlan()` - ATUALIZAR

**Antes:**
```typescript
const plan = await this.prisma.plan.create({
  data: {
    monthlyPrice: data.monthlyPrice,
    yearlyPrice: data.yearlyPrice,
    // ...
  },
})
```

**Depois:**
```typescript
const plan = await this.prisma.plan.create({
  data: {
    name: data.name,
    displayName: data.displayName,
    description: data.description,

    // NOVO: Armazenar como JSON
    pricingOptions: data.pricingOptions,
    defaultCycle: data.defaultCycle,

    currency: data.currency || 'BRL',
    maxUsers: data.maxUsers,
    // ... resto dos campos
  },
})
```

### 3. Método `updatePlan()` - ATUALIZAR

**Antes:**
```typescript
const updatedPlan = await this.prisma.plan.update({
  where: { id: planId },
  data: {
    monthlyPrice: data.monthlyPrice,
    yearlyPrice: data.yearlyPrice,
    // ...
  },
})
```

**Depois:**
```typescript
const updatedPlan = await this.prisma.plan.update({
  where: { id: planId },
  data: {
    displayName: data.displayName,
    description: data.description,

    // NOVO: Atualizar pricingOptions e defaultCycle se fornecidos
    ...(data.pricingOptions && { pricingOptions: data.pricingOptions }),
    ...(data.defaultCycle && { defaultCycle: data.defaultCycle }),

    currency: data.currency,
    maxUsers: data.maxUsers,
    // ... resto dos campos
  },
})
```

### 4. Método `getPublicPlans()` - ATUALIZAR

**Antes:**
```typescript
return plans.map(plan => ({
  monthlyPrice: plan.monthlyPrice,
  yearlyPrice: plan.yearlyPrice,
  // ...
}))
```

**Depois:**
```typescript
return plans.map(plan => ({
  id: plan.id,
  name: plan.name,
  displayName: plan.displayName,
  description: plan.description,

  // NOVO: Retornar todas opções de preço
  pricingOptions: plan.pricingOptions as PricingOptions,
  defaultCycle: plan.defaultCycle,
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

### 5. Método `upgradeTenant()` - ATUALIZAR (se usar preços)

**Antes:**
```typescript
// Verificar se é upgrade (baseado em monthlyPrice)
if (newPlan.monthlyPrice <= currentPlan.monthlyPrice) {
  throw new Error('Target plan is not an upgrade')
}
```

**Depois:**
```typescript
// Verificar se é upgrade (baseado no preço do ciclo padrão)
const currentPrice = getPriceForCycle(currentPlan, currentPlan.defaultCycle)
const newPrice = getPriceForCycle(newPlan, newPlan.defaultCycle)

if (newPrice <= currentPrice) {
  throw this.createPlanError(
    PlanErrorCode.DOWNGRADE_NOT_ALLOWED,
    'Target plan is not an upgrade',
    400
  )
}
```

### 6. Método `getUpgradeAnalysis()` - ATUALIZAR

**Antes:**
```typescript
const priceDifference = {
  monthly: targetPlan.monthlyPrice - currentPlan.monthlyPrice,
  yearly: targetPlan.yearlyPrice - currentPlan.yearlyPrice,
}
```

**Depois:**
```typescript
// Calcular diferença para cada ciclo disponível
const priceDifference: Record<BillingCycle, number> = {} as any

const allCycles: BillingCycle[] = ['MONTHLY', 'QUARTERLY', 'SEMIANNUALLY', 'YEARLY']

for (const cycle of allCycles) {
  const currentPrice = getPriceForCycle(currentPlan, cycle)
  const targetPrice = getPriceForCycle(targetPlan, cycle)

  if (currentPrice > 0 || targetPrice > 0) {
    priceDifference[cycle] = targetPrice - currentPrice
  }
}

return {
  currentPlan,
  targetPlan,
  priceDifference,
  featureComparison,
  limitComparison,
  recommended: getPriceForCycle(targetPlan, targetPlan.defaultCycle) > getPriceForCycle(currentPlan, currentPlan.defaultCycle),
  warnings,
}
```

### 7. Método `getPlanAnalytics()` - ATUALIZAR

**Antes:**
```typescript
const revenue = {
  monthly: activeTenants * Number(plan.monthlyPrice),
  yearly: activeTenants * Number(plan.yearlyPrice),
  total: activeTenants * Number(plan.monthlyPrice) * 12,
}
```

**Depois:**
```typescript
// Calcular receita baseado no ciclo de cada tenant
let monthlyRevenue = 0
let yearlyRevenue = 0

for (const tenant of tenants) {
  if (tenant.status !== 'ACTIVE') continue

  const planData = this.mapToPlanData(plan)
  const tenantCycle = (tenant.billingCycle as BillingCycle) || planData.defaultCycle
  const price = getPriceForCycle(planData, tenantCycle)

  // Normalizar para mensal para comparação
  const monthlyEquivalent = tenantCycle === 'MONTHLY' ? price :
                           tenantCycle === 'QUARTERLY' ? price / 3 :
                           tenantCycle === 'SEMIANNUALLY' ? price / 6 :
                           price / 12 // YEARLY

  monthlyRevenue += monthlyEquivalent
  yearlyRevenue += monthlyEquivalent * 12
}

const revenue = {
  monthly: monthlyRevenue,
  yearly: yearlyRevenue,
  total: yearlyRevenue,
}
```

## Helpers adicionais

Adicionar ao final do arquivo:

```typescript
// ================================
// HELPER FUNCTIONS PRIVADAS
// ================================

private getPriceForCycle(plan: PlanData, cycle: BillingCycle): number {
  return getPriceForCycle(plan, cycle)
}

private getAvailableCycles(plan: PlanData): BillingCycle[] {
  return getAvailableCycles(plan)
}

private isCycleAvailable(plan: PlanData, cycle: BillingCycle): boolean {
  return isCycleAvailable(plan, cycle)
}
```
