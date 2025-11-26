import type { FastifyInstance, FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import fp from 'fastify-plugin'
import { monitoringService } from '../services/monitoring'

interface RateLimitConfig {
  windowMs: number
  max: number
  keyGenerator?: (req: FastifyRequest) => string
  skipRequests?: (req: FastifyRequest) => boolean
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
  onLimitReached?: (req: FastifyRequest, reply: FastifyReply) => void
}

interface AdvancedRateLimitOptions {
  redis?: any // Redis client
  globalLimits: RateLimitConfig
  userLimits?: RateLimitConfig
  tenantLimits?: RateLimitConfig
  endpointLimits?: Record<string, RateLimitConfig>
  ipWhitelist?: string[]
  ipBlacklist?: string[]
  enableDynamicLimits?: boolean
}

interface RateLimitInfo {
  totalRequests: number
  timeWindow: number
  msBeforeNext: number
}

// In-memory store with Redis fallback
class RateLimitStore {
  private cache = new Map<string, { count: number; resetTime: number }>()
  private redis?: any

  constructor(redis?: any) {
    this.redis = redis
  }

  async get(key: string): Promise<RateLimitInfo | null> {
    if (this.redis) {
      try {
        const data = await this.redis.get(key)
        return data ? JSON.parse(data) : null
      } catch (error) {
        // Fallback to memory store
      }
    }

    const entry = this.cache.get(key)
    if (!entry) return null

    // Clean expired entries
    if (Date.now() > entry.resetTime) {
      this.cache.delete(key)
      return null
    }

    return {
      totalRequests: entry.count,
      timeWindow: entry.resetTime - Date.now(),
      msBeforeNext: entry.resetTime - Date.now(),
    }
  }

  async set(key: string, value: RateLimitInfo, ttl: number): Promise<void> {
    const resetTime = Date.now() + ttl

    if (this.redis) {
      try {
        await this.redis.setex(key, Math.ceil(ttl / 1000), JSON.stringify(value))
      } catch (error) {
        // Fallback to memory store
      }
    }

    // Always update memory store as backup
    this.cache.set(key, { count: value.totalRequests, resetTime })

    // Clean old entries periodically
    if (Math.random() < 0.01) {
      this.cleanup()
    }
  }

  async increment(key: string, windowMs: number): Promise<RateLimitInfo> {
    const existing = await this.get(key)
    const now = Date.now()

    if (existing && now < (existing.timeWindow + now - windowMs)) {
      // Within window, increment
      const newValue = {
        totalRequests: existing.totalRequests + 1,
        timeWindow: windowMs,
        msBeforeNext: existing.msBeforeNext,
      }
      await this.set(key, newValue, existing.msBeforeNext)
      return newValue
    } else {
      // New window
      const newValue = {
        totalRequests: 1,
        timeWindow: windowMs,
        msBeforeNext: windowMs,
      }
      await this.set(key, newValue, windowMs)
      return newValue
    }
  }

  private cleanup() {
    const now = Date.now()
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.resetTime) {
        this.cache.delete(key)
      }
    }
  }
}

// Dynamic rate limiting based on system load
class DynamicRateLimiter {
  private baseMultiplier = 1
  private lastCheck = Date.now()

  adjustLimits(config: RateLimitConfig): RateLimitConfig {
    const memUsage = process.memoryUsage()
    const heapUsedPercent = memUsage.heapUsed / memUsage.heapTotal

    // Reduce limits if memory usage is high
    if (heapUsedPercent > 0.8) {
      this.baseMultiplier = 0.5
    } else if (heapUsedPercent > 0.6) {
      this.baseMultiplier = 0.7
    } else {
      this.baseMultiplier = Math.min(1, this.baseMultiplier + 0.1)
    }

    return {
      ...config,
      max: Math.floor(config.max * this.baseMultiplier),
    }
  }
}

