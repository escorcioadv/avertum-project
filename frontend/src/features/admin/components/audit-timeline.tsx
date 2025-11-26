import {
  CalendarDaysIcon,
  ClockIcon,
  ComputerDesktopIcon,
  DocumentArrowDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useMemo, useState } from 'react'
import type { AuditLog } from '../../../types/admin'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { getActionIcon, translateAction, translateResource } from '../constants/audit-translations'

interface AuditTimelineProps {
  logs: AuditLog[]
  isLoading: boolean
  onExport?: () => void
}

interface Filters {
  search: string
  action: string
  resource: string
  userId: string
  dateFrom: string
  dateTo: string
}

const resourceColors: Record<string, string> = {
  user: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
  tenant: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
  complaint: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
  document: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  plan: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  nps: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300',
  course: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
}

export const AuditTimeline: React.FC<AuditTimelineProps> = ({ logs, isLoading, onExport }) => {
  const [filters, setFilters] = useState<Filters>({
    search: '',
    action: '',
    resource: '',
    userId: '',
    dateFrom: '',
    dateTo: '',
  })

  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set())

  const filteredLogs = useMemo(() => {
    return logs
      .filter((log) => {
        if (filters.search) {
          const searchTerm = filters.search.toLowerCase()
          if (
            !log.action.toLowerCase().includes(searchTerm) &&
            !log.resource.toLowerCase().includes(searchTerm) &&
            !log.userId.toLowerCase().includes(searchTerm) &&
            !log.tenantId.toLowerCase().includes(searchTerm)
          ) {
            return false
          }
        }

        if (filters.action && log.action !== filters.action) return false
        if (filters.resource && log.resource !== filters.resource) return false
        if (filters.userId && log.userId !== filters.userId) return false
        if (filters.dateFrom && new Date(log.createdAt) < new Date(filters.dateFrom)) return false
        if (filters.dateTo && new Date(log.createdAt) > new Date(filters.dateTo)) return false

        return true
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [logs, filters])

  const stats = useMemo(() => {
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    const todayLogs = filteredLogs.filter(
      (log) => new Date(log.createdAt).toDateString() === today.toDateString()
    ).length

    const yesterdayLogs = logs.filter(
      (log) => new Date(log.createdAt).toDateString() === yesterday.toDateString()
    ).length

    const actionCounts = filteredLogs.reduce(
      (acc, log) => {
        acc[log.action] = (acc[log.action] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    const resourceCounts = filteredLogs.reduce(
      (acc, log) => {
        acc[log.resource] = (acc[log.resource] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    return {
      todayLogs,
      yesterdayLogs,
      topAction: Object.entries(actionCounts).sort(([, a], [, b]) => b - a)[0],
      topResource: Object.entries(resourceCounts).sort(([, a], [, b]) => b - a)[0],
    }
  }, [filteredLogs, logs])

  const uniqueActions = [...new Set(logs.map((log) => log.action))].filter((action) => action && action.trim() !== '').sort()
  const uniqueResources = [...new Set(logs.map((log) => log.resource))].filter((resource) => resource && resource.trim() !== '').sort()

  // Create a map of unique users with their names
  const uniqueUsersMap = useMemo(() => {
    const userMap = new Map<string, { id: string; name: string }>()
    logs.forEach((log) => {
      if (log.userId && !userMap.has(log.userId)) {
        userMap.set(log.userId, {
          id: log.userId,
          name: log.user?.name || log.userId
        })
      }
    })
    return Array.from(userMap.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [logs])

  const resetFilters = () => {
    setFilters({
      search: '',
      action: '',
      resource: '',
      userId: '',
      dateFrom: '',
      dateTo: '',
    })
  }

  const toggleLogExpansion = (logId: string) => {
    setExpandedLogs((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(logId)) {
        newSet.delete(logId)
      } else {
        newSet.add(logId)
      }
      return newSet
    })
  }

  const formatLogDetails = (details: Record<string, unknown>) => {
    return Object.entries(details).map(([key, value]) => ({
      key,
      value: typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value),
    }))
  }

  const getResourceColor = (resource: string) => {
    return (
      resourceColors[resource.toLowerCase()] ||
      'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
    )
  }

  const formatRelativeTime = (date: string) => {
    const now = new Date()
    const logDate = new Date(date)
    const diffInMs = now.getTime() - logDate.getTime()
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60))
    const diffInHours = Math.floor(diffInMinutes / 60)
    const diffInDays = Math.floor(diffInHours / 24)

    if (diffInMinutes < 1) return 'agora mesmo'
    if (diffInMinutes < 60) return `${diffInMinutes}m atrás`
    if (diffInHours < 24) return `${diffInHours}h atrás`
    if (diffInDays < 7) return `${diffInDays}d atrás`

    return logDate.toLocaleDateString('pt-BR')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Timeline de Auditoria
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Acompanhe todas as ações realizadas no sistema
          </p>
        </div>
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            className="mt-4 sm:mt-0 inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
          >
            <DocumentArrowDownIcon className="w-4 h-4 mr-2" />
            Exportar Logs
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <CalendarDaysIcon className="h-6 w-6 text-blue-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Hoje
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.todayLogs}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ClockIcon className="h-6 w-6 text-green-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Ontem
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.yesterdayLogs}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ComputerDesktopIcon className="h-6 w-6 text-purple-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Ação Mais Comum
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.topAction ? translateAction(stats.topAction[0]) : 'N/A'}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <UserIcon className="h-6 w-6 text-orange-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Recurso Mais Acessado
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.topResource ? translateResource(stats.topResource[0]) : 'N/A'}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <div className="space-y-4">
          {/* Primeira Linha */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="search-input"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Buscar
              </label>
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <input
                  id="search-input"
                  type="text"
                  placeholder="Buscar logs..."
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Ação
              </label>
              <Select value={filters.action || 'ALL'} onValueChange={(value) => setFilters((prev) => ({ ...prev, action: value === 'ALL' ? '' : value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas as ações" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas as ações</SelectItem>
                  {uniqueActions.map((action) => (
                    <SelectItem key={action} value={action}>
                      {translateAction(action)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Recurso
              </label>
              <Select value={filters.resource || 'ALL'} onValueChange={(value) => setFilters((prev) => ({ ...prev, resource: value === 'ALL' ? '' : value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos os recursos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os recursos</SelectItem>
                  {uniqueResources.map((resource) => (
                    <SelectItem key={resource} value={resource}>
                      {translateResource(resource)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Segunda Linha */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Usuário
              </label>
              <Select value={filters.userId || 'ALL'} onValueChange={(value) => setFilters((prev) => ({ ...prev, userId: value === 'ALL' ? '' : value }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos os usuários" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os usuários</SelectItem>
                  {uniqueUsersMap.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label
                htmlFor="date-from"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Data Início
              </label>
              <input
                id="date-from"
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="date-to"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Data Fim
              </label>
              <input
                id="date-to"
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                <FunnelIcon className="w-4 h-4 mr-2" />
                Limpar Filtros
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Eventos ({filteredLogs.length})
          </h3>
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              Carregando logs...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              Nenhum log encontrado
            </div>
          ) : (
            <div className="flow-root">
              <ul className="-mb-8">
                {filteredLogs.map((log, logIdx) => (
                  <li key={log.id}>
                    <div className="relative pb-8">
                      {logIdx !== filteredLogs.length - 1 ? (
                        <span
                          className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200 dark:bg-gray-600"
                          aria-hidden="true"
                        />
                      ) : null}
                      <div className="relative flex space-x-3">
                        <div>
                          <span className="h-8 w-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center ring-8 ring-white dark:ring-gray-800">
                            <span className="text-sm">{getActionIcon(log.action)}</span>
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            className="cursor-pointer w-full text-left"
                            onClick={() => toggleLogExpansion(log.id)}
                          >
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              <span className="font-medium text-gray-900 dark:text-white">
                                {log.user?.name || log.userId}
                              </span>{' '}
                              <span className="font-medium">{translateAction(log.action)}</span>
                              {log.resource && (
                                <>
                                  {' '}em{' '}
                                  <span
                                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getResourceColor(log.resource)}`}
                                  >
                                    {translateResource(log.resource)}
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                              <div className="flex items-center space-x-4">
                                <span>🏢 {log.tenant?.name || log.tenantId || 'Sistema'}</span>
                                <span>🌐 {log.ipAddress || 'desconhecido'}</span>
                                <span>⏰ {formatRelativeTime(log.createdAt)}</span>
                              </div>
                            </div>
                          </button>

                          {/* Expanded Details */}
                          {expandedLogs.has(log.id) && (
                            <div className="mt-3 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div>
                                  <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                                    Informações Técnicas
                                  </h5>
                                  <div className="space-y-1">
                                    <div>
                                      <span className="text-gray-500 dark:text-gray-400">
                                        Data/Hora:
                                      </span>
                                      <span className="ml-2 font-mono text-xs">
                                        {new Date(log.createdAt).toLocaleString('pt-BR')}
                                      </span>
                                    </div>
                                    <div>
                                      <span className="text-gray-500 dark:text-gray-400">
                                        Navegador:
                                      </span>
                                      <span className="ml-2 text-xs break-all">
                                        {log.userAgent}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {Object.keys(log.details).length > 0 && (
                                  <div>
                                    <h5 className="font-medium text-gray-900 dark:text-white mb-2">
                                      Detalhes da Ação
                                    </h5>
                                    <div className="space-y-1">
                                      {formatLogDetails(log.details).map(({ key, value }) => (
                                        <div key={key}>
                                          <span className="text-gray-500 dark:text-gray-400">
                                            {key}:
                                          </span>
                                          <span className="ml-2 font-mono text-xs break-all">
                                            {value}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
