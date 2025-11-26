import type { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import fp from 'fastify-plugin'
import {
  type CacheConfig,
  type CacheService,
  createCacheService,
} from '../shared/services/cache-service'

declare module 'fastify' {
  interface FastifyInstance {
    cache: CacheService
  }
}

export interface CachePluginOptions {
  redis: CacheConfig
  enabled?: boolean
}

const cachePlugin: FastifyPluginAsync<CachePluginOptions> = async (
  fastify: FastifyInstance,
  options: CachePluginOptions
): Promise<void> => {
  // Skip cache setup if disabled
  if (options.enabled === false) {
    fastify.log.info('Cache disabled - using null cache service')

    // Create a null cache service for development/testing
    const nullCacheService = createNullCacheService()
    fastify.decorate('cache', nullCacheService)
    return
  }

  try {
    // Create cache service
    const cacheService = createCacheService(options.redis)

    // Connect to Redis
    await cacheService.connect()

    // Test connection
    const isHealthy = await cacheService.ping()
    if (!isHealthy) {
      throw new Error('Redis ping failed')
    }

    // Decorate Fastify instance
    fastify.decorate('cache', cacheService)

    fastify.log.info('Cache service initialized successfully')

    // Graceful shutdown
    fastify.addHook('onClose', async () => {
      fastify.log.info('Closing cache connection...')
      await cacheService.disconnect()
    })

    // Health check endpoint
    fastify.get('/health/cache', async (_request, reply) => {
      try {
        const isHealthy = await cacheService.ping()
        const isReady = cacheService.isReady()

        if (isHealthy && isReady) {
          return {
            status: 'ok',
            redis: 'connected',
            timestamp: new Date().toISOString(),
          }
        } else {
          reply.status(503)
          return {
            status: 'error',
            redis: 'disconnected',
            timestamp: new Date().toISOString(),
          }
        }
      } catch (error) {
        reply.status(503)
        return {
          status: 'error',
          redis: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
        }
      }
    })
  } catch (error) {
    fastify.log.error('Failed to initialize cache service:', error)

    // In production, we might want to fail fast
    if (process.env.NODE_ENV === 'production') {
      throw error
    }

    // In development, use null cache service
    fastify.log.warn('Using null cache service for development')
    const nullCacheService = createNullCacheService()
    fastify.decorate('cache', nullCacheService)
  }
}

// Null cache service for development/testing
function createNullCacheService(): CacheService {
  return {
    connect: async () => {},
    disconnect: async () => {},
    get: async () => null,
    set: async () => true,
    delete: async () => true,
    invalidate: async () => 0,
    exists: async () => false,
    ttl: async () => -1,
    expire: async () => true,
    increment: async () => 1,
    getOrSet: async (_key: string, fetcher: () => Promise<unknown>) => {
      return await fetcher()
    },
    mget: async (keys: string[]) => keys.map(() => null),
    mset: async () => true,
    ping: async () => true,
    getRedisInstance: () => null as unknown,
    isReady: () => false,
  } as CacheService
}

// Helper decorator for caching responses
declare module 'fastify' {
  interface FastifyInstance {
    withCache: <T>(key: string, fetcher: () => Promise<T>, ttl?: number) => Promise<T | null>
  }
}

const cacheHelperPlugin: FastifyPluginAsync = async (fastify: FastifyInstance): Promise<void> => {
  fastify.decorate(
    'withCache',
    async function <T>(
      key: string,
      fetcher: () => Promise<T>,
      ttl: number = 300 // 5 minutes default
    ): Promise<T | null> {
      return await this.cache.getOrSet(key, fetcher, ttl)
    }
  )
}

export default fp(cachePlugin, {
  name: 'cache',
  dependencies: [],
})

export const cacheHelper = fp(cacheHelperPlugin, {
  name: 'cache-helper',
  dependencies: ['cache'],
})

// Cache middleware for routes
export function cacheResponse(ttl: number = 300) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const cacheKey = `response:${request.method}:${request.url}:${request.tenant?.id || 'global'}`

    const cached = await request.server.cache.get(cacheKey)
    if (cached) {
      reply.header('X-Cache', 'HIT')
      return reply.send(cached)
    }

    // Store original send function
    const originalSend = reply.send.bind(reply)

    // Override send to cache response
    reply.send = (payload: unknown) => {
      if (reply.statusCode >= 200 && reply.statusCode < 300) {
        request.server.cache.set(cacheKey, payload, ttl).catch((error: unknown) => {
          request.log.error('Cache set error:', error)
        })
      }
      reply.header('X-Cache', 'MISS')
      return originalSend(payload)
    }
  }
}
