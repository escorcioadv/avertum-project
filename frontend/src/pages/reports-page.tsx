import {
  ArrowDownTrayIcon,
  ChartBarIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import { useNavigate } from 'react-router-dom'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { useReportStats } from '../hooks/use-report-stats'

export function ReportsPage() {
  const navigate = useNavigate()

  // Buscar dados reais do backend
  const { data: stats, isLoading, error } = useReportStats({ period: '30d' })

  // Loading state
  if (isLoading) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="max-w-7xl mx-auto p-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Error state
  if (error) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="max-w-7xl mx-auto p-8">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
            <p className="text-red-800 dark:text-red-200">
              Erro ao carregar estatísticas de relatórios. Tente novamente.
            </p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto p-8">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="space-y-6 p-8">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Relatórios / Analytics</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <ChartBarIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Relatórios e Analytics</h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Visualize métricas, KPIs e insights do sistema jurídico
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/reports/export')}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                  >
                    <ArrowDownTrayIcon className="h-4 w-4" />
                    Exportar Dados
                  </button>
                </div>
              </div>

              {/* Stats Overview */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ExclamationTriangleIcon className="h-8 w-8 text-red-500" />
                    </div>
                    <div className="ml-4">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.totalComplaints || 0}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Total de Reclamações</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <CheckCircleIcon className="h-8 w-8 text-green-500" />
                    </div>
                    <div className="ml-4">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.resolvedComplaints || 0}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Casos Resolvidos</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ClockIcon className="h-8 w-8 text-yellow-500" />
                    </div>
                    <div className="ml-4">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.avgResolutionTime || 0}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Tempo Médio (dias)</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ChartBarIcon className="h-8 w-8 text-blue-500" />
                    </div>
                    <div className="ml-4">
                      <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.averageNPS || 0}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">NPS Médio</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Reports Grid - Dados reais do backend */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Complaints by Category */}
                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                    Reclamações por Categoria
                  </h3>
                  <div className="space-y-4">
                    {stats?.complaintsByCategory?.map((item) => (
                      <div key={item.category}>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600 dark:text-gray-400">{item.category}</span>
                          <span className="text-gray-900 dark:text-white font-medium">{item.count}</span>
                        </div>
                        <div className="mt-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}

                    {(!stats?.complaintsByCategory || stats.complaintsByCategory.length === 0) && (
                      <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                        Nenhum dado disponível
                      </div>
                    )}
                  </div>
                </div>

                {/* Resolution Time Trends */}
                <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                    Tempo de Resolução (Últimos 6 meses)
                  </h3>
                  <div className="space-y-3">
                    {stats?.resolutionTimeByMonth?.map((item) => (
                      <div key={item.month} className="flex items-center gap-3">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-24 flex-shrink-0">
                          {item.month}
                        </span>
                        <div className="flex-1 relative">
                          <div className="bg-gray-200 dark:bg-gray-700 rounded-lg h-8 overflow-hidden">
                            <div
                              className={`${item.color || 'bg-blue-500'} h-8 rounded-lg transition-all duration-300`}
                              style={{ width: `${Math.min((item.avgTime / 8) * 100, 100)}%`, minWidth: '15%' }}
                            />
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white w-20 flex-shrink-0 text-right">
                          {item.avgTime} {item.avgTime === 1 ? 'dia' : 'dias'}
                        </span>
                      </div>
                    ))}

                    {(!stats?.resolutionTimeByMonth || stats.resolutionTimeByMonth.length === 0) && (
                      <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                        Nenhum dado disponível
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}