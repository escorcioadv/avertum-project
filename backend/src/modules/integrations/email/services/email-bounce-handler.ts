import type { EmailBounce } from '../types'

export interface BounceNotification {
  messageId: string
  destination: string
  bounceType: 'Permanent' | 'Transient'
  bounceSubType: string
  timestamp: string
  feedbackId?: string
  reportingMTA?: string
  action?: string
  status?: string
  diagnosticCode?: string
}

export interface ComplaintNotification {
  messageId: string
  destination: string
  timestamp: string
  feedbackId?: string
  complaintSubType?: string
  userAgent?: string
  complaintFeedbackType?: string
}

export class EmailBounceHandler {
  private bounces: Map<string, EmailBounce> = new Map()
  private suppressedEmails: Set<string> = new Set()

  async handleBounce(notification: BounceNotification): Promise<void> {
    const bounce: EmailBounce = {
      id: this.generateBounceId(),
      messageId: notification.messageId,
      email: notification.destination,
      type: notification.bounceType === 'Permanent' ? 'hard' : 'soft',
      subType: notification.bounceSubType,
      reason:
        notification.diagnosticCode ||
        `${notification.bounceType} bounce: ${notification.bounceSubType}`,
      timestamp: new Date(notification.timestamp),
      metadata: {
        feedbackId: notification.feedbackId,
        reportingMTA: notification.reportingMTA,
        action: notification.action,
        status: notification.status,
        diagnosticCode: notification.diagnosticCode,
      },
    }

    // Store bounce
    this.bounces.set(bounce.id, bounce)

    // Handle hard bounces by suppressing the email
    if (bounce.type === 'hard') {
      await this.suppressEmail(bounce.email, 'hard_bounce')
    }

    // Update email log
    await this.updateEmailLog(notification.messageId, 'bounced', bounce.reason)

    console.log(`Email bounce handled: ${bounce.email} (${bounce.type})`)

    // TODO: Save to database
    await this.saveBounceToDatabase(bounce)
  }

  async handleComplaint(notification: ComplaintNotification): Promise<void> {
    // Create a bounce-like record for complaints
    const complaint: EmailBounce = {
      id: this.generateBounceId(),
      messageId: notification.messageId,
      email: notification.destination,
      type: 'hard', // Complaints are treated as hard bounces
      subType: notification.complaintSubType || 'complaint',
      reason: `Complaint: ${notification.complaintFeedbackType || 'User marked as spam'}`,
      timestamp: new Date(notification.timestamp),
      metadata: {
        feedbackId: notification.feedbackId,
        complaintSubType: notification.complaintSubType,
        userAgent: notification.userAgent,
        complaintFeedbackType: notification.complaintFeedbackType,
      },
    }

    // Store complaint
    this.bounces.set(complaint.id, complaint)

    // Suppress email to prevent future sends
    await this.suppressEmail(complaint.email, 'complaint')

    // Update email log
    await this.updateEmailLog(notification.messageId, 'complained', complaint.reason)

    console.log(`Email complaint handled: ${complaint.email}`)

    // TODO: Save to database
    await this.saveBounceToDatabase(complaint)
  }

  async suppressEmail(email: string, reason: string): Promise<void> {
    this.suppressedEmails.add(email.toLowerCase())

    console.log(`Email suppressed: ${email} (${reason})`)

    // TODO: Save to database suppression list
    await this.saveSuppressionToDatabase(email, reason)
  }

  async unsuppressEmail(email: string): Promise<void> {
    this.suppressedEmails.delete(email.toLowerCase())

    console.log(`Email unsuppressed: ${email}`)

    // TODO: Remove from database suppression list
    await this.removeSuppressionFromDatabase(email)
  }

  isEmailSuppressed(email: string): boolean {
    return this.suppressedEmails.has(email.toLowerCase())
  }

  getSuppressedEmails(): string[] {
    return Array.from(this.suppressedEmails)
  }

  async validateEmailBeforeSend(email: string): Promise<{ valid: boolean; reason?: string }> {
    const normalizedEmail = email.toLowerCase()

    // Check if email is suppressed
    if (this.suppressedEmails.has(normalizedEmail)) {
      return {
        valid: false,
        reason: 'Email is suppressed due to previous bounces or complaints',
      }
    }

    // Check for recent hard bounces
    const recentBounces = Array.from(this.bounces.values()).filter(
      (bounce) =>
        bounce.email.toLowerCase() === normalizedEmail &&
        bounce.type === 'hard' &&
        bounce.timestamp > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // 30 days
    )

    if (recentBounces.length > 0) {
      return {
        valid: false,
        reason: 'Email has recent hard bounces',
      }
    }

    // Check for excessive soft bounces
    const softBounces = Array.from(this.bounces.values()).filter(
      (bounce) =>
        bounce.email.toLowerCase() === normalizedEmail &&
        bounce.type === 'soft' &&
        bounce.timestamp > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days
    )

    if (softBounces.length >= 5) {
      return {
        valid: false,
        reason: 'Email has too many recent soft bounces',
      }
    }

    return { valid: true }
  }

  getBounceHistory(email: string): EmailBounce[] {
    return Array.from(this.bounces.values())
      .filter((bounce) => bounce.email.toLowerCase() === email.toLowerCase())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
  }

