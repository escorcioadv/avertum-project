import {
  type EmailJobData,
  getQueueService,
  type NotificationJobData,
  type PDFJobData,
} from './queue-service'

/**
 * Service to integrate existing services with the queue system
 */
/**
 * Send email via queue with priority and retry logic
 */
export async function queueEmail(data: {
  to: string | string[]
  template: string
  data: Record<string, unknown>
  from?: string
  subject?: string
  priority?: 'low' | 'normal' | 'high' | 'critical'
  delay?: number
}) {
  const queueService = getQueueService()

  if (!queueService) {
    console.warn('Queue service not available, falling back to direct email send')
    // TODO: Fallback to direct email service
    return null
  }

  const emailJobData: EmailJobData = {
    to: data.to,
    template: data.template,
    data: data.data,
    from: data.from,
    subject: data.subject,
    priority: data.priority || 'normal',
  }

  return await queueService.addEmailJob(emailJobData, {
    delay: data.delay,
  })
}

/**
 * Send complaint notification emails
 */
export async function queueComplaintNotification(data: {
  type: 'new' | 'update' | 'resolved' | 'sla-violation'
  tenantId: string
  complaintId: string
  protocol: string
  patientName: string
  patientEmail: string
  clinicName: string
  message?: string
  trackingUrl?: string
  slaDeadline?: Date
}) {
  let template: string
  let priority: 'low' | 'normal' | 'high' | 'critical' = 'normal'

  switch (data.type) {
    case 'new':
      template = 'complaint-confirmation'
      priority = 'high'
      break
    case 'update':
      template = 'complaint-update'
      priority = 'normal'
      break
    case 'resolved':
      template = 'complaint-resolved'
      priority = 'high'
      break
    case 'sla-violation':
      template = 'sla-violation'
      priority = 'critical'
      break
    default:
      throw new Error(`Unknown complaint notification type: ${data.type}`)
  }

  return await queueEmail({
    to: data.patientEmail,
    template,
    data: {
      protocol: data.protocol,
      patientName: data.patientName,
      clinicName: data.clinicName,
      message: data.message,
      trackingUrl: data.trackingUrl,
      slaDeadline: data.slaDeadline?.toLocaleString('pt-BR'),
    },
    priority,
  })
}

/**
 * Queue PDF generation
 */
export async function queuePDFGeneration(data: {
  type: 'complaint' | 'document' | 'report'
  tenantId: string
  userId?: string
  data: Record<string, unknown>
  outputPath?: string
  templatePath?: string
}) {
  const queueService = getQueueService()

  if (!queueService) {
    console.warn('Queue service not available, falling back to direct PDF generation')
    // TODO: Fallback to direct PDF service
    return null
  }

  const pdfJobData: PDFJobData = {
    type: data.type,
    data: data.data,
    tenantId: data.tenantId,
    userId: data.userId,
    outputPath: data.outputPath,
    templatePath: data.templatePath,
  }

  return await queueService.addPDFJob(pdfJobData)
}

/**
 * Queue complaint document export
 */
export async function queueComplaintExport(data: {
  complaintId: string
  tenantId: string
  userId: string
  format: 'pdf' | 'docx'
  includeAttachments: boolean
}) {
  return await queuePDFGeneration({
    type: 'complaint',
    tenantId: data.tenantId,
    userId: data.userId,
    data: {
      complaintId: data.complaintId,
      format: data.format,
      includeAttachments: data.includeAttachments,
    },
  })
}

/**
 * Queue notification
 */
export async function queueNotification(data: {
  type: 'email' | 'sms' | 'webhook' | 'push'
  recipient: string
  title?: string
  message: string
  data?: Record<string, unknown>
  tenantId: string
  userId?: string
}) {
  const queueService = getQueueService()

  if (!queueService) {
    console.warn('Queue service not available, falling back to direct notification')
    return null
  }

  const notificationJobData: NotificationJobData = {
    type: data.type,
    recipient: data.recipient,
    title: data.title,
    message: data.message,
    data: data.data,
    tenantId: data.tenantId,
    userId: data.userId,
  }

  return await queueService.addNotificationJob(notificationJobData)
}

/**
 * Queue SLA violation alerts
 */
export async function queueSLAViolationAlerts(
  violations: Array<{
    complaintId: string
    protocol: string
    patientName: string
    patientEmail: string
    tenantId: string
    clinicName: string
    slaDeadline: Date
    assigneeEmail?: string
  }>
) {
  const jobs = []

  for (const violation of violations) {
    // Send alert to patient
    jobs.push(
      queueComplaintNotification({
        type: 'sla-violation',
        tenantId: violation.tenantId,
        complaintId: violation.complaintId,
        protocol: violation.protocol,
        patientName: violation.patientName,
        patientEmail: violation.patientEmail,
        clinicName: violation.clinicName,
        slaDeadline: violation.slaDeadline,
      })
    )

    // Send alert to assignee if available
    if (violation.assigneeEmail) {
      jobs.push(
        queueEmail({
          to: violation.assigneeEmail,
          template: 'sla-violation-assignee',
          data: {
            protocol: violation.protocol,
            patientName: violation.patientName,
            clinicName: violation.clinicName,
            slaDeadline: violation.slaDeadline.toLocaleString('pt-BR'),
          },
          priority: 'critical',
        })
      )
    }
  }

  return await Promise.all(jobs)
}

/**
 * Queue bulk notifications for marketing/announcements
 */
export async function queueBulkNotifications(data: {
  recipients: Array<{
    email: string
    name: string
    tenantId: string
  }>
  template: string
  templateData: Record<string, unknown>
  priority?: 'low' | 'normal' | 'high' | 'critical'
  batchSize?: number
}) {
  const queueService = getQueueService()

  if (!queueService) {
    console.warn('Queue service not available')
    return null
  }

  const batchSize = data.batchSize || 100
  const batches = []

  // Split recipients into batches
  for (let i = 0; i < data.recipients.length; i += batchSize) {
    const batch = data.recipients.slice(i, i + batchSize)

    const emailJobs = batch.map((recipient) => ({
      to: recipient.email,
      template: data.template,
      data: {
        ...data.templateData,
        recipientName: recipient.name,
        tenantId: recipient.tenantId,
      },
      priority: data.priority || 'low',
    }))

    batches.push(queueService.addBulkEmailJob(emailJobs))
  }

  return await Promise.all(batches)
}

/**
 * Schedule daily cleanup jobs
 */
export async function scheduleCleanupJobs() {
  const queueService = getQueueService()

  if (!queueService) {
    console.warn('Queue service not available')
    return null
  }

  // Schedule different types of cleanup
  const cleanupJobs = [
    // Cleanup temp files older than 7 days
    queueService.scheduleCleanupJob({
      type: 'files',
      olderThan: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    }),

    // Cleanup logs older than 30 days
    queueService.scheduleCleanupJob({
      type: 'logs',
      olderThan: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    }),

    // Cleanup exports older than 7 days
    queueService.scheduleCleanupJob({
      type: 'exports',
      olderThan: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    }),

    // Cleanup expired cache entries
    queueService.scheduleCleanupJob({
      type: 'cache',
    }),
  ]

  return await Promise.all(cleanupJobs)
}

/**
 * Get queue statistics for monitoring
 */
export async function getQueueStats() {
  const queueService = getQueueService()

  if (!queueService) {
    return null
  }

  return await queueService.getQueueStats()
}
