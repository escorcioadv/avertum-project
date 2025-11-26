import React, { useState, useEffect } from 'react'
import { Modal } from '../../../components/ui/modal'
import { getPlanChangeHistory } from '../../../services/plan-change'
import type { TenantStats } from '../../../types/admin'
import type { PlanChangeHistoryItem } from '../../../types/plan-change'
import {
  PLAN_CHANGE_TYPE_LABELS,
  PLAN_CHANGE_TYPE_COLORS,
  PLAN_NAMES,
  PLAN_COLORS
} from '../../../types/plan-change'

interface PlanHistoryModalProps {
  isOpen: boolean
  onClose: () => void
  tenant: TenantStats | null
}

export const PlanHistoryModal: React.FC<PlanHistoryModalProps> = ({
  isOpen,
  onClose,
  tenant
}) => {
  const [planChanges, setPlanChanges] = useState<PlanChangeHistoryItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen && tenant) {
      loadPlanHistory()
    }
  }, [isOpen, tenant])

  const loadPlanHistory = async () => {
    if (!tenant) return

    setIsLoading(true)
    setError(null)

    try {
      const response = await getPlanChangeHistory({
        tenantId: tenant.id,
        page: 1,
        limit: 50
      })
      setPlanChanges(response.planChanges)
    } catch (err) {
      setError('Erro ao carregar histórico de planos')
      console.error('Error loading plan history:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(amount)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Histórico de Planos - ${tenant?.name || ''}`}
      size="lg"
    >
      <div className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <p className="text-red-800 text-sm">{error}</p>
          </div>
        ) : planChanges.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500 dark:text-gray-400">
              Nenhuma mudança de plano encontrada para esta clínica.
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-2">
              Plano atual: {' '}
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${PLAN_COLORS[tenant?.plan?.name?.toLowerCase() || 'basic']}`}>
                {PLAN_NAMES[tenant?.plan?.name?.toLowerCase() || 'basic'] || tenant?.plan?.name}
              </span>
            </p>
          </div>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {planChanges.map((change) => (
              <div
                key={change.id}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${PLAN_CHANGE_TYPE_COLORS[change.changeType]}`}>
                      {PLAN_CHANGE_TYPE_LABELS[change.changeType]}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(change.effectiveDate)}
                    </span>
                  </div>
                  {change.prorationAmount && (
                    <span className={`text-sm font-semibold ${change.prorationAmount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {change.prorationAmount > 0 ? '+' : ''}{formatCurrency(change.prorationAmount)}
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${PLAN_COLORS[change.previousPlan.toLowerCase()]}`}>
                    {PLAN_NAMES[change.previousPlan.toLowerCase()] || change.previousPlan}
                  </span>
                  <span className="text-gray-400 dark:text-gray-500">→</span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${PLAN_COLORS[change.newPlan.toLowerCase()]}`}>
                    {PLAN_NAMES[change.newPlan.toLowerCase()] || change.newPlan}
                  </span>
                </div>

                {change.changeReason && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    <strong>Motivo:</strong> {change.changeReason}
                  </p>
                )}

                {change.notes && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    <strong>Observações:</strong> {change.notes}
                  </p>
                )}

                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-100 dark:border-gray-700">
                  <span>Alterado por: {change.changedByName}</span>
                  <span>Criado em: {formatDate(change.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Fechar
          </button>
        </div>
      </div>
    </Modal>
  )
}