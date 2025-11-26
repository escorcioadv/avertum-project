import type { FastifyInstance } from 'fastify'
import promClient from 'prom-client'
import type { PrismaClient } from '@/generated/prisma'

// Create a Registry to register the metrics
const register = new promClient.Registry()

// Add default metrics (CPU, memory, etc.)
promClient.collectDefaultMetrics({
  register,
  prefix: 'juridico_',
})

// Custom metrics
const httpRequestsTotal = new promClient.Counter({
  name: 'juridico_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code', 'tenant_id'],
  registers: [register],
})

const httpRequestDuration = new promClient.Histogram({
  name: 'juridico_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'tenant_id'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
  registers: [register],
})

const databaseConnections = new promClient.Gauge({
  name: 'juridico_database_connections',
  help: 'Number of active database connections',
  registers: [register],
})

const databaseQueryDuration = new promClient.Histogram({
  name: 'juridico_database_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
})

const activeUsers = new promClient.Gauge({
  name: 'juridico_active_users',
  help: 'Number of active users',
  labelNames: ['tenant_id'],
  registers: [register],
})

const complaints = new promClient.Gauge({
  name: 'juridico_complaints_total',
  help: 'Total number of complaints by status',
  labelNames: ['status', 'tenant_id'],
  registers: [register],
})

const complaintsProcessingTime = new promClient.Histogram({
  name: 'juridico_complaints_processing_time_hours',
  help: 'Time to process complaints in hours',
  labelNames: ['status', 'tenant_id'],
  buckets: [1, 6, 12, 24, 48, 72, 168], // hours
  registers: [register],
})

const documents = new promClient.Counter({
  name: 'juridico_documents_generated_total',
  help: 'Total number of documents generated',
  labelNames: ['template_type', 'tenant_id'],
  registers: [register],
})

const npsResponses = new promClient.Counter({
  name: 'juridico_nps_responses_total',
  help: 'Total number of NPS responses',
  labelNames: ['score_range', 'tenant_id'],
  registers: [register],
})

const npsScore = new promClient.Gauge({
  name: 'juridico_nps_score',
  help: 'Current NPS score',
  labelNames: ['tenant_id'],
  registers: [register],
})

const emailsSent = new promClient.Counter({
  name: 'juridico_emails_sent_total',
  help: 'Total number of emails sent',
  labelNames: ['type', 'status', 'tenant_id'],
  registers: [register],
})

const fileUploads = new promClient.Counter({
  name: 'juridico_file_uploads_total',
  help: 'Total number of file uploads',
  labelNames: ['file_type', 'status', 'tenant_id'],
  registers: [register],
})

const fileUploadSize = new promClient.Histogram({
  name: 'juridico_file_upload_size_bytes',
  help: 'Size of uploaded files in bytes',
  labelNames: ['file_type', 'tenant_id'],
  buckets: [1024, 10240, 102400, 1048576, 10485760, 104857600], // bytes
  registers: [register],
})

const redisOperations = new promClient.Counter({
  name: 'juridico_redis_operations_total',
  help: 'Total number of Redis operations',
  labelNames: ['operation', 'status'],
  registers: [register],
})

const backgroundJobs = new promClient.Counter({
  name: 'juridico_background_jobs_total',
  help: 'Total number of background jobs',
  labelNames: ['job_type', 'status'],
  registers: [register],
})

const backgroundJobDuration = new promClient.Histogram({
  name: 'juridico_background_job_duration_seconds',
  help: 'Duration of background jobs in seconds',
  labelNames: ['job_type'],
  buckets: [0.1, 0.5, 1, 5, 10, 30, 60, 300],
  registers: [register],
})

// Metrics collection functions
export function recordHttpRequest(
  method: string,
  route: string,
  statusCode: number,
  duration: number,
  tenantId?: string
) {
  const labels = {
    method,
    route,
    status_code: statusCode.toString(),
    tenant_id: tenantId || 'unknown',
  }
  httpRequestsTotal.inc(labels)
  httpRequestDuration.observe(labels, duration)
}

export function setDatabaseConnections(count: number) {
  databaseConnections.set(count)
}

export function recordDatabaseQuery(operation: string, table: string, duration: number) {
  databaseQueryDuration.observe({ operation, table }, duration)
}

export function setActiveUsers(tenantId: string, count: number) {
  activeUsers.set({ tenant_id: tenantId }, count)
}

export function setComplaintsByStatus(status: string, tenantId: string, count: number) {
  complaints.set({ status, tenant_id: tenantId }, count)
}

