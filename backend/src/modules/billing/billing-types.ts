// Tipos TypeScript para o módulo de billing

import { PaymentStatus, PaymentMethod, BillingCycle, Plan } from '@/generated/prisma'

export interface CurrentPlanResponse {
  plan: {
    id: string
    name: string
    displayName: string
    description: string | null
    price: number
    billingCycle: BillingCycle
    currency: string
    maxUsers: number
    maxComplaints: number
    maxDocuments: number
    maxNpsSurveys: number
    maxStorageGB: number
    maxWhatsappSends: number
    maxActiveCourses: number
    features: any
    trialDays: number
    popular: boolean
    enterprise: boolean
    active: boolean
  } | null // Allow null when tenant has no plan
  subscription: {
    status: string
    nextBillingDate: Date | null
    asaasSubscriptionId: string | null
  }
  usage: {
    users: { current: number; max: number }
    complaints: { current: number; max: number }
    documents: { current: number; max: number }
    nps: { current: number; max: number }
    storage: { current: number; max: number }
  }
  pendingPayments: Array<{
    id: string
    amount: number
    dueDate: Date | null
    status: PaymentStatus
  }>
}

export interface PaymentHistoryResponse {
  payments: Array<{
    id: string
    asaasId: string | null
    amount: number
    status: PaymentStatus
    paymentMethod: PaymentMethod | null
    description: string | null
    dueDate: Date | null
    paymentDate: Date | null
    createdAt: Date
  }>
  pagination: {
    page: number
    totalPages: number
    total: number
    limit: number
  }
}

export interface PendingInvoicesResponse {
  invoices: Array<{
    id: string
    amount: number
    dueDate: Date | null
    daysOverdue: number
    status: PaymentStatus
    description: string | null
    pixQrCode: string | null
    pixCopyPaste: string | null
    bankSlipUrl: string | null
    invoiceUrl: string | null
  }>
  totalOverdue: number
  countOverdue: number
}

export interface ProRataDetails {
  currentPrice: number
  newPrice: number
  priceDiff: number
  totalDays: number
  daysRemaining: number
  proRataAmount: number
}

export interface UpgradePlanResponse {
  success: boolean
  payment: {
    id: string
    amount: number
    pixQrCode: string | null
    pixCopyPaste: string | null
    bankSlipUrl: string | null
    invoiceUrl: string | null
  }
  proRataDetails: ProRataDetails
}

export interface PayInvoiceResponse {
  success: boolean
  payment: {
    id: string
    pixQrCode: string | null
    pixCopyPaste: string | null
    bankSlipUrl: string | null
    invoiceUrl: string | null
  }
}

export interface BillingAuditAction {
  VIEW_CURRENT_PLAN: 'VIEW_CURRENT_PLAN'
  VIEW_PAYMENT_HISTORY: 'VIEW_PAYMENT_HISTORY'
  VIEW_PENDING_INVOICES: 'VIEW_PENDING_INVOICES'
  UPGRADE_PLAN: 'UPGRADE_PLAN'
  PAY_INVOICE: 'PAY_INVOICE'
}

export const BillingAuditActions: BillingAuditAction = {
  VIEW_CURRENT_PLAN: 'VIEW_CURRENT_PLAN',
  VIEW_PAYMENT_HISTORY: 'VIEW_PAYMENT_HISTORY',
  VIEW_PENDING_INVOICES: 'VIEW_PENDING_INVOICES',
  UPGRADE_PLAN: 'UPGRADE_PLAN',
  PAY_INVOICE: 'PAY_INVOICE',
}
