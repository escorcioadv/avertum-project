// Serviço de Gestão de Notificações

import type { PrismaClient } from '@/generated/prisma'
import type {
  Notification,
  NotificationType,
  NotificationStatus,
  Priority,
  CreateNotificationRequest,
  UpdateNotificationRequest,
  NotificationListRequest,
  NotificationListResponse,
  NotificationDetailResponse,
  CreateNotificationResponse,
  UpdateNotificationResponse,
  NotificationStatsResponse,
  BulkNotificationActionRequest,
  BulkNotificationActionResponse,
  SendNotificationRequest,
  SendNotificationResponse
} from './notification-types'

export class NotificationService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // CRUD BÁSICO
  // ================================

  async createNotification(tenantId: string, data: CreateNotificationRequest): Promise<CreateNotificationResponse> {
    try {
      // Verificar se usuário existe (se fornecido)
      if (data.userId) {
        const user = await this.prisma.user.findFirst({
          where: { id: data.userId, tenantId }
        })

        if (!user) {
          throw new Error('Usuário não encontrado')
        }
      }

      const notification = await this.prisma.notification.create({
        data: {
          tenantId,
          userId: data.userId,
          title: data.title,
          message: data.message,
          type: data.type,
          priority: data.priority || 'MEDIA',
          data: data.data || {},
          actionUrl: data.actionUrl,
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined
        },
        include: {
          user: {
            select: { id: true, name: true, email: true }
          }
        }
      })

      // Enviar via WebSocket se disponível
      await this.sendRealTimeNotification(notification)

      return {
        success: true,
        data: this.formatNotification(notification)
      }
    } catch (error) {
      throw new Error(`Erro ao criar notificação: ${error.message}`)
    }
  }

  async updateNotification(notificationId: string, tenantId: string, data: UpdateNotificationRequest): Promise<UpdateNotificationResponse> {
    try {
      // Verificar se notificação existe e pertence ao tenant
      const existingNotification = await this.prisma.notification.findFirst({
        where: { id: notificationId, tenantId }
      })

      if (!existingNotification) {
        throw new Error('Notificação não encontrada')
      }

      const updatedData: any = {}

      if (data.status !== undefined) {
        updatedData.status = data.status
        // Se marcando como lida, definir readAt
        if (data.status === 'READ' && !existingNotification.readAt) {
          updatedData.readAt = new Date()
        }
      }

      if (data.readAt !== undefined) {
        updatedData.readAt = data.readAt ? new Date(data.readAt) : null
      }

      const notification = await this.prisma.notification.update({
        where: { id: notificationId },
        data: updatedData,
        include: {
          user: {
            select: { id: true, name: true, email: true }
          }
        }
      })

      return {
        success: true,
        data: this.formatNotification(notification)
      }
    } catch (error) {
      throw new Error(`Erro ao atualizar notificação: ${error.message}`)
    }
  }

  async deleteNotification(notificationId: string, tenantId: string): Promise<void> {
    try {
      // Verificar se notificação existe e pertence ao tenant
      const notification = await this.prisma.notification.findFirst({
        where: { id: notificationId, tenantId }
      })

      if (!notification) {
        throw new Error('Notificação não encontrada')
      }

      await this.prisma.notification.delete({
        where: { id: notificationId }
      })
    } catch (error) {
      throw new Error(`Erro ao excluir notificação: ${error.message}`)
    }
  }

  // ================================
  // LISTAGEM E BUSCA
  // ================================

  async listNotifications(tenantId: string, filters: NotificationListRequest = {}): Promise<NotificationListResponse> {
    try {
      const page = filters.page || 1
      const limit = Math.min(filters.limit || 20, 100)
      const offset = (page - 1) * limit

      const where: any = { tenantId }

      // Filtros
      if (filters.status) {
        where.status = filters.status
      }

      if (filters.type) {
        where.type = filters.type
      }

      if (filters.priority) {
        where.priority = filters.priority
      }

      if (filters.userId) {
        where.userId = filters.userId
      }

      if (filters.startDate || filters.endDate) {
        where.createdAt = {}
        if (filters.startDate) {
          where.createdAt.gte = new Date(filters.startDate)
        }
        if (filters.endDate) {
          where.createdAt.lte = new Date(filters.endDate)
        }
      }

      // Excluir notificações expiradas
      where.OR = [
        { expiresAt: null },
        { expiresAt: { gt: new Date() } }
      ]

      // Ordenação por criação (mais recentes primeiro)
      const orderBy = { createdAt: 'desc' as const }

      const [notifications, total, unreadCount] = await Promise.all([
        this.prisma.notification.findMany({
          where,
          orderBy,
          skip: offset,
          take: limit,
          include: {
            user: {
              select: { id: true, name: true, email: true }
            }
          }
        }),
        this.prisma.notification.count({ where }),
        this.prisma.notification.count({
          where: { ...where, status: 'UNREAD' }
        })
      ])

      return {
        success: true,
        data: {
          notifications: notifications.map(this.formatNotification),
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          },
          unreadCount
        }
      }
    } catch (error) {
      throw new Error(`Erro ao listar notificações: ${error.message}`)
    }
  }

  async getNotificationById(notificationId: string, tenantId: string): Promise<NotificationDetailResponse> {
    try {
      const notification = await this.prisma.notification.findFirst({
        where: { id: notificationId, tenantId },
        include: {
          user: {
            select: { id: true, name: true, email: true }
          }
        }
      })

      if (!notification) {
        throw new Error('Notificação não encontrada')
      }

      // Verificar se não está expirada
      if (notification.expiresAt && notification.expiresAt < new Date()) {
        throw new Error('Notificação expirada')
      }

      return {
        success: true,
        data: this.formatNotification(notification)
      }
    } catch (error) {
      throw new Error(`Erro ao buscar notificação: ${error.message}`)
    }
  }

  // ================================
  // ESTATÍSTICAS
  // ================================

  async getNotificationStats(tenantId: string): Promise<NotificationStatsResponse> {
    try {
      const now = new Date()
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

      const [
        total,
        unread,
        read,
        archived,
        todayCount,
        weekCount,
        monthCount
      ] = await Promise.all([
        this.prisma.notification.count({ where: { tenantId } }),
        this.prisma.notification.count({ where: { tenantId, status: 'UNREAD' } }),
        this.prisma.notification.count({ where: { tenantId, status: 'READ' } }),
        this.prisma.notification.count({ where: { tenantId, status: 'ARCHIVED' } }),
        this.prisma.notification.count({
          where: {
            tenantId,
            createdAt: { gte: today }
          }
        }),
        this.prisma.notification.count({
          where: {
            tenantId,
            createdAt: { gte: weekAgo }
          }
        }),
        this.prisma.notification.count({
          where: {
            tenantId,
            createdAt: { gte: monthAgo }
          }
        })
      ])

      // Estatísticas por tipo
      const typeStats = await this.prisma.notification.groupBy({
        by: ['type'],
        where: { tenantId },
        _count: { type: true }
      })

      const byType = typeStats.map(stat => ({
        type: stat.type as NotificationType,
        count: stat._count.type
      }))

      // Estatísticas por prioridade
      const priorityStats = await this.prisma.notification.groupBy({
        by: ['priority'],
        where: { tenantId },
        _count: { priority: true }
      })

      const byPriority = priorityStats.map(stat => ({
        priority: stat.priority as Priority,
        count: stat._count.priority
      }))

      return {
        success: true,
        data: {
          total,
          unread,
          read,
          archived,
          byType,
          byPriority,
          todayCount,
          weekCount,
          monthCount
        }
      }
    } catch (error) {
      throw new Error(`Erro ao calcular estatísticas: ${error.message}`)
    }
  }

  // ================================
  // AÇÕES EM MASSA
  // ================================

  async bulkAction(tenantId: string, data: BulkNotificationActionRequest): Promise<BulkNotificationActionResponse> {
    try {
      const results = {
        processed: data.notificationIds.length,
        successful: 0,
        failed: 0,
        errors: [] as Array<{ notificationId: string; error: string }>
      }

      for (const notificationId of data.notificationIds) {
        try {
          switch (data.action) {
            case 'markAsRead':
              await this.updateNotification(notificationId, tenantId, {
                status: 'READ',
                readAt: new Date().toISOString()
              })
              break
            case 'markAsUnread':
              await this.updateNotification(notificationId, tenantId, {
                status: 'UNREAD',
                readAt: undefined
              })
              break
            case 'archive':
              await this.updateNotification(notificationId, tenantId, {
                status: 'ARCHIVED'
              })
              break
            case 'delete':
              await this.deleteNotification(notificationId, tenantId)
              break
            default:
              throw new Error('Ação não suportada')
          }
          results.successful++
        } catch (error) {
          results.failed++
          results.errors.push({
            notificationId,
            error: error.message
          })
        }
      }

      return {
        success: true,
        data: results
      }
    } catch (error) {
      throw new Error(`Erro na ação em massa: ${error.message}`)
    }
  }

  // ================================
  // ENVIO DE NOTIFICAÇÕES
  // ================================

  async sendNotification(data: SendNotificationRequest): Promise<SendNotificationResponse> {
    try {
      let userIds: string[] = []

      if (data.broadcast && data.tenantId) {
        // Enviar para todos os usuários do tenant
        const users = await this.prisma.user.findMany({
          where: { tenantId: data.tenantId },
          select: { id: true }
        })
        userIds = users.map(user => user.id)
      } else if (data.userIds) {
        userIds = data.userIds
      } else if (data.tenantId) {
        // Enviar para admins do tenant
        const users = await this.prisma.user.findMany({
          where: {
            tenantId: data.tenantId,
            role: { in: ['ADMIN', 'SUPER_ADMIN'] }
          },
          select: { id: true }
        })
        userIds = users.map(user => user.id)
      } else {
        throw new Error('É necessário especificar destinatários')
      }

      const notificationIds: string[] = []
      let sent = 0
      let failed = 0

      for (const userId of userIds) {
        try {
          const user = await this.prisma.user.findUnique({
            where: { id: userId }
          })

          if (!user) {
            failed++
            continue
          }

          const notification = await this.createNotification(user.tenantId || data.tenantId!, {
            userId,
            title: data.title,
            message: data.message,
            type: data.type,
            priority: data.priority,
            data: data.data,
            actionUrl: data.actionUrl
          })

          notificationIds.push(notification.data.id)
          sent++

          // Enviar por outros canais se especificado
          if (data.channels) {
            await this.sendToChannels(user, data, data.channels)
          }
        } catch (error) {
          failed++
        }
      }

      return {
        success: true,
        data: {
          sent,
          failed,
          notificationIds
        }
      }
    } catch (error) {
      throw new Error(`Erro ao enviar notificações: ${error.message}`)
    }
  }

  // ================================
  // LIMPEZA AUTOMÁTICA
  // ================================

  async cleanupExpiredNotifications(): Promise<number> {
    try {
      const result = await this.prisma.notification.deleteMany({
        where: {
          expiresAt: {
            lt: new Date()
          }
        }
      })

      return result.count
    } catch (error) {
      throw new Error(`Erro ao limpar notificações expiradas: ${error.message}`)
    }
  }

  // ================================
  // HELPERS PRIVADOS
  // ================================

  private formatNotification(notification: any): Notification {
    return {
      id: notification.id,
      tenantId: notification.tenantId,
      userId: notification.userId,
      title: notification.title,
      message: notification.message,
      type: notification.type as NotificationType,
      status: notification.status as NotificationStatus,
      priority: notification.priority as Priority,
      data: notification.data || {},
      actionUrl: notification.actionUrl,
      expiresAt: notification.expiresAt,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
      updatedAt: notification.updatedAt
    }
  }

  private async sendRealTimeNotification(notification: any): Promise<void> {
    try {
      // TEMPORARILY DISABLED: Integração com WebSocket (se disponível)
      // const { getWebSocketService } = await import('@/services/websocket-service')
      // const wsService = getWebSocketService()

      // if (wsService) {
      //   await wsService.sendNotification({
      //     type: 'notification',
      //     title: notification.title,
      //     message: notification.message,
      //     data: notification,
      //     targetUsers: notification.userId ? [notification.userId] : undefined
      //   })
      // }
    } catch (error) {
      // WebSocket não disponível ou erro - não é crítico
      console.warn('WebSocket notification failed:', error.message)
    }
  }

  private async sendToChannels(user: any, data: SendNotificationRequest, channels: string[]): Promise<void> {
    try {
      for (const channel of channels) {
        switch (channel) {
          case 'email':
            // TODO: Implementar envio por email
            break
          case 'sms':
            // TODO: Implementar envio por SMS
            break
          case 'push':
            // TODO: Implementar push notifications
            break
          default:
            // Canal 'app' já foi enviado via createNotification
            break
        }
      }
    } catch (error) {
      // Não crítico - notificação in-app já foi enviada
      console.warn('External channel notification failed:', error.message)
    }
  }
}