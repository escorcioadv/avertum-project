import Bull from 'bull'
import Redis from 'ioredis'

export interface QueueConfig {
  redis: {
    host: string
    port: number
    password?: string
    db?: number
  }
  concurrency?: number
  defaultJobOptions?: Bull.JobOptions
}

export interface EmailJobData {
  to: string | string[]
  template: string
  data: Record<string, unknown>
  from?: string
  subject?: string
  priority?: 'low' | 'normal' | 'high' | 'critical'
}

export interface PDFJobData {
  type: 'complaint' | 'document' | 'report'
  data: Record<string, unknown>
  tenantId: string
  userId?: string
  outputPath?: string
  templatePath?: string
}

export interface NotificationJobData {
  type: 'email' | 'sms' | 'webhook' | 'push'
  recipient: string
  title?: string
  message: string
  data?: Record<string, unknown>
  tenantId: string
  userId?: string
}

export interface CleanupJobData {
  type: 'files' | 'logs' | 'cache' | 'exports'
  tenantId?: string
  olderThan?: Date
  maxSize?: number
}

export interface DocumentReminderJobData {
  type: 'reminder_check' | 'pending_report' | 'link_cleanup'
  tenantId?: string
  maxReminders?: number
  sendNotifications?: boolean
  dryRun?: boolean
}

export class QueueService {
  private redis: Redis
  private emailQueue: Bull.Queue<EmailJobData>
  private pdfQueue: Bull.Queue<PDFJobData>
  private notificationQueue: Bull.Queue<NotificationJobData>
  private cleanupQueue: Bull.Queue<CleanupJobData>
  private documentReminderQueue: Bull.Queue<DocumentReminderJobData>

