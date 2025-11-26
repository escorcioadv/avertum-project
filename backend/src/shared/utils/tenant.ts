import type { FastifyRequest } from 'fastify'

const TENANT_HEADER_KEY = 'x-tenant-id'

export function getTenantIdFromHeaders(request: FastifyRequest): string | undefined {
  const headerValue = request.headers[TENANT_HEADER_KEY]

  if (!headerValue) {
    return undefined
  }

  if (Array.isArray(headerValue)) {
    return headerValue[0]
  }

  return headerValue
}

