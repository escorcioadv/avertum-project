import {
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  UsersIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'
import { useAuth } from '../../contexts/auth-context'
import { dashboardService, type AdminDashboardStats } from '../../services/dashboard'
import { MetricCard } from './metric-card'

export function StatsGrid() {
  const { tenant } = useAuth()
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  // deprecated: uso de mocks na dashboard (2025-10-16)
  // Agora busca dados reais do banco via dashboardService.getAdminStats()
  useEffect(() => {
    dashboardService.getAdminStats()
      .then(data => {
        setStats(data)
        setLoading(false)
      })
      .catch(err => {
        console.error('Erro ao carregar estatísticas:', err)
        setLoading(false)
      })
  }, [])

  // Loading skeleton ou dados não disponíveis
  if (loading) {
    return (
      <div className="space-y-6 sm:space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4"></div>
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-2"></div>
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
        <p className="text-sm text-red-800 dark:text-red-200">
          Erro ao carregar estatísticas. Tente recarregar a página.
        </p>
      </div>
    )
  }

  const mainMetrics = [
    {
      title: 'Total de Reclamações',
      value: stats.totalComplaints || 0,
      icon: <ExclamationTriangleIcon />,
      change: stats.newTenantsThisMonth > 0 ? {
        value: `+${stats.newTenantsThisMonth}`,
        type: 'increase' as const,
      } : undefined,
      description: `${stats.resolvedComplaints || 0} resolvidas`,
    },
    {
      title: 'Documentos Gerados',
      value: stats.totalDocuments || 0,
      icon: <DocumentTextIcon />,
      description: `${stats.pendingDocuments || 0} pendentes`,
    },
    {
      title: 'Score NPS',
      value: stats.averageNPS > 0 ? stats.averageNPS.toFixed(1) : 'N/A',
      icon: <ChartBarIcon />,
      description: 'Média de satisfação',
    },
    {
      title: 'Usuários Ativos',
      value: stats.activeUsers || 0,
      icon: <UsersIcon />,
      description: `${stats.totalUsers || 0} usuários totais`,
    },
  ]

  const detailedMetrics = [
    {
      title: 'Reclamações Resolvidas',
      value: stats.resolvedComplaints || 0,
      icon: <CheckCircleIcon />,
      description: 'Últimos 30 dias',
    },
    {
      title: 'Tenants Ativos',
      value: stats.activeTenants || 0,
      icon: <UsersIcon />,
      description: `${stats.totalTenants || 0} totais`,
    },
    {
      title: 'Documentos Pendentes',
      value: stats.pendingDocuments || 0,
      icon: <XCircleIcon />,
      description: 'Aguardando assinatura',
    },
    {
      title: 'MRR',
      value: `R$ ${(stats.mrr || 0).toFixed(2)}`,
      icon: <ChartBarIcon />,
      description: 'Receita recorrente mensal',
    },
  ]

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Tenant info */}
      {tenant && (
        <div className="bg-gradient-to-r from-primary-50 to-accent-50 dark:from-primary-900/20 dark:to-accent-900/20 rounded-lg p-4 sm:p-6 border border-primary-200 dark:border-primary-800">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
            <div className="flex-1 min-w-0">
              <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white break-words">{tenant.name}</h2>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 break-words">
                Plano {tenant.plan.charAt(0).toUpperCase() + tenant.plan.slice(1)} • Sistema ativo
              </p>
            </div>
            <div className="self-start sm:self-auto">
              <div className="inline-flex items-center px-3 py-1 rounded-full text-xs sm:text-sm font-medium bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300">
                ● Online
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main metrics grid */}
      <div>
        <h3 className="text-base sm:text-lg font-medium text-gray-900 dark:text-white mb-3 sm:mb-4">
          Métricas Principais
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {mainMetrics.map((metric, index) => (
            <MetricCard
              key={metric.title}
              {...metric}
              className={`fade-in fade-in-delay-${index + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Detailed metrics */}
      <div>
        <h3 className="text-base sm:text-lg font-medium text-gray-900 dark:text-white mb-3 sm:mb-4">
          Detalhes Operacionais
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {detailedMetrics.map((metric, index) => (
            <MetricCard
              key={metric.title}
              {...metric}
              className={`fade-in fade-in-delay-${index + 5}`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
