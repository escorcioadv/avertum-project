import { ArrowPathIcon, CalendarDaysIcon } from '@heroicons/react/24/outline'
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import type React from 'react'
import { useMemo, useState } from 'react'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import type { AdminStats, UsageMetrics } from '../../../types/admin'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

interface UsageChartsProps {
  usageMetrics: UsageMetrics[]
  adminStats: AdminStats
  isLoading: boolean
  onRefresh?: () => void
}

type PeriodFilter = '7d' | '30d' | '90d' | '1y'

export const UsageCharts: React.FC<UsageChartsProps> = ({
  usageMetrics,
  adminStats,
  isLoading,
  onRefresh,
}) => {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('30d')

  const filteredMetrics = useMemo(() => {
    const now = new Date()
    const daysMap: Record<PeriodFilter, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '1y': 365,
    }

    const daysToFilter = daysMap[periodFilter]
    const cutoffDate = new Date(now.getTime() - daysToFilter * 24 * 60 * 60 * 1000)

    return usageMetrics
      .filter((metric) => new Date(metric.date) >= cutoffDate)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [usageMetrics, periodFilter])

  // Chart Options
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 20,
        },
      },
      tooltip: {
        mode: 'index' as const,
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: 'white',
        bodyColor: 'white',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        },
      },
    },
  }

  // Users Growth Chart
  const userGrowthData = {
    labels: filteredMetrics.map((m) =>
      new Date(m.date).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Usuários Ativos',
        data: filteredMetrics.map((m) => m.metrics.activeUsers),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  }

  // Complaints Chart
  const complaintsData = {
    labels: filteredMetrics.map((m) =>
      new Date(m.date).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Total de Reclamações',
        data: filteredMetrics.map((m) => m.metrics.totalComplaints),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgb(239, 68, 68)',
        borderWidth: 1,
      },
      {
        label: 'Reclamações Resolvidas',
        data: filteredMetrics.map((m) => m.metrics.completedComplaints),
        backgroundColor: 'rgba(34, 197, 94, 0.8)',
        borderColor: 'rgb(34, 197, 94)',
        borderWidth: 1,
      },
    ],
  }

  // Storage Usage Chart
  const storageData = {
    labels: filteredMetrics.map((m) =>
      new Date(m.date).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Storage Usado (GB)',
        data: filteredMetrics.map((m) => m.metrics.storageUsed),
        borderColor: 'rgb(168, 85, 247)',
        backgroundColor: 'rgba(168, 85, 247, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  }

  // Plans Distribution Chart
  const planDistributionData = {
    labels: adminStats.topPlans.map((p) => p.plan.charAt(0).toUpperCase() + p.plan.slice(1)),
    datasets: [
      {
        data: adminStats.topPlans.map((p) => p.count),
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)', // Blue
          'rgba(168, 85, 247, 0.8)', // Purple
          'rgba(245, 158, 11, 0.8)', // Yellow
          'rgba(34, 197, 94, 0.8)', // Green
          'rgba(239, 68, 68, 0.8)', // Red
        ],
        borderColor: [
          'rgb(59, 130, 246)',
          'rgb(168, 85, 247)',
          'rgb(245, 158, 11)',
          'rgb(34, 197, 94)',
          'rgb(239, 68, 68)',
        ],
        borderWidth: 2,
      },
    ],
  }

  // API Calls Chart
  const apiCallsData = {
    labels: filteredMetrics.map((m) =>
      new Date(m.date).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Chamadas de API',
        data: filteredMetrics.map((m) => m.metrics.apiCalls),
        backgroundColor: 'rgba(14, 165, 233, 0.8)',
        borderColor: 'rgb(14, 165, 233)',
        borderWidth: 1,
      },
    ],
  }

  // Documents Chart
  const documentsData = {
    labels: filteredMetrics.map((m) =>
      new Date(m.date).toLocaleDateString('pt-BR', { month: 'short', day: 'numeric' })
    ),
    datasets: [
      {
        label: 'Documentos Gerados',
        data: filteredMetrics.map((m) => m.metrics.generatedDocuments),
        borderColor: 'rgb(34, 197, 94)',
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        fill: true,
        tension: 0.4,
      },
    ],
  }

  const periodLabels: Record<PeriodFilter, string> = {
    '7d': 'Últimos 7 dias',
    '30d': 'Últimos 30 dias',
    '90d': 'Últimos 90 dias',
    '1y': 'Último ano',
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Gráficos de Uso</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Análise visual dos dados de uso da plataforma
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          {/* Period Filter */}
          <div className="flex items-center space-x-2">
            <CalendarDaysIcon className="w-5 h-5 text-gray-400" />
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
              className="block px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm"
            >
              {Object.entries(periodLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50"
            >
              <ArrowPathIcon className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          )}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                  <span className="text-blue-600 dark:text-blue-400 text-sm font-semibold">👥</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Total de Usuários
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {adminStats.usageMetrics.totalUsers.toLocaleString()}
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
                <div className="w-8 h-8 bg-red-100 dark:bg-red-900 rounded-lg flex items-center justify-center">
                  <span className="text-red-600 dark:text-red-400 text-sm font-semibold">📋</span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Total de Reclamações
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {adminStats.usageMetrics.totalComplaints.toLocaleString()}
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
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                  <span className="text-green-600 dark:text-green-400 text-sm font-semibold">
                    📄
                  </span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Total de Documentos
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {adminStats.usageMetrics.totalDocuments.toLocaleString()}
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
                <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                  <span className="text-purple-600 dark:text-purple-400 text-sm font-semibold">
                    💾
                  </span>
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Storage Total
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {adminStats.usageMetrics.totalStorage.toFixed(1)} GB
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(6)].map((_, _i) => (
            <div
              key={`skeleton-chart-loader-${crypto.randomUUID()}`}
              className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow"
            >
              <div className="animate-pulse">
                <div className="h-4 bg-gray-200 dark:bg-gray-600 rounded w-1/4 mb-4"></div>
                <div className="h-64 bg-gray-200 dark:bg-gray-600 rounded"></div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* User Growth Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Crescimento de Usuários
            </h3>
            <div className="h-64">
              <Line data={userGrowthData} options={commonOptions} />
            </div>
          </div>

          {/* Complaints Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Reclamações</h3>
            <div className="h-64">
              <Bar data={complaintsData} options={commonOptions} />
            </div>
          </div>

          {/* Storage Usage Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Uso de Storage
            </h3>
            <div className="h-64">
              <Line data={storageData} options={commonOptions} />
            </div>
          </div>

          {/* Plan Distribution Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Distribuição de Planos
            </h3>
            <div className="h-64 flex items-center justify-center">
              <div className="w-64 h-64">
                <Doughnut
                  data={planDistributionData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: true,
                    plugins: {
                      legend: {
                        position: 'bottom' as const,
                        labels: {
                          usePointStyle: true,
                          padding: 15,
                        },
                      },
                    },
                  }}
                />
              </div>
            </div>
          </div>

          {/* API Calls Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Chamadas de API
            </h3>
            <div className="h-64">
              <Bar data={apiCallsData} options={commonOptions} />
            </div>
          </div>

          {/* Documents Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Documentos Gerados
            </h3>
            <div className="h-64">
              <Line data={documentsData} options={commonOptions} />
            </div>
          </div>
        </div>
      )}

      {/* Summary Table */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">Resumo por Período</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Data
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Usuários Ativos
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Reclamações
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Documentos
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Storage (GB)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  API Calls
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredMetrics
                .slice(-10)
                .reverse()
                .map((metric) => (
                  <tr key={metric.date} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {new Date(metric.date).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {metric.metrics.activeUsers.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {metric.metrics.totalComplaints.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {metric.metrics.generatedDocuments.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {metric.metrics.storageUsed.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {metric.metrics.apiCalls.toLocaleString()}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