  constructor(config: QueueConfig) {
    // Create Redis connection for Bull
    this.redis = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      db: config.redis.db || 0,
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
    })

    // Initialize queues
    this.emailQueue = new Bull<EmailJobData>('email', {
      redis: config.redis,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        ...config.defaultJobOptions,
      },
    })

    this.pdfQueue = new Bull<PDFJobData>('pdf-generation', {
      redis: config.redis,
      defaultJobOptions: {
        removeOnComplete: 50,
        removeOnFail: 25,
        attempts: 2,
        timeout: 60000, // 1 minute timeout for PDF generation
        ...config.defaultJobOptions,
      },
    })

    this.notificationQueue = new Bull<NotificationJobData>('notifications', {
      redis: config.redis,
      defaultJobOptions: {
        removeOnComplete: 200,
        removeOnFail: 100,
        attempts: 5,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        ...config.defaultJobOptions,
      },
    })

    this.cleanupQueue = new Bull<CleanupJobData>('cleanup', {
      redis: config.redis,
      defaultJobOptions: {
        removeOnComplete: 10,
        removeOnFail: 5,
        attempts: 1,
        ...config.defaultJobOptions,
      },
    })

    this.documentReminderQueue = new Bull<DocumentReminderJobData>('document-reminders', {
      redis: config.redis,
      defaultJobOptions: {
        removeOnComplete: 20,
        removeOnFail: 10,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        ...config.defaultJobOptions,
      },
    })

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    // Global error handling
    const queues = [this.emailQueue, this.pdfQueue, this.notificationQueue, this.cleanupQueue, this.documentReminderQueue]

    queues.forEach((queue) => {
      queue.on('error', (error) => {
        console.error(`Queue ${queue.name} error:`, error)
      })

      queue.on('waiting', (jobId) => {
        console.log(`Job ${jobId} waiting in queue ${queue.name}`)
      })

      queue.on('active', (job) => {
        console.log(`Job ${job.id} started processing in queue ${job.queue.name}`)
      })

      queue.on('completed', (job, result) => {
        console.log(`Job ${job.id} completed in queue ${job.queue.name}:`, result)
      })

      queue.on('failed', (job, err) => {
        console.error(`Job ${job.id} failed in queue ${job.queue.name}:`, err)
      })

      queue.on('stalled', (job) => {
        console.warn(`Job ${job.id} stalled in queue ${job.queue.name}`)
      })
    })
  }

  // Email Queue Methods
  async addEmailJob(
    data: EmailJobData,
    options?: Bull.JobOptions
  ): Promise<Bull.Job<EmailJobData>> {
    const priority = this.getPriority(data.priority)

    return this.emailQueue.add('send-email', data, {
      priority,
      delay: data.priority === 'critical' ? 0 : 5000, // Critical emails sent immediately
      ...options,
    })
  }

  async addBulkEmailJob(
    emails: EmailJobData[],
    options?: Bull.JobOptions
  ): Promise<Bull.Job<EmailJobData>[]> {
    const jobs = emails.map((email) => ({
      name: 'send-email',
      data: email,
      opts: {
        priority: this.getPriority(email.priority),
        ...options,
      },
    }))

    return this.emailQueue.addBulk(jobs)
  }

  // PDF Queue Methods
  async addPDFJob(data: PDFJobData, options?: Bull.JobOptions): Promise<Bull.Job<PDFJobData>> {
    return this.pdfQueue.add('generate-pdf', data, {
      priority: 5, // Medium priority for PDFs
      ...options,
    })
  }

  // Notification Queue Methods
  async addNotificationJob(
    data: NotificationJobData,
    options?: Bull.JobOptions
  ): Promise<Bull.Job<NotificationJobData>> {
    return this.notificationQueue.add('send-notification', data, {
      priority: 7, // High priority for notifications
      ...options,
    })
  }

  async addBulkNotificationJob(
    notifications: NotificationJobData[],
    options?: Bull.JobOptions
  ): Promise<Bull.Job<NotificationJobData>[]> {
    const jobs = notifications.map((notification) => ({
      name: 'send-notification',
      data: notification,
      opts: {
        priority: 7,
        ...options,
      },
    }))

    return this.notificationQueue.addBulk(jobs)
  }

  // Cleanup Queue Methods
  async addCleanupJob(
    data: CleanupJobData,
    options?: Bull.JobOptions
  ): Promise<Bull.Job<CleanupJobData>> {
    return this.cleanupQueue.add('cleanup', data, {
      priority: 1, // Low priority for cleanup jobs
      delay: 60000, // Delay cleanup jobs by 1 minute
      ...options,
    })
  }

  // Scheduled cleanup job (daily)
  async scheduleCleanupJob(data: CleanupJobData): Promise<Bull.Job<CleanupJobData>> {
    return this.cleanupQueue.add('scheduled-cleanup', data, {
      priority: 1,
      repeat: { cron: '0 2 * * *' }, // Daily at 2 AM
      removeOnComplete: 5,
      removeOnFail: 2,
    })
  }

  // Document Reminder Queue Methods
  async addDocumentReminderJob(
    data: DocumentReminderJobData,
    options?: Bull.JobOptions
  ): Promise<Bull.Job<DocumentReminderJobData>> {
    return this.documentReminderQueue.add(data.type, data, {
      priority: 6, // Medium-high priority for reminders
      ...options,
    })
  }

  // Scheduled document reminder jobs
  async scheduleDocumentReminderCheck(data: DocumentReminderJobData): Promise<Bull.Job<DocumentReminderJobData>> {
    return this.documentReminderQueue.add('reminder_check', data, {
      priority: 6,
      repeat: { cron: '0 10 * * *' }, // Daily at 10 AM
      removeOnComplete: 10,
      removeOnFail: 5,
    })
  }

  async scheduleDocumentPendingReport(data: DocumentReminderJobData): Promise<Bull.Job<DocumentReminderJobData>> {
    return this.documentReminderQueue.add('pending_report', data, {
      priority: 4,
      repeat: { cron: '0 17 * * 5' }, // Weekly on Friday at 5 PM
      removeOnComplete: 5,
      removeOnFail: 3,
    })
  }

  async scheduleDocumentLinkCleanup(data: DocumentReminderJobData): Promise<Bull.Job<DocumentReminderJobData>> {
    return this.documentReminderQueue.add('link_cleanup', data, {
      priority: 2,
      repeat: { cron: '0 3 1 * *' }, // Monthly on 1st at 3 AM
      removeOnComplete: 3,
      removeOnFail: 2,
    })
  }

  // Queue Management Methods
  async getQueueStats() {
    const [emailStats, pdfStats, notificationStats, cleanupStats, documentReminderStats] = await Promise.all([
      this.getQueueStatsForQueue(this.emailQueue),
      this.getQueueStatsForQueue(this.pdfQueue),
      this.getQueueStatsForQueue(this.notificationQueue),
      this.getQueueStatsForQueue(this.cleanupQueue),
      this.getQueueStatsForQueue(this.documentReminderQueue),
    ])

    return {
      email: emailStats,
      pdf: pdfStats,
      notification: notificationStats,
      cleanup: cleanupStats,
      documentReminder: documentReminderStats,
    }
  }

  private async getQueueStatsForQueue(queue: Bull.Queue): Promise<unknown> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaiting(),
      queue.getActive(),
      queue.getCompleted(),
      queue.getFailed(),
      queue.getDelayed(),
    ])

    return {
      name: queue.name,
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      delayed: delayed.length,
    }
  }

  async getJobById(queueName: string, jobId: string): Promise<Bull.Job | null> {
    const queue = this.getQueueByName(queueName)
    if (!queue) return null

    return queue.getJob(jobId)
  }

  async removeJob(queueName: string, jobId: string): Promise<boolean> {
    const queue = this.getQueueByName(queueName)
    if (!queue) return false

    const job = await queue.getJob(jobId)
    if (!job) return false

    await job.remove()
    return true
  }

  async retryFailedJobs(queueName: string): Promise<number> {
    const queue = this.getQueueByName(queueName)
    if (!queue) return 0

    const failedJobs = await queue.getFailed()
    let retriedCount = 0

    for (const job of failedJobs) {
      try {
        await job.retry()
        retriedCount++
      } catch (error) {
        console.error(`Failed to retry job ${job.id}:`, error)
      }
    }

    return retriedCount
  }

  async clearQueue(queueName: string, status?: 'completed' | 'failed' | 'waiting'): Promise<void> {
    const queue = this.getQueueByName(queueName)
    if (!queue) return

    if (status) {
      switch (status) {
        case 'completed':
          await queue.clean(0, 'completed')
          break
        case 'failed':
          await queue.clean(0, 'failed')
          break
        case 'waiting':
          await queue.clean(0, 'waiting')
          break
      }
    } else {
      await queue.obliterate({ force: true })
    }
  }

  // Helper Methods
  private getPriority(priority?: string): number {
    switch (priority) {
      case 'critical':
        return 10
      case 'high':
        return 7
      case 'normal':
        return 5
      case 'low':
        return 1
      default:
        return 5
    }
  }

  private getQueueByName(queueName: string): Bull.Queue | null {
    switch (queueName) {
      case 'email':
        return this.emailQueue
      case 'pdf-generation':
        return this.pdfQueue
      case 'notifications':
        return this.notificationQueue
      case 'cleanup':
        return this.cleanupQueue
      default:
        return null
    }
  }

  // Graceful shutdown
  async close(): Promise<void> {
    console.log('Closing queue connections...')

    await Promise.all([
      this.emailQueue.close(),
      this.pdfQueue.close(),
      this.notificationQueue.close(),
      this.cleanupQueue.close(),
    ])

    await this.redis.disconnect()
  }

  // Health check
  async isHealthy(): Promise<boolean> {
    try {
      await this.redis.ping()
      return true
    } catch (error) {
      console.error('Queue health check failed:', error)
      return false
    }
  }

  // Get queue instances for processors
  getEmailQueue(): Bull.Queue<EmailJobData> {
    return this.emailQueue
  }

  getPDFQueue(): Bull.Queue<PDFJobData> {
    return this.pdfQueue
  }

  getNotificationQueue(): Bull.Queue<NotificationJobData> {
    return this.notificationQueue
  }

  getCleanupQueue(): Bull.Queue<CleanupJobData> {
    return this.cleanupQueue
  }

  getDocumentReminderQueue(): Bull.Queue<DocumentReminderJobData> {
    return this.documentReminderQueue
  }
}

// Singleton instance
let queueInstance: QueueService | null = null

export function createQueueService(config: QueueConfig): QueueService {
  if (!queueInstance) {
    queueInstance = new QueueService(config)
  }
  return queueInstance
}

export function getQueueService(): QueueService | null {
  return queueInstance
}

// Export job data types
export type { EmailJobData, PDFJobData, NotificationJobData, CleanupJobData, DocumentReminderJobData }
