import * as Sentry from '@sentry/node'
import { nodeProfilingIntegration } from '@sentry/profiling-node'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

const config = {
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || 'development',

  // Performance monitoring
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

  // Session tracking
  autoSessionTracking: true,

  // Error filtering
  beforeSend(event: Sentry.Event) {
    // Filter out development/test errors
    if (process.env.NODE_ENV === 'development') {
      return null
    }

    // Filter sensitive data
    if (event.exception) {
      event.exception.values?.forEach((exception) => {
        if (exception.stacktrace?.frames) {
          exception.stacktrace.frames.forEach((frame) => {
            // Remove sensitive file paths
            if (frame.filename?.includes('node_modules')) {
              frame.filename = frame.filename.replace(/.*node_modules\//, 'node_modules/')
            }
          })
        }
      })
    }

    return event
  },

  // Integrations
  integrations: [
    // Profiling
    nodeProfilingIntegration(),

    // HTTP integration
    new Sentry.Integrations.Http({ tracing: true }),

    // Express integration
    new Sentry.Integrations.Express({ app: undefined }),

    // Console integration
    new Sentry.Integrations.Console(),

    // Local variables integration
    new Sentry.Integrations.LocalVariables({
      captureAllExceptions: false,
    }),
  ],

  // Release tracking
  release: process.env.APP_VERSION || '1.0.0',

  // Server name
  serverName: process.env.SERVER_NAME || 'juridico-backend',

  // Maximum breadcrumbs
  maxBreadcrumbs: 50,

  // Debug mode
  debug: process.env.NODE_ENV === 'development',

  // Capture unhandled rejections
  captureUnhandledRejections: true,

  // Capture uncaught exceptions
  captureUncaughtException: true,
}

export function initSentry() {
  if (!config.dsn) {
    console.warn('⚠️  Sentry DSN not configured, error tracking disabled')
    return
  }

  Sentry.init(config)

  console.log('🔍 Sentry error tracking initialized')
  console.log(`   Environment: ${config.environment}`)
  console.log(`   Release: ${config.release}`)
  console.log(`   Server: ${config.serverName}`)
}

export function captureFastifyError(error: Error, request?: FastifyRequest) {
  Sentry.withScope((scope) => {
    if (request) {
      scope.setTag('route', request.routeConfig?.url || 'unknown')
      scope.setTag('method', request.method)
      scope.setUser({
        id: request.user?.id,
        email: request.user?.email,
        tenant: request.tenant?.id,
      })
      scope.setContext('request', {
        url: request.url,
        method: request.method,
        headers: request.headers,
        query: request.query,
        params: request.params,
        ip: request.ip,
        userAgent: request.headers?.['user-agent'],
      })
    }

    Sentry.captureException(error)
  })
}

export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info') {
  Sentry.captureMessage(message, level)
}

export function addBreadcrumb(breadcrumb: Sentry.Breadcrumb) {
  Sentry.addBreadcrumb(breadcrumb)
}

export function setUser(user: Sentry.User) {
  Sentry.setUser(user)
}

export function setTag(key: string, value: string) {
  Sentry.setTag(key, value)
}

export function setContext(key: string, context: Record<string, unknown>) {
  Sentry.setContext(key, context)
}

// Fastify plugin for automatic error tracking
export const sentryPlugin = async (fastify: FastifyInstance) => {
  // Error handler
  fastify.setErrorHandler((error: Error, request: FastifyRequest, reply: FastifyReply) => {
    captureFastifyError(error, request)

    // Don't interfere with normal error handling
    reply.send(error)
  })

  // Request tracking
  fastify.addHook('onRequest', async (request: FastifyRequest) => {
    addBreadcrumb({
      message: `${request.method} ${request.url}`,
      category: 'http',
      level: 'info',
      data: {
        method: request.method,
        url: request.url,
        ip: request.ip,
      },
    })
  })

  // Response tracking for errors
  fastify.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    if (reply.statusCode >= 400) {
      addBreadcrumb({
        message: `HTTP ${reply.statusCode} - ${request.method} ${request.url}`,
        category: 'http',
        level: reply.statusCode >= 500 ? 'error' : 'warning',
        data: {
          statusCode: reply.statusCode,
          method: request.method,
          url: request.url,
          responseTime: reply.getResponseTime(),
        },
      })
    }
  })
}

export default Sentry
