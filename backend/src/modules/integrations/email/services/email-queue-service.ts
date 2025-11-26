import type {
  EmailData,
  EmailLog,
  EmailQueueJob,
  EmailSendResult,
  EmailTemplateData,
} from '../types'
import type { EmailService } from './email-service'

export class EmailQueueService {
  private emailService: EmailService
  private queue: Map<string, EmailQueueJob> = new Map()
  private processing = false
  private retryDelays = [1000, 5000, 15000, 60000] // 1s, 5s, 15s, 1m

  constructor(emailService: EmailService) {
    this.emailService = emailService
    this.startProcessing()
  }

  async addToQueue(
    tenantId: string,
    emailData: EmailData,
    options?: {
      maxAttempts?: number
      scheduledAt?: Date
      priority?: number
    }
  ): Promise<string> {
    const jobId = this.generateJobId()
    const job: EmailQueueJob = {
      id: jobId,
      tenantId,
      emailData,
      attempts: 0,
      maxAttempts: options?.maxAttempts || 3,
      scheduledAt: options?.scheduledAt,
      createdAt: new Date(),
      status: 'pending',
    }

    this.queue.set(jobId, job)

    console.log(`Email job ${jobId} added to queue for tenant ${tenantId}`)
    return jobId
  }

  async addTemplateToQueue(
    tenantId: string,
    templateId: string,
    templateData: EmailTemplateData,
    recipient: string | string[],
    options?: {
      cc?: string | string[]
      bcc?: string | string[]
      attachments?: EmailData['attachments']
      priority?: EmailData['priority']
      tags?: string[]
      metadata?: Record<string, unknown>
      maxAttempts?: number
      scheduledAt?: Date
    }
  ): Promise<string> {
    const emailData: EmailData = {
      to: recipient,
      cc: options?.cc,
      bcc: options?.bcc,
      subject: '', // Will be filled by template
      html: '', // Will be filled by template
      attachments: options?.attachments,
      priority: options?.priority,
      tags: options?.tags,
      metadata: {
        ...options?.metadata,
        templateId,
        templateData,
      },
      templateId,
      templateData,
    }

    return await this.addToQueue(tenantId, emailData, {
      maxAttempts: options?.maxAttempts,
      scheduledAt: options?.scheduledAt,
    })
  }

  private async startProcessing(): Promise<void> {
    if (this.processing) return

    this.processing = true

    while (this.processing) {
      try {
        await this.processNextJob()
        await this.sleep(1000) // Process jobs every second
      } catch (error) {
        console.error('Error processing email queue:', error)
        await this.sleep(5000) // Wait longer on error
      }
    }
  }

  private async processNextJob(): Promise<void> {
    const pendingJobs = Array.from(this.queue.values())
      .filter((job) => job.status === 'pending')
      .filter((job) => !job.scheduledAt || job.scheduledAt <= new Date())
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

    if (pendingJobs.length === 0) return

    const job = pendingJobs[0]
    await this.processJob(job)
  }

  private async processJob(job: EmailQueueJob): Promise<void> {
    job.status = 'processing'
    job.attempts++

    try {
      let result: EmailSendResult

      if (job.emailData.templateId && job.emailData.templateData) {
        result = await this.emailService.sendFromTemplate(
          job.emailData.templateId,
          job.emailData.templateData,
          job.emailData.to,
          {
            cc: job.emailData.cc,
            bcc: job.emailData.bcc,
            attachments: job.emailData.attachments,
            priority: job.emailData.priority,
            tags: job.emailData.tags,
            metadata: job.emailData.metadata,
          }
        )
      } else {
        result = await this.emailService.sendEmail(job.emailData)
      }

      if (result.rejected.length > 0) {
        throw new Error(`Email rejected for: ${result.rejected.join(', ')}`)
      }

      job.status = 'sent'
      await this.logEmailSent(job, result)

      console.log(`Email job ${job.id} sent successfully`)

      // Remove from queue after successful send
      this.queue.delete(job.id)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      job.lastError = errorMessage

      if (job.attempts >= job.maxAttempts) {
        job.status = 'failed'
        await this.logEmailFailed(job, errorMessage)
        console.error(`Email job ${job.id} failed permanently:`, errorMessage)

        // Remove failed job from queue
        this.queue.delete(job.id)
      } else {
        job.status = 'pending'

        // Schedule retry with exponential backoff
        const retryDelay = this.retryDelays[Math.min(job.attempts - 1, this.retryDelays.length - 1)]
        job.scheduledAt = new Date(Date.now() + retryDelay)

        console.log(
          `Email job ${job.id} scheduled for retry in ${retryDelay}ms (attempt ${job.attempts}/${job.maxAttempts})`
        )
      }
    }
  }

