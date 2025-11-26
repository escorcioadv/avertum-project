import {
  BuildingOffice2Icon,
  EnvelopeIcon,
  PhoneIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  ChartBarIcon,
  UserGroupIcon,
  DocumentTextIcon,
  ServerIcon,
} from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { tenantApi, type Tenant } from '../services/tenant-api'
import toast from 'react-hot-toast'
import { getSubscriptionStatusConfig } from '../utils/subscription-status'

interface TenantUsage {
  users: number
  complaints: number
  documents: number
  storage: number
}

interface TenantLimits {
  usuarios?: number
  reclamacoes_mes?: number
  documentos_mes?: number
  armazenamento_gb?: number
}

export function TenantPage() {
  const { user } = useAuth()
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [usage, setUsage] = useState<TenantUsage | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTenantData()
  }, [])

  const loadTenantData = async () => {
    try {
      setLoading(true)

      // Buscar dados do tenant
      const [tenantData, usageData] = await Promise.all([
        tenantApi.getCurrentTenant(),
        tenantApi.getCurrentTenantUsage().catch(() => ({
          users: 0,
          complaints: 0,
          documents: 0,
          storage: 0,
        })),
      ])

      setTenant(tenantData)
      setUsage(usageData)
    } catch (error: any) {
      console.error('Erro ao carregar dados do tenant:', error)

      // Check if error is because user has no tenant (e.g., SUPER_ADMIN)
      if (error?.response?.data?.code === 'NO_TENANT' || error?.response?.status === 404) {
        // Don't show toast error for users without tenant - will show a message in UI
        console.log('User is not associated with any tenant')
      } else {
        toast.error('Erro ao carregar informações da clínica')
      }
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (subscriptionStatus: string) => {
    const statusConfig = getSubscriptionStatusConfig(subscriptionStatus as any)

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${statusConfig.color}`}
        title={statusConfig.description}
      >
        <span className="text-base leading-none">{statusConfig.icon}</span>
        {statusConfig.label}
      </span>
    )
  }

  const getPlanLabel = (plan: string) => {
    const planMap = {
      basic: 'Básico',
      standard: 'Padrão',
      premium: 'Premium',
      enterprise: 'Enterprise',
    }
    return planMap[plan as keyof typeof planMap] || plan
  }

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${Math.round(bytes / Math.pow(k, i) * 100) / 100} ${sizes[i]}`
  }

  const getUsagePercentage = (used: number, limit: number) => {
    if (limit === 0 || limit === -1) return 0
    return Math.min(Math.round((used / limit) * 100), 100)
  }

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500 dark:bg-red-600'
    if (percentage >= 75) return 'bg-yellow-500 dark:bg-yellow-600'
    return 'bg-green-500 dark:bg-green-600'
  }

  if (loading) {
    return (
      <DashboardLayout title="Minha Clínica" subtitle="Carregando..." className="max-w-5xl">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
        </div>
      </DashboardLayout>
    )
  }

  if (!tenant) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="max-w-7xl mx-auto">
          <div className="group relative w-full h-full">
            {/* Rotating blur background */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
              <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
            </div>

            {/* Border gradient */}
            <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

            {/* Card */}
            <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-8 flex flex-col h-full">
                {/* Header */}
                <div className="mb-6">
                  <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    <span>Avertum / Minha Clínica</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                        Minha Clínica
                      </h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Informações e uso da sua clínica odontológica
                      </p>
                    </div>
                  </div>
                </div>

                {/* No Tenant Message */}
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center max-w-md">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <BuildingOffice2Icon className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Nenhuma Clínica Associada
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                      Você não está associado a nenhuma clínica no momento. Esta página é destinada a usuários que fazem parte de uma clínica.
                    </p>
                    {user?.role === 'SUPER_ADMIN' && (
                      <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                        <p className="text-sm text-blue-700 dark:text-blue-300">
                          Como <strong>Super Administrador</strong>, você pode gerenciar todas as clínicas do sistema através do painel de administração.
                        </p>
                        <a
                          href="/admin/tenants"
                          className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                        >
                          Ver Todas as Clínicas
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const limits = tenant.planLimits as TenantLimits || {}

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto">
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
            <div className="relative p-8 flex flex-col h-full">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Avertum / Minha Clínica</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Minha Clínica
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Informações e uso da sua clínica odontológica
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                {/* Informações da Clínica */}
                <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg border border-gray-200/60 dark:border-gray-700/60 p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Informações da Clínica
                    </h3>
                    {getStatusBadge(tenant.subscriptionStatus)}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                        <BuildingOffice2Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Nome</p>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{tenant.name}</p>
                      </div>
                    </div>

                    {tenant.cnpj && (
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                          <DocumentTextIcon className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">CNPJ</p>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">{tenant.cnpj}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <EnvelopeIcon className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Email</p>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{tenant.emailAdmin || tenant.email}</p>
                      </div>
                    </div>

                    {tenant.phone && (
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                          <PhoneIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                        </div>
                        <div>
                          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Telefone</p>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">{tenant.phone}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                        <ChartBarIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Plano</p>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{getPlanLabel(tenant.plan)}</p>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Uso e Limites */}
                {usage && (
                  <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg border border-gray-200/60 dark:border-gray-700/60 p-6">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                      Uso e Limites do Plano
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Usuários */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <UserGroupIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Usuários</span>
                          </div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {usage.users} / {limits.usuarios || '∞'}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all ${getUsageColor(getUsagePercentage(usage.users, limits.usuarios || -1))}`}
                            style={{ width: `${getUsagePercentage(usage.users, limits.usuarios || -1)}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {getUsagePercentage(usage.users, limits.usuarios || -1)}% utilizado
                        </p>
                      </div>

                      {/* Reclamações */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <DocumentTextIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Reclamações/mês</span>
                          </div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {usage.complaints} / {limits.reclamacoes_mes || '∞'}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all ${getUsageColor(getUsagePercentage(usage.complaints, limits.reclamacoes_mes || -1))}`}
                            style={{ width: `${getUsagePercentage(usage.complaints, limits.reclamacoes_mes || -1)}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {getUsagePercentage(usage.complaints, limits.reclamacoes_mes || -1)}% utilizado
                        </p>
                      </div>

                      {/* Documentos */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <DocumentTextIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Documentos/mês</span>
                          </div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {usage.documents} / {limits.documentos_mes || '∞'}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all ${getUsageColor(getUsagePercentage(usage.documents, limits.documentos_mes || -1))}`}
                            style={{ width: `${getUsagePercentage(usage.documents, limits.documentos_mes || -1)}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {getUsagePercentage(usage.documents, limits.documentos_mes || -1)}% utilizado
                        </p>
                      </div>

                      {/* Armazenamento */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <ServerIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Armazenamento</span>
                          </div>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {formatBytes(usage.storage)} / {limits.armazenamento_gb ? `${limits.armazenamento_gb} GB` : '∞'}
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all ${getUsageColor(getUsagePercentage(usage.storage / (1024 * 1024 * 1024), limits.armazenamento_gb || -1))}`}
                            style={{ width: `${getUsagePercentage(usage.storage / (1024 * 1024 * 1024), limits.armazenamento_gb || -1)}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {getUsagePercentage(usage.storage / (1024 * 1024 * 1024), limits.armazenamento_gb || -1)}% utilizado
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Avisos */}
                {tenant.status === 'SUSPENDED' && tenant.suspensionReason && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <XCircleIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-medium text-yellow-800 dark:text-yellow-200 mb-1">
                          Clínica Suspensa
                        </h4>
                        <p className="text-sm text-yellow-700 dark:text-yellow-300">
                          {tenant.suspensionReason}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default TenantPage