const advancedRateLimitPlugin: FastifyPluginAsync<AdvancedRateLimitOptions> = async (
  fastify: FastifyInstance,
  options: AdvancedRateLimitOptions
): Promise<void> => {
  const store = new RateLimitStore(options.redis)
  const dynamicLimiter = new DynamicRateLimiter()

  // Helper to check if IP is whitelisted
  const isWhitelisted = (ip: string): boolean => {
    return options.ipWhitelist?.includes(ip) || false
  }

  // Helper to check if IP is blacklisted
  const isBlacklisted = (ip: string): boolean => {
    return options.ipBlacklist?.includes(ip) || false
  }

  // Generate key for rate limiting
  const generateKey = (
    req: FastifyRequest,
    config: RateLimitConfig,
    prefix: string
  ): string => {
    if (config.keyGenerator) {
      return `${prefix}:${config.keyGenerator(req)}`
    }

    // Default key generation
    const user = (req as any).user
    const tenant = (req as any).tenant
    const parts = [prefix, req.ip]

    if (user) parts.push(`user:${user.id}`)
    if (tenant) parts.push(`tenant:${tenant.id}`)

    return parts.join(':')
  }

  // Rate limit check function
  const checkRateLimit = async (
    req: FastifyRequest,
    reply: FastifyReply,
    config: RateLimitConfig,
    keyPrefix: string
  ): Promise<boolean> => {
    // Apply dynamic limits if enabled
    const effectiveConfig = options.enableDynamicLimits
      ? dynamicLimiter.adjustLimits(config)
      : config

    // Skip if configured
    if (effectiveConfig.skipRequests && effectiveConfig.skipRequests(req)) {
      return true
    }

    const key = generateKey(req, effectiveConfig, keyPrefix)
    const info = await store.increment(key, effectiveConfig.windowMs)

    // Set headers
    reply.header('X-RateLimit-Limit', effectiveConfig.max)
    reply.header('X-RateLimit-Remaining', Math.max(0, effectiveConfig.max - info.totalRequests))
    reply.header('X-RateLimit-Reset', Math.ceil(Date.now() / 1000) + Math.ceil(info.msBeforeNext / 1000))

    if (info.totalRequests > effectiveConfig.max) {
      // Rate limit exceeded
      reply.header('Retry-After', Math.ceil(info.msBeforeNext / 1000))

      // Record metrics
      monitoringService.recordApiError(req.routerPath || req.url || 'unknown', 'RateLimitExceeded')

      // Call callback if provided
      if (effectiveConfig.onLimitReached) {
        effectiveConfig.onLimitReached(req, reply)
      }

      return false
    }

    return true
  }

  // Global rate limiting hook
  fastify.addHook('preHandler', async (req, reply) => {
    const clientIp = req.ip

    // Check blacklist
    if (isBlacklisted(clientIp)) {
      reply.status(403).send({
        error: 'Forbidden',
        message: 'Your IP address has been blocked',
      })
      return
    }

    // Skip whitelist
    if (isWhitelisted(clientIp)) {
      return
    }

    // Apply rate limits in order of specificity

    // 1. Endpoint-specific limits
    const route = req.routerPath || req.url
    if (route && options.endpointLimits?.[route]) {
      const allowed = await checkRateLimit(req, reply, options.endpointLimits[route], 'endpoint')
      if (!allowed) {
        reply.status(429).send({
          error: 'Too Many Requests',
          message: `Rate limit exceeded for endpoint ${route}`,
        })
        return
      }
    }

    // 2. User-specific limits (if authenticated)
    const user = (req as any).user
    if (user && options.userLimits) {
      const allowed = await checkRateLimit(req, reply, options.userLimits, 'user')
      if (!allowed) {
        reply.status(429).send({
          error: 'Too Many Requests',
          message: 'User rate limit exceeded',
        })
        return
      }
    }

    // 3. Tenant-specific limits (if in tenant context)
    const tenant = (req as any).tenant
    if (tenant && options.tenantLimits) {
      const allowed = await checkRateLimit(req, reply, options.tenantLimits, 'tenant')
      if (!allowed) {
        reply.status(429).send({
          error: 'Too Many Requests',
          message: 'Tenant rate limit exceeded',
        })
        return
      }
    }

    // 4. Global limits (always apply)
    const allowed = await checkRateLimit(req, reply, options.globalLimits, 'global')
    if (!allowed) {
      reply.status(429).send({
        error: 'Too Many Requests',
        message: 'Global rate limit exceeded',
      })
      return
    }
  })

  // Admin endpoints for rate limit management
  fastify.get('/admin/rate-limits/stats', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = (request as any).user
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      reply.status(403).send({ error: 'Forbidden' })
      return
    }

    // Return stats about rate limiting
    return {
      store: 'redis' + (options.redis ? ' + memory fallback' : ' (memory only)'),
      dynamicLimits: options.enableDynamicLimits || false,
      globalLimits: options.globalLimits,
      userLimits: options.userLimits,
      tenantLimits: options.tenantLimits,
      endpointLimits: options.endpointLimits,
      whitelistCount: options.ipWhitelist?.length || 0,
      blacklistCount: options.ipBlacklist?.length || 0,
    }
  })

  fastify.post('/admin/rate-limits/blacklist', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = (request as any).user
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      reply.status(403).send({ error: 'Forbidden' })
      return
    }

    const { ip } = request.body as { ip: string }
    if (!ip) {
      reply.status(400).send({ error: 'IP address required' })
      return
    }

    // Add to blacklist
    if (!options.ipBlacklist) {
      options.ipBlacklist = []
    }
    if (!options.ipBlacklist.includes(ip)) {
      options.ipBlacklist.push(ip)
    }

    return { message: 'IP address blacklisted successfully' }
  })

  fastify.delete('/admin/rate-limits/blacklist/:ip', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    const user = (request as any).user
    if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
      reply.status(403).send({ error: 'Forbidden' })
      return
    }

    const { ip } = request.params as { ip: string }

    if (options.ipBlacklist) {
      const index = options.ipBlacklist.indexOf(ip)
      if (index > -1) {
        options.ipBlacklist.splice(index, 1)
      }
    }

    return { message: 'IP address removed from blacklist' }
  })
}

