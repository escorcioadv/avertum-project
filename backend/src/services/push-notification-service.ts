import webpush from 'web-push'
import { PrismaClient } from '@/generated/prisma'
import { FastifyInstance } from 'fastify'

export interface PushSubscriptionData {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
  userAgent: string
  userId: string
  tenantId: string
}

export interface PushNotificationPayload {
  title: string
  message: string
  data?: {
    type: 'complaint_update' | 'document_ready' | 'nps_response' | 'system_alert' | 'training_reminder'
    urgent?: boolean
    [key: string]: any
  }
  actions?: Array<{
    action: string
    title: string
    icon?: string
  }>
  icon?: string
  badge?: string
  tag?: string
  requireInteraction?: boolean
}

export interface NotificationPreferences {
  complaints: boolean
  documents: boolean
  education: boolean
  system: boolean
  urgent: boolean
}

export class PushNotificationService {
  private prisma: PrismaClient
  private app: FastifyInstance

  constructor(app: FastifyInstance, prisma: PrismaClient) {
    this.app = app
    this.prisma = prisma
    this.setupWebPush()
  }

  private setupWebPush() {
    // Configure VAPID keys
    const vapidKeys = {
      publicKey: process.env.VAPID_PUBLIC_KEY || 'BEl62iUYgUivxIkv69yViEuiBIa40HI8TQjdHUoMh8l8uFV5s5_lAR8OcWNe8Jh1UCUCUlpASL8g5Rzi7nXvgGI',
      privateKey: process.env.VAPID_PRIVATE_KEY || 'HyQN2EiWgx4oGl4hRK7QfotL6J8HqXqh4O3A_IGqeQI'
    }

    webpush.setVapidDetails(
      process.env.VAPID_CONTACT_EMAIL || 'mailto:admin@juridico-saas.com',
      vapidKeys.publicKey,
      vapidKeys.privateKey
    )

    // Set GCM API key if using legacy browsers
    if (process.env.GCM_API_KEY) {
      webpush.setGCMAPIKey(process.env.GCM_API_KEY)
    }

    this.app.log.info('Push notification service configured with VAPID')
  }

  async subscribeUser(subscriptionData: PushSubscriptionData): Promise<boolean> {
    try {
      // Check if subscription already exists
      const existingSubscription = await this.prisma.pushSubscription.findFirst({
        where: {
          endpoint: subscriptionData.endpoint,
          userId: subscriptionData.userId
        }
      })

      if (existingSubscription) {
        // Update existing subscription
        await this.prisma.pushSubscription.update({
          where: { id: existingSubscription.id },
          data: {
            p256dhKey: subscriptionData.keys.p256dh,
            authKey: subscriptionData.keys.auth,
            userAgent: subscriptionData.userAgent,
            isActive: true,
            updatedAt: new Date()
          }
        })

        this.app.log.info(`Updated push subscription for user ${subscriptionData.userId}`)
      } else {
        // Create new subscription
        await this.prisma.pushSubscription.create({
          data: {
            endpoint: subscriptionData.endpoint,
            p256dhKey: subscriptionData.keys.p256dh,
            authKey: subscriptionData.keys.auth,
            userAgent: subscriptionData.userAgent,
            userId: subscriptionData.userId,
            tenantId: subscriptionData.tenantId,
            isActive: true
          }
        })

        this.app.log.info(`Created new push subscription for user ${subscriptionData.userId}`)
      }

      return true
    } catch (error) {
      this.app.log.error('Failed to subscribe user to push notifications:', error)
      return false
    }
  }

  async unsubscribeUser(endpoint: string, userId?: string): Promise<boolean> {
    try {
      const whereClause = userId
        ? { endpoint, userId }
        : { endpoint }

      await this.prisma.pushSubscription.updateMany({
        where: whereClause,
        data: {
          isActive: false,
          updatedAt: new Date()
        }
      })

      this.app.log.info(`Unsubscribed push notification for endpoint: ${endpoint}`)
      return true
    } catch (error) {
      this.app.log.error('Failed to unsubscribe user from push notifications:', error)
      return false
    }
  }

