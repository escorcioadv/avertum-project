import { useState } from 'react'
import { Tab } from '@headlessui/react'
import { useCurrentPlan, usePendingInvoices } from '@/hooks/useBilling'
import { usePaymentFlowStore } from '@/store/payment-flow'
import { useQueryClient } from '@tanstack/react-query'
import { billingKeys } from '@/hooks/useBilling'
import type { PaymentMethod } from '@/types/billing'
import { OverdueInvoicesAlert } from '@/features/billing/components/overdue-invoices-alert'
import { CurrentPlanCard } from '@/features/billing/components/current-plan-card'
import { UsageLimitsCard } from '@/features/billing/components/usage-limits-card'
import { PaymentHistoryTable } from '@/features/billing/components/payment-history-table'
import { InvoicesTable } from '@/features/billing/components/invoices-table'
import { PlanSelectionModal } from '@/features/billing/components/plan-selection-modal'
import { UpgradeConfirmationModal } from '@/features/billing/components/upgrade-confirmation-modal'
import { UpgradeCheckoutModal } from '@/features/billing/components/upgrade-checkout-modal'
import { PaymentInfoModal } from '@/features/billing/components/payment-info-modal'
import { PayInvoiceModal } from '@/features/billing/components/pay-invoice-modal'
import { DashboardLayout } from '../layouts/dashboard-layout'

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

