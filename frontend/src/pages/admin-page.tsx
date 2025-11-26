import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  BuildingOffice2Icon,
  ChartBarIcon,
  UsersIcon,
} from '@heroicons/react/24/outline'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AdminLayout } from '../layouts'
import {
  fetchAdminAnalytics,
  fetchAdminStats,
  fetchFinancialMetrics,
  fetchTopPlans,
  type Timeframe,
} from '../services/admin'

// Dados mock removidos - usando apenas dados reais da API

export const AdminPage: React.FC = () => {
  const [timeframe, setTimeframe] = useState<Timeframe>('month')
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)
  const [statsApi, setStatsApi] = useState<{
    totalTenants: number
    activeTenants: number
    mrr: number
    churnRate: number
    newTenantsThisMonth: number
    totalUsers: number
    totalComplaints: number
    totalDocuments: number
  } | null>(null)
  const [financialGrowth, setFinancialGrowth] = useState<number | null>(null)
  const [analyticsSeries, setAnalyticsSeries] = useState<
    Array<{ label: string; complaints: number; documents: number }>
  >([])
  const [topPlans, setTopPlans] = useState<Array<{ planName: string; totalTenants: number }>>([])

  const translatePlanName = (planName: string): string => {
    const translations: Record<string, string> = {
      basic: 'Básico',
      standard: 'Padrão',
      premium: 'Premium',
      enterprise: 'Empresarial',
      trial: 'Teste',
      free: 'Gratuito',
    }
    return translations[planName.toLowerCase()] || planName
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value)
  }

  const stats = [
    {
      name: 'Clínicas Totais',
      value: isLoading ? '...' : (statsApi?.totalTenants ?? 0),
      icon: BuildingOffice2Icon,
      change: statsApi ? `+${statsApi.newTenantsThisMonth}` : '+0',
      changeType: 'positive' as const,
    },
    {
      name: 'Clínicas Ativas',
      value: isLoading ? '...' : (statsApi?.activeTenants ?? 0),
      icon: UsersIcon,
      change: statsApi ? `${statsApi.churnRate}%` : '0%',
      changeType:
        statsApi && statsApi.churnRate > 0 ? ('negative' as const) : ('positive' as const),
    },
    {
      name: 'Receita Mensal',
      value: isLoading ? '...' : formatCurrency(statsApi?.mrr ?? 0),
      icon: ChartBarIcon,
      change: financialGrowth != null ? `+${financialGrowth}%` : '+0%',
      changeType: 'positive' as const,
    },
  ]

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setIsLoading(true)
      try {
        // Tentar carregar cada recurso individualmente para evitar falha completa
        const results = await Promise.allSettled([
          fetchAdminStats(),
          fetchAdminAnalytics({ timeframe }),
          fetchTopPlans(4),
          fetchFinancialMetrics(),
        ])

        if (!mounted) return

        // Processar resultados com fallback para dados mock
        const [statsResult, analyticsResult, topPlansResult, financialResult] = results

        if (statsResult.status === 'fulfilled') {
          setStatsApi(statsResult.value)
          setHasError(false)
        } else {
          console.error('❌ Erro ao carregar stats:', statsResult.reason)
          setHasError(true)
        }

        if (analyticsResult.status === 'fulfilled' && analyticsResult.value) {
          const analyticsPayload = analyticsResult.value as any
          const analyticsItems = Array.isArray(analyticsPayload?.data)
            ? analyticsPayload.data
            : Array.isArray(analyticsPayload)
              ? analyticsPayload
              : []

          const series = analyticsItems.map((item: any) => {
            const date = new Date(item.timestamp)
            let label = ''

            if (timeframe === 'week') {
              // Para semana, mostrar dia da semana + data
              label = format(date, 'EEE dd/MM', { locale: ptBR })
            } else if (timeframe === 'day') {
              // Para dia, apenas data
              label = format(date, 'dd/MM', { locale: ptBR })
            } else if (timeframe === 'month') {
              // Para mês, nome do mês em português
              const monthName = format(date, 'MMM', { locale: ptBR })
              label = monthName.charAt(0).toUpperCase() + monthName.slice(1)
            } else {
              // Para ano
              label = format(date, 'yyyy', { locale: ptBR })
            }

            return {
              label,
              complaints: item.usage?.complaints ?? 0,
              documents: item.usage?.documents ?? 0,
            }
          })
          setAnalyticsSeries(series)
        } else if (analyticsResult.status === 'rejected') {
          console.error('❌ Erro ao carregar analytics:', analyticsResult.reason)
        }

        if (topPlansResult.status === 'fulfilled' && topPlansResult.value) {
          setTopPlans(topPlansResult.value.slice(0, 4))
        } else if (topPlansResult.status === 'rejected') {
          console.error('❌ Erro ao carregar top plans:', topPlansResult.reason)
        }

        if (financialResult.status === 'fulfilled' && financialResult.value) {
          const mom = (financialResult.value as any)?.financial?.revenue?.growth?.mom
          setFinancialGrowth(typeof mom === 'number' ? Math.round(mom * 10) / 10 : null)
        } else if (financialResult.status === 'rejected') {
          console.error('❌ Erro ao carregar financial metrics:', financialResult.reason)
        }
      } catch (e) {
        console.error('Erro geral ao carregar dados do admin:', e)
        // Não fazer nada que possa causar logout
      } finally {
        if (mounted) setIsLoading(false)
      }
    }
    load()
    return () => {
      mounted = false
    }
  }, [timeframe])

  return (
    <AdminLayout
      title="Dashboard Administrativo"
      subtitle="Visão geral do sistema e métricas principais"
    >
      {hasError && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-red-800 dark:text-red-200 text-sm">
            ⚠️ Erro ao carregar dados do dashboard. Verifique se você está logado como SUPER_ADMIN e se o backend está rodando.
            Abra o console do navegador (F12) para mais detalhes.
          </p>
        </div>
      )}
      <div className="space-y-8">
        {/* Stats Grid (usage-style cards with change indicator) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat, idx) => {
            const Icon = stat.icon
            const bgColors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500']
            const bgColor = bgColors[idx % bgColors.length]
            const isPositive = stat.changeType === 'positive'
            return (
              <div
                key={stat.name}
                className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg"
              >
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <div
                          className={`w-8 h-8 ${bgColor} rounded-md flex items-center justify-center`}
                        >
                          <Icon className="h-4 w-4 text-white" aria-hidden="true" />
                        </div>
                      </div>
                      <div className="ml-5 flex-1 min-w-0">
                        <dl>
                          <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                            {stat.name}
                          </dt>
                          <dd className="text-lg font-medium text-gray-900 dark:text-white">
                            {stat.value}
                          </dd>
                        </dl>
                      </div>
                    </div>
                    <div
                      className={`ml-3 flex items-center text-sm font-medium ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
                    >
                      {isPositive ? (
                        <ArrowTrendingUpIcon className="h-4 w-4 mr-1" />
                      ) : (
                        <ArrowTrendingDownIcon className="h-4 w-4 mr-1" />
                      )}
                      {stat.change}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Activity Overview Chart */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Atividade do Sistema
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimeframe('week')}
                  className={`px-3 py-1.5 rounded-full text-xs border ${timeframe === 'week' ? 'bg-blue-600 text-white border-blue-600' : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600'}`}
                >
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => setTimeframe('month')}
                  className={`px-3 py-1.5 rounded-full text-xs border ${timeframe === 'month' ? 'bg-blue-600 text-white border-blue-600' : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600'}`}
                >
                  Mês
                </button>
                <button
                  type="button"
                  onClick={() => setTimeframe('year')}
                  className={`px-3 py-1.5 rounded-full text-xs border ${timeframe === 'year' ? 'bg-blue-600 text-white border-blue-600' : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600'}`}
                >
                  Ano
                </button>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analyticsSeries} barGap={6}>
                  <XAxis
                    dataKey="label"
                    stroke="#9CA3AF"
                    tickLine={false}
                    axisLine={{ stroke: '#374151' }}
                  />
                  <YAxis stroke="#9CA3AF" tickLine={false} axisLine={{ stroke: '#374151' }} />
                  <Tooltip
                    cursor={{ fill: 'rgba(59,130,246,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#111827',
                      border: '1px solid #374151',
                      color: '#F9FAFB',
                    }}
                    labelFormatter={(value) => `Período: ${value}`}
                    formatter={(value: number, name: string) => {
                      const label = name === 'Documentos' ? 'Documentos' : 'Reclamações'
                      return [value, label]
                    }}
                  />
                  <Legend
                    formatter={(value: string) => {
                      return value === 'Documentos' ? 'Documentos' : 'Reclamações'
                    }}
                  />
                  <Bar dataKey="documents" name="Documentos" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="complaints"
                    name="Reclamações"
                    fill="#ec4899"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Plan Adoption Donut */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Adoção por Plano
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topPlans.map((p) => ({ name: translatePlanName(p.planName), value: p.totalTenants }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      label={(entry) => entry.name}
                    >
                      {topPlans.map((entry) => (
                        <Cell
                          key={`cell-${entry.planName}`}
                          fill={
                            ['#3b82f6', '#8b5cf6', '#ec4899', '#eab308'][
                            topPlans.findIndex((p) => p.planName === entry.planName) % 4
                            ]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111827',
                        border: '1px solid #374151',
                        color: '#F9FAFB',
                      }}
                      formatter={(value: number, name: string) => {
                        const total = topPlans.reduce((s, c) => s + c.totalTenants, 0) || 1
                        const pct = Math.round((value / total) * 1000) / 10
                        return [`${value} clínicas (${pct}%)`, `Plano ${name}`]
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3">
                {topPlans.map((p, idx) => {
                  const total = topPlans.reduce((s, c) => s + c.totalTenants, 0) || 1
                  const pct = Math.round((p.totalTenants / total) * 1000) / 10
                  const color = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-yellow-500'][
                    idx % 4
                  ]
                  return (
                    <div key={p.planName} className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className={`w-3 h-3 rounded-full ${color} mr-2`} />
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {translatePlanName(p.planName)}
                        </span>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {pct}%
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Cards de Planos e Métricas */}
        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-2">
          {/* Top Plans */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Planos Mais Populares
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {topPlans.map((plan, index) => (
                  <div
                    key={plan.planName}
                    className="flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-center min-w-0">
                      <div className="flex-shrink-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium ${index === 0
                            ? 'bg-yellow-500'
                            : index === 1
                              ? 'bg-gray-400'
                              : 'bg-orange-500'
                            }`}
                        >
                          {index + 1}
                        </div>
                      </div>
                      <div className="ml-4 min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          Plano {translatePlanName(plan.planName)}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                          {plan.totalTenants} clínicas
                        </p>
                      </div>
                    </div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white shrink-0 whitespace-nowrap">
                      {plan.totalTenants}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Usage Metrics */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">Métricas de Uso</h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-sm text-gray-500 dark:text-gray-400 truncate">
                    Total de Usuários
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white shrink-0 whitespace-nowrap">
                    {statsApi?.totalUsers ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-sm text-gray-500 dark:text-gray-400 truncate">
                    Reclamações
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white shrink-0 whitespace-nowrap">
                    {statsApi?.totalComplaints ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 min-w-0">
                  <span className="text-sm text-gray-500 dark:text-gray-400 truncate">
                    Documentos
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white shrink-0 whitespace-nowrap">
                    {statsApi?.totalDocuments ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
