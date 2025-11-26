export interface BillingPlan {
  id: string
  name: string
  displayName: string
  description?: string
  price: number
  billingCycle: 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY'
  features: {
    users: number
    complaints: number
    documents: number
    nps: number
    storage: number // MB
  } | string[]
  isMaxTier?: boolean
  popular?: boolean
  enterprise?: boolean
  trialDays?: number
}

export interface Subscription {
  id: string
  status: 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'CANCELLED'
  startDate: string
  nextBillingDate: string
  trialEndsAt: string | null
}

export interface UsageLimit {
  current: number
  max: number
}

export interface Usage {
  users: UsageLimit
  complaints: UsageLimit
  documents: UsageLimit
  nps: UsageLimit
  storage: UsageLimit // MB
}

export interface Payment {
  id: string
  dueDate: string
  amount: number
  status: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED'
  paymentMethod: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
  description: string
  invoiceUrl: string | null
}

export interface Invoice {
  id: string
  amount: number
  dueDate: string
  daysOverdue: number
  description: string
  status: 'PENDING' | 'OVERDUE'
}

export interface ProRataDetails {
  daysRemaining: number
  priceDiff: number
  proRataAmount: number
}

export type PaymentMethod = 'PIX' | 'BOLETO' | 'CREDIT_CARD'

export interface PaymentFilters {
  page?: number
  limit?: number
  status?: 'PENDING' | 'CONFIRMED' | 'OVERDUE' | 'CANCELLED'
}

export interface PendingPayment {
  id: string
  amount: number
  dueDate: string
  status: 'PENDING' | 'OVERDUE'
  description: string
}

export interface CurrentPlanResponse {
  plan: BillingPlan | null
  subscription: Subscription
  usage: Usage
  pendingPayments: PendingPayment[]
}
