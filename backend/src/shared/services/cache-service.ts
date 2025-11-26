import Redis from 'ioredis'

export interface CacheConfig {
  host: string
  port: number
  password?: string
  db?: number
  retryDelayOnFailover?: number
  maxRetriesPerRequest?: number
  connectTimeout?: number
  lazyConnect?: boolean
}

export class CacheService {
  private redis: Redis
  private isConnected: boolean = false

  constructor(config: CacheConfig) {
    this.redis = new Redis({
      host: config.host,
      port: config.port,
      password: config.password,
      db: config.db || 0,
      retryDelayOnFailover: config.retryDelayOnFailover || 100,
      maxRetriesPerRequest: config.maxRetriesPerRequest || 3,
      connectTimeout: config.connectTimeout || 10000,
      lazyConnect: config.lazyConnect || true,
    })

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    this.redis.on('connect', () => {
      console.log('🔌 Redis connected')
      this.isConnected = true
    })

    this.redis.on('ready', () => {
      console.log('✅ Redis ready')
    })

    this.redis.on('error', (error) => {
      console.error('❌ Redis error:', error)
      this.isConnected = false
    })

    this.redis.on('close', () => {
      console.log('🔌 Redis connection closed')
      this.isConnected = false
    })

    this.redis.on('reconnecting', () => {
      console.log('🔄 Redis reconnecting...')
    })
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.redis.connect()
    }
  }

  async disconnect(): Promise<void> {
    await this.redis.disconnect()
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.redis.get(key)
      if (!data) return null

      return JSON.parse(data) as T
    } catch (error) {
      console.error('Cache get error:', error)
      return null
    }
  }

  async set(key: string, value: unknown, ttl?: number): Promise<boolean> {
    try {
      const serialized = JSON.stringify(value)

      if (ttl) {
        await this.redis.setex(key, ttl, serialized)
      } else {
        await this.redis.set(key, serialized)
      }

      return true
    } catch (error) {
      console.error('Cache set error:', error)
      return false
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const result = await this.redis.del(key)
      return result > 0
    } catch (error) {
      console.error('Cache delete error:', error)
      return false
    }
  }

  async invalidate(pattern: string): Promise<number> {
    try {
      const keys = await this.redis.keys(pattern)
      if (keys.length === 0) return 0

      const result = await this.redis.del(...keys)
      return result
    } catch (error) {
      console.error('Cache invalidate error:', error)
      return 0
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key)
      return result === 1
    } catch (error) {
      console.error('Cache exists error:', error)
      return false
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.redis.ttl(key)
    } catch (error) {
      console.error('Cache TTL error:', error)
      return -1
    }
  }

  async expire(key: string, seconds: number): Promise<boolean> {
    try {
      const result = await this.redis.expire(key, seconds)
      return result === 1
    } catch (error) {
      console.error('Cache expire error:', error)
      return false
    }
  }

  async increment(key: string, by: number = 1): Promise<number> {
    try {
      return await this.redis.incrby(key, by)
    } catch (error) {
      console.error('Cache increment error:', error)
      return 0
    }
  }

  async getOrSet<T>(key: string, fetcher: () => Promise<T>, ttl?: number): Promise<T | null> {
    // Try to get from cache first
    const cached = await this.get<T>(key)
    if (cached !== null) {
      return cached
    }

    // If not in cache, fetch the data
    try {
      const data = await fetcher()
      if (data !== null && data !== undefined) {
        await this.set(key, data, ttl)
      }
      return data
    } catch (error) {
      console.error('Cache getOrSet fetcher error:', error)
      return null
    }
  }

  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    try {
      const results = await this.redis.mget(...keys)
      return results.map((result) => (result ? (JSON.parse(result) as T) : null))
    } catch (error) {
      console.error('Cache mget error:', error)
      return keys.map(() => null)
    }
  }

  async mset(keyValuePairs: Record<string, unknown>, ttl?: number): Promise<boolean> {
    try {
      const pipeline = this.redis.pipeline()

      for (const [key, value] of Object.entries(keyValuePairs)) {
        const serialized = JSON.stringify(value)
        if (ttl) {
          pipeline.setex(key, ttl, serialized)
        } else {
          pipeline.set(key, serialized)
        }
      }

      await pipeline.exec()
      return true
    } catch (error) {
      console.error('Cache mset error:', error)
      return false
    }
  }

  // Health check method
  async ping(): Promise<boolean> {
    try {
      const result = await this.redis.ping()
      return result === 'PONG'
    } catch (error) {
      console.error('Cache ping error:', error)
      return false
    }
  }

  // Get Redis instance for advanced operations
  getRedisInstance(): Redis {
    return this.redis
  }

  // Check connection status
  isReady(): boolean {
    return this.isConnected && this.redis.status === 'ready'
  }
}

// Cache key builders
export function dashboardCacheKey(tenantId: string): string {
  return `dashboard:${tenantId}`
}

export function userProfileCacheKey(userId: string): string {
  return `user:${userId}:profile`
}

export function tenantConfigCacheKey(tenantId: string): string {
  return `tenant:${tenantId}:config`
}

export function complaintsCacheKey(tenantId: string, page: number = 1): string {
  return `complaints:${tenantId}:page:${page}`
}

export function complaintCacheKey(tenantId: string, complaintId: string): string {
  return `complaint:${tenantId}:${complaintId}`
}

export function npsStatsCacheKey(tenantId: string): string {
  return `nps:${tenantId}:stats`
}

export function documentMetadataCacheKey(documentId: string): string {
  return `document:${documentId}:metadata`
}

export function planLimitsCacheKey(tenantId: string): string {
  return `plan:${tenantId}:limits`
}

export function educationalContentCacheKey(courseId: string): string {
  return `education:course:${courseId}`
}

// Pattern builders for invalidation
export function dashboardCachePattern(tenantId?: string): string {
  return tenantId ? `dashboard:${tenantId}*` : 'dashboard:*'
}

export function userCachePattern(userId?: string): string {
  return userId ? `user:${userId}:*` : 'user:*'
}

export function tenantCachePattern(tenantId?: string): string {
  return tenantId ? `tenant:${tenantId}:*` : 'tenant:*'
}

export function complaintsCachePattern(tenantId?: string): string {
  return tenantId ? `complaints:${tenantId}:*` : 'complaints:*'
}

// Export singleton instance
let cacheInstance: CacheService | null = null

export function createCacheService(config: CacheConfig): CacheService {
  if (!cacheInstance) {
    cacheInstance = new CacheService(config)
  }
  return cacheInstance
}

export function getCacheService(): CacheService | null {
  return cacheInstance
}
