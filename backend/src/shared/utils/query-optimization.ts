import { Prisma, PrismaClient } from '@/generated/prisma'

/**
 * Query optimization utilities for better performance
 */

// Optimized pagination with cursor-based approach
export interface CursorPaginationOptions {
  cursor?: string
  take?: number
  skip?: number
  orderBy?: Record<string, 'asc' | 'desc'>
}

export interface CursorPaginationResult<T> {
  data: T[]
  nextCursor?: string
  hasMore: boolean
  total?: number
}

// Create optimized include objects for common queries
export const optimizedIncludes = {
  // Complaint includes - select only necessary fields
  complaintDetails: {
    tenant: {
      select: {
        id: true,
        name: true,
        status: true,
      },
    },
    assignee: {
      select: {
        id: true,
        name: true,
        email: true,
      },
    },
    actions: {
      select: {
        id: true,
        type: true,
        message: true,
        createdAt: true,
        user: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10, // Limit actions to last 10
    },
    attachments: {
      select: {
        id: true,
        fileName: true,
        originalName: true,
        size: true,
        mimeType: true,
        createdAt: true,
      },
    },
    _count: {
      select: {
        actions: true,
        attachments: true,
      },
    },
  },

  // User includes
  userSummary: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
    },
  },

  // Tenant includes
  tenantDetails: {
    select: {
      id: true,
      name: true,
      cnpj: true,
      email: true,
      status: true,
      plan: true,
      planLimits: true,
      _count: {
        select: {
          users: true,
          complaints: true,
          documents: true,
        },
      },
    },
  },

  // Document includes
  documentDetails: {
    template: {
      select: {
        id: true,
        name: true,
        category: true,
      },
    },
    link: {
      select: {
        id: true,
        name: true,
        token: true,
        status: true,
        expiresAt: true,
      },
    },
    tenant: {
      select: {
        id: true,
        name: true,
      },
    },
  },
}

// Optimized select objects for list queries
export const optimizedSelects = {
  complaintsList: {
    id: true,
    protocol: true,
    patientName: true,
    patientEmail: true,
    title: true,
    type: true,
    status: true,
    priority: true,
    slaDeadline: true,
    slaViolated: true,
    createdAt: true,
    updatedAt: true,
    assignee: {
      select: {
        id: true,
        name: true,
      },
    },
    _count: {
      select: {
        actions: true,
        attachments: true,
      },
    },
  },

  documentsListMit: {
    id: true,
    name: true,
    status: true,
    createdAt: true,
    expiresAt: true,
    template: {
      select: {
        name: true,
        category: true,
      },
    },
    _count: {
      select: {
        submissions: true,
      },
    },
  },

  usersList: {
    id: true,
    name: true,
    email: true,
    role: true,
    status: true,
    lastLoginAt: true,
    createdAt: true,
  },
}

// Query builder helper for complex filters
export class QueryBuilder {
  private where: Record<string, any> = {}
  private include: Record<string, any> = {}
  private select: Record<string, any> = {}
  private orderBy: Record<string, any>[] = []

  // Add filter conditions
  addFilter(field: string, value: any, operator: 'equals' | 'contains' | 'in' | 'gte' | 'lte' = 'equals') {
    if (value === undefined || value === null) return this

    switch (operator) {
      case 'contains':
        this.where[field] = { contains: value, mode: 'insensitive' }
        break
      case 'in':
        this.where[field] = { in: Array.isArray(value) ? value : [value] }
        break
      case 'gte':
        this.where[field] = { gte: value }
        break
      case 'lte':
        this.where[field] = { lte: value }
        break
      default:
        this.where[field] = value
    }

    return this
  }

  // Add date range filter
  addDateRange(field: string, from?: Date | string, to?: Date | string) {
    const dateFilter: any = {}

    if (from) {
      dateFilter.gte = new Date(from)
    }

    if (to) {
      dateFilter.lte = new Date(to)
    }

    if (Object.keys(dateFilter).length > 0) {
      this.where[field] = dateFilter
    }

    return this
  }

  // Add tenant filter (multi-tenancy)
  addTenantFilter(tenantId: string) {
    this.where.tenantId = tenantId
    return this
  }

  // Add search across multiple fields
  addTextSearch(fields: string[], searchTerm: string) {
    if (!searchTerm) return this

    const OR = fields.map(field => ({
      [field]: {
        contains: searchTerm,
        mode: 'insensitive',
      },
    }))

    this.where.OR = OR
    return this
  }

