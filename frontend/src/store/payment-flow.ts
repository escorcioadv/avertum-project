import { create } from 'zustand'
import type { BillingPlan, Invoice, ProRataDetails } from '@/types/billing'

interface PaymentFlowState {
  // Upgrade flow
  isUpgradeModalOpen: boolean
  selectedPlanForUpgrade: BillingPlan | null
  isConfirmUpgradeOpen: boolean
  isCheckoutOpen: boolean
  proRataDetails: ProRataDetails | null

  // Invoice payment flow
  isPayInvoiceModalOpen: boolean
  selectedInvoice: Invoice | null

  // Actions
  openUpgradeModal: () => void
  closeUpgradeModal: () => void
  selectPlanForUpgrade: (plan: BillingPlan) => void
  openConfirmUpgrade: () => void
  closeConfirmUpgrade: () => void
  confirmUpgrade: (proRata: ProRataDetails) => void
  openCheckout: () => void
  closeCheckout: () => void
  cancelUpgrade: () => void
  openPayInvoiceModal: (invoice: Invoice) => void
  closePayInvoiceModal: () => void
  resetPaymentFlow: () => void
}

export const usePaymentFlowStore = create<PaymentFlowState>((set) => ({
  isUpgradeModalOpen: false,
  selectedPlanForUpgrade: null,
  isConfirmUpgradeOpen: false,
  isCheckoutOpen: false,
  proRataDetails: null,
  isPayInvoiceModalOpen: false,
  selectedInvoice: null,

  openUpgradeModal: () => set({ isUpgradeModalOpen: true }),
  closeUpgradeModal: () => set({
    isUpgradeModalOpen: false,
    selectedPlanForUpgrade: null
  }),
  selectPlanForUpgrade: (plan) => set({
    selectedPlanForUpgrade: plan,
    isUpgradeModalOpen: false,
    isConfirmUpgradeOpen: true
  }),
  openConfirmUpgrade: () => set({ isConfirmUpgradeOpen: true }),
  closeConfirmUpgrade: () => set({
    isConfirmUpgradeOpen: false
  }),
  confirmUpgrade: (proRata) => set({
    proRataDetails: proRata,
    isConfirmUpgradeOpen: false,
    isCheckoutOpen: true
  }),
  openCheckout: () => set({ isCheckoutOpen: true }),
  closeCheckout: () => set({
    isCheckoutOpen: false,
    selectedPlanForUpgrade: null,
    proRataDetails: null
  }),
  cancelUpgrade: () => set({
    isUpgradeModalOpen: false,
    selectedPlanForUpgrade: null,
    isConfirmUpgradeOpen: false,
    isCheckoutOpen: false,
    proRataDetails: null
  }),
  openPayInvoiceModal: (invoice) => set({
    isPayInvoiceModalOpen: true,
    selectedInvoice: invoice
  }),
  closePayInvoiceModal: () => set({
    isPayInvoiceModalOpen: false,
    selectedInvoice: null
  }),
  resetPaymentFlow: () => set({
    isUpgradeModalOpen: false,
    selectedPlanForUpgrade: null,
    isConfirmUpgradeOpen: false,
    isCheckoutOpen: false,
    proRataDetails: null,
    isPayInvoiceModalOpen: false,
    selectedInvoice: null,
  }),
}))
