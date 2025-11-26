import fs from 'node:fs/promises'
import path from 'node:path'
import type Bull from 'bull'
import { sendEmail } from './email-service'
import { generatePDF } from './pdf-service'
import type {
  CleanupJobData,
  DocumentReminderJobData,
  EmailJobData,
  NotificationJobData,
  PDFJobData,
  QueueService,
} from './queue-service'

export class QueueProcessors {
  constructor(private queueService: QueueService) {
    this.initializeProcessors()
  }

  private initializeProcessors() {
    // Email processor
    this.queueService
      .getEmailQueue()
      .process('send-email', 5, async (job: Bull.Job<EmailJobData>) => {
        return this.processEmailJob(job)
      })

    // PDF processor
    this.queueService
      .getPDFQueue()
      .process('generate-pdf', 2, async (job: Bull.Job<PDFJobData>) => {
        return this.processPDFJob(job)
      })

    // Notification processor
    this.queueService
      .getNotificationQueue()
      .process('send-notification', 10, async (job: Bull.Job<NotificationJobData>) => {
        return this.processNotificationJob(job)
      })

    // Cleanup processor
    this.queueService
      .getCleanupQueue()
      .process('cleanup', 1, async (job: Bull.Job<CleanupJobData>) => {
        return this.processCleanupJob(job)
      })

    // Scheduled cleanup processor
    this.queueService
      .getCleanupQueue()
      .process('scheduled-cleanup', 1, async (job: Bull.Job<CleanupJobData>) => {
        return this.processScheduledCleanupJob(job)
      })

    // Document reminder processors
    this.queueService
      .getDocumentReminderQueue()
      .process('reminder_check', 2, async (job: Bull.Job<DocumentReminderJobData>) => {
        return this.processDocumentReminderCheck(job)
      })

    this.queueService
      .getDocumentReminderQueue()
      .process('pending_report', 1, async (job: Bull.Job<DocumentReminderJobData>) => {
        return this.processDocumentPendingReport(job)
      })

    this.queueService
      .getDocumentReminderQueue()
      .process('link_cleanup', 1, async (job: Bull.Job<DocumentReminderJobData>) => {
        return this.processDocumentLinkCleanup(job)
      })
  }

