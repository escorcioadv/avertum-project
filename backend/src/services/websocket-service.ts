import { Server } from 'socket.io'
import { FastifyInstance } from 'fastify'
import { createServer } from 'http'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@/generated/prisma'

export interface AuthenticatedSocket {
  id: string
  userId: string
  tenantId: string
  userRole: string
  join: (room: string) => void
  leave: (room: string) => void
  emit: (event: string, data: any) => void
  broadcast: {
    to: (room: string) => {
      emit: (event: string, data: any) => void
    }
  }
}

export interface NotificationPayload {
  type: 'complaint_update' | 'document_ready' | 'nps_response' | 'system_alert' | 'training_reminder'
  title: string
  message: string
  data?: any
  targetUsers?: string[]
  targetRoles?: string[]
  urgent?: boolean
}

export class WebSocketService {
  private io: Server | null = null
  private app: FastifyInstance
  private prisma: PrismaClient

  constructor(app: FastifyInstance, prisma: PrismaClient) {
    this.app = app
    this.prisma = prisma
  }

  async initialize() {
    try {
      // Criar servidor HTTP para Socket.io
      const httpServer = createServer()

      // Configurar Socket.io
      this.io = new Server(httpServer, {
        cors: {
          origin: process.env.FRONTEND_URL || "http://localhost:5173",
          credentials: true
        },
        transports: ['websocket', 'polling']
      })

      // Middleware de autenticação
      this.io.use(async (socket, next) => {
        try {
          const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '')

          if (!token) {
            return next(new Error('Authentication error: Token required'))
          }

          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-change-in-production') as any

          // Verificar se o usuário existe e está ativo
          const user = await this.prisma.user.findFirst({
            where: {
              id: decoded.userId,
              status: 'ACTIVE'
            },
            include: {
              tenant: {
                select: {
                  id: true,
                  status: true,
                  subscriptionStatus: true,
                  manualAccessGranted: true,
                  billingEnabled: true
                }
              }
            }
          })

          if (!user) {
            return next(new Error('Authentication error: User not found'))
          }

          // Verificar bypass PRIMEIRO (prioridade máxima)
          const hasBypass = user.tenant?.manualAccessGranted === true || user.tenant?.billingEnabled === false

          if (hasBypass) {
            // Bypass ativo: permitir conexão WebSocket
            this.app.log.info('[WebSocket] Bypass active - allowing connection', {
              userId: user.id,
              tenantId: user.tenantId,
              manualAccessGranted: user.tenant?.manualAccessGranted,
              billingEnabled: user.tenant?.billingEnabled
            })
          } else {
            // Apenas se NÃO houver bypass, verificar status
            if (user.tenant?.status !== 'ACTIVE') {
              return next(new Error('Authentication error: Tenant is inactive'))
            }

            // Verificar subscriptionStatus também
            if (user.tenant?.subscriptionStatus === 'OVERDUE') {
              return next(new Error('Authentication error: Subscription payment overdue'))
            }

            if (user.tenant?.subscriptionStatus !== 'ACTIVE' && user.tenant?.subscriptionStatus !== 'TRIAL') {
              return next(new Error('Authentication error: Subscription inactive'))
            }
          }

          // Adicionar dados do usuário ao socket
          socket.data = {
            userId: user.id,
            tenantId: user.tenantId,
            userRole: user.role,
            userName: user.name
          }

          next()
        } catch (error) {
          next(new Error('Authentication error: Invalid token'))
        }
      })

      // Configurar eventos de conexão
      this.io.on('connection', (socket) => {
        this.handleConnection(socket as any)
      })

      // Iniciar servidor Socket.io na porta 3002
      const socketPort = parseInt(process.env.SOCKET_PORT || '3002')
      httpServer.listen(socketPort, () => {
        this.app.log.info(`WebSocket server running on port ${socketPort}`)
      })

      this.app.log.info('WebSocket service initialized successfully')
    } catch (error) {
      this.app.log.error('Failed to initialize WebSocket service:', error)
      throw error
    }
  }

  private handleConnection(socket: AuthenticatedSocket) {
    const { userId, tenantId, userRole, userName } = socket.data

    // Juntar o usuário às salas relevantes
    socket.join(`tenant:${tenantId}`)
    socket.join(`user:${userId}`)

    // Sala por role para notificações específicas
    socket.join(`role:${userRole}`)

    this.app.log.info(`User ${userName} (${userId}) connected to WebSocket from tenant ${tenantId}`)

    // Eventos específicos do negócio
    socket.on('join_complaint_room', (complaintId: string) => {
      this.handleJoinComplaintRoom(socket, complaintId, tenantId)
    })

    socket.on('leave_complaint_room', (complaintId: string) => {
      socket.leave(`complaint:${complaintId}`)
    })

    socket.on('join_document_room', (documentId: string) => {
      this.handleJoinDocumentRoom(socket, documentId, tenantId)
    })

    socket.on('typing_start', (data: { roomId: string, type: 'complaint' | 'document' }) => {
      socket.broadcast.to(`${data.type}:${data.roomId}`).emit('user_typing', {
        userId,
        userName,
        isTyping: true
      })
    })

    socket.on('typing_stop', (data: { roomId: string, type: 'complaint' | 'document' }) => {
      socket.broadcast.to(`${data.type}:${data.roomId}`).emit('user_typing', {
        userId,
        userName,
        isTyping: false
      })
    })

    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() })
    })

    socket.on('disconnect', (reason) => {
      this.app.log.info(`User ${userName} (${userId}) disconnected: ${reason}`)
    })

    // Enviar eventos de boas-vindas
    socket.emit('connected', {
      message: 'Connected to WebSocket server',
      userId,
      tenantId,
      timestamp: new Date().toISOString()
    })
  }

  private async handleJoinComplaintRoom(socket: AuthenticatedSocket, complaintId: string, tenantId: string) {
    try {
      // Verificar se o usuário tem acesso à reclamação
      const complaint = await this.prisma.complaint.findFirst({
        where: {
          id: complaintId,
          tenantId
        }
      })

      if (!complaint) {
        socket.emit('error', { message: 'Complaint not found or access denied' })
        return
      }

      socket.join(`complaint:${complaintId}`)
      socket.emit('joined_complaint_room', { complaintId })
    } catch (error) {
      this.app.log.error('Error joining complaint room:', error)
      socket.emit('error', { message: 'Failed to join complaint room' })
    }
  }

  private async handleJoinDocumentRoom(socket: AuthenticatedSocket, documentId: string, tenantId: string) {
    try {
      // Verificar se o usuário tem acesso ao documento
      const document = await this.prisma.document.findFirst({
        where: {
          id: documentId,
          tenantId
        }
      })

      if (!document) {
        socket.emit('error', { message: 'Document not found or access denied' })
        return
      }

      socket.join(`document:${documentId}`)
      socket.emit('joined_document_room', { documentId })
    } catch (error) {
      this.app.log.error('Error joining document room:', error)
      socket.emit('error', { message: 'Failed to join document room' })
    }
  }

  // Métodos públicos para envio de notificações
  async sendNotificationToUser(userId: string, notification: NotificationPayload) {
    if (!this.io) return

    this.io.to(`user:${userId}`).emit('notification', {
      ...notification,
      id: this.generateNotificationId(),
      timestamp: new Date().toISOString()
    })
  }

  async sendNotificationToTenant(tenantId: string, notification: NotificationPayload) {
    if (!this.io) return

    let targetRoom = `tenant:${tenantId}`

    // Se há usuários específicos, filtrar
    if (notification.targetUsers && notification.targetUsers.length > 0) {
      notification.targetUsers.forEach(userId => {
        this.io!.to(`user:${userId}`).emit('notification', {
          ...notification,
          id: this.generateNotificationId(),
          timestamp: new Date().toISOString()
        })
      })
      return
    }

    // Se há roles específicos, usar sala de role
    if (notification.targetRoles && notification.targetRoles.length > 0) {
      notification.targetRoles.forEach(role => {
        this.io!.to(`role:${role}`).emit('notification', {
          ...notification,
          id: this.generateNotificationId(),
          timestamp: new Date().toISOString()
        })
      })
      return
    }

    // Caso contrário, enviar para todo o tenant
    this.io.to(targetRoom).emit('notification', {
      ...notification,
      id: this.generateNotificationId(),
      timestamp: new Date().toISOString()
    })
  }

  async sendComplaintUpdate(complaintId: string, tenantId: string, update: any) {
    if (!this.io) return

    const notification: NotificationPayload = {
      type: 'complaint_update',
      title: 'Reclamação Atualizada',
      message: `A reclamação ${update.protocol || complaintId} foi atualizada`,
      data: { complaintId, ...update }
    }

    // Enviar para todos na sala da reclamação
    this.io.to(`complaint:${complaintId}`).emit('complaint_updated', {
      complaintId,
      update,
      timestamp: new Date().toISOString()
    })

    // Enviar notificação para o tenant
    await this.sendNotificationToTenant(tenantId, notification)
  }

  async sendComplaintCreated(complaintId: string, tenantId: string, complaintData: any) {
    if (!this.io) return

    const notification: NotificationPayload = {
      type: 'complaint_update', // Usar tipo existente (complaint_update serve para created também)
      title: 'Nova Reclamação',
      message: `Nova reclamação ${complaintData.protocol} foi criada`,
      data: { complaintId, ...complaintData }
    }

    // Enviar para sala do tenant
    this.io.to(`tenant:${tenantId}`).emit('complaint_created', {
      complaintId,
      tenantId,
      complaint: complaintData,
      timestamp: new Date().toISOString()
    })

    // Notificar tenant
    await this.sendNotificationToTenant(tenantId, notification)

    this.app.log.info('[WebSocket] Complaint created event sent', {
      complaintId,
      tenantId,
      protocol: complaintData.protocol
    })
  }

  async sendDocumentReady(documentId: string, tenantId: string, documentInfo: any) {
    if (!this.io) return

    const notification: NotificationPayload = {
      type: 'document_ready',
      title: 'Documento Pronto',
      message: `O documento ${documentInfo.name || documentId} está pronto para assinatura`,
      data: { documentId, ...documentInfo }
    }

    // Enviar para sala do documento
    this.io.to(`document:${documentId}`).emit('document_ready', {
      documentId,
      documentInfo,
      timestamp: new Date().toISOString()
    })

    // Notificar tenant
    await this.sendNotificationToTenant(tenantId, notification)
  }

  async sendSystemAlert(message: string, urgent: boolean = false, targetTenants?: string[]) {
    if (!this.io) return

    const notification: NotificationPayload = {
      type: 'system_alert',
      title: urgent ? 'ALERTA URGENTE' : 'Aviso do Sistema',
      message,
      urgent
    }

    if (targetTenants && targetTenants.length > 0) {
      targetTenants.forEach(tenantId => {
        this.sendNotificationToTenant(tenantId, notification)
      })
    } else {
      // Broadcast para todos os tenants conectados
      this.io.emit('system_alert', {
        ...notification,
        id: this.generateNotificationId(),
        timestamp: new Date().toISOString()
      })
    }
  }

  async sendTrainingReminder(userId: string, courseInfo: any) {
    if (!this.io) return

    const notification: NotificationPayload = {
      type: 'training_reminder',
      title: 'Lembrete de Treinamento',
      message: `Não esqueça de continuar o curso: ${courseInfo.title}`,
      data: courseInfo
    }

    await this.sendNotificationToUser(userId, notification)
  }

  // Métodos utilitários
  private generateNotificationId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  getConnectedUsers(tenantId: string): Promise<string[]> {
    return new Promise((resolve) => {
      if (!this.io) {
        resolve([])
        return
      }

      this.io.in(`tenant:${tenantId}`).fetchSockets().then(sockets => {
        const userIds = sockets.map(socket => socket.data?.userId).filter(Boolean)
        resolve([...new Set(userIds)]) // Remove duplicatas
      }).catch(() => resolve([]))
    })
  }

  async getConnectionStats(): Promise<{
    totalConnections: number
    connectionsByTenant: Record<string, number>
    connectionsByRole: Record<string, number>
  }> {
    if (!this.io) {
      return {
        totalConnections: 0,
        connectionsByTenant: {},
        connectionsByRole: {}
      }
    }

    const sockets = await this.io.fetchSockets()
    const connectionsByTenant: Record<string, number> = {}
    const connectionsByRole: Record<string, number> = {}

    sockets.forEach(socket => {
      const { tenantId, userRole } = socket.data || {}

      if (tenantId) {
        connectionsByTenant[tenantId] = (connectionsByTenant[tenantId] || 0) + 1
      }

      if (userRole) {
        connectionsByRole[userRole] = (connectionsByRole[userRole] || 0) + 1
      }
    })

    return {
      totalConnections: sockets.length,
      connectionsByTenant,
      connectionsByRole
    }
  }

  async disconnect() {
    if (this.io) {
      this.io.close()
      this.app.log.info('WebSocket service disconnected')
    }
  }
}

// Singleton instance
let webSocketServiceInstance: WebSocketService | null = null

export function createWebSocketService(app: FastifyInstance, prisma: PrismaClient): WebSocketService {
  if (!webSocketServiceInstance) {
    webSocketServiceInstance = new WebSocketService(app, prisma)
  }
  return webSocketServiceInstance
}

export function getWebSocketService(): WebSocketService | null {
  return webSocketServiceInstance
}