  private async logEmailSent(job: EmailQueueJob, result: EmailSendResult): Promise<void> {
    const log: EmailLog = {
      id: this.generateLogId(),
      tenantId: job.tenantId,
      messageId: result.messageId,
      to: Array.isArray(job.emailData.to) ? job.emailData.to : [job.emailData.to],
      subject: job.emailData.subject,
      status: 'sent',
      provider: this.emailService.getProviderInfo().type,
      sentAt: new Date(),
      metadata: {
        jobId: job.id,
        attempts: job.attempts,
        tags: job.emailData.tags,
        ...job.emailData.metadata,
      },
    }

    // TODO: Save to database
    console.log('Email sent log:', log)
  }

  private async logEmailFailed(job: EmailQueueJob, error: string): Promise<void> {
    const log: EmailLog = {
      id: this.generateLogId(),
      tenantId: job.tenantId,
      messageId: '',
      to: Array.isArray(job.emailData.to) ? job.emailData.to : [job.emailData.to],
      subject: job.emailData.subject,
      status: 'failed',
      provider: this.emailService.getProviderInfo().type,
      sentAt: new Date(),
      error,
      metadata: {
        jobId: job.id,
        attempts: job.attempts,
        tags: job.emailData.tags,
        ...job.emailData.metadata,
      },
    }

    // TODO: Save to database
    console.error('Email failed log:', log)
  }

  getQueueStatus() {
    const stats = {
      total: this.queue.size,
      pending: 0,
      processing: 0,
      failed: 0,
    }

    for (const job of this.queue.values()) {
      switch (job.status) {
        case 'pending':
          stats.pending++
          break
        case 'processing':
          stats.processing++
          break
        case 'failed':
          stats.failed++
          break
      }
    }

    return stats
  }

  getJobStatus(jobId: string): EmailQueueJob | null {
    return this.queue.get(jobId) || null
  }

  cancelJob(jobId: string): boolean {
    const job = this.queue.get(jobId)
    if (!job || job.status === 'processing') {
      return false
    }

    job.status = 'cancelled'
    this.queue.delete(jobId)
    return true
  }

  clearQueue(): void {
    this.queue.clear()
  }

  stopProcessing(): void {
    this.processing = false
  }

  private generateJobId(): string {
    return `email_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private generateLogId(): string {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  // Utility methods for common email operations
  async sendNewComplaintNotification(
    tenantId: string,
    recipientEmail: string,
    data: {
      protocol: string
      complaintTitle: string
      recipientName: string
      companyName: string
    }
  ): Promise<string> {
    return await this.addTemplateToQueue(tenantId, 'new-complaint', data, recipientEmail, {
      tags: ['complaint', 'notification'],
      priority: 'high',
    })
  }

  async sendSLAAlert(
    tenantId: string,
    recipientEmail: string,
    data: {
      protocol: string
      slaDeadline: string
      recipientName: string
      companyName: string
    }
  ): Promise<string> {
    return await this.addTemplateToQueue(tenantId, 'sla-alert', data, recipientEmail, {
      tags: ['sla', 'alert', 'urgent'],
      priority: 'high',
    })
  }

  async sendNPSSurvey(
    tenantId: string,
    recipientEmail: string,
    data: {
      recipientName: string
      clinicName: string
      npsLink: string
    }
  ): Promise<string> {
    return await this.addTemplateToQueue(tenantId, 'nps-survey', data, recipientEmail, {
      tags: ['nps', 'survey'],
      priority: 'normal',
    })
  }

  async sendDocumentSigningNotification(
    tenantId: string,
    recipientEmail: string,
    data: {
      signerName: string
      documentName: string
      documentLink: string
      companyName: string
    }
  ): Promise<string> {
    return await this.addTemplateToQueue(tenantId, 'document-ready', data, recipientEmail, {
      tags: ['document', 'signature'],
      priority: 'normal',
    })
  }
}
