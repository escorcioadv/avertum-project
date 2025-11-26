import {
  ArrowRightIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  CogIcon,
  DocumentArrowUpIcon,
  EnvelopeIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState, useEffect } from 'react'

import type { ComplaintAction } from '../../types'
import { ActionType } from '../../types'

const actionConfig = {
  [ActionType.STATUS_CHANGE]: {
    label: 'Mudança de Status',
    icon: ArrowRightIcon,
    color: 'bg-blue-100 text-blue-600',
  },
  [ActionType.COMMENT]: {
    label: 'Comentário',
    icon: ChatBubbleLeftIcon,
    color: 'bg-green-100 text-green-600',
  },
  [ActionType.ASSIGNMENT]: {
    label: 'Atribuição',
    icon: UserIcon,
    color: 'bg-purple-100 text-purple-600',
  },
  [ActionType.ATTACHMENT]: {
    label: 'Anexo',
    icon: DocumentArrowUpIcon,
    color: 'bg-orange-100 text-orange-600',
  },
  [ActionType.EMAIL_SENT]: {
    label: 'Email Enviado',
    icon: EnvelopeIcon,
    color: 'bg-indigo-100 text-indigo-600',
  },
  [ActionType.SYSTEM_ACTION]: {
    label: 'Ação do Sistema',
    icon: CogIcon,
    color: 'bg-gray-100 text-gray-600',
  },
}

interface TimelineFilters {
  eventTypes: ActionType[]
  dateFrom?: string
  dateTo?: string
  authorId?: string
  search?: string
}

interface ComplaintTimelineProps {
  actions: ComplaintAction[]
  isLoading?: boolean
  onFiltersChange?: (filters: TimelineFilters) => void
  totalCount?: number
  filteredCount?: number
}

