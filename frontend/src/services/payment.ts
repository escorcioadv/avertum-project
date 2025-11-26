import { apiClient } from './api'

export interface CheckoutData {
  planId: string
  billingCycle?: 'monthly' | 'quarterly' | 'semiannually' | 'yearly' // DEPRECATED - agora vem do plano
  paymentMethod: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
  customerData: {
    name: string
    email: string
    password: string
    personType: 'PF' | 'PJ'
    document: string
    phone: string
    companyName?: string
    operationalEmail: string
    timezone: string
    locale: string
    address?: {
      zipCode?: string
      street?: string
      number?: string
      complement?: string
      neighborhood?: string
      city?: string
      state?: string
    }
  }
  consents: {
    termsOfUse: boolean
    privacyPolicy: boolean
  }
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}

export interface CheckoutPaymentDetails {
  id: string
  status: string
  value: number
  dueDate: string
  billingType: CheckoutData['paymentMethod']
  invoiceUrl?: string
  bankSlipUrl?: string
  pixQrCode?: string
  pixCopyPaste?: string
}

export interface CheckoutResponse {
  success: boolean
  isFree?: boolean
  message: string
  requiresPaymentConfirmation?: boolean
  paymentMethod?: 'PIX' | 'BOLETO' | 'CREDIT_CARD'
  subscription?: {
    id: string
    status: string
    nextDueDate: string
    value: number
  }
  payment?: CheckoutPaymentDetails
  setupPasswordToken?: string
  redirectUrl?: string
  tenant?: {
    id: string
    name: string
  }
  user?: {
    id: string
    email: string
  }
}

export interface CreateSubscriptionData {
  planId: string
  billingCycle: 'monthly' | 'quarterly' | 'semiannually' | 'yearly'
  paymentMethod: 'BOLETO' | 'CREDIT_CARD' | 'PIX'
  creditCard?: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
}

export interface SubscriptionStatus {
  hasSubscription: boolean
  status: string | null
  plan: string | null
  lastPayment?: {
    date: string
    value: number
    status: string
  }
}

class PaymentAPI {
  async checkout(data: CheckoutData): Promise<CheckoutResponse> {
    const response = await apiClient.post('/checkout', data)
    return response.data as CheckoutResponse
  }

  async createSubscription(data: CreateSubscriptionData): Promise<CheckoutResponse> {
    const response = await apiClient.post('/subscription', data)
    return response.data as CheckoutResponse
  }

  async cancelSubscription(): Promise<{ success: boolean; message: string }> {
    const response = await apiClient.post('/subscription/cancel')
    return response.data as { success: boolean; message: string }
  }

  async getSubscriptionStatus(): Promise<SubscriptionStatus> {
    const response = await apiClient.get('/subscription/status')
    return response.data as SubscriptionStatus
  }

  async checkPaymentStatus(paymentId: string): Promise<{ status: string }> {
    const response = await apiClient.get(`/payments/${paymentId}/status`)
    return response.data as { status: string }
  }

  /**
   * Check payment status using PUBLIC endpoint (no auth required)
   * Used during checkout before user is logged in
   */
  async checkPaymentStatusPublic(paymentId: string): Promise<{ id: string; status: string; value: number }> {
    const response = await fetch(`/api/payments/${paymentId}/status/public`)
    if (!response.ok) {
      throw new Error(`Failed to check payment status: ${response.status}`)
    }
    return response.json()
  }
}

export const paymentApi = new PaymentAPI()
