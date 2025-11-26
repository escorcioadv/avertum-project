import {
  ChartBarIcon,
  CpuChipIcon,
  ServerIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { AdminLayout } from '../layouts'
import { apiClient } from '../services/api'

interface TenantUsageData {
  tenantId: string
  tenantName: string
  activeUsers: number
  totalComplaints: number
  completedComplaints: number
  generatedDocuments: number
  storageUsed: number
}

export const AdminUsagePage: React.FC = () => {
  const [tenantsUsage, setTenantsUsage] = useState<TenantUsageData[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUsageData = async () => {
    try {
      setIsLoading(true)
      setError(null)

      // Buscar dados dos tenants
      const tenantsResponse = await apiClient.get<{ success: boolean; data: { tenants: any[]; pagination: any } }>('/admin/tenants')
      const tenants = tenantsResponse.data.data.tenants || []

      // Buscar métricas de cada tenant
      const usageData: TenantUsageData[] = await Promise.all(
        tenants.map(async (tenant) => {
          try {
            // Buscar estatísticas específicas do tenant
            const [complaintsCount, completedComplaints, documentsCount, usersCount] = await Promise.all([
              apiClient.get<{ success: boolean; data: number }>(`/admin/tenants/${tenant.id}/complaints/count`).catch(() => ({ data: { success: false, data: 0 } })),
              apiClient.get<{ success: boolean; data: number }>(`/admin/tenants/${tenant.id}/complaints/completed/count`).catch(() => ({ data: { success: false, data: 0 } })),
              apiClient.get<{ success: boolean; data: number }>(`/admin/tenants/${tenant.id}/documents/count`).catch(() => ({ data: { success: false, data: 0 } })),
              apiClient.get<{ success: boolean; data: number }>(`/admin/tenants/${tenant.id}/users/count`).catch(() => ({ data: { success: false, data: 0 } })),
            ])

            return {
              tenantId: tenant.id,
              tenantName: tenant.name,
              activeUsers: usersCount.data.data || 0,
              totalComplaints: complaintsCount.data.data || 0,
              completedComplaints: completedComplaints.data.data || 0,
              generatedDocuments: documentsCount.data.data || 0,
              storageUsed: 0, // TODO: implementar cálculo de storage
            }
          } catch (error) {
            console.error(`Erro ao buscar dados do tenant ${tenant.id}:`, error)
            return {
              tenantId: tenant.id,
              tenantName: tenant.name,
              activeUsers: 0,
              totalComplaints: 0,
              completedComplaints: 0,
              generatedDocuments: 0,
              storageUsed: 0,
            }
          }
        })
      )

      setTenantsUsage(usageData)
    } catch (error) {
      console.error('Erro ao buscar dados de uso:', error)
      setError('Erro ao carregar dados. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchUsageData()
  }, [])

  // Calculate aggregated metrics from real data
  const aggregatedMetrics = tenantsUsage.reduce(
    (acc, tenant) => ({
      activeUsers: acc.activeUsers + tenant.activeUsers,
      totalComplaints: acc.totalComplaints + tenant.totalComplaints,
      completedComplaints: acc.completedComplaints + tenant.completedComplaints,
      generatedDocuments: acc.generatedDocuments + tenant.generatedDocuments,
      storageUsed: acc.storageUsed + tenant.storageUsed,
    }),
    {
      activeUsers: 0,
      totalComplaints: 0,
      completedComplaints: 0,
      generatedDocuments: 0,
      storageUsed: 0,
    }
  )

  const completionRate = aggregatedMetrics.totalComplaints > 0
    ? ((aggregatedMetrics.completedComplaints / aggregatedMetrics.totalComplaints) * 100).toFixed(1)
    : '0'

  const storageEfficiency = aggregatedMetrics.generatedDocuments > 0
    ? (aggregatedMetrics.storageUsed / aggregatedMetrics.generatedDocuments).toFixed(2)
    : '0'

  if (isLoading) {
    return (
      <AdminLayout
        title="Métricas de Uso"
        subtitle="Monitore o uso de recursos e performance do sistema"
      >
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Carregando dados...</p>
          </div>
        </div>
      </AdminLayout>
    )
  }

  if (error) {
    return (
      <AdminLayout
        title="Métricas de Uso"
        subtitle="Monitore o uso de recursos e performance do sistema"
      >
        <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-md">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          <button
            onClick={fetchUsageData}
            className="mt-2 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-500"
          >
            Tentar novamente
          </button>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout
      title="Métricas de Uso"
      subtitle="Monitore o uso de recursos e performance do sistema"
    >
      <div className="space-y-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                    <UserGroupIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Usuários Ativos
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.activeUsers.toLocaleString('pt-BR')}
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
                  <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                    <ChartBarIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Taxa de Resolução
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {completionRate}%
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
                  <div className="w-8 h-8 bg-purple-500 rounded-md flex items-center justify-center">
                    <ServerIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Documentos Gerados
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.generatedDocuments.toLocaleString('pt-BR')}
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
                  <div className="w-8 h-8 bg-orange-500 rounded-md flex items-center justify-center">
                    <CpuChipIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Total de Reclamações
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.totalComplaints.toLocaleString('pt-BR')}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Indicators */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Efficiency Metrics */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Indicadores de Eficiência
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Documentos por Usuário</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {aggregatedMetrics.activeUsers > 0 ? (aggregatedMetrics.generatedDocuments / aggregatedMetrics.activeUsers).toFixed(1) : '0'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Reclamações por Usuário</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {aggregatedMetrics.activeUsers > 0 ? (aggregatedMetrics.totalComplaints / aggregatedMetrics.activeUsers).toFixed(1) : '0'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Taxa de Conclusão</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {completionRate}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Total de Tenants</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {tenantsUsage.length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Usage Summary */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Resumo de Uso
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-500 dark:text-gray-400">Reclamações Resolvidas</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.completedComplaints} / {aggregatedMetrics.totalComplaints}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
                    <div
                      className="bg-green-600 h-2 rounded-full transition-all"
                      style={{ width: `${completionRate}%` }}
                    ></div>
                  </div>
                </div>
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Usuários Ativos</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.activeUsers}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Documentos Gerados</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.generatedDocuments}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">Reclamações Totais</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {aggregatedMetrics.totalComplaints}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Simple Usage Charts */}
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Visão Geral de Uso por Tenant
            </h3>
          </div>
          <div className="p-6">
            {tenantsUsage.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Nenhum tenant encontrado
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {tenantsUsage.map((tenant) => (
                  <div key={tenant.tenantId} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium text-gray-900 dark:text-white">
                        {tenant.tenantName}
                      </h4>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        ID: {tenant.tenantId}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Usuários:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.activeUsers}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Reclamações:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.totalComplaints}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Documentos:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.generatedDocuments}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Resolvidas:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.completedComplaints}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Taxa Resolução:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.totalComplaints > 0
                            ? ((tenant.completedComplaints / tenant.totalComplaints) * 100).toFixed(1)
                            : '0'}%
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-500 dark:text-gray-400">Storage:</span>
                        <span className="ml-2 font-medium text-gray-900 dark:text-white">
                          {tenant.storageUsed.toFixed(1)} GB
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}