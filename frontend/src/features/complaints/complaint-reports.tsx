import {
  CheckCircleIcon,
  ChartBarIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { StatCardSkeleton, ChartSkeleton } from '../../components/ui/skeleton'
import { useComplaintStats } from '../../hooks/useComplaintStats'
import { useExportReportPDF } from '../../hooks/use-export-report-pdf'

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981']

const STATUS_COLORS: Record<string, string> = {
  ABERTA: '#ef4444',
  EM_ANALISE: '#f59e0b',
  RESOLVIDA: '#10b981',
  ENCERRADA: '#6b7280',
}

const STATUS_LABELS: Record<string, string> = {
  ABERTA: 'Abertas',
  EM_ANALISE: 'Em Análise',
  RESOLVIDA: 'Resolvidas',
  ENCERRADA: 'Fechadas',
}

export const ComplaintReports: React.FC = () => {
  const [timeframe, setTimeframe] = useState<'week' | 'month' | 'year'>('month')
  const { data, isLoading, error } = useComplaintStats(timeframe)
  const { exportToPDF, isExporting } = useExportReportPDF()

  const handleExportPDF = async () => {
    await exportToPDF('report-content', {
      filename: `relatorio-reclamacoes-${timeframe}-${new Date().toISOString().split('T')[0]}.pdf`,
      orientation: 'portrait',
      format: 'a4',
    })
  }

  // Loading state with skeleton
  if (isLoading) {
    return (
      <div className="w-full h-auto overflow-x-hidden">
        <div className="group relative w-full p-4 sm:p-6 lg:p-8">
          <div className="group relative w-full h-full">
            <div className="relative h-full overflow-hidden ring-1 rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-4 sm:p-6 lg:p-8 space-y-6">
                {/* Header Skeleton */}
                <div className="mb-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="h-10 w-10 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"></div>
                      <div className="space-y-2">
                        <div className="h-6 w-48 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
                        <div className="h-4 w-64 bg-gray-200 dark:bg-gray-700 rounded animate-pulse"></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stats Cards Skeleton */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                </div>

                {/* Charts Skeleton */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <ChartSkeleton />
                  <ChartSkeleton />
                  <ChartSkeleton />
                  <ChartSkeleton />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="w-full h-auto overflow-x-hidden">
        <div className="group relative w-full p-4 sm:p-6 lg:p-8">
          <div className="group relative w-full h-full">
            <div className="relative h-full overflow-hidden ring-1 rounded-2xl shadow-lg ring-red-200/50 dark:ring-red-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-4 sm:p-6 lg:p-8 space-y-6">
                <div className="flex items-center justify-center h-96">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <ExclamationTriangleIcon className="h-16 w-16 text-red-500" />
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Erro ao carregar estatísticas
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Não foi possível carregar os dados. Tente novamente mais tarde.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Empty state
  if (!data) {
    return (
      <div className="w-full h-auto overflow-x-hidden">
        <div className="group relative w-full p-4 sm:p-6 lg:p-8">
          <div className="group relative w-full h-full">
            <div className="relative h-full overflow-hidden ring-1 rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-4 sm:p-6 lg:p-8 space-y-6">
                <div className="flex items-center justify-center h-96">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <ChartBarIcon className="h-16 w-16 text-gray-400" />
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                        Sem dados disponíveis
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Não há dados para o período selecionado.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Map API data to chart format
  const chartDataByStatus = data.byStatus.map((item) => ({
    name: STATUS_LABELS[item.name] || item.name,
    value: item.value,
    color: STATUS_COLORS[item.name] || '#6b7280',
  }))

  return (
    <div className="w-full h-auto overflow-x-hidden">
      <div className="group relative w-full p-4 sm:p-6 lg:p-8">
        <div className="group relative w-full h-full" id="report-content">
        {/* Rotating blur background */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
        </div>

        {/* Border gradient */}
        <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

        {/* Card */}
        <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
          <div className="relative p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                <span>Reclamações / Relatórios</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                    <ChartBarIcon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Relatórios e Métricas
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Análise completa das reclamações e desempenho
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Timeframe selector */}
                  <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-900/50 p-1 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
                    {(['week', 'month', 'year'] as const).map((period) => (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setTimeframe(period)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                          timeframe === period
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                      >
                        {period === 'week' ? 'Semana' : period === 'month' ? 'Mês' : 'Ano'}
                      </button>
                    ))}
                  </div>

                  {/* Export button */}
                  <button
                    type="button"
                    onClick={handleExportPDF}
                    disabled={isExporting}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-2"
                    aria-label="Exportar relatório como PDF"
                  >
                    {isExporting ? (
                      <>
                        <svg
                          className="animate-spin h-4 w-4"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        Gerando...
                      </>
                    ) : (
                      <>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth={1.5}
                          stroke="currentColor"
                          className="w-4 h-4"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                          />
                        </svg>
                        Exportar PDF
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              {/* Quick Stats */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-900/20 dark:to-blue-800/20 rounded-lg p-5 ring-1 ring-blue-200 dark:ring-blue-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                        Total de Reclamações
                      </p>
                      <p className="text-2xl font-bold text-blue-900 dark:text-blue-100 mt-1">
                        {data.stats.totalComplaints}
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-xs text-blue-600 dark:text-blue-400">
                        {data.comparison.totalComplaints.percentChange >= 0 ? (
                          <ArrowTrendingUpIcon className="h-3 w-3" />
                        ) : (
                          <ArrowTrendingDownIcon className="h-3 w-3" />
                        )}
                        <span>
                          {data.comparison.totalComplaints.percentChange >= 0 ? '+' : ''}
                          {data.comparison.totalComplaints.percentChange.toFixed(1)}% vs período anterior
                        </span>
                      </div>
                    </div>
                    <ChartBarIcon className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>

                <div className="bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-900/20 dark:to-green-800/20 rounded-lg p-5 ring-1 ring-green-200 dark:ring-green-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-green-700 dark:text-green-300">
                        Taxa de Resolução
                      </p>
                      <p className="text-2xl font-bold text-green-900 dark:text-green-100 mt-1">
                        {data.stats.resolutionRate.toFixed(1)}%
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-xs text-green-600 dark:text-green-400">
                        {data.comparison.resolutionRate.percentChange >= 0 ? (
                          <ArrowTrendingUpIcon className="h-3 w-3" />
                        ) : (
                          <ArrowTrendingDownIcon className="h-3 w-3" />
                        )}
                        <span>
                          {data.comparison.resolutionRate.percentChange >= 0 ? '+' : ''}
                          {data.comparison.resolutionRate.percentChange.toFixed(1)}% vs período anterior
                        </span>
                      </div>
                    </div>
                    <CheckCircleIcon className="h-8 w-8 text-green-600 dark:text-green-400" />
                  </div>
                </div>

                <div className="bg-gradient-to-br from-yellow-50 to-yellow-100/50 dark:from-yellow-900/20 dark:to-yellow-800/20 rounded-lg p-5 ring-1 ring-yellow-200 dark:ring-yellow-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-yellow-700 dark:text-yellow-300">
                        Tempo Médio Resposta
                      </p>
                      <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100 mt-1">
                        {data.stats.averageResponseTime.toFixed(1)}h
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-xs text-yellow-600 dark:text-yellow-400">
                        {data.comparison.averageResponseTime.percentChange >= 0 ? (
                          <ArrowTrendingUpIcon className="h-3 w-3" />
                        ) : (
                          <ArrowTrendingDownIcon className="h-3 w-3" />
                        )}
                        <span>
                          {data.comparison.averageResponseTime.percentChange >= 0 ? '+' : ''}
                          {data.comparison.averageResponseTime.percentChange.toFixed(1)}% vs período anterior
                        </span>
                      </div>
                    </div>
                    <ClockIcon className="h-8 w-8 text-yellow-600 dark:text-yellow-400" />
                  </div>
                </div>

                <div className="bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-800/20 rounded-lg p-5 ring-1 ring-red-200 dark:ring-red-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-red-700 dark:text-red-300">
                        SLA Estourados
                      </p>
                      <p className="text-2xl font-bold text-red-900 dark:text-red-100 mt-1">
                        {data.stats.slaViolations}
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-xs text-red-600 dark:text-red-400">
                        <span>Compliance: {data.stats.slaComplianceRate.toFixed(1)}%</span>
                      </div>
                    </div>
                    <ExclamationTriangleIcon className="h-8 w-8 text-red-600 dark:text-red-400" />
                  </div>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Evolution Chart */}
                <div className="bg-white dark:bg-gray-900/50 rounded-xl p-6 ring-1 ring-gray-200/60 dark:ring-gray-700/60">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Evolução Mensal
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={data.monthlyTrend}>
                        <XAxis
                          dataKey="month"
                          stroke="#9CA3AF"
                          style={{ fontSize: '12px' }}
                        />
                        <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1f2937',
                            border: '1px solid #374151',
                            borderRadius: '8px',
                            color: '#F9FAFB',
                          }}
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="total"
                          name="Total"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ fill: '#3b82f6', r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="resolved"
                          name="Resolvidas"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={{ fill: '#10b981', r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="slaViolated"
                          name="SLA Estourado"
                          stroke="#ef4444"
                          strokeWidth={2}
                          dot={{ fill: '#ef4444', r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Distribution by Status */}
                <div className="bg-white dark:bg-gray-900/50 rounded-xl p-6 ring-1 ring-gray-200/60 dark:ring-gray-700/60">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Distribuição por Status
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartDataByStatus}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                        >
                          {chartDataByStatus.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1f2937',
                            border: '1px solid #374151',
                            borderRadius: '8px',
                            color: '#F9FAFB',
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Complaints by Type */}
                <div className="bg-white dark:bg-gray-900/50 rounded-xl p-6 ring-1 ring-gray-200/60 dark:ring-gray-700/60">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Reclamações por Tipo
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.byType}>
                        <XAxis
                          dataKey="name"
                          stroke="#9CA3AF"
                          style={{ fontSize: '12px' }}
                        />
                        <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1f2937',
                            border: '1px solid #374151',
                            borderRadius: '8px',
                            color: '#F9FAFB',
                          }}
                        />
                        <Bar dataKey="value" name="Quantidade" radius={[8, 8, 0, 0]}>
                          {data.byType.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Summary Stats */}
                <div className="bg-white dark:bg-gray-900/50 rounded-xl p-6 ring-1 ring-gray-200/60 dark:ring-gray-700/60">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Resumo do Período
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Total Recebidas
                      </span>
                      <span className="text-lg font-semibold text-gray-900 dark:text-white">
                        {data.stats.totalComplaints}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Abertas
                      </span>
                      <span className="text-lg font-semibold text-red-600 dark:text-red-400">
                        {data.stats.openComplaints}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Resolvidas
                      </span>
                      <span className="text-lg font-semibold text-green-600 dark:text-green-400">
                        {data.stats.resolvedComplaints}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Encerradas
                      </span>
                      <span className="text-lg font-semibold text-gray-600 dark:text-gray-400">
                        {data.stats.closedComplaints}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        SLA Estourados
                      </span>
                      <span className="text-lg font-semibold text-yellow-600 dark:text-yellow-400">
                        {data.stats.slaViolations}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg ring-1 ring-blue-200 dark:ring-blue-700">
                      <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                        Taxa de Compliance SLA
                      </span>
                      <span className="text-lg font-bold text-blue-900 dark:text-blue-100">
                        {data.stats.slaComplianceRate.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  )
}
