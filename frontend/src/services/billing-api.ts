import { apiClient } from './api'
import type {
  BillingPlan,
  Subscription,
  Usage,
  Payment,
  Invoice,
  PaymentFilters,
  PaymentMethod,
  ProRataDetails
} from '@/types/billing'

// GET /api/plans/public
export const getAvailablePlans = async () => {
  const response = await apiClient.get<{
    success: boolean
    data: BillingPlan[]
  }>('/plans/public')
  return response.data.data
}

// GET /api/billing/current-plan
export const getCurrentPlan = async () => {
  const response = await apiClient.get<{
    plan: BillingPlan
    subscription: Subscription
    usage: Usage
  }>('/billing/current-plan')
  return response.data
}

// GET /api/billing/payments
export const getPaymentHistory = async (filters?: PaymentFilters) => {
  const params = new URLSearchParams()
  if (filters?.page) params.append('page', filters.page.toString())
  if (filters?.limit) params.append('limit', filters.limit.toString())
  if (filters?.status) params.append('status', filters.status)

  const response = await apiClient.get<{
    payments: Payment[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }>(`/billing/payments?${params.toString()}`)
  return response.data
}

// GET /api/billing/pending-invoices
export const getPendingInvoices = async () => {
  const response = await apiClient.get<{
    invoices: Invoice[]
    totalOverdue: number
    countOverdue: number
  }>('/billing/pending-invoices')
  return response.data
}

// POST /api/billing/upgrade
export const upgradePlan = async (data: {
  newPlanId: string
  paymentMethod: PaymentMethod
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}) => {
  const response = await apiClient.post<{
    subscription: Subscription
    payment: any
    proRataDetails: ProRataDetails
  }>('/billing/upgrade', data)
  return response.data
}

// POST /api/billing/pay-invoice/:invoiceId
export const payInvoice = async (
  invoiceId: string,
  data: {
    paymentMethod: PaymentMethod
    creditCard?: {
      holderName: string
      number: string
      expiryMonth: string
      expiryYear: string
      ccv: string
    }
  }
) => {
  const response = await apiClient.post(`/billing/pay-invoice/${invoiceId}`, data)
  return response.data
}

export const billingApi = {
  getAvailablePlans,
  getCurrentPlan,
  getPaymentHistory,
  getPendingInvoices,
  upgradePlan,
  payInvoice
}