export const ComplaintTimeline: React.FC<ComplaintTimelineProps> = ({
  actions,
  isLoading = false,
  onFiltersChange,
  totalCount = 0,
  filteredCount = 0,
}) => {
  const [showFilters, setShowFilters] = useState(false)
  const [filters, setFilters] = useState<TimelineFilters>({
    eventTypes: [],
    dateFrom: '',
    dateTo: '',
    authorId: '',
    search: '',
  })

  // Handle filter changes
  const handleFilterChange = (newFilters: Partial<TimelineFilters>) => {
    const updatedFilters = { ...filters, ...newFilters }
    setFilters(updatedFilters)
    onFiltersChange?.(updatedFilters)
  }

  // Handle event type toggle
  const toggleEventType = (type: ActionType) => {
    const newEventTypes = filters.eventTypes.includes(type)
      ? filters.eventTypes.filter(t => t !== type)
      : [...filters.eventTypes, type]

    handleFilterChange({ eventTypes: newEventTypes })
  }

  // Clear all filters
  const clearFilters = () => {
    const clearedFilters: TimelineFilters = {
      eventTypes: [],
      dateFrom: '',
      dateTo: '',
      authorId: '',
      search: '',
    }
    setFilters(clearedFilters)
    onFiltersChange?.(clearedFilters)
  }

  // Check if any filters are active
  const hasActiveFilters = filters.eventTypes.length > 0 ||
                          filters.dateFrom ||
                          filters.dateTo ||
                          filters.authorId ||
                          filters.search

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      time: date.toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    }
  }

  const formatActionMessage = (action: ComplaintAction) => {
    if (action.message) {
      return action.message
    }

    // Generate default messages based on action type and details
    switch (action.type) {
      case ActionType.STATUS_CHANGE:
        return `Status alterado para ${action.details?.newStatus || 'N/A'}`
      case ActionType.ASSIGNMENT:
        return `Atribuído para ${action.details?.assigneeName || 'usuário'}`
      case ActionType.EMAIL_SENT:
        return `Email enviado para ${action.details?.recipient || 'destinatário'}`
      case ActionType.ATTACHMENT:
        return `Anexo adicionado: ${action.details?.fileName || 'arquivo'}`
      default:
        return 'Ação realizada'
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, _index) => (
          <div key={`timeline-skeleton-${crypto.randomUUID()}`} className="flex animate-pulse">
            <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
            <div className="ml-4 flex-1">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!actions || actions.length === 0) {
    return (
      <div className="text-center py-8">
        <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhuma ação registrada</h3>
        <p className="mt-1 text-sm text-gray-500">
          As ações aparecerão aqui conforme a reclamação for processada
        </p>
      </div>
    )
  }

  // Sort actions by date (newest first)
  const sortedActions = [...actions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                showFilters || hasActiveFilters
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <FunnelIcon className="h-4 w-4" />
              <span>Filtros</span>
              {hasActiveFilters && (
                <span className="bg-blue-500 text-white text-xs rounded-full px-2 py-0.5">
                  {filters.eventTypes.length + (filters.search ? 1 : 0) +
                   (filters.dateFrom || filters.dateTo ? 1 : 0)}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center space-x-1 text-sm text-gray-500 hover:text-gray-700"
              >
                <XMarkIcon className="h-4 w-4" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>

          <div className="text-sm text-gray-500">
            {filteredCount > 0 ? (
              <span>
                Mostrando {filteredCount} de {totalCount} ações
              </span>
            ) : (
              <span>{totalCount} ações no total</span>
            )}
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Event Types Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipos de Evento
                </label>
                <div className="space-y-2">
                  {Object.values(ActionType).map((type) => {
                    const config = actionConfig[type]
                    return (
                      <label key={type} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={filters.eventTypes.includes(type)}
                          onChange={() => toggleEventType(type)}
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">
                          {config.label}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Date Range Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Período
                </label>
                <div className="space-y-2">
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) => handleFilterChange({ dateFrom: e.target.value })}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Data inicial"
                  />
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) => handleFilterChange({ dateTo: e.target.value })}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Data final"
                  />
                </div>
              </div>

              {/* Search Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Buscar em mensagens
                </label>
                <div className="relative">
                  <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) => handleFilterChange({ search: e.target.value })}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                    placeholder="Digite para buscar..."
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Timeline Content */}
      <div className="flow-root">
        <ul className="-mb-8">
        {sortedActions.map((action, index) => {
          const config = actionConfig[action.type]
          const { date, time } = formatDate(action.createdAt)
          const isLast = index === sortedActions.length - 1

          return (
            <li key={action.id}>
              <div className="relative pb-8">
                {!isLast && (
                  <span
                    className="absolute top-5 left-5 -ml-px h-full w-0.5 bg-gray-200"
                    aria-hidden="true"
                  />
                )}
                <div className="relative flex items-start space-x-3">
                  {/* Icon */}
                  <div
                    className={`
                    relative px-1 h-10 w-10 rounded-full flex items-center justify-center ring-8 ring-white
                    ${config.color}
                  `}
                  >
                    <config.icon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{action.userName}</p>
                        <p className="text-sm text-gray-500">{config.label}</p>
                      </div>
                      <div className="text-right text-sm text-gray-500">
                        <p>{time}</p>
                        <p>{date}</p>
                      </div>
                    </div>

                    {/* Action Message */}
                    <div className="mt-2">
                      <p className="text-sm text-gray-700">{formatActionMessage(action)}</p>

                      {/* Additional Details */}
                      {action.details && Object.keys(action.details).length > 0 && (
                        <div className="mt-2 bg-gray-50 rounded-md p-3">
                          <h4 className="text-xs font-medium text-gray-700 mb-1">Detalhes:</h4>
                          <dl className="space-y-1">
                            {Object.entries(action.details).map(([key, value]) => (
                              <div key={key} className="flex justify-between text-xs">
                                <dt className="text-gray-500 capitalize">
                                  {key.replace(/([A-Z])/g, ' $1').toLowerCase()}:
                                </dt>
                                <dd className="text-gray-900 ml-2">
                                  {typeof value === 'string' ? value : JSON.stringify(value)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
        </ul>
      </div>
    </div>
  )
}
