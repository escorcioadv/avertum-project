import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  DocumentArrowDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useMemo, useState } from 'react'
import type { PlanChange } from '../../../types/admin'

interface PlanChangeHistoryProps {
  changes: PlanChange[]
  isLoading: boolean
  onExport?: () => void
}

interface Filters {
  search: string
  changeType: 'all' | 'upgrade' | 'downgrade'
  dateFrom: string
  dateTo: string
}

export const PlanChangeHistory: React.FC<PlanChangeHistoryProps> = ({
  changes,
  isLoading,
  onExport,
}) => {
  const [filters, setFilters] = useState<Filters>({
    search: '',
    changeType: 'all',
    dateFrom: '',
    dateTo: '',
  })

  const filteredChanges = useMemo(() => {
    return changes.filter((change) => {
      // Search filter
      if (
        filters.search &&
        !change.tenantId.toLowerCase().includes(filters.search.toLowerCase()) &&
        !change.fromPlan.toLowerCase().includes(filters.search.toLowerCase()) &&
        !change.toPlan.toLowerCase().includes(filters.search.toLowerCase())
      ) {
        return false
      }

      // Change type filter
      if (filters.changeType !== 'all' && change.changeType !== filters.changeType) {
        return false
      }

      // Date filters
      if (filters.dateFrom && new Date(change.createdAt) < new Date(filters.dateFrom)) {
        return false
      }

      if (filters.dateTo && new Date(change.createdAt) > new Date(filters.dateTo)) {
        return false
      }

      return true
    })
  }, [changes, filters])

  const stats = useMemo(() => {
    const upgrades = filteredChanges.filter((c) => c.changeType === 'upgrade').length
    const downgrades = filteredChanges.filter((c) => c.changeType === 'downgrade').length
    const totalChanges = filteredChanges.length

    return {
      upgrades,
      downgrades,
      totalChanges,
      upgradePercentage: totalChanges > 0 ? (upgrades / totalChanges) * 100 : 0,
    }
  }, [filteredChanges])

  const getChangeIcon = (changeType: 'upgrade' | 'downgrade') => {
    return changeType === 'upgrade' ? (
      <ArrowTrendingUpIcon className="w-5 h-5 text-green-500" />
    ) : (
      <ArrowTrendingDownIcon className="w-5 h-5 text-red-500" />
    )
  }

  const getChangeColor = (changeType: 'upgrade' | 'downgrade') => {
    return changeType === 'upgrade'
      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
  }

  const resetFilters = () => {
    setFilters({
      search: '',
      changeType: 'all',
      dateFrom: '',
      dateTo: '',
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Histórico de Mudanças de Planos
          </h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Acompanhe todas as alterações de planos realizadas
          </p>
        </div>
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            className="mt-4 sm:mt-0 inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
          >
            <DocumentArrowDownIcon className="w-4 h-4 mr-2" />
            Exportar
          </button>
        )}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <ArrowTrendingUpIcon className="h-6 w-6 text-green-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Upgrades
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.upgrades}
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
                <ArrowTrendingDownIcon className="h-6 w-6 text-red-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Downgrades
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.downgrades}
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
                <div className="h-6 w-6 rounded-full bg-blue-400 flex items-center justify-center">
                  <span className="text-xs font-semibold text-white">%</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Taxa de Upgrade
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.upgradePercentage.toFixed(1)}%
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2">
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
                placeholder="Buscar por clínica ou plano..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="changeType-select"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Tipo de Mudança
            </label>
            <select
              id="changeType-select"
              value={filters.changeType}
              onChange={(e) =>
                setFilters((prev) => ({
                  ...prev,
                  changeType: e.target.value as 'all' | 'upgrade' | 'downgrade',
                }))
              }
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            >
              <option value="all">Todos</option>
              <option value="upgrade">Upgrades</option>
              <option value="downgrade">Downgrades</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dateFrom-input"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Data Inicial
            </label>
            <input
              id="dateFrom-input"
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex items-end">
            <div className="w-full">
              <label
                htmlFor="dateTo-input"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Data Final
              </label>
              <input
                id="dateTo-input"
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
          >
            <FunnelIcon className="w-4 h-4 mr-2" />
            Limpar Filtros
          </button>
        </div>
      </div>

      {/* Changes List */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Histórico ({filteredChanges.length}{' '}
            {filteredChanges.length === 1 ? 'mudança' : 'mudanças'})
          </h3>
        </div>

        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">Carregando...</div>
          ) : filteredChanges.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              Nenhuma mudança encontrada
            </div>
          ) : (
            filteredChanges.map((change) => (
              <div key={change.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {getChangeIcon(change.changeType)}
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                          Clínica: {change.tenantId}
                        </h4>
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getChangeColor(change.changeType)}`}
                        >
                          {change.changeType === 'upgrade' ? 'Upgrade' : 'Downgrade'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
                        <span>
                          De: <strong>{change.fromPlan}</strong>
                        </span>
                        <span>→</span>
                        <span>
                          Para: <strong>{change.toPlan}</strong>
                        </span>
                      </div>
                      {change.reason && (
                        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                          Motivo: {change.reason}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      {new Date(change.effectiveDate).toLocaleDateString('pt-BR')}
                    </div>
                    <div className="text-xs text-gray-400">por {change.changedBy}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
