import Fastify from 'fastify'
import { PrismaClient } from './generated/prisma'
import { createWebSocketService } from '@/services/websocket-service'

export const createApp = async () => {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === 'development'
        ? {
            level: process.env.LOG_LEVEL || 'info',
            transport: {
              target: 'pino-pretty',
            },
          }
        : {
            level: process.env.LOG_LEVEL || 'info',
          },
    bodyLimit: 10485760, // 10MB
    disableRequestLogging: false,
    ignoreTrailingSlash: true,
  })

  // Initialize Prisma
  const prisma = new PrismaClient()

  // Decorate Fastify with Prisma instance
  app.decorate('prisma', prisma)

  // Initialize cleanup jobs
  if (process.env.NODE_ENV === 'production' || process.env.ENABLE_JOBS === 'true') {
    const { cleanupExpiredOTPs } = await import('@/jobs/cleanup-expired-otps')
    cleanupExpiredOTPs.start()
    app.log.info('✅ Cleanup jobs started')

    // Add cleanup job to graceful shutdown
    app.addHook('onClose', async () => {
      cleanupExpiredOTPs.stop()
      app.log.info('🛑 Cleanup jobs stopped')
    })
  }

  // Add basic test endpoint first
  app.get('/test', async () => {
    return { status: 'ok', message: 'Basic endpoint working' }
  })

  // Register CORS plugin
  const fastifyCors = await import('@fastify/cors')
  await app.register(fastifyCors.default, {
    origin: (origin, cb) => {
      if (process.env.CORS_ALLOW_ALL === 'true') {
        return cb(null, true)
      }
      const whitelist = [
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:3001',
        'http://127.0.0.1:3001',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'https://www.avertum.com.br',
        'https://avertum.com.br',
        process.env.FRONTEND_URL || 'http://localhost:3000',
      ]
      if (!origin) return cb(null, true)
      if (whitelist.includes(origin)) return cb(null, true)
      return cb(null, false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'Origin',
      'X-Requested-With',
      'Cache-Control',
      'Pragma',
      'X-CSRF-Token',
      'sec-ch-ua',
      'sec-ch-ua-mobile',
      'sec-ch-ua-platform',
    ],
    exposedHeaders: ['Content-Length', 'Content-Type'],
    maxAge: 86400,
  })

  // Safety net: ensure ACAO is present when origin is allowed
  const allowedOrigins = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://www.avertum.com.br',
    'https://avertum.com.br',
    process.env.FRONTEND_URL || 'http://localhost:3000',
  ])
  app.addHook('onSend', async (request, reply, payload) => {
    const origin = request.headers.origin
    if (origin && (allowedOrigins.has(origin) || process.env.CORS_ALLOW_ALL === 'true')) {
      if (!reply.getHeader('access-control-allow-origin')) {
        reply.header('Access-Control-Allow-Origin', origin)
      }
      if (!reply.getHeader('access-control-allow-credentials')) {
        reply.header('Access-Control-Allow-Credentials', 'true')
      }
    }
    return payload
  })

  // Register security headers
  const fastifyHelmet = await import('@fastify/helmet')
  await app.register(fastifyHelmet.default, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:', 'http://localhost:3001'],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
  })

  // Register JWT support
  const fastifyJwt = await import('@fastify/jwt')
  await app.register(fastifyJwt.default, {
    secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
  })

  // Register cookie support
  const fastifyCookie = await import('@fastify/cookie')
  await app.register(fastifyCookie.default, {
    secret: process.env.COOKIE_SECRET || 'your-cookie-secret-change-in-production', // for signed cookies
    parseOptions: {}
  })

  // Register multipart support for file uploads
  const fastifyMultipart = await import('@fastify/multipart')
  await app.register(fastifyMultipart.default, {
    attachFieldsToBody: false, // Don't attach fields to body to avoid conflicts with JSON
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB
    },
  })

  // Register static files for uploads
  const fastifyStatic = await import('@fastify/static')
  const path = await import('path')
  await app.register(fastifyStatic.default, {
    root: path.join(__dirname, '..', 'uploads'),
    prefix: '/uploads/',
    setHeaders: (res, filePath) => {
      // Allow cross-origin access to uploaded files
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      res.setHeader('Cache-Control', 'public, max-age=31536000')
    },
  })

  // Rate limiting DISABLED for development
  // Uncomment the following code to enable rate limiting in production:
  /*
  const fastifyRateLimit = await import('@fastify/rate-limit')
  await app.register(fastifyRateLimit.default, {
    global: true,
    max: 100, // Global limit: 100 requests
    timeWindow: '1 minute',
    skipOnError: true,
    addHeaders: {
      'x-ratelimit-limit': true,
      'x-ratelimit-remaining': true,
      'x-ratelimit-reset': true,
    },
  })
  */

  // Register cache plugin
  const cachePlugin = await import('@/plugins/cache-plugin')
  await app.register(cachePlugin.default, {
    enabled: process.env.CACHE_ENABLED !== 'false',
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      connectTimeout: 10000,
      lazyConnect: true,
    },
  })

  // Register cache helper
  const { cacheHelper } = await import('@/plugins/cache-plugin')
  await app.register(cacheHelper)

  // Register queue plugin
  const queuePlugin = await import('@/plugins/queue-plugin')
  await app.register(queuePlugin.default, {
    enabled: process.env.QUEUE_ENABLED !== 'false',
    enableProcessors: process.env.QUEUE_PROCESSORS_ENABLED !== 'false',
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '1', 10), // Use different DB for queues
    },
    concurrency: parseInt(process.env.QUEUE_CONCURRENCY || '5', 10),
  })

  // Register queue helper
  const { queueHelper } = await import('@/plugins/queue-plugin')
  await app.register(queueHelper)

  // Register authentication plugin
  const authPlugin = await import('@/plugins/auth-plugin')
  await app.register(authPlugin.default, {
    prisma,
  })

  // Register tenant plugin (depends on auth plugin)
  const tenantPlugin = await import('@/plugins/tenant-plugin')
  await app.register(tenantPlugin.default, {
    prisma,
  })

  // Register auth routes
  const authRoutes = await import('@/modules/auth/auth-routes')
  await app.register(authRoutes.default, {
    prefix: '/api/auth',
  })

  // Register device management routes
  const deviceRoutes = await import('@/modules/auth/device-routes')
  await app.register(deviceRoutes.default, {
    prefix: '/api/auth',
  })

  // Register lockout management routes
  const lockoutRoutes = await import('@/modules/auth/lockout-routes')
  await app.register(lockoutRoutes.default, {
    prefix: '/api/auth',
  })

  // Register tenant routes
  const tenantRoutes = await import('@/modules/tenant/tenant-routes')
  await app.register(tenantRoutes.default, {
    prefix: '/api/tenants',
  })

  // Register user routes
  const userRoutes = await import('@/modules/user/user-routes')
  await app.register(userRoutes.default, {
    prefix: '/',
  })

  // Register client routes
  const clientRoutes = await import('@/modules/client/client-routes')
  await app.register(clientRoutes.clientRoutes, {
    prefix: '/',
  })

  // Register complaint routes
  const complaintRoutes = await import('@/modules/complaint/complaint-routes')
  await app.register(complaintRoutes.default, {
    prefix: '/', // Routes include both /public and /api prefixes
  })

  // Register SLA routes
  const slaRoutes = await import('@/modules/sla/sla-routes')
  await app.register(slaRoutes.default, {
    prefix: '/',
  })

  // Register document routes
  const documentRoutes = await import('@/modules/document/document-routes')
  await app.register(documentRoutes.default, {
    prefix: '/', // Routes include both /public and /api prefixes
  })

  // Register NPS routes
  const npsRoutes = await import('@/modules/nps/nps-routes')
  await app.register(npsRoutes.default, {
    prefix: '/', // Routes include both /public and /api prefixes
  })

  // Register Education routes
  const educationRoutes = await import('@/modules/education/education-routes')
  await app.register(educationRoutes.default, {
    prefix: '/', // Routes include both /public and /api prefixes
  })

  // Register Admin routes
  const adminTenantRoutes = await import('@/modules/admin/admin-tenant-routes')
  await app.register(adminTenantRoutes.adminTenantRoutes, {
    prefix: '/api',
  })

  const planRoutes = await import('@/modules/admin/plan-routes')
  await app.register(planRoutes.planRoutes, {
    prefix: '/api',
  })

  const auditRoutes = await import('@/modules/admin/audit-routes')
  await app.register(auditRoutes.auditRoutes, {
    prefix: '/api',
  })

  const dashboardRoutes = await import('@/modules/admin/dashboard-routes')
  await app.register(dashboardRoutes.dashboardRoutes, {
    prefix: '/api',
  })

  const settingsRoutes = await import('@/modules/admin/settings-routes')
  await app.register(settingsRoutes.settingsRoutes, {
    prefix: '/',
  })

  // Register admin payment routes
  const adminPaymentsRoutes = await import('@/modules/admin/payments-routes')
  await app.register(adminPaymentsRoutes.adminPaymentsRoutes)

  // Register admin debug routes
  const debugRoutes = await import('@/modules/admin/debug-routes')
  await app.register(debugRoutes.debugRoutes)

  const paymentRoutes = await import('@/modules/payment/payment-routes')
  await app.register(paymentRoutes.paymentRoutes, {
    prefix: '/',
  })

  // Register billing routes
  const billingRoutes = await import('@/modules/billing/billing-routes')
  await app.register(billingRoutes.billingRoutes, {
    prefix: '/',
  })

  // Register Drive Integration routes
  const driveRoutes = await import('@/modules/integrations/drive/routes/index')
  await app.register(driveRoutes.driveRoutes, {
    prefix: '/api',
  })

  // Register Reports routes
  const reportsRoutes = await import('@/modules/reports/reports-routes')
  await app.register(reportsRoutes.default)

  // Register Notification routes
  const notificationRoutes = await import('@/modules/notification/notification-routes')
  await app.register(notificationRoutes.notificationRoutes, {
    prefix: '/',
  })

  // Health check endpoint
  app.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
    }
  })

  // Captcha configuration endpoint
  app.get('/api/config/captcha', async () => {
    const { getCaptchaConfig } = await import('@/shared/services/captcha-service')
    return getCaptchaConfig()
  })

  // Basic route
  app.get('/', async () => {
    return {
      message: 'Jurídico SaaS API',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    }
  })

  // Global error handler
  app.setErrorHandler(async (error, _request, reply) => {
    app.log.error(error)

    const isDevelopment = process.env.NODE_ENV === 'development'

    // Return appropriate error response
    const statusCode = error.statusCode || 500
    const message = statusCode === 500 && !isDevelopment ? 'Internal Server Error' : error.message

    await reply.status(statusCode).send({
      error: {
        message,
        statusCode,
        ...(isDevelopment && { stack: error.stack }),
      },
    })
  })

  // 404 handler
  app.setNotFoundHandler(async (request, reply) => {
    await reply.status(404).send({
      error: {
        message: 'Route not found',
        statusCode: 404,
        path: request.url,
      },
    })
  })

  // Graceful shutdown hook
  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })

  // Initialize WebSocket Service
  try {
    const websocketService = createWebSocketService(app, prisma)
    await websocketService.initialize()

    // Decorate app with websocket service and io instance
    app.decorate('websocket', websocketService)
    app.decorate('io', (websocketService as any).io)

    // Add to graceful shutdown
    app.addHook('onClose', async () => {
      await websocketService.disconnect()
      app.log.info('🛑 WebSocket service stopped')
    })

    app.log.info('✅ WebSocket service initialized')
  } catch (error) {
    app.log.error('❌ Failed to initialize WebSocket service:', error)
    // Continue without WebSocket (não bloqueia a aplicação)
  }

  return app
}