export function recordComplaintProcessingTime(status: string, tenantId: string, hours: number) {
  complaintsProcessingTime.observe({ status, tenant_id: tenantId }, hours)
}

export function recordDocumentGeneration(templateType: string, tenantId: string) {
  documents.inc({ template_type: templateType, tenant_id: tenantId })
}

export function recordNpsResponse(score: number, tenantId: string) {
  let scoreRange = 'detractor'
  if (score >= 9) scoreRange = 'promoter'
  else if (score >= 7) scoreRange = 'neutral'

  npsResponses.inc({ score_range: scoreRange, tenant_id: tenantId })
}

export function setNpsScore(tenantId: string, score: number) {
  npsScore.set({ tenant_id: tenantId }, score)
}

export function recordEmailSent(type: string, status: 'success' | 'failed', tenantId: string) {
  emailsSent.inc({ type, status, tenant_id: tenantId })
}

export function recordFileUpload(
  fileType: string,
  status: 'success' | 'failed',
  tenantId: string,
  size?: number
) {
  fileUploads.inc({ file_type: fileType, status, tenant_id: tenantId })

  if (status === 'success' && size) {
    fileUploadSize.observe({ file_type: fileType, tenant_id: tenantId }, size)
  }
}

export function recordRedisOperation(operation: string, status: 'success' | 'failed') {
  redisOperations.inc({ operation, status })
}

export function recordBackgroundJob(
  jobType: string,
  status: 'success' | 'failed',
  duration?: number
) {
  backgroundJobs.inc({ job_type: jobType, status })

  if (status === 'success' && duration) {
    backgroundJobDuration.observe({ job_type: jobType }, duration)
  }
}

export function getMetrics() {
  return register.metrics()
}

export function getRegister() {
  return register
}

// Fastify plugin for metrics collection
export const metricsPlugin = async (fastify: FastifyInstance) => {
  // Add metrics route
  fastify.get('/metrics', async (_request, reply) => {
    reply.type('text/plain')
    return await getMetrics()
  })

  // Add health check route
  fastify.get('/health', async (_request, _reply) => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.APP_VERSION || '1.0.0',
    }
  })

  // Hook to collect HTTP metrics
  fastify.addHook('onRequest', async (request) => {
    ;(request as unknown).startTime = Date.now()
  })

  fastify.addHook('onResponse', async (request, reply) => {
    const duration = (Date.now() - (request as unknown).startTime) / 1000
    const route = request.routeConfig?.url || request.url
    const tenantId = (request as unknown).tenant?.id

    recordHttpRequest(request.method, route, reply.statusCode, duration, tenantId)
  })
}

// Background metrics collection
export function startMetricsCollection(prisma: PrismaClient) {
  const collectInterval = 30000 // 30 seconds

  setInterval(async () => {
    try {
      // Collect database connection metrics
      const connections = await prisma.$queryRaw`
        SELECT count(*) as count
        FROM pg_stat_activity
        WHERE application_name = 'prisma'
      `
      setDatabaseConnections(Number(connections[0].count))

      // Collect application-specific metrics
      const tenants = await prisma.tenant.findMany({
        select: { id: true },
      })

      for (const tenant of tenants) {
        // Active users (logged in last 24h)
        const activeUsersCount = await prisma.user.count({
          where: {
            tenantId: tenant.id,
            lastLoginAt: {
              gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
            },
          },
        })
        setActiveUsers(tenant.id, activeUsersCount)

        // Complaints by status
        const complaintsByStatus = await prisma.complaint.groupBy({
          by: ['status'],
          where: { tenantId: tenant.id },
          _count: true,
        })

        for (const item of complaintsByStatus) {
          setComplaintsByStatus(item.status, tenant.id, item._count)
        }

        // Calculate NPS score
        const npsData = await prisma.nPSResponse.findMany({
          where: {
            survey: { tenantId: tenant.id },
            createdAt: {
              gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
            },
          },
          select: { score: true },
        })

        if (npsData.length > 0) {
          const promoters = npsData.filter((r) => r.score >= 9).length
          const detractors = npsData.filter((r) => r.score <= 6).length
          const npsScore = ((promoters - detractors) / npsData.length) * 100
          setNpsScore(tenant.id, npsScore)
        }
      }
    } catch (error) {
      console.error('Error collecting metrics:', error)
    }
  }, collectInterval)

  console.log('📊 Metrics collection started')
}

export { register as metricsRegister }
