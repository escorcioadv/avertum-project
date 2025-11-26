import { FastifyInstance } from 'fastify'
import axios from 'axios'

export interface CaptchaConfig {
  provider: 'hcaptcha' | 'recaptcha' | 'turnstile' | 'simple'
  siteKey: string
  secretKey: string
  isEnabled: boolean
  threshold?: number // Para reCAPTCHA v3 (0.0 a 1.0)
}

export interface CaptchaVerificationResult {
  success: boolean
  score?: number // Para reCAPTCHA v3
  action?: string // Para reCAPTCHA v3
  challenge_ts?: string
  hostname?: string
  error_codes?: string[]
}

export class CaptchaService {
  private app: FastifyInstance
  private config: CaptchaConfig

  constructor(app: FastifyInstance) {
    this.app = app
    this.config = this.loadConfig()
  }

  private loadConfig(): CaptchaConfig {
    // Prioridade: Turnstile > hCaptcha > reCAPTCHA > Simple
    if (process.env.TURNSTILE_SECRET_KEY) {
      return {
        provider: 'turnstile',
        siteKey: process.env.TURNSTILE_SITE_KEY || '',
        secretKey: process.env.TURNSTILE_SECRET_KEY,
        isEnabled: true
      }
    } else if (process.env.HCAPTCHA_SECRET_KEY) {
      return {
        provider: 'hcaptcha',
        siteKey: process.env.HCAPTCHA_SITE_KEY || '',
        secretKey: process.env.HCAPTCHA_SECRET_KEY,
        isEnabled: true
      }
    } else if (process.env.RECAPTCHA_SECRET_KEY) {
      return {
        provider: 'recaptcha',
        siteKey: process.env.RECAPTCHA_SITE_KEY || '',
        secretKey: process.env.RECAPTCHA_SECRET_KEY,
        isEnabled: true,
        threshold: parseFloat(process.env.RECAPTCHA_THRESHOLD || '0.5')
      }
    } else {
      // Fallback para captcha simples (matemático)
      return {
        provider: 'simple',
        siteKey: 'simple-math',
        secretKey: 'simple-math',
        isEnabled: process.env.NODE_ENV !== 'test' // Desabilitar em testes
      }
    }
  }

  async verifyCaptcha(token: string, userIP?: string, action?: string): Promise<CaptchaVerificationResult> {
    if (!this.config.isEnabled) {
      return { success: true }
    }

    try {
      switch (this.config.provider) {
        case 'turnstile':
          return await this.verifyTurnstile(token, userIP)
        case 'hcaptcha':
          return await this.verifyHCaptcha(token, userIP)
        case 'recaptcha':
          return await this.verifyRecaptcha(token, userIP, action)
        case 'simple':
          return await this.verifySimpleCaptcha(token)
        default:
          throw new Error(`Unsupported captcha provider: ${this.config.provider}`)
      }
    } catch (error) {
      this.app.log.error('Captcha verification error:', error)
      return {
        success: false,
        error_codes: ['verification-failed']
      }
    }
  }

  private async verifyTurnstile(token: string, userIP?: string): Promise<CaptchaVerificationResult> {
    const response = await axios.post('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      secret: this.config.secretKey,
      response: token,
      remoteip: userIP
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    })

