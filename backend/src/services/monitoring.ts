import promClient, { Counter, Histogram, Gauge, register } from 'prom-client'

// Create metrics
const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
})

const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route'],
  buckets: [0.1, 0.5, 1, 2, 5, 10],
})

const activeConnections = new Gauge({
  name: 'active_connections',
  help: 'Number of active connections',
})

const databaseQueries = new Counter({
  name: 'database_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table'],
})

const databaseQueryDuration = new Histogram({
  name: 'database_query_duration_seconds',
  help: 'Database query duration in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2],
})

const memoryUsage = new Gauge({
  name: 'nodejs_memory_usage_bytes',
  help: 'Memory usage in bytes',
  labelNames: ['type'],
})

const businessMetrics = {
  complaintsTotal: new Counter({
    name: 'complaints_total',
    help: 'Total number of complaints created',
    labelNames: ['status', 'priority', 'type'],
  }),

  documentsGenerated: new Counter({
    name: 'documents_generated_total',
    help: 'Total number of documents generated',
    labelNames: ['template', 'status'],
  }),

  userSessions: new Gauge({
    name: 'active_user_sessions',
    help: 'Number of active user sessions',
  }),

  apiErrors: new Counter({
    name: 'api_errors_total',
    help: 'Total number of API errors',
    labelNames: ['endpoint', 'error_type'],
  }),
}

// Register default metrics (CPU, memory, etc.)
promClient.collectDefaultMetrics({
  timeout: 5000,
  gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5],
})

// Monitoring service class
export class MonitoringService {
  private static instance: MonitoringService
  private isEnabled: boolean = true

  private constructor() {
    // Update memory usage metrics every 10 seconds
    setInterval(() => {
      if (this.isEnabled) {
        this.updateMemoryMetrics()
      }
    }, 10000)
  }

  static getInstance(): MonitoringService {
    if (!MonitoringService.instance) {
      MonitoringService.instance = new MonitoringService()
    }
    return MonitoringService.instance
  }

  // HTTP Metrics
  recordHttpRequest(method: string, route: string, statusCode: number, duration: number) {
    if (!this.isEnabled) return

    httpRequestsTotal.inc({ method, route, status_code: statusCode })
    httpRequestDuration.observe({ method, route }, duration)
  }

  incrementActiveConnections() {
    if (!this.isEnabled) return
    activeConnections.inc()
  }

  decrementActiveConnections() {
    if (!this.isEnabled) return
    activeConnections.dec()
  }

  // Database Metrics
  recordDatabaseQuery(operation: string, table: string, duration: number) {
    if (!this.isEnabled) return

    databaseQueries.inc({ operation, table })
    databaseQueryDuration.observe({ operation, table }, duration)
  }

  // Business Metrics
  recordComplaintCreated(status: string, priority: string, type: string) {
    if (!this.isEnabled) return
    businessMetrics.complaintsTotal.inc({ status, priority, type })
  }

  recordDocumentGenerated(template: string, status: string) {
    if (!this.isEnabled) return
    businessMetrics.documentsGenerated.inc({ template, status })
  }

  updateActiveUserSessions(count: number) {
    if (!this.isEnabled) return
    businessMetrics.userSessions.set(count)
  }

  recordApiError(endpoint: string, errorType: string) {
    if (!this.isEnabled) return
    businessMetrics.apiErrors.inc({ endpoint, error_type: errorType })
  }

  // System Metrics
  private updateMemoryMetrics() {
    const memUsage = process.memoryUsage()

    memoryUsage.set({ type: 'rss' }, memUsage.rss)
    memoryUsage.set({ type: 'heapTotal' }, memUsage.heapTotal)
    memoryUsage.set({ type: 'heapUsed' }, memUsage.heapUsed)
    memoryUsage.set({ type: 'external' }, memUsage.external)
    memoryUsage.set({ type: 'arrayBuffers' }, memUsage.arrayBuffers)
  }

  // Metrics endpoint
  async getMetrics(): Promise<string> {
    return register.metrics()
  }

  // Health check
  getHealthStatus() {
    const memUsage = process.memoryUsage()
    const uptime = process.uptime()

    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(uptime),
      memory: {
        rss: Math.round(memUsage.rss / 1024 / 1024),
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
        external: Math.round(memUsage.external / 1024 / 1024),
      },
      environment: process.env.NODE_ENV || 'development',
    }
  }

  // Enable/disable monitoring
  enable() {
    this.isEnabled = true
  }

  disable() {
    this.isEnabled = false
  }

  isMonitoringEnabled(): boolean {
    return this.isEnabled
  }
}

// Export singleton instance
export const monitoringService = MonitoringService.getInstance()

// Middleware for automatic HTTP request monitoring
export const httpMonitoringMiddleware = (request: any, reply: any, done: any) => {
  const startTime = Date.now()

  reply.header('x-response-time', () => {
    const duration = (Date.now() - startTime) / 1000
    const route = request.routerPath || request.url || 'unknown'

    monitoringService.recordHttpRequest(
      request.method,
      route,
      reply.statusCode,
      duration
    )

    return `${duration}s`
  })

  done()
}

// Database query monitoring wrapper
export function monitorDatabaseQuery<T>(
  operation: string,
  table: string,
  queryFunction: () => Promise<T>
): Promise<T> {
  const startTime = Date.now()

  return queryFunction()
    .then((result) => {
      const duration = (Date.now() - startTime) / 1000
      monitoringService.recordDatabaseQuery(operation, table, duration)
      return result
    })
    .catch((error) => {
      const duration = (Date.now() - startTime) / 1000
      monitoringService.recordDatabaseQuery(operation, table, duration)
      monitoringService.recordApiError(`${operation}_${table}`, error.name || 'DatabaseError')
      throw error
    })
}