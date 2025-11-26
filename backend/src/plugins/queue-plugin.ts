import type { FastifyInstance, FastifyPluginAsync, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import {
  createQueueProcessors,
  type QueueProcessors,
} from '../shared/services/queue-processors-service'
import {
  createQueueService,
  type QueueConfig,
  type QueueService,
} from '../shared/services/queue-service'

declare module 'fastify' {
  interface FastifyInstance {
    queue: QueueService
    queueProcessors: QueueProcessors
  }
}

export interface QueuePluginOptions {
  redis: {
    host: string
    port: number
    password?: string
    db?: number
  }
  enabled?: boolean
  concurrency?: number
  enableProcessors?: boolean
}

const queuePlugin: FastifyPluginAsync<QueuePluginOptions> = async (
  fastify: FastifyInstance,
  options: QueuePluginOptions
): Promise<void> => {
  // Skip queue setup if disabled
  if (options.enabled === false) {
    fastify.log.info('Queue disabled - using null queue service')

    // Create a null queue service for development/testing
    const nullQueueService = createNullQueueService()
    fastify.decorate('queue', nullQueueService)

    const nullProcessors = createNullProcessors()
    fastify.decorate('queueProcessors', nullProcessors)
    return
  }

  try {
    // Create queue service
    const queueConfig: QueueConfig = {
      redis: options.redis,
      concurrency: options.concurrency || 5,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    }

    const queueService = createQueueService(queueConfig)

    // Test queue connection
    const isHealthy = await queueService.isHealthy()
    if (!isHealthy) {
      throw new Error('Queue health check failed')
    }

    // Decorate Fastify instance
    fastify.decorate('queue', queueService)

    // Initialize processors if enabled
    if (options.enableProcessors !== false) {
      const processors = createQueueProcessors(queueService)
      fastify.decorate('queueProcessors', processors)
      fastify.log.info('Queue processors initialized')
    }

    fastify.log.info('Queue service initialized successfully')

    // Graceful shutdown
    fastify.addHook('onClose', async () => {
      fastify.log.info('Closing queue connections...')
      await queueService.close()
    })

    // Health check endpoint
    fastify.get('/health/queue', async (_request, reply) => {
      try {
        const isHealthy = await queueService.isHealthy()
        const stats = await queueService.getQueueStats()

        if (isHealthy) {
          return {
            status: 'ok',
            queues: stats,
            timestamp: new Date().toISOString(),
          }
        } else {
          reply.status(503)
          return {
            status: 'error',
            message: 'Queue connection failed',
            timestamp: new Date().toISOString(),
          }
        }
      } catch (error) {
        reply.status(503)
        return {
          status: 'error',
          message: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
        }
      }
    })

    // Queue stats endpoint (admin only)
    fastify.get(
      '/admin/queue/stats',
      {
        preHandler: async (_request, _reply) => {
          // TODO: Add authentication middleware
          // requireAuth, requirePermission(Permission.ADMIN_QUEUE)
        },
      },
      async (_request, reply) => {
        try {
          const stats = await queueService.getQueueStats()
          return {
            success: true,
            data: stats,
          }
        } catch (error) {
          reply.status(500)
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          }
        }
      }
    )

    // Retry failed jobs endpoint (admin only)
    fastify.post(
      '/admin/queue/:queueName/retry',
      {
        schema: {
          params: {
            type: 'object',
            required: ['queueName'],
            properties: {
              queueName: {
                type: 'string',
                enum: ['email', 'pdf-generation', 'notifications', 'cleanup'],
              },
            },
          },
        },
        preHandler: async (_request, _reply) => {
          // TODO: Add authentication middleware
        },
      },
      async (request: FastifyRequest, reply) => {
        try {
          const { queueName } = request.params
          const retriedCount = await queueService.retryFailedJobs(queueName)

          return {
            success: true,
            message: `Retried ${retriedCount} failed jobs in ${queueName} queue`,
          }
        } catch (error) {
          reply.status(500)
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          }
        }
      }
    )

    // Clear queue endpoint (admin only)
    fastify.delete(
      '/admin/queue/:queueName',
      {
        schema: {
          params: {
            type: 'object',
            required: ['queueName'],
            properties: {
              queueName: {
                type: 'string',
                enum: ['email', 'pdf-generation', 'notifications', 'cleanup'],
              },
            },
          },
          querystring: {
            type: 'object',
            properties: {
              status: {
                type: 'string',
                enum: ['completed', 'failed', 'waiting'],
              },
            },
          },
        },
        preHandler: async (_request, _reply) => {
          // TODO: Add authentication middleware
        },
      },
      async (request: FastifyRequest, reply) => {
        try {
          const { queueName } = request.params
          const { status } = request.query

          await queueService.clearQueue(queueName, status)

          return {
            success: true,
            message: `Cleared ${status || 'all'} jobs from ${queueName} queue`,
          }
        } catch (error) {
          reply.status(500)
          return {
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
          }
        }
      }
    )
  } catch (error) {
    fastify.log.error('Failed to initialize queue service:', error)

    // In production, we might want to fail fast
    if (process.env.NODE_ENV === 'production') {
      throw error
    }

    // In development, use null queue service
    fastify.log.warn('Using null queue service for development')
    const nullQueueService = createNullQueueService()
    fastify.decorate('queue', nullQueueService)

    const nullProcessors = createNullProcessors()
    fastify.decorate('queueProcessors', nullProcessors)
  }
}