  // Add sorting
  addSort(field: string, direction: 'asc' | 'desc' = 'desc') {
    this.orderBy.push({ [field]: direction })
    return this
  }

  // Add includes
  addInclude(includes: Record<string, any>) {
    this.include = { ...this.include, ...includes }
    return this
  }

  // Add select
  addSelect(select: Record<string, any>) {
    this.select = { ...this.select, ...select }
    return this
  }

  // Build final query object
  build() {
    const query: any = {}

    if (Object.keys(this.where).length > 0) {
      query.where = this.where
    }

    if (Object.keys(this.include).length > 0) {
      query.include = this.include
    }

    if (Object.keys(this.select).length > 0) {
      query.select = this.select
    }

    if (this.orderBy.length > 0) {
      query.orderBy = this.orderBy
    }

    return query
  }
}

// Optimized pagination function
export async function paginateQuery<T>(
  model: any,
  queryBuilder: QueryBuilder,
  options: CursorPaginationOptions
): Promise<CursorPaginationResult<T>> {
  const { cursor, take = 20, skip = 0 } = options

  const query = queryBuilder.build()

  // Add pagination
  if (cursor) {
    query.cursor = { id: cursor }
    query.skip = 1 // Skip the cursor
  } else if (skip) {
    query.skip = skip
  }

  query.take = take + 1 // Take one extra to check if there are more

  const results = await model.findMany(query)

  const hasMore = results.length > take
  const data = hasMore ? results.slice(0, -1) : results
  const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].id : undefined

  return {
    data,
    nextCursor,
    hasMore,
  }
}

// Batch operations helper
export async function batchProcess<T, R>(
  items: T[],
  processor: (batch: T[]) => Promise<R[]>,
  batchSize: number = 100
): Promise<R[]> {
  const results: R[] = []

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize)
    const batchResults = await processor(batch)
    results.push(...batchResults)
  }

  return results
}

// Optimized count query with caching
const countCache = new Map<string, { count: number; timestamp: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

export async function getCachedCount(
  model: any,
  where: Record<string, any>,
  cacheKey: string
): Promise<number> {
  const cached = countCache.get(cacheKey)

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.count
  }

  const count = await model.count({ where })

  countCache.set(cacheKey, {
    count,
    timestamp: Date.now(),
  })

  return count
}

// Database health check
export async function checkDatabaseHealth(prisma: PrismaClient): Promise<{
  status: 'healthy' | 'unhealthy'
  latency: number
  error?: string
}> {
  const start = Date.now()

  try {
    await prisma.$queryRaw`SELECT 1`
    return {
      status: 'healthy',
      latency: Date.now() - start,
    }
  } catch (error) {
    return {
      status: 'unhealthy',
      latency: Date.now() - start,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

// Index recommendations for common queries
export const indexRecommendations = {
  complaints: [
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_complaints_tenant_status ON "Complaint" (tenant_id, status)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_complaints_protocol ON "Complaint" (protocol)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_complaints_sla_deadline ON "Complaint" (sla_deadline) WHERE sla_violated = true',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_complaints_created_at ON "Complaint" (created_at DESC)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_complaints_assignee ON "Complaint" (assignee_id) WHERE assignee_id IS NOT NULL',
  ],

  users: [
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_tenant_role ON "User" (tenant_id, role)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_email ON "User" (email)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_status ON "User" (status)',
  ],

  documents: [
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_documents_tenant_status ON "DocumentLink" (tenant_id, status)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_documents_token ON "DocumentLink" (token)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_documents_expires_at ON "DocumentLink" (expires_at)',
  ],

  audit: [
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_tenant_action ON "AuditLog" (tenant_id, action)',
    'CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_audit_logs_created_at ON "AuditLog" (created_at DESC)',
  ],
}

// Slow query detector
export function createSlowQueryLogger(threshold: number = 1000) {
  return Prisma.defineExtension({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const start = Date.now()
          const result = await query(args)
          const duration = Date.now() - start

          if (duration > threshold) {
            console.warn(`Slow query detected: ${model}.${operation} took ${duration}ms`, {
              model,
              operation,
              duration,
              args: JSON.stringify(args, null, 2),
            })
          }

          return result
        },
      },
    },
  })
}
