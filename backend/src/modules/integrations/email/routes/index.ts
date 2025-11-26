import type { FastifyInstance } from 'fastify'
import { EmailConfigService } from '../services/email-config-service'
import { EmailQueueService } from '../services/email-queue-service'
import { EmailService } from '../services/email-service'
import type { EmailConfiguration, EmailData, EmailTemplateData } from '../types'

export async function emailRoutes(fastify: FastifyInstance) {
  const emailConfigService = new EmailConfigService()

  // Get tenant-specific email service
  const getEmailService = (tenantId?: string): EmailService => {
    const config = emailConfigService.getConfiguration(tenantId)
    return new EmailService(config)
  }

  // Get tenant-specific email queue service
  const getEmailQueueService = (tenantId?: string): EmailQueueService => {
    const emailService = getEmailService(tenantId)
    return new EmailQueueService(emailService)
  }

  // Get email configuration
  fastify.get(
    '/config',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Get email configuration for current tenant',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              provider: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  type: { type: 'string', enum: ['smtp', 'sendgrid', 'aws_ses'] },
                },
              },
              defaultFrom: { type: 'string' },
              defaultFromName: { type: 'string' },
              isDefault: { type: 'boolean' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const config = emailConfigService.getConfiguration(tenantId)

      reply.send({
        provider: config.provider,
        defaultFrom: config.defaultFrom,
        defaultFromName: config.defaultFromName,
        isDefault:
          !tenantId ||
          !emailConfigService.getTenantProviders().find((tp) => tp.tenantId === tenantId),
      })
    }
  )

  // Update email configuration
  fastify.put(
    '/config',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Update email configuration for current tenant',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['provider', 'credentials', 'defaultFrom', 'defaultFromName'],
          properties: {
            provider: {
              type: 'object',
              required: ['name', 'type'],
              properties: {
                name: { type: 'string' },
                type: { type: 'string', enum: ['smtp', 'sendgrid', 'aws_ses'] },
              },
            },
            credentials: { type: 'object' },
            defaultFrom: { type: 'string', format: 'email' },
            defaultFromName: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const config = request.body as EmailConfiguration

      try {
        // Test configuration before saving
        const isValid = await emailConfigService.testConfiguration(config)
        if (!isValid) {
          return reply.code(400).send({
            success: false,
            message: 'Email configuration test failed',
          })
        }

        await emailConfigService.setTenantConfiguration(tenantId, config)

        reply.send({
          success: true,
          message: 'Email configuration updated successfully',
        })
      } catch (error) {
        reply.code(400).send({
          success: false,
          message: error instanceof Error ? error.message : 'Configuration update failed',
        })
      }
    }
  )

  // Test email configuration
  fastify.post(
    '/config/test',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Test email configuration',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            config: {
              type: 'object',
              properties: {
                provider: { type: 'object' },
                credentials: { type: 'object' },
                defaultFrom: { type: 'string' },
                defaultFromName: { type: 'string' },
              },
            },
            testEmail: { type: 'string', format: 'email' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { config, testEmail } = request.body as {
        config?: EmailConfiguration
        testEmail?: string
      }

      try {
        const tenantId = request.user.tenantId
        const testConfig = config || emailConfigService.getConfiguration(tenantId)

        // Test connection
        const isValid = await emailConfigService.testConfiguration(testConfig)
        if (!isValid) {
          return reply.send({
            success: false,
            message: 'Email configuration test failed',
          })
        }

        // Send test email if email address provided
        if (testEmail) {
          const emailService = new EmailService(testConfig)
          await emailService.sendEmail({
            to: testEmail,
            subject: 'Test Email - Juridico SaaS',
            html: '<h2>Test Email</h2><p>Your email configuration is working correctly!</p>',
            text: 'Test Email - Your email configuration is working correctly!',
          })
        }

        reply.send({
          success: true,
          message: testEmail ? 'Test email sent successfully' : 'Email configuration is valid',
        })
      } catch (error) {
        reply.code(400).send({
          success: false,
          message: error instanceof Error ? error.message : 'Email test failed',
        })
      }
    }
  )

  // Send email
  fastify.post(
    '/send',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Send email',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['to', 'subject'],
          properties: {
            to: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            cc: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            bcc: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            subject: { type: 'string' },
            html: { type: 'string' },
            text: { type: 'string' },
            priority: { type: 'string', enum: ['high', 'normal', 'low'] },
            tags: { type: 'array', items: { type: 'string' } },
            metadata: { type: 'object' },
            async: { type: 'boolean' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              messageId: { type: 'string' },
              jobId: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const emailData = request.body as EmailData & { async?: boolean }

      try {
        if (emailData.async !== false) {
          // Send asynchronously via queue
          const queueService = getEmailQueueService(tenantId)
          const jobId = await queueService.addToQueue(tenantId, emailData)

          reply.send({
            success: true,
            jobId,
            messageId: '',
          })
        } else {
          // Send synchronously
          const emailService = getEmailService(tenantId)
          const result = await emailService.sendEmail(emailData)

          reply.send({
            success: true,
            messageId: result.messageId,
            jobId: '',
          })
        }
      } catch (error) {
        reply.code(500).send({
          success: false,
          message: error instanceof Error ? error.message : 'Email send failed',
        })
      }
    }
  )

  // Send email from template
  fastify.post(
    '/send/template',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Send email from template',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          required: ['templateId', 'to', 'templateData'],
          properties: {
            templateId: { type: 'string' },
            to: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            templateData: { type: 'object' },
            cc: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            bcc: {
              oneOf: [
                { type: 'string', format: 'email' },
                { type: 'array', items: { type: 'string', format: 'email' } },
              ],
            },
            priority: { type: 'string', enum: ['high', 'normal', 'low'] },
            tags: { type: 'array', items: { type: 'string' } },
            metadata: { type: 'object' },
            async: { type: 'boolean' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              messageId: { type: 'string' },
              jobId: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const {
        templateId,
        to,
        templateData,
        cc,
        bcc,
        priority,
        tags,
        metadata,
        async: asyncSend = true,
      } = request.body as {
        templateId: string
        to: string | string[]
        templateData: EmailTemplateData
        cc?: string | string[]
        bcc?: string | string[]
        priority?: 'high' | 'normal' | 'low'
        tags?: string[]
        metadata?: Record<string, unknown>
        async?: boolean
      }

      try {
        if (asyncSend) {
          // Send asynchronously via queue
          const queueService = getEmailQueueService(tenantId)
          const jobId = await queueService.addTemplateToQueue(
            tenantId,
            templateId,
            templateData,
            to,
            { cc, bcc, priority, tags, metadata }
          )

          reply.send({
            success: true,
            jobId,
            messageId: '',
          })
        } else {
          // Send synchronously
          const emailService = getEmailService(tenantId)
          const result = await emailService.sendFromTemplate(templateId, templateData, to, {
            cc,
            bcc,
            priority,
            tags,
            metadata,
          })

          reply.send({
            success: true,
            messageId: result.messageId,
            jobId: '',
          })
        }
      } catch (error) {
        reply.code(500).send({
          success: false,
          message: error instanceof Error ? error.message : 'Template email send failed',
        })
      }
    }
  )

  // Get queue status
  fastify.get(
    '/queue/status',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Get email queue status',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              total: { type: 'number' },
              pending: { type: 'number' },
              processing: { type: 'number' },
              failed: { type: 'number' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const queueService = getEmailQueueService(tenantId)
      const status = queueService.getQueueStatus()

      reply.send(status)
    }
  )

  // Get job status
  fastify.get(
    '/queue/job/:jobId',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Get email job status',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          properties: {
            jobId: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              status: { type: 'string' },
              attempts: { type: 'number' },
              maxAttempts: { type: 'number' },
              createdAt: { type: 'string' },
              lastError: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const { jobId } = request.params as { jobId: string }

      const queueService = getEmailQueueService(tenantId)
      const job = queueService.getJobStatus(jobId)

      if (!job) {
        return reply.code(404).send({ message: 'Job not found' })
      }

      reply.send({
        id: job.id,
        status: job.status,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        createdAt: job.createdAt.toISOString(),
        lastError: job.lastError,
      })
    }
  )

  // Cancel job
  fastify.delete(
    '/queue/job/:jobId',
    {
      preHandler: [fastify.authenticate],
      schema: {
        description: 'Cancel email job',
        tags: ['Email'],
        security: [{ bearerAuth: [] }],
        params: {
          type: 'object',
          properties: {
            jobId: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const tenantId = request.user.tenantId
      const { jobId } = request.params as { jobId: string }

      const queueService = getEmailQueueService(tenantId)
      const cancelled = queueService.cancelJob(jobId)

      reply.send({
        success: cancelled,
        message: cancelled ? 'Job cancelled successfully' : 'Job not found or cannot be cancelled',
      })
    }
  )

  // Webhook for email delivery status (SendGrid, AWS SES, etc.)
  fastify.post(
    '/webhook/delivery',
    {
      schema: {
        description: 'Webhook for email delivery status updates',
        tags: ['Email'],
        body: { type: 'object' },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
            },
          },
        },
      },
    },
    async (request, reply) => {
      // Handle delivery status webhooks from email providers
      // This would update email logs in the database
      console.log('Email delivery webhook received:', request.body)

      // TODO: Process webhook based on provider and update email logs

      reply.send({ success: true })
    }
  )
}