  getBounceStats(): {
    totalBounces: number
    hardBounces: number
    softBounces: number
    complaints: number
    suppressedEmails: number
  } {
    const bounces = Array.from(this.bounces.values())

    return {
      totalBounces: bounces.length,
      hardBounces: bounces.filter((b) => b.type === 'hard' && !b.subType.includes('complaint'))
        .length,
      softBounces: bounces.filter((b) => b.type === 'soft').length,
      complaints: bounces.filter((b) => b.subType.includes('complaint')).length,
      suppressedEmails: this.suppressedEmails.size,
    }
  }

  // Process AWS SES bounce notification
  async processAWSBounce(snsMessage: { Message: string }): Promise<void> {
    try {
      const message = JSON.parse(snsMessage.Message)

      if (message.notificationType === 'Bounce') {
        const bounce = message.bounce

        for (const recipient of bounce.bouncedRecipients) {
          await this.handleBounce({
            messageId: message.mail.messageId,
            destination: recipient.emailAddress,
            bounceType: bounce.bounceType,
            bounceSubType: bounce.bounceSubType,
            timestamp: bounce.timestamp,
            feedbackId: bounce.feedbackId,
            reportingMTA: bounce.reportingMTA,
            action: recipient.action,
            status: recipient.status,
            diagnosticCode: recipient.diagnosticCode,
          })
        }
      } else if (message.notificationType === 'Complaint') {
        const complaint = message.complaint

        for (const recipient of complaint.complainedRecipients) {
          await this.handleComplaint({
            messageId: message.mail.messageId,
            destination: recipient.emailAddress,
            timestamp: complaint.timestamp,
            feedbackId: complaint.feedbackId,
            complaintSubType: complaint.complaintSubType,
            userAgent: complaint.userAgent,
            complaintFeedbackType: complaint.complaintFeedbackType,
          })
        }
      }
    } catch (error) {
      console.error('Error processing AWS bounce notification:', error)
      throw error
    }
  }

  // Process SendGrid webhook
  async processSendGridWebhook(
    events: Array<{
      event: string
      sg_message_id?: string
      email?: string
      type?: string
      reason?: string
      timestamp?: number
    }>
  ): Promise<void> {
    for (const event of events) {
      try {
        if (event.event === 'bounce') {
          await this.handleBounce({
            messageId: event.sg_message_id,
            destination: event.email,
            bounceType: event.type === 'bounce' ? 'Permanent' : 'Transient',
            bounceSubType: event.reason || 'unknown',
            timestamp: new Date(event.timestamp * 1000).toISOString(),
          })
        } else if (event.event === 'spamreport') {
          await this.handleComplaint({
            messageId: event.sg_message_id,
            destination: event.email,
            timestamp: new Date(event.timestamp * 1000).toISOString(),
            complaintFeedbackType: 'spam',
          })
        }
      } catch (error) {
        console.error('Error processing SendGrid event:', error)
      }
    }
  }

  private async updateEmailLog(
    messageId: string,
    status: 'bounced' | 'complained',
    error: string
  ): Promise<void> {
    // TODO: Update email log in database
    console.log(`Email log updated: ${messageId} -> ${status}: ${error}`)
  }

  private async saveBounceToDatabase(bounce: EmailBounce): Promise<void> {
    // TODO: Save bounce to database
    console.log('Bounce saved to database:', bounce.id)
  }

  private async saveSuppressionToDatabase(email: string, reason: string): Promise<void> {
    // TODO: Save suppression to database
    console.log(`Suppression saved: ${email} (${reason})`)
  }

  private async removeSuppressionFromDatabase(email: string): Promise<void> {
    // TODO: Remove suppression from database
    console.log(`Suppression removed: ${email}`)
  }

  private generateBounceId(): string {
    return `bounce_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  // Cleanup old bounces and suppressions
  async cleanup(daysToKeep: number = 90): Promise<void> {
    const cutoffDate = new Date(Date.now() - daysToKeep * 24 * 60 * 60 * 1000)

    // Remove old soft bounces
    const bouncesToRemove = Array.from(this.bounces.entries())
      .filter(([_, bounce]) => bounce.type === 'soft' && bounce.timestamp < cutoffDate)
      .map(([id, _]) => id)

    for (const id of bouncesToRemove) {
      this.bounces.delete(id)
    }

    console.log(`Cleaned up ${bouncesToRemove.length} old soft bounces`)

    // TODO: Cleanup database records
  }

  // Load suppressions from database
  async loadSuppressionsFromDatabase(): Promise<void> {
    // TODO: Load suppressions from database
    // For now, we'll use a mock list
    const mockSuppressions = ['bounced@example.com', 'complained@example.com']

    for (const email of mockSuppressions) {
      this.suppressedEmails.add(email)
    }

    console.log(`Loaded ${mockSuppressions.length} email suppressions`)
  }

  // Export suppressions for external systems
  exportSuppressions(): { email: string; reason: string; timestamp: string }[] {
    // TODO: Get suppression details from database
    return Array.from(this.suppressedEmails).map((email) => ({
      email,
      reason: 'bounce_or_complaint',
      timestamp: new Date().toISOString(),
    }))
  }

  // Import suppressions from external systems
  async importSuppressions(suppressions: { email: string; reason?: string }[]): Promise<void> {
    for (const suppression of suppressions) {
      await this.suppressEmail(suppression.email, suppression.reason || 'imported')
    }

    console.log(`Imported ${suppressions.length} email suppressions`)
  }
}
