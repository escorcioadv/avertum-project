import { memo } from 'react'
import {
  InboxIcon,
  MagnifyingGlassIcon,
  ExclamationCircleIcon,
  DocumentTextIcon,
  ChartBarIcon,
  FolderIcon,
} from '@heroicons/react/24/outline'

interface EmptyStateProps {
  icon?: 'inbox' | 'search' | 'error' | 'document' | 'chart' | 'folder' | React.ReactNode
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
  className?: string
}

const iconMap = {
  inbox: InboxIcon,
  search: MagnifyingGlassIcon,
  error: ExclamationCircleIcon,
  document: DocumentTextIcon,
  chart: ChartBarIcon,
  folder: FolderIcon,
}

const EmptyStateComponent = ({
  icon = 'inbox',
  title,
  description,
  action,
  className = '',
}: EmptyStateProps) => {
  const renderIcon = () => {
    if (typeof icon === 'string' && icon in iconMap) {
      const Icon = iconMap[icon as keyof typeof iconMap]
      return <Icon className="h-16 w-16 text-gray-400 dark:text-gray-500" aria-hidden="true" />
    }
    return icon
  }

  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-12 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="mb-4 p-3 bg-gray-100 dark:bg-gray-800 rounded-full">{renderIcon()}</div>

      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">{title}</h3>

      {description && (
        <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md mb-6">{description}</p>
      )}

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

export const EmptyState = memo(EmptyStateComponent)

// Specialized empty states
export const NoDataEmptyState = memo(
  ({ onAction }: { onAction?: () => void }) => (
    <EmptyState
      icon="chart"
      title="Sem dados disponíveis"
      description="Não há dados para exibir no momento. Tente criar um novo registro ou ajustar os filtros."
      action={
        onAction
          ? {
              label: 'Criar Registro',
              onClick: onAction,
            }
          : undefined
      }
    />
  )
)

NoDataEmptyState.displayName = 'NoDataEmptyState'

export const NoResultsEmptyState = memo(() => (
  <EmptyState
    icon="search"
    title="Nenhum resultado encontrado"
    description="Nenhum item corresponde aos seus critérios de busca. Tente ajustar os filtros ou realizar uma nova busca."
  />
))

NoResultsEmptyState.displayName = 'NoResultsEmptyState'

export const ErrorEmptyState = memo(
  ({ onRetry }: { onRetry?: () => void }) => (
    <EmptyState
      icon="error"
      title="Erro ao carregar dados"
      description="Ocorreu um erro ao buscar os dados. Tente novamente ou entre em contato com o suporte."
      action={
        onRetry
          ? {
              label: 'Tentar Novamente',
              onClick: onRetry,
            }
          : undefined
      }
    />
  )
)

ErrorEmptyState.displayName = 'ErrorEmptyState'
