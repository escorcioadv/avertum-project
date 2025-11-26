import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import { billingApi } from '@/services/billing-api'
import type { PaymentFilters } from '@/types/billing'

// Query Keys
export const billingKeys = {
  all: ['billing'] as const,
  availablePlans: () => [...billingKeys.all, 'available-plans'] as const,
  currentPlan: () => [...billingKeys.all, 'current-plan'] as const,
  payments: () => [...billingKeys.all, 'payments'] as const,
  paymentsFiltered: (filters: PaymentFilters) =>
    [...billingKeys.payments(), filters] as const,
  invoices: () => [...billingKeys.all, 'invoices'] as const,
  pendingInvoices: () => [...billingKeys.invoices(), 'pending'] as const,
}

// Hook: Available Plans
export const useAvailablePlans = () => {
  return useQuery({
    queryKey: billingKeys.availablePlans(),
    queryFn: billingApi.getAvailablePlans,
    staleTime: 10 * 60 * 1000, // 10 min (plans don't change often)
    gcTime: 30 * 60 * 1000, // 30 min
  })
}

// Hook: Current Plan
export const useCurrentPlan = () => {
  return useQuery({
    queryKey: billingKeys.currentPlan(),
    queryFn: billingApi.getCurrentPlan,
    staleTime: 5 * 60 * 1000, // 5 min
    gcTime: 10 * 60 * 1000, // 10 min
    retry: 3,
  })
}

// Hook: Payment History
export const usePaymentHistory = (filters?: PaymentFilters) => {
  return useQuery({
    queryKey: billingKeys.paymentsFiltered(filters || {}),
    queryFn: () => billingApi.getPaymentHistory(filters),
    staleTime: 2 * 60 * 1000, // 2 min
    placeholderData: (prev: any) => prev, // Para paginação suave
  })
}

// Hook: Pending Invoices
export const usePendingInvoices = () => {
  return useQuery({
    queryKey: billingKeys.pendingInvoices(),
    queryFn: billingApi.getPendingInvoices,
    staleTime: 30 * 1000, // 30s (mais agressivo)
    refetchInterval: 60 * 1000, // Refetch a cada 1 min
  })
}

// Mutation: Upgrade Plan
export const useUpgradePlan = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: billingApi.upgradePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.currentPlan() })
      queryClient.invalidateQueries({ queryKey: billingKeys.payments() })
      queryClient.invalidateQueries({ queryKey: billingKeys.invoices() })
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Erro ao atualizar plano')
    }
  })
}

// Mutation: Pay Invoice
export const usePayInvoice = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ invoiceId, data }: any) =>
      billingApi.payInvoice(invoiceId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: billingKeys.invoices() })
      queryClient.invalidateQueries({ queryKey: billingKeys.payments() })
      toast.success('Pagamento iniciado com sucesso!')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Erro ao processar pagamento')
    }
  })
}