  /**
   * Process email jobs
   */
  private async processEmailJob(
    job: Bull.Job<EmailJobData>
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const { to, template, data, from, subject } = job.data

    try {
      console.log(
        `📧 Processing email job ${job.id} - ${template} to ${Array.isArray(to) ? to.join(', ') : to}`
      )

      // Update job progress
      await job.progress(10)

      // Validate required data
      if (!to || !template) {
        throw new Error('Missing required email data: to or template')
      }

      await job.progress(30)

      // Send email using email service
      const result = await sendEmail({
        to,
        template,
        data,
        from,
        subject,
      })

      await job.progress(100)

      console.log(`✅ Email job ${job.id} completed successfully`)

      return {
        success: true,
        messageId: result.messageId || 'unknown',
      }
    } catch (error) {
      console.error(`❌ Email job ${job.id} failed:`, error)

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Process PDF generation jobs
   */
  private async processPDFJob(
    job: Bull.Job<PDFJobData>
  ): Promise<{ success: boolean; filePath?: string; error?: string }> {
    const { type, data, tenantId, userId, outputPath, templatePath } = job.data

    try {
      console.log(`📄 Processing PDF job ${job.id} - ${type} for tenant ${tenantId}`)

      await job.progress(10)

      // Validate required data
      if (!type || !data || !tenantId) {
        throw new Error('Missing required PDF data: type, data, or tenantId')
      }

      await job.progress(30)

      // Generate PDF using PDF service
      const pdfResult = await generatePDF({
        type,
        data,
        tenantId,
        userId,
        outputPath,
        templatePath,
      })

      await job.progress(80)

      // Verify file was created
      if (pdfResult.filePath) {
        try {
          await fs.access(pdfResult.filePath)
        } catch (_error) {
          throw new Error(`Generated PDF file not found: ${pdfResult.filePath}`)
        }
      }

      await job.progress(100)

      console.log(`✅ PDF job ${job.id} completed successfully: ${pdfResult.filePath}`)

      return {
        success: true,
        filePath: pdfResult.filePath,
      }
    } catch (error) {
      console.error(`❌ PDF job ${job.id} failed:`, error)

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Process notification jobs
   */
  private async processNotificationJob(
    job: Bull.Job<NotificationJobData>
  ): Promise<{ success: boolean; response?: Record<string, unknown>; error?: string }> {
    const { type, recipient, title, message, data, tenantId } = job.data

    try {
      console.log(`🔔 Processing notification job ${job.id} - ${type} to ${recipient}`)

      await job.progress(10)

      // Validate required data
      if (!type || !recipient || !message || !tenantId) {
        throw new Error('Missing required notification data')
      }

      await job.progress(30)

      let result: unknown

      switch (type) {
        case 'email':
          result = await this.sendEmailNotification(recipient, title, message, data)
          break

        case 'sms':
          result = await this.sendSMSNotification(recipient, message, data)
          break

        case 'webhook':
          result = await this.sendWebhookNotification(recipient, title, message, data)
          break

        case 'push':
          result = await this.sendPushNotification(recipient, title, message, data)
          break

        default:
          throw new Error(`Unsupported notification type: ${type}`)
      }

      await job.progress(100)

      console.log(`✅ Notification job ${job.id} completed successfully`)

      return {
        success: true,
        response: result,
      }
    } catch (error) {
      console.error(`❌ Notification job ${job.id} failed:`, error)

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Process cleanup jobs
   */
  private async processCleanupJob(
    job: Bull.Job<CleanupJobData>
  ): Promise<{ success: boolean; deletedCount?: number; error?: string }> {
    const { type, tenantId, olderThan } = job.data

    try {
      console.log(
        `🧹 Processing cleanup job ${job.id} - ${type}${tenantId ? ` for tenant ${tenantId}` : ''}`
      )

      await job.progress(10)

      let deletedCount = 0

      switch (type) {
        case 'files':
          deletedCount = await this.cleanupFiles(tenantId, olderThan)
          break

        case 'logs':
          deletedCount = await this.cleanupLogs(olderThan)
          break

        case 'cache':
          deletedCount = await this.cleanupCache(tenantId)
          break

        case 'exports':
          deletedCount = await this.cleanupExports(tenantId, olderThan)
          break

        default:
          throw new Error(`Unsupported cleanup type: ${type}`)
      }

      await job.progress(100)

      console.log(`✅ Cleanup job ${job.id} completed - deleted ${deletedCount} items`)

      return {
        success: true,
        deletedCount,
      }
    } catch (error) {
      console.error(`❌ Cleanup job ${job.id} failed:`, error)

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  /**
   * Process scheduled cleanup jobs
   */
  private async processScheduledCleanupJob(
    job: Bull.Job<CleanupJobData>
  ): Promise<{ success: boolean; results?: Record<string, unknown>; error?: string }> {
    try {
      console.log(`🕒 Processing scheduled cleanup job ${job.id}`)

      const now = new Date()
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

      // Run multiple cleanup tasks
      const results = await Promise.allSettled([
        this.cleanupFiles(undefined, sevenDaysAgo), // Cleanup temp files older than 7 days
        this.cleanupLogs(thirtyDaysAgo), // Cleanup logs older than 30 days
        this.cleanupExports(undefined, sevenDaysAgo), // Cleanup exports older than 7 days
        this.cleanupCache(undefined), // Cleanup expired cache entries
      ])

      const summary = {
        files: results[0].status === 'fulfilled' ? results[0].value : 0,
        logs: results[1].status === 'fulfilled' ? results[1].value : 0,
        exports: results[2].status === 'fulfilled' ? results[2].value : 0,
        cache: results[3].status === 'fulfilled' ? results[3].value : 0,
      }

      console.log(`✅ Scheduled cleanup completed:`, summary)

      return {
        success: true,
        results: summary,
      }
    } catch (error) {
      console.error(`❌ Scheduled cleanup job ${job.id} failed:`, error)

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  // Notification helper methods
  private async sendEmailNotification(
    to: string,
    title: string | undefined,
    message: string,
    data: unknown
  ): Promise<unknown> {
    return sendEmail({
      to,
      template: 'notification',
      data: {
        title: title || 'Notification',
        message,
        ...data,
      },
    })
  }

  private async sendSMSNotification(to: string, message: string, _data: unknown): Promise<unknown> {
    // TODO: Implement SMS service integration (Twilio, etc.)
    console.log(`📱 SMS to ${to}: ${message}`)
    return { status: 'sent', to, message }
  }

  private async sendWebhookNotification(
    url: string,
    title: string | undefined,
    message: string,
    _data: unknown
  ): Promise<unknown> {
    // TODO: Implement webhook delivery
    console.log(`🔗 Webhook to ${url}: ${title} - ${message}`)
    return { status: 'sent', url, title, message }
  }

  private async sendPushNotification(
    recipient: string,
    title: string | undefined,
    message: string,
    _data: unknown
  ): Promise<unknown> {
    // TODO: Implement push notification service
    console.log(`📱 Push to ${recipient}: ${title} - ${message}`)
    return { status: 'sent', recipient, title, message }
  }

  // Cleanup helper methods
  private async cleanupFiles(_tenantId?: string, olderThan?: Date): Promise<number> {
    try {
      const uploadsDir = path.join(process.cwd(), 'uploads')
      const tempDir = path.join(uploadsDir, 'temp')

      let deletedCount = 0

      // Clean temp files
      if (await this.directoryExists(tempDir)) {
        const files = await fs.readdir(tempDir)

        for (const file of files) {
          const filePath = path.join(tempDir, file)
          const stats = await fs.stat(filePath)

          if (olderThan && stats.mtime > olderThan) {
            continue
          }

          await fs.unlink(filePath)
          deletedCount++
        }
      }

      return deletedCount
    } catch (error) {
      console.error('File cleanup error:', error)
      return 0
    }
  }

  private async cleanupLogs(_olderThan?: Date): Promise<number> {
    // TODO: Implement log cleanup
    console.log('📋 Log cleanup not implemented yet')
    return 0
  }

  private async cleanupCache(_tenantId?: string): Promise<number> {
    // TODO: Implement cache cleanup using Redis
    console.log('🗄️ Cache cleanup not implemented yet')
    return 0
  }

  private async cleanupExports(_tenantId?: string, olderThan?: Date): Promise<number> {
    try {
      const exportsDir = path.join(process.cwd(), 'exports')
      let deletedCount = 0

      if (await this.directoryExists(exportsDir)) {
        const files = await fs.readdir(exportsDir)

        for (const file of files) {
          const filePath = path.join(exportsDir, file)
          const stats = await fs.stat(filePath)

          if (olderThan && stats.mtime > olderThan) {
            continue
          }

          await fs.unlink(filePath)
          deletedCount++
        }
      }

      return deletedCount
    } catch (error) {
      console.error('Export cleanup error:', error)
      return 0
    }
  }

  // Document Reminder processing methods
  private async processDocumentReminderCheck(
    job: Bull.Job<DocumentReminderJobData>
  ): Promise<{ processed: number; remindersSent: number; linksExpired: number; errors: string[] }> {
    const { tenantId, maxReminders = 3, sendNotifications = true, dryRun = false } = job.data

    try {
      console.log(`📋 Processing document reminder check job ${job.id} - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

      await job.progress(10)

      // Import dynamically to avoid circular dependencies
      const { processDocumentReminderCheck } = await import('../../modules/document/document-reminder-jobs')

      await job.progress(30)

      const result = await processDocumentReminderCheck(job)

      await job.progress(100)

      console.log(`✅ Document reminder check job ${job.id} completed:`, result)
      return result

    } catch (error) {
      console.error(`❌ Document reminder check job ${job.id} failed:`, error)
      return {
        processed: 0,
        remindersSent: 0,
        linksExpired: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      }
    }
  }

  private async processDocumentPendingReport(
    job: Bull.Job<DocumentReminderJobData>
  ): Promise<{ totalPendingLinks: number; linksByReminderCount: Record<string, number>; expiredLinks: number; averageDaysPending: number; errors: string[] }> {
    const { tenantId } = job.data

    try {
      console.log(`📊 Processing document pending report job ${job.id} - Tenant: ${tenantId || 'ALL'}`)

      await job.progress(10)

      // Import dynamically to avoid circular dependencies
      const { processDocumentPendingReport } = await import('../../modules/document/document-reminder-jobs')

      await job.progress(50)

      const result = await processDocumentPendingReport(job)

      await job.progress(100)

      console.log(`✅ Document pending report job ${job.id} completed:`, result)
      return result

    } catch (error) {
      console.error(`❌ Document pending report job ${job.id} failed:`, error)
      return {
        totalPendingLinks: 0,
        linksByReminderCount: {},
        expiredLinks: 0,
        averageDaysPending: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      }
    }
  }

  private async processDocumentLinkCleanup(
    job: Bull.Job<DocumentReminderJobData>
  ): Promise<{ processed: number; deleted: number; errors: string[] }> {
    const { tenantId, dryRun = false } = job.data

    try {
      console.log(`🧹 Processing document link cleanup job ${job.id} - Tenant: ${tenantId || 'ALL'}, DryRun: ${dryRun}`)

      await job.progress(10)

      // Import dynamically to avoid circular dependencies
      const { processDocumentLinkCleanup } = await import('../../modules/document/document-reminder-jobs')

      await job.progress(50)

      const result = await processDocumentLinkCleanup(job)

      await job.progress(100)

      console.log(`✅ Document link cleanup job ${job.id} completed:`, result)
      return result

    } catch (error) {
      console.error(`❌ Document link cleanup job ${job.id} failed:`, error)
      return {
        processed: 0,
        deleted: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      }
    }
  }

  private async directoryExists(dirPath: string): Promise<boolean> {
    try {
      const stats = await fs.stat(dirPath)
      return stats.isDirectory()
    } catch {
      return false
    }
  }
}

// Helper function to create and start processors
export function createQueueProcessors(queueService: QueueService): QueueProcessors {
  return new QueueProcessors(queueService)
}
