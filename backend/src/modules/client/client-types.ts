// Types para o módulo de Clientes

export interface Client {
  id: string
  tenantId: string
  name: string
  email?: string
  phone?: string
  cpf?: string
  birthDate?: Date
  address?: ClientAddress
  status: ClientStatus
  tags: string[]
  notes?: string
  customFields?: Record<string, any>
  totalComplaints: number
  lastComplaintAt?: Date
  createdAt: Date
  updatedAt: Date
}

export interface ClientAddress {
  street: string
  number?: string
  complement?: string
  neighborhood: string
  city: string
  state: string
  zipCode: string
}

export enum ClientStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  BLOCKED = 'BLOCKED'
}

// Request/Response types
export interface CreateClientRequest {
  name: string
  email?: string
  phone?: string
  cpf?: string
  birthDate?: string
  password: string
  address?: ClientAddress
  tags?: string[]
  notes?: string
  customFields?: Record<string, any>
}

export interface UpdateClientRequest {
  name?: string
  email?: string
  phone?: string
  cpf?: string
  birthDate?: string
  address?: ClientAddress
  status?: ClientStatus
  tags?: string[]
  notes?: string
  customFields?: Record<string, any>
}

export interface ClientListRequest {
  page?: number
  limit?: number
  search?: string
  status?: ClientStatus
  tags?: string[]
  sortBy?: 'name' | 'createdAt' | 'lastComplaintAt' | 'totalComplaints'
  sortOrder?: 'asc' | 'desc'
}

export interface ClientListResponse {
  success: boolean
  data: {
    clients: Client[]
    pagination: {
      page: number
      limit: number
      total: number
      pages: number
    }
  }
}

export interface ClientDetailResponse {
  success: boolean
  data: Client & {
    complaints: Array<{
      id: string
      protocol: string
      title: string
      status: string
      createdAt: Date
    }>
    complaintStats: {
      total: number
      open: number
      resolved: number
      averageResolutionTime: number
    }
  }
}

export interface CreateClientResponse {
  success: boolean
  data: Client
}

export interface UpdateClientResponse {
  success: boolean
  data: Client
}

export interface ClientStatsResponse {
  success: boolean
  data: {
    total: number
    active: number
    inactive: number
    blocked: number
    newThisMonth: number
    withComplaints: number
    withoutComplaints: number
    averageComplaintsPerClient: number
    topTags: Array<{
      tag: string
      count: number
    }>
    clientsByMonth: Array<{
      month: string
      count: number
    }>
  }
}

export interface ClientExportRequest {
  format: 'csv' | 'excel' | 'pdf'
  filters?: ClientListRequest
  includeComplaints?: boolean
}

export interface BulkClientActionRequest {
  clientIds: string[]
  action: 'activate' | 'deactivate' | 'block' | 'unblock' | 'delete' | 'addTag' | 'removeTag'
  actionData?: {
    tag?: string
  }
}

export interface BulkClientActionResponse {
  success: boolean
  data: {
    processed: number
    successful: number
    failed: number
    errors: Array<{
      clientId: string
      error: string
    }>
  }
}

// Validation schemas
export const CreateClientSchema = {
  body: {
    type: 'object',
    required: ['name', 'password'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: { type: 'string', format: 'email', nullable: true },
      phone: {
        type: 'string',
        nullable: true,
        anyOf: [
          { type: 'string', pattern: '^\\([0-9]{2}\\) [0-9]{4,5}-[0-9]{4}$' },
          { type: 'string', maxLength: 0 }
        ]
      },
      cpf: {
        type: 'string',
        nullable: true,
        anyOf: [
          { type: 'string', pattern: '^[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2}$' },
          { type: 'string', maxLength: 0 }
        ]
      },
      birthDate: { type: 'string', format: 'date', nullable: true },
      password: { type: 'string', minLength: 8, maxLength: 100 },
      address: {
        type: 'object',
        nullable: true,
        properties: {
          street: { type: 'string', nullable: true },
          number: { type: 'string', nullable: true },
          complement: { type: 'string', nullable: true },
          neighborhood: { type: 'string', nullable: true },
          city: { type: 'string', nullable: true },
          state: {
            type: 'string',
            nullable: true,
            anyOf: [
              { type: 'string', pattern: '^[A-Z]{2}$' },
              { type: 'string', maxLength: 0 }
            ]
          },
          zipCode: {
            type: 'string',
            nullable: true,
            anyOf: [
              { type: 'string', pattern: '^[0-9]{5}-[0-9]{3}$' },
              { type: 'string', maxLength: 0 }
            ]
          }
        }
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 10,
        nullable: true
      },
      notes: { type: 'string', maxLength: 1000, nullable: true },
      customFields: { type: 'object', nullable: true }
    }
  }
}

export const UpdateClientSchema = {
  body: {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: { type: 'string', format: 'email' },
      phone: { type: 'string', pattern: '^\\([0-9]{2}\\) [0-9]{4,5}-[0-9]{4}$' },
      cpf: { type: 'string', pattern: '^[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2}$' },
      birthDate: { type: 'string', format: 'date' },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED'] },
      address: {
        type: 'object',
        properties: {
          street: { type: 'string' },
          number: { type: 'string' },
          complement: { type: 'string' },
          neighborhood: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string', pattern: '^[A-Z]{2}$' },
          zipCode: { type: 'string', pattern: '^[0-9]{5}-[0-9]{3}$' }
        }
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 10
      },
      notes: { type: 'string', maxLength: 1000 },
      customFields: { type: 'object' }
    }
  }
}

export const ClientListQuerySchema = {
  query: {
    type: 'object',
    properties: {
      page: { type: 'string', pattern: '^[1-9]\\d*$' },
      limit: { type: 'string', pattern: '^[1-9]\\d*$' },
      search: { type: 'string', maxLength: 100 },
      status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'BLOCKED'] },
      tags: { type: 'string' }, // comma-separated
      sortBy: { type: 'string', enum: ['name', 'createdAt', 'lastComplaintAt', 'totalComplaints'] },
      sortOrder: { type: 'string', enum: ['asc', 'desc'] }
    }
  }
}