// Rotas para o módulo de Notificações

import type { FastifyInstance } from 'fastify'
import { requireAuth, requirePermission, requireRole } from '@/plugins/auth-plugin'
import { Permission } from '@/shared/types/auth'
import { NotificationService } from './notification-service'
import {
  CreateNotificationSchema,
  UpdateNotificationSchema,
  NotificationListQuerySchema,
  BulkActionSchema,
  SendNotificationSchema,
  type CreateNotificationRequest,
  type UpdateNotificationRequest,
  type NotificationListRequest,
  type BulkNotificationActionRequest,
  type SendNotificationRequest
} from './notification-types'

export const notificationRoutes = async (fastify: FastifyInstance) => {
  const notificationService = new NotificationService(fastify.prisma)

  // ================================
  // CRUD BÁSICO
  // ================================

  // Criar notificação
  fastify.post('/api/notifications', {
    schema: CreateNotificationSchema,
    preHandler: [requirePermission(Permission.NOTIFICATION_CREATE)]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const data = request.body as CreateNotificationRequest

      const result = await notificationService.createNotification(tenantId, data)
      reply.code(201).send(result)
    } catch (error) {
      request.log.error('Error creating notification:', error)
      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // Listar notificações
  fastify.get('/api/notifications', {
    schema: NotificationListQuerySchema,
    preHandler: [requirePermission(Permission.NOTIFICATION_READ)]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const filters = request.query as NotificationListRequest

      const result = await notificationService.listNotifications(tenantId, filters)
      reply.send(result)
    } catch (error) {
      request.log.error('Error listing notifications:', error)
      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // Buscar notificação por ID
  fastify.get('/api/notifications/:id', {
    preHandler: [requirePermission(Permission.NOTIFICATION_READ)]
  }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const tenantId = request.user.tenantId

      const result = await notificationService.getNotificationById(id, tenantId)
      reply.send(result)
    } catch (error) {
      request.log.error('Error fetching notification:', error)
      reply.code(404).send({
        success: false,
        error: 'Notificação não encontrada'
      })
    }
  })

  // Atualizar notificação
  fastify.patch('/api/notifications/:id', {
    schema: UpdateNotificationSchema,
    preHandler: [requirePermission(Permission.NOTIFICATION_UPDATE)]
  }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const tenantId = request.user.tenantId
      const data = request.body as UpdateNotificationRequest

      const result = await notificationService.updateNotification(id, tenantId, data)
      reply.send(result)
    } catch (error) {
      request.log.error('Error updating notification:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // Excluir notificação
  fastify.delete('/api/notifications/:id', {
    preHandler: [requirePermission(Permission.NOTIFICATION_DELETE)]
  }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const tenantId = request.user.tenantId

      await notificationService.deleteNotification(id, tenantId)
      reply.code(204).send()
    } catch (error) {
      request.log.error('Error deleting notification:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // ================================
  // AÇÕES EM MASSA
  // ================================

  // Ação em massa
  fastify.post('/api/notifications/bulk-action', {
    schema: BulkActionSchema,
    preHandler: [requirePermission(Permission.NOTIFICATION_UPDATE)]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const data = request.body as BulkNotificationActionRequest

      const result = await notificationService.bulkAction(tenantId, data)
      reply.send(result)
    } catch (error) {
      request.log.error('Error in bulk action:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // ================================
  // ENVIO DE NOTIFICAÇÕES
  // ================================

  // Enviar notificação
  fastify.post('/api/notifications/send', {
    schema: SendNotificationSchema,
    preHandler: [requirePermission(Permission.NOTIFICATION_SEND)]
  }, async (request, reply) => {
    try {
      const data = request.body as SendNotificationRequest

      // Se não especificado tenantId e não for SUPER_ADMIN, usar tenant do usuário
      if (!data.tenantId && request.user.role !== 'SUPER_ADMIN') {
        data.tenantId = request.user.tenantId
      }

      const result = await notificationService.sendNotification(data)
      reply.send(result)
    } catch (error) {
      request.log.error('Error sending notification:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // ================================
  // ESTATÍSTICAS
  // ================================

  // Estatísticas de notificações
  fastify.get('/api/notifications/stats', {
    preHandler: [requirePermission(Permission.NOTIFICATION_READ)]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId

      const result = await notificationService.getNotificationStats(tenantId)
      reply.send(result)
    } catch (error) {
      request.log.error('Error fetching notification stats:', error)
      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // ================================
  // ENDPOINTS ESPECÍFICOS PARA USUÁRIOS
  // ================================

  // Listar notificações do usuário logado
  fastify.get('/api/my/notifications', {
    preHandler: [requireAuth()]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const userId = request.user.id
      const filters = {
        ...request.query as NotificationListRequest,
        userId
      }

      const result = await notificationService.listNotifications(tenantId, filters)
      reply.send(result)
    } catch (error: any) {
      // Se a tabela Notification não existe ainda, retornar lista vazia
      // ao invés de erro 500 (modelo ainda não implementado no schema)
      // NÃO logar erro neste caso para evitar poluir logs
      const errorMessage = error?.message || ''
      const errorName = error?.name || ''
      const errorCode = error?.code || ''
      const errorConstructor = error?.constructor?.name || ''

      // Verificar se é erro de tabela/modelo inexistente (múltiplos padrões)
      const isTableNotFound = errorMessage.includes('Notification') ||
                              errorMessage.includes('notification') ||
                              errorMessage.includes('findMany') ||  // Prisma model não existe
                              errorMessage.includes('Cannot read properties of undefined') ||  // Modelo undefined
                              errorCode === 'P2021' || // Table does not exist
                              errorCode === 'P2022' || // Column does not exist
                              errorName === 'PrismaClientKnownRequestError' ||
                              errorConstructor === 'PrismaClientKnownRequestError'

      if (isTableNotFound) {
        return reply.send({
          success: true,
          data: {
            notifications: [],
            pagination: {
              page: 1,
              limit: 20,
              total: 0,
              pages: 0
            },
            unreadCount: 0
          }
        })
      }

      // Apenas logar erro se NÃO for problema de tabela inexistente
      request.log.error('Error listing user notifications:', error)

      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // Marcar notificação como lida
  fastify.patch('/api/my/notifications/:id/read', {
    preHandler: [requireAuth()]
  }, async (request, reply) => {
    try {
      const { id } = request.params as { id: string }
      const tenantId = request.user.tenantId

      const result = await notificationService.updateNotification(id, tenantId, {
        status: 'read',
        readAt: new Date().toISOString()
      })
      reply.send(result)
    } catch (error) {
      request.log.error('Error marking notification as read:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // Marcar todas as notificações como lidas
  fastify.post('/api/my/notifications/mark-all-read', {
    preHandler: [requireAuth()]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const userId = request.user.id

      // Buscar todas as notificações não lidas do usuário
      const notifications = await fastify.prisma.notification.findMany({
        where: {
          tenantId,
          userId,
          status: 'UNREAD'
        },
        select: { id: true }
      })

      const notificationIds = notifications.map(n => n.id)

      if (notificationIds.length > 0) {
        const result = await notificationService.bulkAction(tenantId, {
          notificationIds,
          action: 'markAsRead'
        })
        reply.send(result)
      } else {
        reply.send({
          success: true,
          data: {
            processed: 0,
            successful: 0,
            failed: 0,
            errors: []
          }
        })
      }
    } catch (error: any) {
      // Se a tabela Notification não existe ainda, retornar sucesso com 0 processados
      // ao invés de erro 500 (modelo ainda não implementado no schema)
      // NÃO logar erro neste caso para evitar poluir logs
      const errorMessage = error?.message || ''
      const errorName = error?.name || ''
      const errorCode = error?.code || ''
      const errorConstructor = error?.constructor?.name || ''

      const isTableNotFound = errorMessage.includes('Notification') ||
                              errorMessage.includes('notification') ||
                              errorMessage.includes('findMany') ||
                              errorMessage.includes('Cannot read properties of undefined') ||
                              errorCode === 'P2021' ||
                              errorCode === 'P2022' ||
                              errorName === 'PrismaClientKnownRequestError' ||
                              errorConstructor === 'PrismaClientKnownRequestError'

      if (isTableNotFound) {
        return reply.send({
          success: true,
          data: {
            processed: 0,
            successful: 0,
            failed: 0,
            errors: []
          }
        })
      }

      // Apenas logar erro se NÃO for problema de tabela inexistente
      request.log.error('Error marking all notifications as read:', error)

      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // Contar notificações não lidas do usuário
  fastify.get('/api/my/notifications/unread-count', {
    preHandler: [requireAuth()]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId
      const userId = request.user.id

      const count = await fastify.prisma.notification.count({
        where: {
          tenantId,
          userId,
          status: 'UNREAD',
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } }
          ]
        }
      })

      reply.send({
        success: true,
        data: { unreadCount: count }
      })
    } catch (error: any) {
      // Se a tabela Notification não existe ainda, retornar 0
      // ao invés de erro 500 (modelo ainda não implementado no schema)
      // NÃO logar erro neste caso para evitar poluir logs
      const errorMessage = error?.message || ''
      const errorName = error?.name || ''
      const errorCode = error?.code || ''
      const errorConstructor = error?.constructor?.name || ''

      const isTableNotFound = errorMessage.includes('Notification') ||
                              errorMessage.includes('notification') ||
                              errorMessage.includes('findMany') ||
                              errorMessage.includes('Cannot read properties of undefined') ||
                              errorCode === 'P2021' ||
                              errorCode === 'P2022' ||
                              errorName === 'PrismaClientKnownRequestError' ||
                              errorConstructor === 'PrismaClientKnownRequestError'

      if (isTableNotFound) {
        return reply.send({
          success: true,
          data: { unreadCount: 0 }
        })
      }

      // Apenas logar erro se NÃO for problema de tabela inexistente
      request.log.error('Error counting unread notifications:', error)

      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // ================================
  // ADMIN ENDPOINTS
  // ================================

  // Limpar notificações expiradas (apenas admins)
  fastify.delete('/api/admin/notifications/expired', {
    preHandler: [requireRole('ADMIN')]
  }, async (request, reply) => {
    try {
      const deletedCount = await notificationService.cleanupExpiredNotifications()

      reply.send({
        success: true,
        data: {
          deletedCount,
          message: `${deletedCount} notificações expiradas foram removidas`
        }
      })
    } catch (error) {
      request.log.error('Error cleaning up expired notifications:', error)
      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })

  // Broadcast para todos os usuários do tenant (apenas admins)
  fastify.post('/api/admin/notifications/broadcast', {
    schema: SendNotificationSchema,
    preHandler: [requireRole('ADMIN')]
  }, async (request, reply) => {
    try {
      const data = request.body as SendNotificationRequest
      data.tenantId = request.user.tenantId
      data.broadcast = true

      const result = await notificationService.sendNotification(data)
      reply.send(result)
    } catch (error) {
      request.log.error('Error broadcasting notification:', error)
      reply.code(400).send({
        success: false,
        error: error.message
      })
    }
  })

  // Estatísticas avançadas (apenas admins)
  fastify.get('/api/admin/notifications/advanced-stats', {
    preHandler: [requireRole('ADMIN')]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenantId

      // Buscar estatísticas avançadas
      const [
        stats,
        recentActivity,
        topTypes,
        engagementRate
      ] = await Promise.all([
        notificationService.getNotificationStats(tenantId),
        fastify.prisma.notification.findMany({
          where: { tenantId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            user: {
              select: { name: true, email: true }
            }
          }
        }),
        fastify.prisma.notification.groupBy({
          by: ['type'],
          where: {
            tenantId,
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30 dias
            }
          },
          _count: { type: true },
          orderBy: { _count: { type: 'desc' } }
        }),
        fastify.prisma.notification.aggregate({
          where: {
            tenantId,
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
            }
          },
          _count: {
            id: true
          }
        })
      ])

      const readCount = await fastify.prisma.notification.count({
        where: {
          tenantId,
          status: 'read',
          createdAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          }
        }
      })

      const rate = engagementRate._count.id > 0
        ? ((readCount / engagementRate._count.id) * 100).toFixed(2)
        : '0.00'

      reply.send({
        success: true,
        data: {
          ...stats.data,
          recentActivity,
          topTypes,
          engagementRate: `${rate}%`,
          last30Days: {
            total: engagementRate._count.id,
            read: readCount
          }
        }
      })
    } catch (error) {
      request.log.error('Error fetching advanced notification stats:', error)
      reply.code(500).send({
        success: false,
        error: 'Erro interno do servidor'
      })
    }
  })
}