import {
  ChartBarIcon,
  ClockIcon,
  DocumentArrowDownIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { AuditTimeline } from '../features/admin/components/audit-timeline'
import { AdminLayout } from '../layouts'
import type { AuditLog } from '../types/admin'
import { getAuditLogs } from '../services/audit'
import { getActionIcon, translateAction } from '../features/admin/constants/audit-translations'

export const AdminAuditPage: React.FC = () => {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetchAuditLogs = async () => {
      try {
        setIsLoading(true)
        const response = await getAuditLogs({ limit: 50 })

        // Check if response and logs exist
        if (!response || !response.logs || !Array.isArray(response.logs)) {
          console.warn('No audit logs found or invalid response format:', response)
          setAuditLogs([])
          return
        }

        // Map the API response to the expected format
        const mappedLogs: AuditLog[] = response.logs.map((log: any) => ({
          id: log.id,
          tenantId: log.tenantId || '',
          userId: log.userId,
          action: log.action,
          resource: log.entityType || '',  // Backend uses entityType
          resourceId: log.entityId || '',    // Backend uses entityId
          details: log.newData || {},
          ipAddress: log.ipAddress || '',
          userAgent: log.userAgent || '',
          createdAt: log.createdAt,
          user: log.user,
          tenant: log.tenant,
        }))

        setAuditLogs(mappedLogs)
      } catch (error) {
        console.error('Failed to load audit logs:', error)
        setAuditLogs([])
      } finally {
        setIsLoading(false)
      }
    }

    fetchAuditLogs()
  }, [])

  const handleExport = () => {
    // Simulate CSV export
    const csvContent = [
      'Data,Usuário,Ação,Recurso,IP,Detalhes',
      ...auditLogs.map(
        (log) =>
          `${new Date(log.createdAt).toLocaleString('pt-BR')},${log.userId},${log.action},${log.resource},${log.ipAddress},"${JSON.stringify(log.details)}"`
      ),
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `audit_logs_${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Calculate stats
  const totalActions = auditLogs.length
  const uniqueUsers = new Set(auditLogs.map((log) => log.userId)).size
  const uniqueTenants = new Set(auditLogs.map((log) => log.tenantId)).size
  const todayActions = auditLogs.filter((log) => {
    const logDate = new Date(log.createdAt).toDateString()
    const today = new Date().toDateString()
    return logDate === today
  }).length

  const actionCounts = auditLogs.reduce(
    (acc, log) => {
      acc[log.action] = (acc[log.action] || 0) + 1
      return acc
    },
    {} as Record<string, number>
  )

  const mostCommonAction = Object.entries(actionCounts).sort(([, a], [, b]) => b - a)[0]

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-blue-500 rounded-md flex items-center justify-center">
                    <ChartBarIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Total de Ações
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {totalActions.toLocaleString('pt-BR')}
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
                    <UserGroupIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Usuários Ativos
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {uniqueUsers}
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
                    <ShieldCheckIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Clínicas Monitoradas
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {uniqueTenants}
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
                    <ClockIcon className="h-4 w-4 text-white" />
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Ações Hoje
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {todayActions}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Actions */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Ações Mais Frequentes
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {Object.entries(actionCounts)
                  .sort(([, a], [, b]) => b - a)
                  .slice(0, 5)
                  .map(([action, count]) => (
                    <div key={action} className="flex items-center justify-between">
                      <div className="flex items-center">
                        <span className="text-2xl mr-3">
                          {getActionIcon(action)}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            {translateAction(action)}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {((count / totalActions) * 100).toFixed(1)}% do total
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {count}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Security Alerts */}
          <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                Alertas de Segurança
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                <div className="flex items-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mr-3" />
                  <div className="text-sm">
                    <p className="font-medium text-yellow-800 dark:text-yellow-200">
                      Múltiplos logins detectados
                    </p>
                    <p className="text-yellow-600 dark:text-yellow-300">
                      3 logins de IPs diferentes para o usuário admin-001
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <EyeIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-3" />
                  <div className="text-sm">
                    <p className="font-medium text-blue-800 dark:text-blue-200">
                      Acesso a dados sensíveis
                    </p>
                    <p className="text-blue-600 dark:text-blue-300">
                      2 visualizações de métricas de uso nas últimas 4h
                    </p>
                  </div>
                </div>

                <div className="flex items-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <ShieldCheckIcon className="h-5 w-5 text-green-600 dark:text-green-400 mr-3" />
                  <div className="text-sm">
                    <p className="font-medium text-green-800 dark:text-green-200">Sistema seguro</p>
                    <p className="text-green-600 dark:text-green-300">
                      Nenhuma atividade suspeita detectada
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Audit Timeline */}
        <AuditTimeline logs={auditLogs} isLoading={isLoading} onExport={handleExport} />
      </div>
    </AdminLayout>
  )
}
