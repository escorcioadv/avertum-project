import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, CheckIcon, ArrowUpIcon } from '@heroicons/react/24/outline'
import type { BillingPlan } from '@/types/billing'
import { useAvailablePlans } from '@/hooks/useBilling'

interface PlanSelectionModalProps {
  isOpen: boolean
  currentPlan: BillingPlan | null
  onSelectPlan: (plan: BillingPlan) => void
  onClose: () => void
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

const formatBillingCycle = (cycle: string) => {
  const labels = {
    MONTHLY: 'mês',
    QUARTERLY: 'trimestre',
    SEMIANNUALLY: 'semestre',
    YEARLY: 'ano'
  }
  return labels[cycle as keyof typeof labels] || cycle
}

export const PlanSelectionModal: React.FC<PlanSelectionModalProps> = ({
  isOpen,
  currentPlan,
  onSelectPlan,
  onClose
}) => {
  const { data: allPlans, isLoading } = useAvailablePlans()

  // Filter plans with price higher than current plan
  const availablePlans = allPlans?.filter(plan => {
    if (!currentPlan) return true
    return plan.price > currentPlan.price
  }) || []

  const handleSelectPlan = (plan: BillingPlan) => {
    onSelectPlan(plan)
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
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
              <Dialog.Panel className="w-full max-w-4xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <Dialog.Title
                    as="h3"
                    className="text-2xl font-semibold leading-6 text-gray-900 dark:text-white"
                  >
                    Escolha seu novo plano
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md p-2 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onClick={onClose}
                    aria-label="Fechar modal"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                {/* Current Plan Info */}
                {currentPlan && (
                  <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border-2 border-gray-200 dark:border-gray-600">
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                      Seu plano atual
                    </p>
                    <div className="flex items-center justify-between">
                      <p className="text-xl font-bold text-gray-900 dark:text-white">
                        {currentPlan.displayName}
                      </p>
                      <p className="text-lg font-medium text-gray-700 dark:text-gray-300">
                        {formatCurrency(currentPlan.price)} / {formatBillingCycle(currentPlan.billingCycle)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Loading State */}
                {isLoading && (
                  <div className="py-12 text-center">
                    <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent align-[-0.125em]" role="status">
                      <span className="sr-only">Carregando...</span>
                    </div>
                    <p className="mt-4 text-gray-500 dark:text-gray-400">Carregando planos disponíveis...</p>
                  </div>
                )}

                {/* No Plans Available */}
                {!isLoading && availablePlans.length === 0 && (
                  <div className="py-12 text-center">
                    <p className="text-gray-500 dark:text-gray-400">
                      Você já está no plano mais alto disponível!
                    </p>
                  </div>
                )}

                {/* Plans Grid */}
                {!isLoading && availablePlans.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {availablePlans.map((plan) => {
                      const priceDiff = plan.price - (currentPlan?.price || 0)

                      return (
                        <div
                          key={plan.id}
                          className="relative rounded-xl border-2 border-gray-200 dark:border-gray-600 p-6 hover:border-primary-500 dark:hover:border-primary-400 transition-colors"
                        >
                          {/* Plan Header */}
                          <div className="mb-4">
                            <h4 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                              {plan.displayName}
                            </h4>
                            {plan.description && (
                              <p className="text-sm text-gray-500 dark:text-gray-400">
                                {plan.description}
                              </p>
                            )}
                          </div>

                          {/* Pricing */}
                          <div className="mb-4">
                            <div className="flex items-baseline">
                              <span className="text-4xl font-bold text-gray-900 dark:text-white">
                                {formatCurrency(plan.price)}
                              </span>
                              <span className="ml-2 text-gray-500 dark:text-gray-400">
                                / {formatBillingCycle(plan.billingCycle)}
                              </span>
                            </div>
                            {currentPlan && (
                              <p className="mt-1 text-sm text-green-600 dark:text-green-400 flex items-center">
                                <ArrowUpIcon className="h-4 w-4 mr-1" />
                                +{formatCurrency(priceDiff)} a mais que o plano atual
                              </p>
                            )}
                          </div>

                          {/* Features */}
                          {plan.features && Array.isArray(plan.features) && (
                            <div className="mb-6">
                              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                                Recursos inclusos:
                              </p>
                              <ul className="space-y-2">
                                {plan.features.slice(0, 5).map((feature, idx) => (
                                  <li key={idx} className="flex items-start text-sm text-gray-600 dark:text-gray-400">
                                    <CheckIcon className="h-5 w-5 text-green-500 mr-2 flex-shrink-0" />
                                    <span>{feature}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Limits */}
                          {plan.features && typeof plan.features === 'object' && !Array.isArray(plan.features) && (
                            <div className="mb-6 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">
                                Limites do plano:
                              </p>
                              <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                  <span className="text-gray-600 dark:text-gray-400">Usuários:</span>
                                  <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                    {plan.features.users}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-600 dark:text-gray-400">Reclamações:</span>
                                  <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                    {plan.features.complaints}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-600 dark:text-gray-400">Documentos:</span>
                                  <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                    {plan.features.documents}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-600 dark:text-gray-400">Storage:</span>
                                  <span className="ml-1 font-semibold text-gray-900 dark:text-white">
                                    {plan.features.storage}MB
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Action Button */}
                          <button
                            type="button"
                            onClick={() => handleSelectPlan(plan)}
                            className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
                            aria-label={`Selecionar plano ${plan.displayName}`}
                          >
                            Selecionar Plano
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Footer */}
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onClick={onClose}
                  >
                    Cancelar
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
