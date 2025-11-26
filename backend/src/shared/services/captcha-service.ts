// Serviço de Verificação de Captcha

interface CaptchaConfig {
  provider: 'turnstile' | 'recaptcha' | 'hcaptcha' | 'mock'
  secretKey?: string
  siteKey?: string
  threshold?: number // For reCAPTCHA v3
}

interface CaptchaVerificationResult {
  success: boolean
  score?: number // For reCAPTCHA v3
  action?: string
  hostname?: string
  challenge_ts?: string
  'error-codes'?: string[]
}

// Default configuration
const DEFAULT_CONFIG: CaptchaConfig = {
  provider: (process.env.CAPTCHA_PROVIDER as unknown) || 'turnstile',
  secretKey:
    process.env.TURNSTILE_SECRET_KEY ||
    process.env.RECAPTCHA_SECRET_KEY ||
    process.env.HCAPTCHA_SECRET_KEY,
  siteKey:
    process.env.TURNSTILE_SITE_KEY ||
    process.env.RECAPTCHA_SITE_KEY ||
    process.env.HCAPTCHA_SITE_KEY,
  threshold: parseFloat(process.env.RECAPTCHA_THRESHOLD || '0.5'),
}

class CaptchaService {
  private config: CaptchaConfig
  private providers = ['turnstile', 'hcaptcha', 'recaptcha']

  constructor(config: Partial<CaptchaConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Verify captcha token
   */
  async verifyCaptcha(token: string, remoteip?: string): Promise<boolean> {
    if (!token) {
      return false
    }

    try {
      let result: CaptchaVerificationResult

      switch (this.config.provider) {
        case 'turnstile':
          result = await this.verifyTurnstile(token, remoteip)
          break

        case 'recaptcha':
          result = await this.verifyReCaptcha(token, remoteip)
          break

        case 'hcaptcha':
          result = await this.verifyHCaptcha(token, remoteip)
          break
        default:
          result = await this.verifyMockCaptcha(token, remoteip)
          break
      }

      // For reCAPTCHA v3, check score threshold
      if (result.score !== undefined && this.config.threshold) {
        return result.success && result.score >= this.config.threshold
      }

      return result.success
    } catch (error) {
      console.error(`Captcha verification error with ${this.config.provider}:`, error)

      // Try fallback providers in case of error
      if (this.config.provider !== 'mock') {
        try {
          const fallbackResult = await this.tryNextProvider(token, remoteip, this.config.provider)
          return fallbackResult.success
        } catch (fallbackError) {
          console.error('All captcha providers failed:', fallbackError)
        }
      }

      return false
    }
  }

  /**
   * Verify Cloudflare Turnstile
   */
  private async verifyTurnstile(
    token: string,
    remoteip?: string
  ): Promise<CaptchaVerificationResult> {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: this.config.secretKey || '',
        response: token,
        ...(remoteip && { remoteip }),
      }),
    })

    const data = (await response.json()) as CaptchaVerificationResult

    console.log('🤖 [Turnstile] Verification result:', {
      success: data.success,
      hostname: data.hostname,
      challenge_ts: data.challenge_ts,
    })

    return data
  }

  /**
   * Verify Google reCAPTCHA
   */
  private async verifyReCaptcha(
    token: string,
    remoteip?: string
  ): Promise<CaptchaVerificationResult> {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: this.config.secretKey || '',
        response: token,
        ...(remoteip && { remoteip }),
      }),
    })

    const data = (await response.json()) as CaptchaVerificationResult

    console.log('🤖 [reCAPTCHA] Verification result:', {
      success: data.success,
      score: data.score,
      action: data.action,
      hostname: data.hostname,
    })

    return data
  }

  /**
   * Verify hCaptcha
   */
  private async verifyHCaptcha(
    token: string,
    remoteip?: string
  ): Promise<CaptchaVerificationResult> {
    const response = await fetch('https://hcaptcha.com/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: this.config.secretKey || '',
        response: token,
        ...(remoteip && { remoteip }),
      }),
    })

    const data = (await response.json()) as CaptchaVerificationResult

    console.log('🤖 [hCaptcha] Verification result:', {
      success: data.success,
      hostname: data.hostname,
    })

    return data
  }

  /**
   * Mock captcha verification (for development)
   */
  private async verifyMockCaptcha(
    token: string,
    remoteip?: string
  ): Promise<CaptchaVerificationResult> {
    console.log('🤖 [MOCK] Captcha verification:', {
      token: `${token.substring(0, 20)}...`,
      remoteip,
      result: 'success',
    })

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 100))

    // Mock different scenarios based on token
    if (token === 'fail') {
      return { success: false, 'error-codes': ['invalid-input-response'] }
    }

    if (token === 'low-score') {
      return { success: true, score: 0.1, action: 'submit' }
    }

    return {
      success: true,
      score: 0.9,
      action: 'submit',
      hostname: 'localhost',
      challenge_ts: new Date().toISOString(),
    }
  }

  /**
   * Try next provider in case of fallback
   */
  private async tryNextProvider(
    token: string,
    remoteip?: string,
    failedProvider?: string
  ): Promise<CaptchaVerificationResult> {
    console.log(`🔄 [FALLBACK] Trying fallback after ${failedProvider} failed`)

    const availableProviders = this.providers.filter((p) => p !== failedProvider && p !== 'mock')

    for (const provider of availableProviders) {
      try {
        let result: CaptchaVerificationResult

        switch (provider) {
          case 'turnstile':
            result = await this.verifyTurnstile(token, remoteip)
            break
          case 'recaptcha':
            result = await this.verifyReCaptcha(token, remoteip)
            break
          case 'hcaptcha':
            result = await this.verifyHCaptcha(token, remoteip)
            break
          default:
            continue
        }

        if (result.success) {
          console.log(`✅ [FALLBACK] Success with ${provider}`)
          return result
        }
      } catch (error) {
        console.log(`❌ [FALLBACK] ${provider} also failed:`, (error as Error).message)
      }
    }

    // All providers failed
    return { success: false, 'error-codes': ['all-providers-failed'] }
  }

  /**
   * Get site key for frontend
   */
  getSiteKey(): string | undefined {
    return this.config.siteKey
  }

  /**
   * Get provider type
   */
  getProvider(): string {
    return this.config.provider
  }

  /**
   * Validate configuration
   */
  validateConfig(): boolean {
    if (this.config.provider === 'mock') {
      return true
    }

    return !!(this.config.secretKey && this.config.siteKey)
  }

  /**
   * Get configuration for frontend
   */
  getFrontendConfig(): {
    provider: string
    siteKey?: string | undefined
    threshold?: number | undefined
    enabled: boolean
  } {
    return {
      provider: this.config.provider,
      siteKey: this.config.siteKey,
      threshold: this.config.threshold,
      enabled: this.validateConfig(),
    }
  }
}