// Null queue service for development/testing
function createNullQueueService(): QueueService {
  return {
    addEmailJob: async () => ({ id: 'null-job', data: {} }),
    addBulkEmailJob: async () => [{ id: 'null-job', data: {} }],
    addPDFJob: async () => ({ id: 'null-job', data: {} }),
    addNotificationJob: async () => ({ id: 'null-job', data: {} }),
    addBulkNotificationJob: async () => [{ id: 'null-job', data: {} }],
    addCleanupJob: async () => ({ id: 'null-job', data: {} }),
    scheduleCleanupJob: async () => ({ id: 'null-job', data: {} }),
    getQueueStats: async () => ({
      email: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
      pdf: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
      notification: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
      cleanup: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
    }),
    getJobById: async () => null,
    removeJob: async () => true,
    retryFailedJobs: async () => 0,
    clearQueue: async () => {},
    close: async () => {},
    isHealthy: async () => true,
  }
}

function createNullProcessors(): QueueProcessors {
  return {
    // Null processors - no actual processing
  }
}

// Helper decorator for easy job creation
declare module 'fastify' {
  interface FastifyInstance {
    sendEmailJob: (data: unknown, options?: unknown) => Promise<unknown>
    generatePDFJob: (data: unknown, options?: unknown) => Promise<unknown>
    sendNotificationJob: (data: unknown, options?: unknown) => Promise<unknown>
    scheduleCleanupJob: (data: unknown, options?: unknown) => Promise<unknown>
  }
}

const queueHelperPlugin: FastifyPluginAsync = async (fastify: FastifyInstance): Promise<void> => {
  fastify.decorate('sendEmailJob', async function (data: unknown, options?: unknown) {
    return await this.queue.addEmailJob(data, options)
  })

  fastify.decorate('generatePDFJob', async function (data: unknown, options?: unknown) {
    return await this.queue.addPDFJob(data, options)
  })

  fastify.decorate('sendNotificationJob', async function (data: unknown, options?: unknown) {
    return await this.queue.addNotificationJob(data, options)
  })

  fastify.decorate('scheduleCleanupJob', async function (data: unknown, options?: unknown) {
    return await this.queue.addCleanupJob(data, options)
  })
}

export default fp(queuePlugin, {
  name: 'queue',
  dependencies: [],
})

export const queueHelper = fp(queueHelperPlugin, {
  name: 'queue-helper',
  dependencies: ['queue'],
})