  async sendNotificationToUser(userId: string, payload: PushNotificationPayload): Promise<boolean> {
    try {
      // Get user's active subscriptions
      const subscriptions = await this.prisma.pushSubscription.findMany({
        where: {
          userId,
          isActive: true
        },
        include: {
          user: {
            select: {
              notificationPreferences: true
            }
          }
        }
      })

      if (subscriptions.length === 0) {
        this.app.log.warn(`No active push subscriptions found for user ${userId}`)
        return false
      }

      // Check user preferences
      const preferences = subscriptions[0].user.notificationPreferences as NotificationPreferences || {
        complaints: true,
        documents: true,
        education: true,
        system: true,
        urgent: true
      }

      // Filter based on notification type and preferences
      if (!this.shouldSendNotification(payload, preferences)) {
        this.app.log.info(`Notification blocked by user preferences for user ${userId}`)
        return false
      }

      const results = await Promise.allSettled(
        subscriptions.map(async (subscription) => {
          const pushSubscription = {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dhKey,
              auth: subscription.authKey
            }
          }

          return this.sendPushNotification(pushSubscription, payload)
        })
      )

      // Check if any notifications were sent successfully
      const successCount = results.filter(result => result.status === 'fulfilled').length
      const failureCount = results.filter(result => result.status === 'rejected').length

      if (failureCount > 0) {
        this.app.log.warn(`Failed to send ${failureCount} push notifications to user ${userId}`)

        // Remove failed subscriptions
        await this.cleanupFailedSubscriptions(subscriptions, results)
      }

      this.app.log.info(`Sent ${successCount} push notifications to user ${userId}`)
      return successCount > 0

    } catch (error) {
      this.app.log.error(`Failed to send push notification to user ${userId}:`, error)
      return false
    }
  }

  async sendNotificationToTenant(tenantId: string, payload: PushNotificationPayload, excludeUsers?: string[]): Promise<number> {
    try {
      // Get all active subscriptions for the tenant
      const subscriptions = await this.prisma.pushSubscription.findMany({
        where: {
          tenantId,
          isActive: true,
          ...(excludeUsers && excludeUsers.length > 0 && {
            userId: {
              notIn: excludeUsers
            }
          })
        },
        include: {
          user: {
            select: {
              id: true,
              notificationPreferences: true
            }
          }
        }
      })

      if (subscriptions.length === 0) {
        this.app.log.warn(`No active push subscriptions found for tenant ${tenantId}`)
        return 0
      }

      // Group subscriptions by user and filter by preferences
      const userSubscriptions = new Map<string, typeof subscriptions>()

      subscriptions.forEach(subscription => {
        const userId = subscription.user.id
        const preferences = subscription.user.notificationPreferences as NotificationPreferences || {
          complaints: true,
          documents: true,
          education: true,
          system: true,
          urgent: true
        }

        if (this.shouldSendNotification(payload, preferences)) {
          if (!userSubscriptions.has(userId)) {
            userSubscriptions.set(userId, [])
          }
          userSubscriptions.get(userId)!.push(subscription)
        }
      })

      let totalSent = 0

      // Send notifications to each user
      for (const [userId, userSubs] of userSubscriptions.entries()) {
        const results = await Promise.allSettled(
          userSubs.map(async (subscription) => {
            const pushSubscription = {
              endpoint: subscription.endpoint,
              keys: {
                p256dh: subscription.p256dhKey,
                auth: subscription.authKey
              }
            }

            return this.sendPushNotification(pushSubscription, payload)
          })
        )

        const successCount = results.filter(result => result.status === 'fulfilled').length
        totalSent += successCount

        // Clean up failed subscriptions
        if (results.some(result => result.status === 'rejected')) {
          await this.cleanupFailedSubscriptions(userSubs, results)
        }
      }

      this.app.log.info(`Sent ${totalSent} push notifications to tenant ${tenantId}`)
      return totalSent

    } catch (error) {
      this.app.log.error(`Failed to send push notifications to tenant ${tenantId}:`, error)
      return 0
    }
  }

  async sendSystemAlert(payload: PushNotificationPayload, targetTenants?: string[]): Promise<number> {
    try {
      const whereClause = {
        isActive: true,
        ...(targetTenants && targetTenants.length > 0 && {
          tenantId: {
            in: targetTenants
          }
        })
      }

      const subscriptions = await this.prisma.pushSubscription.findMany({
        where: whereClause,
        include: {
          user: {
            select: {
              id: true,
              notificationPreferences: true
            }
          }
        }
      })

      if (subscriptions.length === 0) {
        this.app.log.warn('No active push subscriptions found for system alert')
        return 0
      }

      // System alerts ignore most preferences except for urgent setting
      const filteredSubscriptions = subscriptions.filter(subscription => {
        const preferences = subscription.user.notificationPreferences as NotificationPreferences || {
          complaints: true,
          documents: true,
          education: true,
          system: true,
          urgent: true
        }

        // Always send system alerts unless specifically disabled
        return preferences.system && (preferences.urgent || !payload.data?.urgent)
      })

      const results = await Promise.allSettled(
        filteredSubscriptions.map(async (subscription) => {
          const pushSubscription = {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: subscription.p256dhKey,
              auth: subscription.authKey
            }
          }

          return this.sendPushNotification(pushSubscription, payload)
        })
      )

      const successCount = results.filter(result => result.status === 'fulfilled').length

      // Clean up failed subscriptions
      if (results.some(result => result.status === 'rejected')) {
        await this.cleanupFailedSubscriptions(filteredSubscriptions, results)
      }

      this.app.log.info(`Sent ${successCount} system alert push notifications`)
      return successCount

    } catch (error) {
      this.app.log.error('Failed to send system alert push notifications:', error)
      return 0
    }
  }

  private async sendPushNotification(subscription: any, payload: PushNotificationPayload): Promise<void> {
    const notificationPayload = JSON.stringify({
      title: payload.title,
      body: payload.message,
      icon: payload.icon || '/icon-192.png',
      badge: payload.badge || '/badge-72.png',
      tag: payload.tag || payload.data?.type || 'default',
      data: payload.data || {},
      requireInteraction: payload.requireInteraction || payload.data?.urgent || false,
      actions: payload.actions || [
        {
          action: 'view',
          title: 'Visualizar'
        },
        {
          action: 'dismiss',
          title: 'Dispensar'
        }
      ],
      timestamp: Date.now()
    })

    const options = {
      TTL: payload.data?.urgent ? 24 * 60 * 60 : 12 * 60 * 60, // TTL in seconds
      urgency: payload.data?.urgent ? 'high' : 'normal',
      topic: payload.tag
    }

    await webpush.sendNotification(subscription, notificationPayload, options)
  }

  private shouldSendNotification(payload: PushNotificationPayload, preferences: NotificationPreferences): boolean {
    // Always send urgent notifications if urgent preference is enabled
    if (payload.data?.urgent && preferences.urgent) {
      return true
    }

    // Check type-specific preferences
    switch (payload.data?.type) {
      case 'complaint_update':
        return preferences.complaints
      case 'document_ready':
        return preferences.documents
      case 'training_reminder':
        return preferences.education
      case 'system_alert':
        return preferences.system
      case 'nps_response':
        return preferences.system // NPS responses are considered system notifications
      default:
        return preferences.system
    }
  }

  private async cleanupFailedSubscriptions(subscriptions: any[], results: PromiseSettledResult<void>[]): Promise<void> {
    const failedIndexes = results
      .map((result, index) => ({ result, index }))
      .filter(({ result }) => result.status === 'rejected')
      .map(({ index }) => index)

    if (failedIndexes.length === 0) return

    try {
      const failedSubscriptionIds = failedIndexes.map(index => subscriptions[index].id)

      await this.prisma.pushSubscription.updateMany({
        where: {
          id: {
            in: failedSubscriptionIds
          }
        },
        data: {
          isActive: false,
          updatedAt: new Date()
        }
      })

      this.app.log.info(`Deactivated ${failedSubscriptionIds.length} failed push subscriptions`)
    } catch (error) {
      this.app.log.error('Failed to cleanup failed push subscriptions:', error)
    }
  }

  async getUserSubscriptions(userId: string): Promise<any[]> {
    try {
      return await this.prisma.pushSubscription.findMany({
        where: {
          userId,
          isActive: true
        },
        select: {
          id: true,
          endpoint: true,
          userAgent: true,
          createdAt: true,
          updatedAt: true
        }
      })
    } catch (error) {
      this.app.log.error(`Failed to get user subscriptions for ${userId}:`, error)
      return []
    }
  }

  async getNotificationStats(tenantId?: string): Promise<{
    totalSubscriptions: number
    activeSubscriptions: number
    userAgent: Record<string, number>
    createdThisWeek: number
  }> {
    try {
      const whereClause = tenantId ? { tenantId } : {}
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

      const [total, active, recent, subscriptions] = await Promise.all([
        this.prisma.pushSubscription.count({ where: whereClause }),
        this.prisma.pushSubscription.count({ where: { ...whereClause, isActive: true } }),
        this.prisma.pushSubscription.count({ where: { ...whereClause, createdAt: { gte: weekAgo } } }),
        this.prisma.pushSubscription.findMany({
          where: { ...whereClause, isActive: true },
          select: { userAgent: true }
        })
      ])

      // Group by user agent
      const userAgentStats = subscriptions.reduce((acc, sub) => {
        const browser = this.extractBrowserFromUserAgent(sub.userAgent)
        acc[browser] = (acc[browser] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      return {
        totalSubscriptions: total,
        activeSubscriptions: active,
        userAgent: userAgentStats,
        createdThisWeek: recent
      }
    } catch (error) {
      this.app.log.error('Failed to get notification stats:', error)
      return {
        totalSubscriptions: 0,
        activeSubscriptions: 0,
        userAgent: {},
        createdThisWeek: 0
      }
    }
  }

  private extractBrowserFromUserAgent(userAgent: string): string {
    if (userAgent.includes('Chrome')) return 'Chrome'
    if (userAgent.includes('Firefox')) return 'Firefox'
    if (userAgent.includes('Safari')) return 'Safari'
    if (userAgent.includes('Edge')) return 'Edge'
    if (userAgent.includes('Opera')) return 'Opera'
    return 'Other'
  }

  async testNotification(userId: string): Promise<boolean> {
    const payload: PushNotificationPayload = {
      title: 'Teste - Jurídico SaaS',
      message: 'Esta é uma notificação push de teste',
      data: {
        type: 'system_alert',
        urgent: false
      },
      tag: 'test'
    }

    return await this.sendNotificationToUser(userId, payload)
  }
}

// Singleton instance
let pushNotificationServiceInstance: PushNotificationService | null = null

export function createPushNotificationService(app: FastifyInstance, prisma: PrismaClient): PushNotificationService {
  if (!pushNotificationServiceInstance) {
    pushNotificationServiceInstance = new PushNotificationService(app, prisma)
  }
  return pushNotificationServiceInstance
}

export function getPushNotificationService(): PushNotificationService | null {
  return pushNotificationServiceInstance
}