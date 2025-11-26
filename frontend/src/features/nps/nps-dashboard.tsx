import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  CalendarIcon,
  ChartBarIcon,
  EyeIcon,
  FunnelIcon,
  Squares2X2Icon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import type React from 'react'
import { useState } from 'react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { npsService } from '../../services'
import { NPSDistributionChart } from './nps-distribution-chart'
import { NPSScoreGauge } from './nps-score-gauge'

interface NPSDashboardProps {
  className?: string
}

export const NPSDashboard: React.FC<NPSDashboardProps> = ({ className = '' }) => {
  const [selectedSurvey, setSelectedSurvey] = useState<string>('all')
  const [dateRange, setDateRange] = useState<{
    from: Date
    to: Date
  }>({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
    to: new Date(),
  })

  // Fetch dashboard data
  const {
    data: dashboardData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['nps-dashboard', selectedSurvey, dateRange],
    queryFn: async () => {
      const [stats, surveys, responses] = await Promise.all([
        npsService.getStats(
          selectedSurvey === 'all' ? undefined : selectedSurvey,
          dateRange.from,
          dateRange.to
        ),
        npsService.getSurveys(),
        selectedSurvey === 'all'
          ? npsService.getResponses('all', {
              dateFrom: dateRange.from,
              dateTo: dateRange.to,
            })
          : npsService.getResponses(selectedSurvey, {
              dateFrom: dateRange.from,
              dateTo: dateRange.to,
            }),
      ])

      return {
        stats,
        surveys,
        recentResponses: responses.slice(0, 5), // Get latest 5 responses
      }
    },
    refetchInterval: 60000, // Refresh every minute
  })

  const stats = dashboardData?.stats
  const surveys = dashboardData?.surveys || []
  const recentResponses = dashboardData?.recentResponses || []

  // Calculate trends (placeholder - would need historical data)
  const getTrend = (current: number, previous: number) => {
    if (previous === 0) return 0
    return ((current - previous) / previous) * 100
  }

  const mockPreviousScore = stats ? stats.npsScore - 5 : 0 // Mock previous score for demo
  const scoreTrend = stats ? getTrend(stats.npsScore, mockPreviousScore) : 0

  if (isLoading) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {Array.from({ length: 6 }, (_, i) => ({ id: `skeleton-${i}` })).map((item) => (
              <div key={item.id} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center text-red-600">
          <p>Erro ao carregar dados do dashboard NPS</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`max-w-7xl mx-auto p-8 ${className}`}>
      <div className="group relative w-full h-full">
        {/* Rotating blur background */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-indigo-200/40 dark:via-indigo-500/20"></div>
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-purple-200/30 dark:via-purple-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
        </div>

        {/* Border gradient */}
        <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-blue-400/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-blue-700/40"></div>

        {/* Card */}
        <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.3)] rounded-2xl shadow-lg ring-indigo-200/50 hover:ring-indigo-300/60 dark:ring-indigo-700/50 dark:hover:ring-indigo-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
          <div className="space-y-6 p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>NPS / Dashboard</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                    <ChartBarIcon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Dashboard NPS</h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Monitor e analise a satisfação dos seus clientes
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 border border-gray-200/60 dark:border-gray-700/60 rounded-xl p-5 ring-1 ring-gray-200/50 dark:ring-gray-700/50">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Pesquisa
                  </label>
                  <div className="relative group/survey">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                      <Squares2X2Icon className="h-4 w-4" />
                    </div>
                    <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
                      <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas as Pesquisas</SelectItem>
                        {surveys.map((survey) => (
                          <SelectItem key={survey.id} value={survey.id}>
                            {survey.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex-1">
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Período
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 group/date">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="date"
                        value={dateRange.from.toISOString().split('T')[0]}
                        onChange={(e) =>
                          setDateRange((prev) => ({ ...prev, from: new Date(e.target.value) }))
                        }
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      />
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">até</span>
                    <div className="relative flex-1 group/date">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="date"
                        value={dateRange.to.toISOString().split('T')[0]}
                        onChange={(e) => setDateRange((prev) => ({ ...prev, to: new Date(e.target.value) }))}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* NPS Score */}
              <div className="bg-gradient-to-br from-indigo-50/80 to-indigo-100/50 dark:from-indigo-900/30 dark:to-indigo-800/20 p-6 rounded-xl ring-1 ring-indigo-200 dark:ring-indigo-700">
                <div className="flex items-center">
                  <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                    <ChartBarIcon className="w-6 h-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">NPS Score</p>
                    <div className="flex items-center space-x-2">
                      <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.npsScore || 0}</p>
                      {scoreTrend !== 0 && (
                        <div
                          className={`flex items-center ${scoreTrend > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
                        >
                          {scoreTrend > 0 ? (
                            <ArrowTrendingUpIcon className="w-4 h-4" />
                          ) : (
                            <ArrowTrendingDownIcon className="w-4 h-4" />
                          )}
                          <span className="text-sm ml-1">{Math.abs(scoreTrend).toFixed(1)}%</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Total Responses */}
              <div className="bg-gradient-to-br from-green-50/80 to-green-100/50 dark:from-green-900/30 dark:to-green-800/20 p-6 rounded-xl ring-1 ring-green-200 dark:ring-green-700">
                <div className="flex items-center">
                  <div className="p-2 bg-gradient-to-br from-green-500 to-green-600 rounded-lg">
                    <UserGroupIcon className="w-6 h-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Total Respostas</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats?.totalResponses || 0}</p>
                  </div>
                </div>
              </div>

              {/* Average Score */}
              <div className="bg-gradient-to-br from-yellow-50/80 to-yellow-100/50 dark:from-yellow-900/30 dark:to-yellow-800/20 p-6 rounded-xl ring-1 ring-yellow-200 dark:ring-yellow-700">
                <div className="flex items-center">
                  <div className="p-2 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-lg">
                    <EyeIcon className="w-6 h-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Nota Média</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {stats?.averageScore ? stats.averageScore.toFixed(1) : '0.0'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Active Surveys */}
              <div className="bg-gradient-to-br from-cyan-50/80 to-cyan-100/50 dark:from-cyan-900/30 dark:to-cyan-800/20 p-6 rounded-xl ring-1 ring-cyan-200 dark:ring-cyan-700">
                <div className="flex items-center">
                  <div className="p-2 bg-gradient-to-br from-cyan-500 to-cyan-600 rounded-lg">
                    <FunnelIcon className="w-6 h-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Pesquisas Ativas</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">
                      {surveys.filter((s) => s.isActive).length}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Score Gauge */}
              <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/50 dark:from-blue-900/30 dark:to-blue-800/20 p-6 rounded-xl ring-1 ring-blue-200 dark:ring-blue-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Score NPS</h3>
                <div className="flex justify-center">
                  <NPSScoreGauge
                    score={stats?.npsScore || 0}
                    totalResponses={stats?.totalResponses || 0}
                    size="lg"
                  />
                </div>
              </div>

              {/* Distribution Chart */}
              <div className="bg-gradient-to-br from-cyan-50/80 to-cyan-100/50 dark:from-cyan-900/30 dark:to-cyan-800/20 p-6 rounded-xl ring-1 ring-cyan-200 dark:ring-cyan-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Distribuição de Respostas</h3>
                <div className="flex justify-center">
                  <NPSDistributionChart
                    promoters={stats?.promoters || 0}
                    neutrals={stats?.neutrals || 0}
                    detractors={stats?.detractors || 0}
                    totalResponses={stats?.totalResponses || 0}
                    size="lg"
                  />
                </div>
              </div>
            </div>

            {/* Recent Responses */}
            <div className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 rounded-xl ring-1 ring-gray-200 dark:ring-gray-700">
              <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Respostas Recentes</h3>
              </div>
              <div className="p-6">
                {recentResponses.length > 0 ? (
                  <div className="space-y-4">
                    {recentResponses.map((response) => (
                      <div
                        key={response.id}
                        className="flex items-center justify-between p-4 bg-white dark:bg-gray-800 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 hover:ring-indigo-300 dark:hover:ring-indigo-600 transition-all"
                      >
                        <div className="flex items-center space-x-4">
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold"
                            style={{
                              backgroundColor:
                                response.score >= 9
                                  ? '#10b981'
                                  : response.score >= 7
                                    ? '#f59e0b'
                                    : '#ef4444',
                            }}
                          >
                            {response.score}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {response.respondentName || 'Anônimo'}
                            </p>
                            {response.comment && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md truncate">
                                "{response.comment}"
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {new Date(response.createdAt).toLocaleDateString('pt-BR')}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                    <UserGroupIcon className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                    <p>Nenhuma resposta encontrada no período selecionado</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
