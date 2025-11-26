// Types para o módulo de Notificações

export interface Notification {
  id: string
  tenantId: string
  userId?: string
  title: string
  message: string
  type: NotificationType
  status: NotificationStatus
  priority: Priority
  data?: Record<string, any>
  actionUrl?: string
  expiresAt?: Date
  readAt?: Date
  createdAt: Date
  updatedAt: Date
}

export enum NotificationType {
  COMPLAINT_CREATED = 'COMPLAINT_CREATED',
  COMPLAINT_UPDATED = 'COMPLAINT_UPDATED',
  COMPLAINT_RESOLVED = 'COMPLAINT_RESOLVED',
  SLA_WARNING = 'SLA_WARNING',
  SLA_VIOLATED = 'SLA_VIOLATED'
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED'
}

export enum Priority {
  BAIXA = 'BAIXA',
  MEDIA = 'MEDIA',
  ALTA = 'ALTA',
  URGENTE = 'URGENTE'
}

// Request/Response types
export interface CreateNotificationRequest {
  userId?: string
  title: string
  message: string
  type: NotificationType
  priority?: Priority
  data?: Record<string, any>
  actionUrl?: string
  expiresAt?: string
}

export interface UpdateNotificationRequest {
  status?: NotificationStatus
  readAt?: string
}

export interface NotificationListRequest {
  page?: number
  limit?: number
  status?: NotificationStatus
  type?: NotificationType
  priority?: Priority
  startDate?: string
  endDate?: string
  userId?: string
}

export interface NotificationListResponse {
  success: boolean
  data: {
    notifications: Notification[]
    pagination: {
      page: number
      limit: number
      total: number
      pages: number
    }
    unreadCount: number
  }
}

export interface NotificationDetailResponse {
  success: boolean
  data: Notification
}

export interface CreateNotificationResponse {
  success: boolean
  data: Notification
}

export interface UpdateNotificationResponse {
  success: boolean
  data: Notification
}

export interface NotificationStatsResponse {
  success: boolean
  data: {
    total: number
    unread: number
    read: number
    archived: number
    byType: Array<{
      type: NotificationType
      count: number
    }>
    byPriority: Array<{
      priority: Priority
      count: number
    }>
    todayCount: number
    weekCount: number
    monthCount: number
  }
}

export interface BulkNotificationActionRequest {
  notificationIds: string[]
  action: 'markAsRead' | 'markAsUnread' | 'archive' | 'delete'
}

export interface BulkNotificationActionResponse {
  success: boolean
  data: {
    processed: number
    successful: number
    failed: number
    errors: Array<{
      notificationId: string
      error: string
    }>
  }
}

export interface NotificationSettingsRequest {
  userId: string
  settings: {
    email: boolean
    push: boolean
    sms: boolean
    types: Record<NotificationType, boolean>
  }
}

export interface NotificationSettingsResponse {
  success: boolean
  data: {
    userId: string
    email: boolean
    push: boolean
    sms: boolean
    types: Record<NotificationType, boolean>
    updatedAt: Date
  }
}

export interface SendNotificationRequest {
  userIds?: string[]
  tenantId?: string
  broadcast?: boolean
  title: string
  message: string
  type: NotificationType
  priority?: Priority
  data?: Record<string, any>
  actionUrl?: string
  channels?: ('app' | 'email' | 'sms' | 'push')[]
}

export interface SendNotificationResponse {
  success: boolean
  data: {
    sent: number
    failed: number
    notificationIds: string[]
  }
}

// Validation schemas
export const CreateNotificationSchema = {
  body: {
    type: 'object',
    required: ['title', 'message', 'type'],
    properties: {
      userId: { type: 'string' },
      title: { type: 'string', minLength: 1, maxLength: 200 },
      message: { type: 'string', minLength: 1, maxLength: 1000 },
      type: {
        type: 'string',
        enum: Object.values(NotificationType)
      },
      priority: {
        type: 'string',
        enum: Object.values(Priority)
      },
      data: { type: 'object' },
      actionUrl: { type: 'string', format: 'uri' },
      expiresAt: { type: 'string', format: 'date-time' }
    }
  }
}

export const UpdateNotificationSchema = {
  body: {
    type: 'object',
    properties: {
      status: {
        type: 'string',
        enum: Object.values(NotificationStatus)
      },
      readAt: { type: 'string', format: 'date-time' }
    }
  }
}

export const NotificationListQuerySchema = {
  query: {
    type: 'object',
    properties: {
      page: { type: 'string', pattern: '^[1-9]\\d*$' },
      limit: { type: 'string', pattern: '^[1-9]\\d*$' },
      status: {
        type: 'string',
        enum: Object.values(NotificationStatus)
      },
      type: {
        type: 'string',
        enum: Object.values(NotificationType)
      },
      priority: {
        type: 'string',
        enum: Object.values(Priority)
      },
      startDate: { type: 'string', format: 'date-time' },
      endDate: { type: 'string', format: 'date-time' },
      userId: { type: 'string' }
    }
  }
}

export const BulkActionSchema = {
  body: {
    type: 'object',
    required: ['notificationIds', 'action'],
    properties: {
      notificationIds: {
        type: 'array',
        items: { type: 'string' },
        minItems: 1,
        maxItems: 100
      },
      action: {
        type: 'string',
        enum: ['markAsRead', 'markAsUnread', 'archive', 'delete']
      }
    }
  }
}

export const SendNotificationSchema = {
  body: {
    type: 'object',
    required: ['title', 'message', 'type'],
    properties: {
      userIds: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 1000
      },
      tenantId: { type: 'string' },
      broadcast: { type: 'boolean' },
      title: { type: 'string', minLength: 1, maxLength: 200 },
      message: { type: 'string', minLength: 1, maxLength: 1000 },
      type: {
        type: 'string',
        enum: Object.values(NotificationType)
      },
      priority: {
        type: 'string',
        enum: Object.values(Priority)
      },
      data: { type: 'object' },
      actionUrl: { type: 'string', format: 'uri' },
      channels: {
        type: 'array',
        items: {
          type: 'string',
          enum: ['app', 'email', 'sms', 'push']
        }
      }
    }
  }
}

export const NotificationSettingsSchema = {
  body: {
    type: 'object',
    required: ['userId', 'settings'],
    properties: {
      userId: { type: 'string' },
      settings: {
        type: 'object',
        required: ['email', 'push', 'sms', 'types'],
        properties: {
          email: { type: 'boolean' },
          push: { type: 'boolean' },
          sms: { type: 'boolean' },
          types: {
            type: 'object',
            additionalProperties: { type: 'boolean' }
          }
        }
      }
    }
  }
}