    return {
      success: response.data.success,
      challenge_ts: response.data.challenge_ts,
      hostname: response.data.hostname,
      error_codes: response.data['error-codes']
    }
  }

  private async verifyHCaptcha(token: string, userIP?: string): Promise<CaptchaVerificationResult> {
    const params = new URLSearchParams({
      secret: this.config.secretKey,
      response: token
    })

    if (userIP) {
      params.append('remoteip', userIP)
    }

    const response = await axios.post('https://hcaptcha.com/siteverify', params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })

    return {
      success: response.data.success,
      challenge_ts: response.data.challenge_ts,
      hostname: response.data.hostname,
      error_codes: response.data['error-codes']
    }
  }

  private async verifyRecaptcha(token: string, userIP?: string, action?: string): Promise<CaptchaVerificationResult> {
    const params = new URLSearchParams({
      secret: this.config.secretKey,
      response: token
    })

    if (userIP) {
      params.append('remoteip', userIP)
    }

    const response = await axios.post('https://www.google.com/recaptcha/api/siteverify', params, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })

    const result: CaptchaVerificationResult = {
      success: response.data.success,
      score: response.data.score,
      action: response.data.action,
      challenge_ts: response.data.challenge_ts,
      hostname: response.data.hostname,
      error_codes: response.data['error-codes']
    }

    // Para reCAPTCHA v3, verificar score
    if (result.score !== undefined && this.config.threshold !== undefined) {
      result.success = result.success && result.score >= this.config.threshold
    }

    // Verificar ação se fornecida
    if (action && result.action && result.action !== action) {
      result.success = false
      result.error_codes = [...(result.error_codes || []), 'action-mismatch']
    }

    return result
  }

  private async verifySimpleCaptcha(token: string): Promise<CaptchaVerificationResult> {
    // Token format: "answer:sessionId:timestamp"
    const parts = token.split(':')

    if (parts.length !== 3) {
      return {
        success: false,
        error_codes: ['invalid-token-format']
      }
    }

    const [answer, sessionId, timestamp] = parts
    const now = Date.now()
    const tokenTime = parseInt(timestamp)

    // Verificar se o token não expirou (5 minutos)
    if (now - tokenTime > 5 * 60 * 1000) {
      return {
        success: false,
        error_codes: ['token-expired']
      }
    }

    // Recuperar o problema matemático da sessão (Redis ou memória)
    const expectedAnswer = await this.getSimpleCaptchaAnswer(sessionId)

    if (!expectedAnswer || parseInt(answer) !== expectedAnswer) {
      return {
        success: false,
        error_codes: ['incorrect-answer']
      }
    }

    // Invalidar a sessão para evitar reutilização
    await this.invalidateSimpleCaptchaSession(sessionId)

    return {
      success: true,
      challenge_ts: new Date(tokenTime).toISOString()
    }
  }

  // Gerar captcha matemático simples
  async generateSimpleCaptcha(): Promise<{
    question: string
    sessionId: string
    expiresAt: Date
  }> {
    const num1 = Math.floor(Math.random() * 10) + 1
    const num2 = Math.floor(Math.random() * 10) + 1
    const operator = Math.random() > 0.5 ? '+' : '-'

    let question: string
    let answer: number

    if (operator === '+') {
      question = `${num1} + ${num2}`
      answer = num1 + num2
    } else {
      // Garantir que o resultado seja positivo
      const larger = Math.max(num1, num2)
      const smaller = Math.min(num1, num2)
      question = `${larger} - ${smaller}`
      answer = larger - smaller
    }

    const sessionId = this.generateSessionId()
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000) // 5 minutos

    // Armazenar a resposta (em produção, usar Redis)
    await this.storeSimpleCaptchaAnswer(sessionId, answer, expiresAt)

    return {
      question: `Quanto é ${question}?`,
      sessionId,
      expiresAt
    }
  }

  private generateSessionId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36)
  }

  private async storeSimpleCaptchaAnswer(sessionId: string, answer: number, expiresAt: Date): Promise<void> {
    // Em produção, usar Redis. Para MVP, usar memória ou banco
    if (this.app.cache) {
      const ttl = Math.floor((expiresAt.getTime() - Date.now()) / 1000)
      await this.app.cache.set(`captcha:${sessionId}`, answer, ttl)
    } else {
      // Fallback para armazenamento em memória (não recomendado para produção)
      if (!global.captchaSessions) {
        global.captchaSessions = new Map()
      }
      global.captchaSessions.set(sessionId, { answer, expiresAt })
    }
  }

  private async getSimpleCaptchaAnswer(sessionId: string): Promise<number | null> {
    if (this.app.cache) {
      return await this.app.cache.get(`captcha:${sessionId}`)
    } else {
      // Fallback para memória
      if (!global.captchaSessions) {
        return null
      }
      const session = global.captchaSessions.get(sessionId)
      if (!session) {
        return null
      }
      if (new Date() > session.expiresAt) {
        global.captchaSessions.delete(sessionId)
        return null
      }
      return session.answer
    }
  }

  private async invalidateSimpleCaptchaSession(sessionId: string): Promise<void> {
    if (this.app.cache) {
      await this.app.cache.del(`captcha:${sessionId}`)
    } else {
      if (global.captchaSessions) {
        global.captchaSessions.delete(sessionId)
      }
    }
  }

  // Métodos públicos para obter configuração
  getCaptchaConfig(): {
    provider: string
    siteKey: string
    isEnabled: boolean
    threshold?: number
  } {
    return {
      provider: this.config.provider,
      siteKey: this.config.siteKey,
      isEnabled: this.config.isEnabled,
      threshold: this.config.threshold
    }
  }

  isEnabled(): boolean {
    return this.config.isEnabled
  }

  getProvider(): string {
    return this.config.provider
  }

  // Middleware para validação automática
  async createValidationMiddleware() {
    return async (request: any, reply: any) => {
      if (!this.config.isEnabled) {
        return // Pular validação se captcha estiver desabilitado
      }

      const captchaToken = request.body?.captcha_token || request.body?.['g-recaptcha-response'] || request.body?.['h-captcha-response'] || request.body?.['cf-turnstile-response']

      if (!captchaToken) {
        return reply.status(400).send({
          error: 'Captcha token is required',
          code: 'CAPTCHA_REQUIRED'
        })
      }

      const userIP = request.headers['cf-connecting-ip'] ||
                    request.headers['x-forwarded-for'] ||
                    request.headers['x-real-ip'] ||
                    request.ip

      const action = request.body?.captcha_action

      const result = await this.verifyCaptcha(captchaToken, userIP, action)

      if (!result.success) {
        return reply.status(400).send({
          error: 'Captcha verification failed',
          code: 'CAPTCHA_INVALID',
          details: result.error_codes
        })
      }

      // Adicionar resultado do captcha ao request para uso posterior
      request.captcha = result
    }
  }

  // Estatísticas de uso
  async getCaptchaStats(tenantId?: string): Promise<{
    totalVerifications: number
    successfulVerifications: number
    failedVerifications: number
    averageScore?: number
    topErrorCodes: Array<{ code: string; count: number }>
  }> {
    try {
      // Implementação básica - em produção, usar analytics mais robustos
      return {
        totalVerifications: 0,
        successfulVerifications: 0,
        failedVerifications: 0,
        topErrorCodes: []
      }
    } catch (error) {
      this.app.log.error('Failed to get captcha stats:', error)
      return {
        totalVerifications: 0,
        successfulVerifications: 0,
        failedVerifications: 0,
        topErrorCodes: []
      }
    }
  }
}

// Singleton instance
let captchaServiceInstance: CaptchaService | null = null

export function createCaptchaService(app: FastifyInstance): CaptchaService {
  if (!captchaServiceInstance) {
    captchaServiceInstance = new CaptchaService(app)
  }
  return captchaServiceInstance
}

export function getCaptchaService(): CaptchaService | null {
  return captchaServiceInstance
}

// Declaração global para TypeScript
declare global {
  var captchaSessions: Map<string, { answer: number; expiresAt: Date }> | undefined
}