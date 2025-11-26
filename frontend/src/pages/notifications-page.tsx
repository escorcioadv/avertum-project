import {
  BellIcon,
  CheckIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  TrashIcon
} from '@heroicons/react/24/outline'
import { useState, useEffect } from 'react'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { apiClient } from '../services/api'
import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '../components/ui/select'

interface Notification {
  id: string
  title: string
  message: string
  type: string
  status: 'UNREAD' | 'READ' | 'ARCHIVED'
  priority: 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE'
  createdAt: string
  readAt?: string
  actionUrl?: string
}

export function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)

  // Carregar notificações
  useEffect(() => {
    loadNotifications()
  }, [filter, typeFilter])

  const loadNotifications = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()

      if (filter === 'unread') params.append('status', 'UNREAD')
      else if (filter === 'read') params.append('status', 'READ')

      if (typeFilter !== 'all') params.append('type', typeFilter)

      const response = await apiClient.get(`/my/notifications?${params.toString()}`)
      const payload = (response as any)?.data

      if (payload?.success) {
        setNotifications(payload.data?.notifications ?? [])
        setUnreadCount(payload.data?.unreadCount ?? 0)
      }
    } catch (error) {
      console.error('Erro ao carregar notificações:', error)
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (id: string) => {
    try {
      await apiClient.patch(`/my/notifications/${id}/read`)
      setNotifications(prev =>
        prev.map(notif =>
          notif.id === id ? { ...notif, status: 'READ' as const, readAt: new Date().toISOString() } : notif
        )
      )
      setUnreadCount(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error('Erro ao marcar notificação como lida:', error)
    }
  }

  const markAllAsRead = async () => {
    try {
      await apiClient.post('/my/notifications/mark-all-read')
      await loadNotifications()
    } catch (error) {
      console.error('Erro ao marcar todas como lidas:', error)
    }
  }

  const deleteNotification = async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`)
      setNotifications(prev => prev.filter(notif => notif.id !== id))
      const notification = notifications.find(n => n.id === id)
      if (notification?.status === 'UNREAD') {
        setUnreadCount(prev => Math.max(0, prev - 1))
      }
    } catch (error) {
      console.error('Erro ao excluir notificação:', error)
    }
  }

  const getFilteredNotifications = () => {
    return notifications
  }

  const getNotificationIconColor = (type: string, priority: string) => {
    // SLA warnings/violations em vermelho
    if (type.includes('SLA')) {
      return 'red'
    }

    // Baseado no tipo
    if (type.includes('CREATED')) {
      return 'blue'
    }
    if (type.includes('RESOLVED')) {
      return 'green'
    }
    if (type.includes('UPDATED')) {
      return 'yellow'
    }

    // Fallback: baseado na prioridade
    if (priority === 'URGENTE' || priority === 'ALTA') {
      return 'red'
    }
    return 'blue'
  }

  const getNotificationIcon = (type: string, priority: string) => {
    const color = getNotificationIconColor(type, priority)

    // SLA warnings/violations em vermelho
    if (type.includes('SLA')) {
      return <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />
    }

    // Baseado no tipo
    if (type.includes('CREATED')) {
      return <InformationCircleIcon className="h-5 w-5 text-blue-500" />
    }
    if (type.includes('RESOLVED')) {
      return <CheckIcon className="h-5 w-5 text-green-500" />
    }
    if (type.includes('UPDATED')) {
      return <InformationCircleIcon className="h-5 w-5 text-yellow-500" />
    }

    // Fallback: baseado na prioridade
    if (priority === 'URGENTE' || priority === 'ALTA') {
      return <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />
    }
    return <InformationCircleIcon className="h-5 w-5 text-blue-500" />
  }

  const getBorderColor = (type: string, priority: string) => {
    const color = getNotificationIconColor(type, priority)

    switch (color) {
      case 'red':
        return 'border-l-red-500'
      case 'green':
        return 'border-l-green-500'
      case 'yellow':
        return 'border-l-yellow-500'
      case 'blue':
      default:
        return 'border-l-blue-500'
    }
  }

  const getTypeName = (type: string) => {
    const types: Record<string, string> = {
      COMPLAINT_CREATED: 'Reclamação Criada',
      COMPLAINT_UPDATED: 'Reclamação Atualizada',
      COMPLAINT_RESOLVED: 'Reclamação Resolvida',
      SLA_WARNING: 'Aviso de SLA',
      SLA_VIOLATED: 'SLA Violado'
    }
    return types[type] || type
  }

  const formatTimestamp = (timestamp: string) => {
    try {
      return formatDistanceToNow(new Date(timestamp), {
        addSuffix: true,
        locale: ptBR
      })
    } catch {
      return timestamp
    }
  }

  const filteredNotifications = getFilteredNotifications()

  const actions = (
    <button
      type="button"
      className="btn-secondary inline-flex items-center"
      onClick={markAllAsRead}
      disabled={unreadCount === 0}
    >
      <CheckIcon className="h-4 w-4 mr-2" />
      Marcar todas como lidas
    </button>
  )

  return (
    <DashboardLayout
      title="Central de Notificações"
      subtitle={`${unreadCount} notificação${unreadCount !== 1 ? 'ões' : ''} não lida${unreadCount !== 1 ? 's' : ''}`}
      actions={actions}
      showBreadcrumbs={false}
    >
      <div className="space-y-6">
        {/* Filters */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Filtrar:
                </span>
                <Select value={filter} onValueChange={(value) => setFilter(value as any)}>
                  <SelectTrigger className="border-0 bg-transparent text-sm text-gray-900 dark:text-white focus:ring-0 w-auto px-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="unread">Não lidas</SelectItem>
                    <SelectItem value="read">Lidas</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Tipo:
                </span>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="border-0 bg-transparent text-sm text-gray-900 dark:text-white focus:ring-0 w-auto px-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="COMPLAINT_CREATED">Reclamação Criada</SelectItem>
                    <SelectItem value="COMPLAINT_UPDATED">Reclamação Atualizada</SelectItem>
                    <SelectItem value="COMPLAINT_RESOLVED">Reclamação Resolvida</SelectItem>
                    <SelectItem value="SLA_WARNING">Aviso de SLA</SelectItem>
                    <SelectItem value="SLA_VIOLATED">SLA Violado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="text-sm text-gray-500 dark:text-gray-400">
              {loading ? 'Carregando...' : `${filteredNotifications.length} notificações`}
            </div>
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-3">
          {loading ? (
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-4"></div>
              <p className="text-gray-500 dark:text-gray-400">Carregando notificações...</p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-8 text-center">
              <BellIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Nenhuma notificação encontrada
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                {filter === 'unread' && 'Não há notificações não lidas.'}
                {filter === 'read' && 'Não há notificações lidas.'}
                {filter === 'all' && typeFilter !== 'all' && 'Não há notificações deste tipo.'}
                {filter === 'all' && typeFilter === 'all' && 'Você está em dia com suas notificações!'}
              </p>
            </div>
          ) : (
            filteredNotifications.map((notification) => (
              <div
                key={notification.id}
                className={`bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-4 transition-all border-l-4 ${
                  getBorderColor(notification.type, notification.priority)
                }`}
              >
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0">
                    {getNotificationIcon(notification.type, notification.priority)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className={`text-sm font-medium ${
                          notification.status === 'UNREAD'
                            ? 'text-gray-900 dark:text-white'
                            : 'text-gray-600 dark:text-gray-400'
                        }`}>
                          {notification.title}
                        </h4>
                        <p className={`mt-1 text-sm ${
                          notification.status === 'UNREAD'
                            ? 'text-gray-600 dark:text-gray-300'
                            : 'text-gray-500 dark:text-gray-500'
                        }`}>
                          {notification.message}
                        </p>
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        {notification.status === 'UNREAD' && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                            title="Marcar como lida"
                          >
                            <CheckIcon className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          onClick={() => deleteNotification(notification.id)}
                          className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400"
                          title="Excluir notificação"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-300">
                          {getTypeName(notification.type)}
                        </span>
                        {notification.status === 'UNREAD' && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300">
                            Não lida
                          </span>
                        )}
                        {notification.priority === 'URGENTE' && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300">
                            Urgente
                          </span>
                        )}
                      </div>

                      <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                        <ClockIcon className="h-3 w-3 mr-1" />
                        {formatTimestamp(notification.createdAt)}
                      </div>
                    </div>

                    {notification.actionUrl && (
                      <div className="mt-3">
                        <a
                          href={notification.actionUrl}
                          className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
                        >
                          Ver detalhes →
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
