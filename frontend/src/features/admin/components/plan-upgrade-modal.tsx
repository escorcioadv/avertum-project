import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import type { Plan, TenantStats } from '../../../types/admin'

interface PlanUpgradeModalProps {
  isOpen: boolean
  tenant: TenantStats | null
  plans: Plan[]
  onClose: () => void
  onUpgrade: (tenantId: string, newPlanId: string, reason?: string) => void
  isLoading?: boolean
}

export const PlanUpgradeModal: React.FC<PlanUpgradeModalProps> = ({
  isOpen,
  tenant,
  plans,
  onClose,
  onUpgrade,
  isLoading = false,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [reason, setReason] = useState('')
  const [showConfirmation, setShowConfirmation] = useState(false)

  useEffect(() => {
    if (isOpen && tenant) {
      setSelectedPlanId('')
      setReason('')
      setShowConfirmation(false)
    }
  }, [isOpen, tenant])

  if (!isOpen || !tenant) return null

  const availablePlans = plans.filter((plan) => plan.isActive && plan.id !== tenant.plan.id)
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId)
  const currentPlan = tenant.plan

  const getChangeType = (): 'upgrade' | 'downgrade' | null => {
    if (!selectedPlan) return null
    return selectedPlan.price > currentPlan.price ? 'upgrade' : 'downgrade'
  }

  const changeType = getChangeType()

  const getPlanComparison = () => {
    if (!selectedPlan) return null

    const priceDiff = selectedPlan.price - currentPlan.price
    const isUpgrade = priceDiff > 0

    return {
      priceDiff: Math.abs(priceDiff),
      isUpgrade,
      changes: {
        users: selectedPlan.limits.users - currentPlan.limits.users,
        complaints: selectedPlan.limits.complaints - currentPlan.limits.complaints,
        documents: selectedPlan.limits.documents - currentPlan.limits.documents,
        storage: selectedPlan.limits.storage - currentPlan.limits.storage,
      },
    }
  }

  const comparison = getPlanComparison()

  const getUsageWarnings = () => {
    if (!selectedPlan || !comparison) return []

    const warnings = []
    const { currentUsage } = tenant

    if (selectedPlan.limits.users < currentUsage.users) {
      warnings.push(
        `A clínica tem ${currentUsage.users} usuários ativos, mas o novo plano permite apenas ${selectedPlan.limits.users}`
      )
    }

    if (selectedPlan.limits.storage < currentUsage.storage) {
      warnings.push(
        `A clínica usa ${currentUsage.storage.toFixed(1)}GB de storage, mas o novo plano permite apenas ${selectedPlan.limits.storage}GB`
      )
    }

    return warnings
  }

  const warnings = getUsageWarnings()

  const handleConfirm = () => {
    if (!selectedPlan) return

    if (warnings.length > 0) {
      setShowConfirmation(true)
    } else {
      onUpgrade(tenant.id, selectedPlan.id, reason || undefined)
    }
  }

  const handleForceConfirm = () => {
    if (!selectedPlan) return
    onUpgrade(tenant.id, selectedPlan.id, reason || undefined)
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        {/* Background overlay */}
        <button
          type="button"
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          aria-label="Fechar modal"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
          {!showConfirmation ? (
            // Plan Selection
            <div>
              {/* Header */}
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                    Alterar Plano - {tenant.name}
                  </h3>
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                {/* Current Plan Info */}
                <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                    Plano Atual
                  </h4>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-lg font-semibold text-gray-900 dark:text-white">
                        {currentPlan.name}
                      </span>
                      <span className="ml-2 text-sm text-gray-500 dark:text-gray-400">
                        R$ {currentPlan.price.toFixed(2)}/mês
                      </span>
                    </div>
                    <div className="text-right text-sm">
                      <div className="text-gray-500 dark:text-gray-400">Uso atual:</div>
                      <div className="text-gray-900 dark:text-white">
                        {tenant.currentUsage.users}/{currentPlan.limits.users} usuários
                      </div>
                      <div className="text-gray-900 dark:text-white">
                        {tenant.currentUsage.storage.toFixed(1)}/{currentPlan.limits.storage}GB
                        storage
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Plan Selection */}
              <div className="px-6 pb-6">
                <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-4">
                  Escolha o Novo Plano
                </h4>

                <div className="space-y-3">
                  {availablePlans.map((plan) => {
                    const priceDiff = plan.price - currentPlan.price
                    const isUpgrade = priceDiff > 0

                    return (
                      <label
                        key={plan.id}
                        htmlFor={`plan-${plan.id}`}
                        className={`relative rounded-lg border-2 p-4 cursor-pointer transition-all block ${
                          selectedPlanId === plan.id
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                            : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <input
                              id={`plan-${plan.id}`}
                              type="radio"
                              name="plan-selection"
                              checked={selectedPlanId === plan.id}
                              onChange={() => setSelectedPlanId(plan.id)}
                              className="h-4 w-4 text-blue-600"
                            />
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className="font-medium text-gray-900 dark:text-white">
                                  {plan.name}
                                </span>
                                {isUpgrade ? (
                                  <ArrowTrendingUpIcon className="w-4 h-4 text-green-500" />
                                ) : (
                                  <ArrowTrendingDownIcon className="w-4 h-4 text-red-500" />
                                )}
                              </div>
                              <div className="text-sm text-gray-500 dark:text-gray-400">
                                {plan.description}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-semibold text-gray-900 dark:text-white">
                              R$ {plan.price.toFixed(2)}/mês
                            </div>
                            <div
                              className={`text-sm ${isUpgrade ? 'text-green-600' : 'text-red-600'}`}
                            >
                              {isUpgrade ? '+' : ''}R$ {priceDiff.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        {/* Plan Limits */}
                        <div className="mt-3 grid grid-cols-4 gap-4 text-xs">
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">Usuários:</span>
                            <span className="ml-1 font-medium">{plan.limits.users}</span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">Reclamações:</span>
                            <span className="ml-1 font-medium">{plan.limits.complaints}</span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">Documentos:</span>
                            <span className="ml-1 font-medium">{plan.limits.documents}</span>
                          </div>
                          <div>
                            <span className="text-gray-500 dark:text-gray-400">Storage:</span>
                            <span className="ml-1 font-medium">{plan.limits.storage}GB</span>
                          </div>
                        </div>
                      </label>
                    )
                  })}
                </div>

                {/* Plan Comparison */}
                {selectedPlan && comparison && (
                  <div className="mt-6 p-4 border border-gray-200 dark:border-gray-600 rounded-lg">
                    <h5 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
                      Resumo da Mudança
                    </h5>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">
                          Diferença de Preço:
                        </span>
                        <span
                          className={`ml-2 font-medium ${comparison.isUpgrade ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {comparison.isUpgrade ? '+' : '-'}R$ {comparison.priceDiff.toFixed(2)}/mês
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Tipo:</span>
                        <span
                          className={`ml-2 font-medium ${changeType === 'upgrade' ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {changeType === 'upgrade' ? 'Upgrade' : 'Downgrade'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Usuários:</span>
                        <span
                          className={`ml-2 font-medium ${comparison.changes.users >= 0 ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {comparison.changes.users >= 0 ? '+' : ''}
                          {comparison.changes.users}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Storage:</span>
                        <span
                          className={`ml-2 font-medium ${comparison.changes.storage >= 0 ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {comparison.changes.storage >= 0 ? '+' : ''}
                          {comparison.changes.storage}GB
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Warnings */}
                {warnings.length > 0 && (
                  <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                    <div className="flex items-start">
                      <ExclamationTriangleIcon className="w-5 h-5 text-yellow-400 mt-0.5 mr-2 flex-shrink-0" />
                      <div>
                        <h6 className="text-sm font-medium text-yellow-800 dark:text-yellow-300">
                          Atenção: Limites Insuficientes
                        </h6>
                        <ul className="mt-1 text-sm text-yellow-700 dark:text-yellow-400 space-y-1">
                          {warnings.map((warning) => (
                            <li key={warning}>• {warning}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Reason */}
                <div className="mt-4">
                  <label
                    htmlFor="reason-textarea"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                  >
                    Motivo da Mudança (Opcional)
                  </label>
                  <textarea
                    id="reason-textarea"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    className="block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    placeholder="Descreva o motivo da alteração do plano..."
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 dark:bg-gray-700 px-6 py-3 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={!selectedPlan || isLoading}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading
                    ? 'Processando...'
                    : `Confirmar ${changeType === 'upgrade' ? 'Upgrade' : 'Downgrade'}`}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            // Confirmation Screen
            <div>
              <div className="bg-white dark:bg-gray-800 px-6 pt-6 pb-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                    Confirmar Alteração
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowConfirmation(false)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <div className="flex items-start">
                    <ExclamationTriangleIcon className="w-6 h-6 text-red-400 mt-0.5 mr-3 flex-shrink-0" />
                    <div>
                      <h4 className="text-sm font-medium text-red-800 dark:text-red-300">
                        Atenção: Esta alteração pode afetar o funcionamento da clínica
                      </h4>
                      <div className="mt-2 text-sm text-red-700 dark:text-red-400">
                        <p className="mb-2">Os seguintes problemas foram identificados:</p>
                        <ul className="list-disc list-inside space-y-1">
                          {warnings.map((warning, index) => (
                            <li key={`warning-${index}-${warning.slice(0, 10)}`}>{warning}</li>
                          ))}
                        </ul>
                        <p className="mt-3 font-medium">Tem certeza que deseja continuar?</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 dark:bg-gray-700 px-6 py-3 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  onClick={handleForceConfirm}
                  disabled={isLoading}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? 'Processando...' : 'Sim, Continuar'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfirmation(false)}
                  disabled={isLoading}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
