import { CheckIcon, PencilIcon, PlusIcon, TrashIcon, PauseIcon } from '@heroicons/react/24/outline'
import React from 'react'
import { useNavigate } from 'react-router-dom'
import type { Plan } from '../../../types/admin'

interface PlansConfigurationProps {
  plans: Plan[]
  onCreatePlan: (plan: Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>) => void
  onUpdatePlan: (id: string, plan: Partial<Plan>) => void
  onDeletePlan: (id: string) => void
  onTogglePlanStatus: (id: string, isActive: boolean) => void
}

export const PlansConfiguration: React.FC<PlansConfigurationProps> = ({
  plans,
  onCreatePlan: _onCreatePlan,
  onUpdatePlan: _onUpdatePlan,
  onDeletePlan,
  onTogglePlanStatus,
}) => {
  const navigate = useNavigate()

  const activePlans = plans.filter((plan) => plan.isActive)
  const inactivePlans = plans.filter((plan) => !plan.isActive)

  const handleCreatePlan = () => {
    navigate('/admin/plans/new')
  }

  const handleEditPlan = (id: string) => {
    navigate(`/admin/plans/edit/${id}`)
  }

  const getPlanColor = (_planName: string) => {
    return 'border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800'
  }

  const getPlanBadgeColor = (_planName: string) => {
    return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Configuração de Planos
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Gerencie os planos disponíveis para as clínicas
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreatePlan}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <PlusIcon className="w-4 h-4 mr-2" />
          Novo Plano
        </button>
      </div>

      {/* Active Plans */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Planos Ativos</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activePlans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onEdit={() => handleEditPlan(plan.id)}
              onToggleStatus={() => onTogglePlanStatus(plan.id, false)}
              onDelete={() => onDeletePlan(plan.id)}
              getPlanColor={getPlanColor}
              getPlanBadgeColor={getPlanBadgeColor}
            />
          ))}
        </div>
      </div>

      {/* Inactive Plans */}
      {inactivePlans.length > 0 && (
        <div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
            Planos Inativos
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {inactivePlans.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                onEdit={() => handleEditPlan(plan.id)}
                onToggleStatus={() => onTogglePlanStatus(plan.id, true)}
                onDelete={() => onDeletePlan(plan.id)}
                getPlanColor={getPlanColor}
                getPlanBadgeColor={getPlanBadgeColor}
                isInactive
              />
            ))}
          </div>
        </div>
      )}

    </div>
  )
}


interface PlanCardProps {
  plan: Plan
  onEdit: () => void
  onToggleStatus: () => void
  onDelete: () => void
  getPlanColor: (name: string) => string
  getPlanBadgeColor: (name: string) => string
  isInactive?: boolean
}

const PlanCard: React.FC<PlanCardProps> = ({
  plan,
  onEdit,
  onToggleStatus,
  onDelete,
  getPlanColor,
  getPlanBadgeColor,
  isInactive = false,
}) => {
  return (
    <div
      className={`relative p-6 border-2 rounded-lg ${getPlanColor(plan.name)} ${isInactive ? 'opacity-60' : ''}`}
    >
      {/* Status Badge */}
      <div className="absolute top-4 right-4">
        <span
          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPlanBadgeColor(plan.name)}`}
        >
          {plan.name.charAt(0).toUpperCase() + plan.name.slice(1)}
        </span>
      </div>

      {/* Plan Header */}
      <div className="mb-4">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">
          {plan.name.charAt(0).toUpperCase() + plan.name.slice(1)}
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{plan.description}</p>
      </div>

      {/* Price */}
      <div className="mb-6">
        <div className="flex items-baseline">
          <span className="text-3xl font-bold text-gray-900 dark:text-white">
            R$ {(plan.price || 0).toFixed(2)}
          </span>
          <span className="text-sm text-gray-500 dark:text-gray-400 ml-1">
            /{plan.billingCycle === 'MONTHLY' ? 'mês' : plan.billingCycle === 'QUARTERLY' ? 'trimestre' : plan.billingCycle === 'SEMIANNUALLY' ? 'semestre' : 'ano'}
          </span>
        </div>
        {plan.billingCycle && (
          <div className="mt-1">
            <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
              {plan.billingCycle === 'MONTHLY' && 'Mensal'}
              {plan.billingCycle === 'QUARTERLY' && 'Trimestral'}
              {plan.billingCycle === 'SEMIANNUALLY' && 'Semestral'}
              {plan.billingCycle === 'YEARLY' && 'Anual'}
            </span>
          </div>
        )}
      </div>

      {/* Limits */}
      <div className="space-y-3 mb-6">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600 dark:text-gray-300">Usuários</span>
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {plan.limits.users}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600 dark:text-gray-300">Reclamações</span>
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {plan.limits.complaints}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600 dark:text-gray-300">Documentos</span>
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {plan.limits.documents}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600 dark:text-gray-300">Storage</span>
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {plan.limits.storage} GB
          </span>
        </div>
      </div>

      {/* Features */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
          Recursos inclusos:
        </h4>
        <ul className="space-y-1">
          {plan.features.map((feature) => (
            <li
              key={feature}
              className="flex items-center text-sm text-gray-600 dark:text-gray-300"
            >
              <CheckIcon className="w-4 h-4 text-blue-500 mr-2 flex-shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end space-x-2">
        <button
          type="button"
          onClick={onEdit}
          aria-label="Editar plano"
          className="inline-flex items-center justify-center p-2 border border-yellow-600 text-yellow-600 rounded-md bg-transparent hover:bg-yellow-50 dark:hover:bg-yellow-900/20"
        >
          <PencilIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleStatus}
          aria-label={isInactive ? 'Ativar plano' : 'Desativar plano'}
          className="inline-flex items-center justify-center p-2 border border-blue-600 text-blue-600 rounded-md bg-transparent hover:bg-blue-50 dark:hover:bg-blue-900/20"
        >
          {isInactive ? (
            <CheckIcon className="w-4 h-4" />
          ) : (
            <PauseIcon className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Excluir plano"
          className="inline-flex items-center justify-center p-2 border border-red-600 text-red-600 rounded-md bg-transparent hover:bg-red-50 dark:hover:bg-red-900/20"
        >
          <TrashIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
