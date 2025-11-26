import { Fragment, useMemo } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, ArrowPathIcon, CalendarIcon, CurrencyDollarIcon } from '@heroicons/react/24/outline'
import type { BillingPlan, Subscription } from '@/types/billing'

interface UpgradeConfirmationModalProps {
  isOpen: boolean
  currentPlan: BillingPlan | null
  newPlan: BillingPlan | null
  subscription: Subscription
  onConfirm: (proRata: {
    daysRemaining: number
    priceDiff: number
    proRataAmount: number
  }) => void
  onCancel: () => void
  isLoading?: boolean
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

const formatBillingCycle = (cycle: string) => {
  const labels = {
    MONTHLY: 'mensal',
    QUARTERLY: 'trimestral',
    SEMIANNUALLY: 'semestral',
    YEARLY: 'anual'
  }
  return labels[cycle as keyof typeof labels] || cycle
}

export const UpgradeConfirmationModal: React.FC<UpgradeConfirmationModalProps> = ({
  isOpen,
  currentPlan,
  newPlan,
  subscription,
  onConfirm,
  onCancel,
  isLoading = false
}) => {
  // Calculate pro-rata
  const proRataDetails = useMemo(() => {
    if (!currentPlan || !newPlan) {
      return {
        daysRemaining: 0,
        priceDiff: 0,
        proRataAmount: 0,
        totalDays: 30
      }
    }

    const now = new Date()
    const nextBilling = new Date(subscription.nextBillingDate)
    const daysRemaining = Math.ceil((nextBilling.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    // Calculate total days based on billing cycle
    const totalDays = currentPlan.billingCycle === 'YEARLY' ? 365 :
                     currentPlan.billingCycle === 'SEMIANNUALLY' ? 180 :
                     currentPlan.billingCycle === 'QUARTERLY' ? 90 : 30

    const priceDiff = newPlan.price - currentPlan.price
    const proRataAmount = (priceDiff * daysRemaining) / totalDays

    return {
      daysRemaining: Math.max(daysRemaining, 0),
      priceDiff,
      proRataAmount: Math.max(proRataAmount, 0),
      totalDays
    }
  }, [currentPlan, newPlan, subscription.nextBillingDate])

  const handleConfirm = () => {
    onConfirm({
      daysRemaining: proRataDetails.daysRemaining,
      priceDiff: proRataDetails.priceDiff,
      proRataAmount: proRataDetails.proRataAmount
    })
  }

  if (!currentPlan || !newPlan) return null

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onCancel}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <Dialog.Title
                    as="h3"
                    className="text-2xl font-semibold leading-6 text-gray-900 dark:text-white"
                  >
                    Confirmar Upgrade de Plano
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md p-2 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onClick={onCancel}
                    disabled={isLoading}
                    aria-label="Fechar modal"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                {/* Plan Comparison */}
                <div className="mb-6">
                  <div className="grid grid-cols-2 gap-4">
                    {/* Current Plan */}
                    <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border-2 border-gray-200 dark:border-gray-600">
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                        Plano Atual
                      </p>
                      <p className="text-lg font-bold text-gray-900 dark:text-white">
                        {currentPlan.displayName}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {formatCurrency(currentPlan.price)} / {formatBillingCycle(currentPlan.billingCycle)}
                      </p>
                    </div>

                    {/* New Plan */}
                    <div className="p-4 bg-primary-50 dark:bg-primary-900/20 rounded-lg border-2 border-primary-500 dark:border-primary-400">
                      <p className="text-xs text-primary-600 dark:text-primary-400 mb-2">
                        Novo Plano
                      </p>
                      <p className="text-lg font-bold text-gray-900 dark:text-white">
                        {newPlan.displayName}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {formatCurrency(newPlan.price)} / {formatBillingCycle(newPlan.billingCycle)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pro-Rata Calculation */}
                <div className="mb-6 p-5 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                    <CurrencyDollarIcon className="h-5 w-5 mr-2 text-blue-600 dark:text-blue-400" />
                    Detalhes do Pagamento Pro-Rata
                  </h4>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Preço atual:</span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {formatCurrency(currentPlan.price)} / {formatBillingCycle(currentPlan.billingCycle)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Novo preço:</span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {formatCurrency(newPlan.price)} / {formatBillingCycle(newPlan.billingCycle)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Diferença mensal:</span>
                      <span className="font-medium text-green-600 dark:text-green-400">
                        +{formatCurrency(proRataDetails.priceDiff)}
                      </span>
                    </div>

                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-600 dark:text-gray-400 flex items-center">
                        <CalendarIcon className="h-4 w-4 mr-1" />
                        Dias restantes no ciclo:
                      </span>
                      <span className="font-medium text-gray-900 dark:text-white">
                        {proRataDetails.daysRemaining} dias
                      </span>
                    </div>

                    <div className="pt-3 border-t border-blue-200 dark:border-blue-700">
                      <div className="flex justify-between items-center">
                        <span className="text-base font-semibold text-gray-900 dark:text-white">
                          Valor a pagar agora:
                        </span>
                        <span className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                          {formatCurrency(proRataDetails.proRataAmount)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Proporcional aos {proRataDetails.daysRemaining} dias restantes do ciclo atual
                      </p>
                    </div>
                  </div>
                </div>

                {/* Next Billing Info */}
                <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <div className="flex items-start">
                    <ArrowPathIcon className="h-5 w-5 text-gray-400 dark:text-gray-500 mr-3 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        Próxima cobrança
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        Em <span className="font-semibold">{formatDate(subscription.nextBillingDate)}</span>,
                        você será cobrado o valor integral de <span className="font-semibold">{formatCurrency(newPlan.price)}</span> pelo
                        plano {newPlan.displayName}.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Important Notice */}
                <div className="mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    <span className="font-semibold">Importante:</span> Ao confirmar, você será redirecionado
                    para a página de pagamento. O upgrade será efetivado assim que o pagamento for confirmado.
                  </p>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    className="px-6 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={onCancel}
                    disabled={isLoading}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="px-6 py-2.5 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                    onClick={handleConfirm}
                    disabled={isLoading}
                    aria-label="Confirmar upgrade e prosseguir para pagamento"
                  >
                    {isLoading ? (
                      <>
                        <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                        Processando...
                      </>
                    ) : (
                      'Confirmar e Prosseguir para Pagamento'
                    )}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
