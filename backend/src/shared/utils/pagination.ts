export interface CursorPaginationOptions {
  cursor?: string
  limit: number
  orderBy: string
  orderDirection: 'asc' | 'desc'
}

export interface PaginationResult<T> {
  data: T[]
  nextCursor?: string
  prevCursor?: string
  hasMore: boolean
  hasPrev: boolean
  total?: number
}

export interface CursorPaginationInput {
  cursor?: string
  limit?: number
  orderBy?: string
  orderDirection?: 'asc' | 'desc'
  includeTotalCount?: boolean
}

export interface PrismaFindManyArgs {
  where?: Record<string, unknown>
  take?: number
  skip?: number
  cursor?: Record<string, unknown>
  orderBy?: Record<string, unknown>
  include?: Record<string, unknown>
  select?: Record<string, unknown>
}

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 100

/**
 * Apply cursor-based pagination to a Prisma query
 */
export async function paginate<T extends { id: string }>(
  model: Record<string, unknown>, // Prisma model
  options: CursorPaginationInput,
  whereClause: Record<string, unknown> = {},
  includeOrSelect?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
): Promise<PaginationResult<T>> {
  // Validate and set defaults
  const limit = Math.min(options.limit || DEFAULT_LIMIT, MAX_LIMIT)
  const orderBy = options.orderBy || 'id'
  const orderDirection = options.orderDirection || 'desc'
  const cursor = options.cursor
  const includeTotalCount = options.includeTotalCount || false

  // Build the query arguments
  const queryArgs: PrismaFindManyArgs = {
    where: whereClause,
    take: limit + 1, // Request one extra to check if there are more results
    orderBy: { [orderBy]: orderDirection },
    ...includeOrSelect,
  }

  // Add cursor to query if provided
  if (cursor) {
    queryArgs.cursor = { id: cursor }
    queryArgs.skip = 1 // Skip the cursor record itself
  }

  // Execute the query
  const [results, totalCount] = await Promise.all([
    model.findMany(queryArgs),
    includeTotalCount ? model.count({ where: whereClause }) : undefined,
  ])

  // Check if there are more results
  const hasMore = results.length > limit
  if (hasMore) {
    results.pop() // Remove the extra record
  }

  // Determine cursors
  let nextCursor: string | undefined
  let prevCursor: string | undefined

  if (results.length > 0) {
    if (hasMore) {
      nextCursor = results[results.length - 1].id
    }

    if (cursor) {
      prevCursor = await getPreviousCursor(
        model,
        whereClause,
        results[0].id,
        orderBy,
        orderDirection
      )
    }
  }

  return {
    data: results as T[],
    nextCursor,
    prevCursor,
    hasMore,
    hasPrev: !!prevCursor,
    total: totalCount,
  }
}

/**
 * Get the cursor for the previous page
 */
async function getPreviousCursor(
  model: Record<string, unknown>,
  whereClause: Record<string, unknown>,
  firstId: string,
  orderBy: string,
  orderDirection: 'asc' | 'desc'
): Promise<string | undefined> {
  const reverseDirection = orderDirection === 'asc' ? 'desc' : 'asc'

  const previousRecord = await model.findFirst({
    where: {
      ...whereClause,
      id: { not: firstId },
    },
    orderBy: { [orderBy]: reverseDirection },
    select: { id: true },
  })

  return previousRecord?.id
}

/**
 * Create a paginated response with metadata
 */
export function createResponse<T>(
  result: PaginationResult<T>,
  baseUrl: string,
  queryParams: Record<string, unknown> = {}
) {
  const { nextCursor, prevCursor, hasMore, hasPrev, total } = result

  // Build pagination links
  const links: Record<string, string> = {}

  if (nextCursor) {
    const nextParams = { ...queryParams, cursor: nextCursor }
    const nextQuery = new URLSearchParams(nextParams).toString()
    links.next = `${baseUrl}?${nextQuery}`
  }

  if (prevCursor) {
    const prevParams = { ...queryParams, cursor: prevCursor }
    const prevQuery = new URLSearchParams(prevParams).toString()
    links.prev = `${baseUrl}?${prevQuery}`
  }

  return {
    data: result.data,
    pagination: {
      hasMore,
      hasPrev,
      nextCursor,
      prevCursor,
      total,
      count: result.data.length,
    },
    links,
  }
}

/**
 * Validate pagination parameters
 */
export function validateParams(params: CursorPaginationInput): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (params.limit !== undefined) {
    if (params.limit < 1) {
      errors.push('Limit must be greater than 0')
    }
    if (params.limit > MAX_LIMIT) {
      errors.push(`Limit cannot exceed ${MAX_LIMIT}`)
    }
  }

  if (params.orderDirection && !['asc', 'desc'].includes(params.orderDirection)) {
    errors.push('Order direction must be "asc" or "desc"')
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

/**
 * Cursor pagination utility for multi-tenant queries
 */
export async function paginateByTenant<T extends { id: string }>(
  model: Record<string, unknown>,
  tenantId: string,
  options: CursorPaginationInput,
  additionalWhere: Record<string, unknown> = {},
  includeOrSelect?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
): Promise<PaginationResult<T>> {
  const whereClause = {
    tenant_id: tenantId,
    ...additionalWhere,
  }

  return paginate<T>(model, options, whereClause, includeOrSelect)
}

/**
 * Advanced pagination with search and filters
 */
export async function paginateWithSearch<T extends { id: string }>(
  model: Record<string, unknown>,
  options: CursorPaginationInput,
  searchTerm?: string,
  searchFields: string[] = [],
  filters: Record<string, unknown> = {},
  includeOrSelect?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
): Promise<PaginationResult<T>> {
  const whereClause = { ...filters }

  // Add search conditions if search term is provided
  if (searchTerm && searchFields.length > 0) {
    whereClause.OR = searchFields.map((field) => ({
      [field]: {
        contains: searchTerm,
        mode: 'insensitive',
      },
    }))
  }

  return paginate<T>(model, options, whereClause, includeOrSelect)
}

/**
 * Date-based pagination for time-series data
 */
/**
 * Date-based pagination for time-series data
 */
export async function paginateByDateRange<T extends { id: string; created_at: Date }>(
  model: Record<string, unknown>,
  options: CursorPaginationInput,
  startDate?: Date,
  endDate?: Date,
  additionalWhere: Record<string, unknown> = {},
  includeOrSelect?: { include?: Record<string, unknown>; select?: Record<string, unknown> }
): Promise<PaginationResult<T>> {
  const whereClause = { ...additionalWhere }

  // Add date range filter
  if (startDate || endDate) {
    whereClause.created_at = {}

    if (startDate) {
      whereClause.created_at.gte = startDate
    }

    if (endDate) {
      whereClause.created_at.lte = endDate
    }
  }

  // Default order by created_at for date-based pagination
  const paginationOptions = {
    ...options,
    orderBy: options.orderBy || 'created_at',
  }

  return paginate<T>(model, paginationOptions, whereClause, includeOrSelect)
}

// Export utility types
export type CursorPaginatedResponse<T> = ReturnType<typeof createResponse<T>>

// Query parameter parser
export function parsePaginationQuery(query: Record<string, unknown>): CursorPaginationInput {
  return {
    cursor: query.cursor,
    limit: query.limit ? parseInt(query.limit, 10) : undefined,
    orderBy: query.orderBy,
    orderDirection: query.orderDirection as 'asc' | 'desc',
    includeTotalCount: query.includeTotalCount === 'true',
  }
}
