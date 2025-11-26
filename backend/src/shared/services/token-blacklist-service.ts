import type { Redis } from 'ioredis'
import { jwtService } from './jwt-service'

interface BlacklistEntry {
  token: string
  userId: string
  reason: string
  timestamp: Date
  expiresAt: Date
}

class TokenBlacklistService {
  private redis: Redis
  private readonly keyPrefix = 'blacklist:'

  constructor(redis: Redis) {
    this.redis = redis
  }

  /**
   * Blacklist a token
   */
  async blacklistToken(
    token: string,
    userId: string,
    reason: string = 'Manual blacklist'
  ): Promise<void> {
    try {
      // Get token expiration
      const expiresAt = jwtService.getTokenExpiration(token)
      if (!expiresAt) {
        throw new Error('Cannot determine token expiration')
      }

      // Calculate TTL in seconds
      const now = new Date()
      const ttlSeconds = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000))

      if (ttlSeconds <= 0) {
        // Token is already expired, no need to blacklist
        return
      }

      // Create blacklist entry
      const entry: BlacklistEntry = {
        token,
        userId,
        reason,
        timestamp: now,
        expiresAt,
      }

      // Store in Redis with TTL
      const key = this.getBlacklistKey(token)
      await this.redis.setex(key, ttlSeconds, JSON.stringify(entry))

      // Also add to user's blacklisted tokens set for easy tracking
      const userKey = this.getUserBlacklistKey(userId)
      await this.redis.sadd(userKey, token)
      await this.redis.expire(userKey, ttlSeconds)

    } catch (error) {
      console.error('Error blacklisting token:', error)
      throw new Error('Failed to blacklist token')
    }
  }

  /**
   * Check if a token is blacklisted
   */
  async isTokenBlacklisted(token: string): Promise<boolean> {
    try {
      const key = this.getBlacklistKey(token)
      const exists = await this.redis.exists(key)
      return exists === 1
    } catch (error) {
      console.error('Error checking token blacklist:', error)
      // In case of Redis error, assume token is not blacklisted to avoid blocking users
      return false
    }
  }

  /**
   * Get blacklist entry details
   */
  async getBlacklistEntry(token: string): Promise<BlacklistEntry | null> {
    try {
      const key = this.getBlacklistKey(token)
      const data = await this.redis.get(key)

      if (!data) {
        return null
      }

      return JSON.parse(data) as BlacklistEntry
    } catch (error) {
      console.error('Error getting blacklist entry:', error)
      return null
    }
  }

  /**
   * Get all blacklisted tokens for a user
   */
  async getUserBlacklistedTokens(userId: string): Promise<string[]> {
    try {
      const userKey = this.getUserBlacklistKey(userId)
      return await this.redis.smembers(userKey)
    } catch (error) {
      console.error('Error getting user blacklisted tokens:', error)
      return []
    }
  }

  /**
   * Remove a token from blacklist (manual unblacklist)
   */
  async removeFromBlacklist(token: string, userId: string): Promise<void> {
    try {
      const key = this.getBlacklistKey(token)
      const userKey = this.getUserBlacklistKey(userId)

      await Promise.all([
        this.redis.del(key),
        this.redis.srem(userKey, token)
      ])
    } catch (error) {
      console.error('Error removing token from blacklist:', error)
      throw new Error('Failed to remove token from blacklist')
    }
  }

  /**
   * Blacklist all tokens for a user (useful for security incidents)
   */
  async blacklistAllUserTokens(
    userId: string,
    reason: string = 'Security incident'
  ): Promise<void> {
    try {
      // Get all active refresh tokens for the user from database
      // This would typically come from your auth service
      const userTokens = await this.getUserBlacklistedTokens(userId)

      // Blacklist each token
      for (const token of userTokens) {
        await this.blacklistToken(token, userId, reason)
      }
    } catch (error) {
      console.error('Error blacklisting all user tokens:', error)
      throw new Error('Failed to blacklist all user tokens')
    }
  }

  /**
   * Clean up expired blacklist entries (manual cleanup)
   */
  async cleanupExpiredEntries(): Promise<number> {
    try {
      // Redis will automatically expire keys, but this method can be used
      // for manual cleanup if needed
      const pattern = `${this.keyPrefix}*`
      const keys = await this.redis.keys(pattern)

      let cleanedCount = 0
      for (const key of keys) {
        const ttl = await this.redis.ttl(key)
        if (ttl === -2) { // Key doesn't exist (expired)
          cleanedCount++
        }
      }

      return cleanedCount
    } catch (error) {
      console.error('Error cleaning up expired entries:', error)
      return 0
    }
  }

  /**
   * Get blacklist statistics
   */
  async getBlacklistStats(): Promise<{
    totalBlacklisted: number
    recentBlacklists: BlacklistEntry[]
  }> {
    try {
      const pattern = `${this.keyPrefix}*`
      const keys = await this.redis.keys(pattern)

      const recentEntries: BlacklistEntry[] = []

      // Get recent blacklist entries (up to 10)
      for (const key of keys.slice(0, 10)) {
        const data = await this.redis.get(key)
        if (data) {
          try {
            const entry = JSON.parse(data) as BlacklistEntry
            recentEntries.push(entry)
          } catch (parseError) {
            // Skip invalid entries
          }
        }
      }

      // Sort by timestamp (most recent first)
      recentEntries.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )

      return {
        totalBlacklisted: keys.length,
        recentBlacklists: recentEntries.slice(0, 10)
      }
    } catch (error) {
      console.error('Error getting blacklist stats:', error)
      return {
        totalBlacklisted: 0,
        recentBlacklists: []
      }
    }
  }

  /**
   * Health check for Redis connection
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.redis.ping()
      return true
    } catch (error) {
      console.error('Redis health check failed:', error)
      return false
    }
  }

  // Private helper methods

  private getBlacklistKey(token: string): string {
    // Use first 16 characters of token hash for key
    const tokenHash = require('crypto').createHash('sha256').update(token).digest('hex').substring(0, 16)
    return `${this.keyPrefix}${tokenHash}`
  }

  private getUserBlacklistKey(userId: string): string {
    return `${this.keyPrefix}user:${userId}`
  }
}

// Export singleton instance
let blacklistServiceInstance: TokenBlacklistService

export const getTokenBlacklistService = (redis: Redis): TokenBlacklistService => {
  if (!blacklistServiceInstance) {
    blacklistServiceInstance = new TokenBlacklistService(redis)
  }
  return blacklistServiceInstance
}

export { TokenBlacklistService, type BlacklistEntry }