export default fp(advancedRateLimitPlugin, {
  name: 'advanced-rate-limit',
  dependencies: [],
})

// Helper function to create endpoint-specific rate limits
export function createEndpointLimits(): Record<string, RateLimitConfig> {
  return {
    // Auth endpoints - more restrictive
    '/auth/login': {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10, // 10 attempts per window
      keyGenerator: (req) => `login:${req.ip}:${(req.body as any)?.email || 'unknown'}`,
    },
    '/auth/register': {
      windowMs: 15 * 60 * 1000,
      max: 5, // 5 registration attempts
      keyGenerator: (req) => `register:${req.ip}`,
    },
    '/auth/forgot-password': {
      windowMs: 15 * 60 * 1000,
      max: 3, // 3 password reset attempts
      keyGenerator: (req) => `forgot:${req.ip}:${(req.body as any)?.email || 'unknown'}`,
    },

    // Public endpoints - moderate restrictions
    '/public/complaints': {
      windowMs: 15 * 60 * 1000,
      max: 5, // 5 complaints per window
      keyGenerator: (req) => `public-complaint:${req.ip}`,
    },
    '/public/nps/*': {
      windowMs: 5 * 60 * 1000,
      max: 3, // 3 NPS responses per 5 minutes
      keyGenerator: (req) => `nps:${req.ip}`,
    },

    // API endpoints - lenient for authenticated users
    '/api/*': {
      windowMs: 1 * 60 * 1000, // 1 minute
      max: 100, // 100 requests per minute
      skipRequests: (req) => {
        // Skip rate limiting for authenticated users with valid tokens
        return !!(req as any).user
      },
    },

    // File uploads - very restrictive
    '/api/documents/templates': {
      windowMs: 5 * 60 * 1000,
      max: 10, // 10 file uploads per 5 minutes
    },
    '/api/complaints/*/attachments': {
      windowMs: 5 * 60 * 1000,
      max: 20, // 20 attachments per 5 minutes
    },
  }
}