// Rate limiting helper for captcha bypass scenarios
class CaptchaRateLimit {
  private attempts: Map<string, { count: number; resetTime: number }> = new Map()
  private maxAttempts: number
  private windowMs: number

  constructor(maxAttempts: number = 5, windowMs: number = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts
    this.windowMs = windowMs
  }

  /**
   * Check if IP is rate limited
   */
  isRateLimited(ip: string): boolean {
    const now = Date.now()
    const attempt = this.attempts.get(ip)

    if (!attempt) {
      return false
    }

    if (now > attempt.resetTime) {
      this.attempts.delete(ip)
      return false
    }

    return attempt.count >= this.maxAttempts
  }

  /**
   * Record attempt
   */
  recordAttempt(ip: string): void {
    const now = Date.now()
    const attempt = this.attempts.get(ip)

    if (!attempt || now > attempt.resetTime) {
      this.attempts.set(ip, {
        count: 1,
        resetTime: now + this.windowMs,
      })
    } else {
      attempt.count++
    }
  }

  /**
   * Reset attempts for IP
   */
  resetAttempts(ip: string): void {
    this.attempts.delete(ip)
  }

  /**
   * Clean expired entries
   */
  cleanup(): void {
    const now = Date.now()
    for (const [ip, attempt] of this.attempts.entries()) {
      if (now > attempt.resetTime) {
        this.attempts.delete(ip)
      }
    }
  }
}

// Export singleton instances and functions
const captchaService = new CaptchaService()
const rateLimiter = new CaptchaRateLimit()

// Cleanup rate limiter every 10 minutes
setInterval(() => rateLimiter.cleanup(), 10 * 60 * 1000)

export const verifyCaptcha = async (token: string, remoteip?: string): Promise<boolean> => {
  // Check rate limiting first
  if (remoteip && rateLimiter.isRateLimited(remoteip)) {
    console.warn(`🚨 Rate limited IP attempting captcha: ${remoteip}`)
    return false
  }

  const result = await captchaService.verifyCaptcha(token, remoteip)

  // Record attempt if verification failed
  if (!result && remoteip) {
    rateLimiter.recordAttempt(remoteip)
  }

  return result
}

export const getCaptchaConfig = () => captchaService.getFrontendConfig()
export const validateCaptchaConfig = () => captchaService.validateConfig()

export { captchaService, CaptchaService, rateLimiter }
export type { CaptchaConfig, CaptchaVerificationResult }
