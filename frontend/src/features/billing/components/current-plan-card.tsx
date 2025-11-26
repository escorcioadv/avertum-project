import { ArrowUpIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import type { BillingPlan, Subscription } from '@/types/billing'

interface CurrentPlanCardProps {
  plan: BillingPlan | null
  subscription: Subscription
  onUpgradeClick: () => void
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR')
}

export const CurrentPlanCard: React.FC<CurrentPlanCardProps> = ({
  plan,
  subscription,
  onUpgradeClick
}) => {
  const formatBillingCycle = (cycle: string) => {
    const labels = {
      MONTHLY: 'mês',
      QUARTERLY: 'trimestre',
      SEMIANNUALLY: 'semestre',
      YEARLY: 'ano'
    }
    return labels[cycle as keyof typeof labels] || cycle
  }

  const getStatusBadge = (status: string) => {
    const config = {
      ACTIVE: {
        label: 'Ativo',
        className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      },
      TRIAL: {
        label: 'Período de Teste',
        className: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      },
      OVERDUE: {
        label: 'Vencido',
        className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
      },
      CANCELLED: {
        label: 'Cancelado',
        className: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
      }
    }
    return config[status as keyof typeof config] || config.ACTIVE
  }

  const statusBadge = getStatusBadge(subscription.status)

  // No plan assigned
  if (!plan) {
    return (
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Plano Atual
          </h3>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusBadge.className}`}>
            {statusBadge.label}
          </span>
        </div>

        <div className="flex flex-col items-center justify-center py-8">
          <ExclamationTriangleIcon
            className="h-16 w-16 text-yellow-500 mb-4"
            aria-hidden="true"
          />
          <p className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Nenhum Plano Ativo
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center max-w-md">
            Você ainda não possui um plano ativo. Entre em contato com o suporte para ativar seu plano.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white">
          Plano Atual
        </h3>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusBadge.className}`}>
          {statusBadge.label}
        </span>
      </div>

      <div className="mb-4">
        <p className="text-3xl font-bold text-gray-900 dark:text-white">
          {plan.displayName}
        </p>
        <p className="text-gray-500 dark:text-gray-400 mt-1">
          {formatCurrency(plan.price)} / {formatBillingCycle(plan.billingCycle)}
        </p>
      </div>

      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500 dark:text-gray-400">
            Próxima cobrança
          </span>
          <span className="font-medium text-gray-900 dark:text-white">
            {formatDate(subscription.nextBillingDate)}
          </span>
        </div>
      </div>

      {!plan.isMaxTier && (
        <button
          onClick={onUpgradeClick}
          className="mt-4 w-full flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2.5 rounded-lg font-medium transition-colors"
          aria-label="Fazer upgrade de plano"
        >
          <ArrowUpIcon className="h-4 w-4" aria-hidden="true" />
          Fazer Upgrade
        </button>
      )}
    </div>
  )
}