export const ClinicBillingPage: React.FC = () => {
  const { data: planData, isLoading, refetch } = useCurrentPlan() as any
  const { data: pendingInvoices } = usePendingInvoices() as any
  const queryClient = useQueryClient()

  const [paymentInfo, setPaymentInfo] = useState<{
    payment: any
    paymentMethod: PaymentMethod
  } | null>(null)
  const [isPaymentInfoModalOpen, setIsPaymentInfoModalOpen] = useState(false)

  const {
    isUpgradeModalOpen,
    selectedPlanForUpgrade,
    isConfirmUpgradeOpen,
    isCheckoutOpen,
    proRataDetails,
    isPayInvoiceModalOpen,
    selectedInvoice,
    openUpgradeModal,
    closeUpgradeModal,
    selectPlanForUpgrade,
    closeConfirmUpgrade,
    confirmUpgrade,
    closeCheckout,
    cancelUpgrade,
    closePayInvoiceModal
  } = usePaymentFlowStore()

  if (isLoading) {
    return (
      <DashboardLayout title="Planos e Pagamentos" showBreadcrumbs={false}>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </DashboardLayout>
    )
  }

  if (!planData) {
    return (
      <DashboardLayout title="Planos e Pagamentos" showBreadcrumbs={false}>
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-800 dark:text-red-200">Erro ao carregar dados do plano</p>
        </div>
      </DashboardLayout>
    )
  }

  const handleUpgradeSuccess = (payment: any, paymentMethod: PaymentMethod) => {
    setPaymentInfo({ payment, paymentMethod })
    setIsPaymentInfoModalOpen(true)
    queryClient.invalidateQueries({ queryKey: billingKeys.currentPlan() })
    queryClient.invalidateQueries({ queryKey: billingKeys.payments() })
    queryClient.invalidateQueries({ queryKey: billingKeys.invoices() })
    refetch()
  }

  const handleInvoicePaymentSuccess = (payment: any, paymentMethod: PaymentMethod) => {
    setPaymentInfo({ payment, paymentMethod })
    setIsPaymentInfoModalOpen(true)
    closePayInvoiceModal()
    queryClient.invalidateQueries({ queryKey: billingKeys.invoices() })
    queryClient.invalidateQueries({ queryKey: billingKeys.payments() })
    queryClient.invalidateQueries({ queryKey: billingKeys.currentPlan() })
    refetch()
  }

  return (
    <DashboardLayout title="Planos e Pagamentos" showBreadcrumbs={false}>
      {/* Alerta de faturas vencidas */}
      {pendingInvoices && pendingInvoices.countOverdue > 0 && (
        <OverdueInvoicesAlert
          invoices={pendingInvoices.invoices}
          totalOverdue={pendingInvoices.totalOverdue}
        />
      )}

      {/* Tabs */}
      <Tab.Group>
        <Tab.List className="flex space-x-1 rounded-xl bg-primary-100 dark:bg-primary-900/20 p-1 mb-6">
          <Tab
            className={({ selected }) =>
              classNames(
                'w-full rounded-lg py-2.5 text-sm font-medium leading-5',
                'ring-white ring-opacity-60 ring-offset-2 ring-offset-primary-400 focus:outline-none focus:ring-2',
                selected
                  ? 'bg-white dark:bg-gray-800 shadow text-primary-700 dark:text-primary-400'
                  : 'text-primary-700 dark:text-primary-300 hover:bg-white/[0.12] hover:text-primary-800 dark:hover:text-primary-200'
              )
            }
          >
            Meu Plano
          </Tab>
          <Tab
            className={({ selected }) =>
              classNames(
                'w-full rounded-lg py-2.5 text-sm font-medium leading-5',
                'ring-white ring-opacity-60 ring-offset-2 ring-offset-primary-400 focus:outline-none focus:ring-2',
                selected
                  ? 'bg-white dark:bg-gray-800 shadow text-primary-700 dark:text-primary-400'
                  : 'text-primary-700 dark:text-primary-300 hover:bg-white/[0.12] hover:text-primary-800 dark:hover:text-primary-200'
              )
            }
          >
            Histórico
          </Tab>
          <Tab
            className={({ selected }) =>
              classNames(
                'w-full rounded-lg py-2.5 text-sm font-medium leading-5',
                'ring-white ring-opacity-60 ring-offset-2 ring-offset-primary-400 focus:outline-none focus:ring-2',
                selected
                  ? 'bg-white dark:bg-gray-800 shadow text-primary-700 dark:text-primary-400'
                  : 'text-primary-700 dark:text-primary-300 hover:bg-white/[0.12] hover:text-primary-800 dark:hover:text-primary-200'
              )
            }
          >
            <div className="flex items-center justify-center gap-2">
              <span>Faturas</span>
              {pendingInvoices && pendingInvoices.countOverdue > 0 && (
                <span className="bg-red-600 text-white rounded-full px-2 py-0.5 text-xs">
                  {pendingInvoices.countOverdue}
                </span>
              )}
            </div>
          </Tab>
        </Tab.List>

        <Tab.Panels>
          {/* Tab 1: Meu Plano */}
          <Tab.Panel>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <CurrentPlanCard
                plan={planData.plan}
                subscription={planData.subscription}
                onUpgradeClick={openUpgradeModal}
              />
              <UsageLimitsCard usage={planData.usage} />
            </div>
          </Tab.Panel>

          {/* Tab 2: Histórico */}
          <Tab.Panel>
            <PaymentHistoryTable />
          </Tab.Panel>

          {/* Tab 3: Faturas */}
          <Tab.Panel>
            <InvoicesTable />
          </Tab.Panel>
        </Tab.Panels>
      </Tab.Group>

      {/* Upgrade Modals */}
      <PlanSelectionModal
        isOpen={isUpgradeModalOpen}
        currentPlan={planData?.plan || null}
        onSelectPlan={selectPlanForUpgrade}
        onClose={closeUpgradeModal}
      />

      <UpgradeConfirmationModal
        isOpen={isConfirmUpgradeOpen}
        currentPlan={planData?.plan || null}
        newPlan={selectedPlanForUpgrade}
        subscription={planData?.subscription}
        onConfirm={confirmUpgrade}
        onCancel={cancelUpgrade}
      />

      <UpgradeCheckoutModal
        isOpen={isCheckoutOpen}
        plan={selectedPlanForUpgrade}
        proRataDetails={proRataDetails}
        onClose={closeCheckout}
        onSuccess={handleUpgradeSuccess}
      />

      <PaymentInfoModal
        isOpen={isPaymentInfoModalOpen}
        payment={paymentInfo?.payment || null}
        paymentMethod={paymentInfo?.paymentMethod || null}
        onClose={() => {
          setIsPaymentInfoModalOpen(false)
          setPaymentInfo(null)
        }}
      />

      <PayInvoiceModal
        isOpen={isPayInvoiceModalOpen}
        invoice={selectedInvoice}
        onClose={closePayInvoiceModal}
        onSuccess={handleInvoicePaymentSuccess}
      />
    </DashboardLayout>
  )
}
