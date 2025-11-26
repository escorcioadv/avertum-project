// Rotas para Gestão de Clientes

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { PrismaClient } from '@/generated/prisma'
import { requireAuth, requirePermission } from '@/plugins/auth-plugin'
import { Permission } from '@/shared/types/auth'
import { ClientService } from './client-service'
import {
  CreateClientSchema,
  UpdateClientSchema,
  ClientListQuerySchema,
  type CreateClientRequest,
  type UpdateClientRequest,
  type ClientListRequest,
  type ClientExportRequest,
  type BulkClientActionRequest
} from './client-types'

// ================================
// REQUEST INTERFACES
// ================================

interface CreateClientRequestInterface extends FastifyRequest {
  body: CreateClientRequest
}

interface UpdateClientRequestInterface extends FastifyRequest {
  params: { id: string }
  body: UpdateClientRequest
}

interface GetClientRequestInterface extends FastifyRequest {
  params: { id: string }
}

interface DeleteClientRequestInterface extends FastifyRequest {
  params: { id: string }
}

interface ListClientsRequestInterface extends FastifyRequest {
  query: {
    page?: string
    limit?: string
    search?: string
    status?: string
    tags?: string
    sortBy?: string
    sortOrder?: string
  }
}

interface ExportClientsRequestInterface extends FastifyRequest {
  body: ClientExportRequest
}

interface BulkActionRequestInterface extends FastifyRequest {
  body: BulkClientActionRequest
}

// ================================
// ROUTE HANDLERS
// ================================

export async function clientRoutes(fastify: FastifyInstance) {
  const prisma = new PrismaClient()
  const clientService = new ClientService(prisma)

  // ================================
  // PUBLIC ENDPOINTS
  // ================================

  // Cadastro público de paciente via QR Code
  fastify.post<{ Params: { tenantId: string }; Body: CreateClientRequest }>(
    '/api/public/clients/:tenantId/register',
    {
      schema: CreateClientSchema
    },
    async (request, reply: FastifyReply) => {
      try {
        console.log('[client-routes] POST /api/public/clients/:tenantId/register handler started')
        const { tenantId } = request.params
        console.log('[client-routes] tenantId from params:', tenantId)

        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        // Verificar se tenant existe
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId }
        })

        if (!tenant) {
          return reply.status(404).send({
            success: false,
            error: 'Clínica não encontrada'
          })
        }

        console.log('[client-routes] calling clientService.createClient...')
        const result = await clientService.createClient(tenantId, request.body)
        console.log('[client-routes] clientService.createClient completed successfully')
        reply.status(201).send(result)
      } catch (error) {
        console.error('[client-routes] ERROR:', error.message)
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Buscar informações públicas da clínica para exibir no formulário
  fastify.get<{ Params: { tenantId: string } }>(
    '/api/public/clients/:tenantId/info',
    async (request, reply: FastifyReply) => {
      try {
        const { tenantId } = request.params

        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            name: true
          }
        })

        if (!tenant) {
          return reply.status(404).send({
            success: false,
            error: 'Clínica não encontrada'
          })
        }

        reply.send({
          success: true,
          data: tenant
        })
      } catch (error) {
        console.error('[client-routes] Error fetching tenant info:', error)
        reply.status(500).send({
          success: false,
          error: error?.message || 'Erro ao buscar informações da clínica'
        })
      }
    }
  )

  // ================================
  // CRUD ENDPOINTS
  // ================================

  // Criar cliente (autenticado)
  fastify.post<CreateClientRequestInterface>(
    '/api/clients',
    {
      schema: CreateClientSchema,
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_CREATE)]
    },
    async (request: CreateClientRequestInterface, reply: FastifyReply) => {
      try {
        console.log('[client-routes] POST /api/clients handler started')
        const tenantId = request.user.tenantId
        console.log('[client-routes] tenantId from user:', tenantId)

        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        console.log('[client-routes] calling clientService.createClient...')
        const result = await clientService.createClient(tenantId, request.body)
        console.log('[client-routes] clientService.createClient completed successfully')
        reply.status(201).send(result)
      } catch (error) {
        console.error('[client-routes] ERROR:', error.message)
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Listar clientes
  fastify.get<ListClientsRequestInterface>(
    '/api/clients',
    {
      schema: ClientListQuerySchema,
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: ListClientsRequestInterface, reply: FastifyReply) => {
      try {
        console.log('[client-routes] GET /api/clients handler started')
        console.log('[client-routes] User role:', request.user?.role)
        console.log('[client-routes] User tenantId:', request.user?.tenantId)

        // SUPER_ADMIN pode ver todos os clientes (cross-tenant)
        if (request.user?.role === 'SUPER_ADMIN') {
          console.log('[client-routes] SUPER_ADMIN detected - listing all clients')

          const filters: ClientListRequest = {
            page: request.query.page ? parseInt(request.query.page) : undefined,
            limit: request.query.limit ? parseInt(request.query.limit) : undefined,
            search: request.query.search,
            status: request.query.status as any,
            tags: request.query.tags ? request.query.tags.split(',') : undefined,
            sortBy: request.query.sortBy as any,
            sortOrder: request.query.sortOrder as any
          }

          // Para SUPER_ADMIN, passar null como tenantId para ver todos
          const result = await clientService.listClients(null, filters)
          return reply.send(result)
        }

        // Para outros usuários, tenantId é obrigatório
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const filters: ClientListRequest = {
          page: request.query.page ? parseInt(request.query.page) : undefined,
          limit: request.query.limit ? parseInt(request.query.limit) : undefined,
          search: request.query.search,
          status: request.query.status as any,
          tags: request.query.tags ? request.query.tags.split(',') : undefined,
          sortBy: request.query.sortBy as any,
          sortOrder: request.query.sortOrder as any
        }

        const result = await clientService.listClients(tenantId, filters)
        reply.send(result)
      } catch (error) {
        console.error('[client-routes] GET /api/clients ERROR:', error)
        reply.status(500).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // ================================
  // ENDPOINTS ESPECIAIS
  // ================================
  // IMPORTANTE: Rotas específicas devem vir ANTES de rotas com parâmetros dinâmicos

  // Estatísticas de clientes
  fastify.get(
    '/api/clients/stats',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const result = await clientService.getClientStats(tenantId)
        reply.send(result)
      } catch (error) {
        reply.status(500).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Listar todas as tags usadas
  fastify.get(
    '/api/clients/tags',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const clients = await prisma.client.findMany({
          where: { tenantId },
          select: { tags: true }
        })

        const allTags = new Set<string>()
        clients.forEach(client => {
          client.tags.forEach(tag => allTags.add(tag))
        })

        reply.send({
          success: true,
          data: Array.from(allTags).sort()
        })
      } catch (error) {
        reply.status(500).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Atualizar senha do cliente
  fastify.put(
    '/api/clients/:id/password',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_UPDATE)]
    },
    async (request: FastifyRequest<{ Params: { id: string }; Body: { password: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const { password } = request.body
        if (!password) {
          return reply.status(400).send({
            success: false,
            error: 'Nova senha é obrigatória'
          })
        }

        const result = await clientService.updatePassword(request.params.id, tenantId, password)
        reply.send(result)
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Buscar cliente por ID
  fastify.get<GetClientRequestInterface>(
    '/api/clients/:id',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: GetClientRequestInterface, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const result = await clientService.getClientById(request.params.id, tenantId)
        reply.send(result)
      } catch (error) {
        reply.status(404).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Atualizar cliente
  fastify.patch<UpdateClientRequestInterface>(
    '/api/clients/:id',
    {
      schema: UpdateClientSchema,
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_UPDATE)]
    },
    async (request: UpdateClientRequestInterface, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const result = await clientService.updateClient(request.params.id, tenantId, request.body)
        reply.send(result)
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Excluir cliente
  fastify.delete<DeleteClientRequestInterface>(
    '/api/clients/:id',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_DELETE)]
    },
    async (request: DeleteClientRequestInterface, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        await clientService.deleteClient(request.params.id, tenantId)
        reply.status(204).send()
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Exportar clientes
  fastify.post<ExportClientsRequestInterface>(
    '/api/clients/export',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: ExportClientsRequestInterface, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const exportData = await clientService.exportClients(tenantId, request.body)

        // Configurar headers de download
        const format = request.body.format
        const filename = `clientes_${new Date().toISOString().split('T')[0]}`

        let contentType: string
        let fileExtension: string

        switch (format) {
          case 'csv':
            contentType = 'text/csv'
            fileExtension = 'csv'
            break
          case 'excel':
            contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            fileExtension = 'xlsx'
            break
          case 'pdf':
            contentType = 'application/pdf'
            fileExtension = 'pdf'
            break
          default:
            throw new Error('Formato não suportado')
        }

        reply
          .header('Content-Type', contentType)
          .header('Content-Disposition', `attachment; filename="${filename}.${fileExtension}"`)
          .send(exportData)
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Ações em massa
  fastify.post<BulkActionRequestInterface>(
    '/api/clients/bulk-action',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_UPDATE)]
    },
    async (request: BulkActionRequestInterface, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        // Validar que o usuário pode executar a ação
        if (['delete'].includes(request.body.action)) {
          // Verificar permissão de deletar
          try {
            await requirePermission(Permission.CLIENT_DELETE)(request, reply, () => {})
          } catch {
            return reply.status(403).send({
              success: false,
              error: 'Sem permissão para excluir clientes'
            })
          }
        }

        const result = await clientService.bulkAction(tenantId, request.body)
        reply.send(result)
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // ================================
  // ENDPOINTS DE BUSCA AVANÇADA COM PARÂMETROS
  // ================================

  // Buscar clientes por tag
  fastify.get(
    '/api/clients/by-tag/:tag',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: FastifyRequest<{ Params: { tag: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const result = await clientService.listClients(tenantId, {
          tags: [request.params.tag],
          limit: 100
        })
        reply.send(result)
      } catch (error) {
        reply.status(500).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Vincular reclamação a cliente
  fastify.post(
    '/api/clients/:id/link-complaint/:complaintId',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_UPDATE)]
    },
    async (request: FastifyRequest<{ Params: { id: string; complaintId: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        // Verificar se cliente e reclamação existem
        const [client, complaint] = await Promise.all([
          prisma.client.findFirst({
            where: { id: request.params.id, tenantId }
          }),
          prisma.complaint.findFirst({
            where: { id: request.params.complaintId, tenantId }
          })
        ])

        if (!client) {
          return reply.status(404).send({
            success: false,
            error: 'Cliente não encontrado'
          })
        }

        if (!complaint) {
          return reply.status(404).send({
            success: false,
            error: 'Reclamação não encontrada'
          })
        }

        // Atualizar dados da reclamação com dados do cliente
        await prisma.complaint.update({
          where: { id: request.params.complaintId },
          data: {
            patientEmail: client.email,
            patientPhone: client.phone
          }
        })

        // Atualizar contador de reclamações do cliente
        await prisma.client.update({
          where: { id: request.params.id },
          data: {
            totalComplaints: { increment: 1 },
            lastComplaintAt: new Date()
          }
        })

        reply.send({
          success: true,
          message: 'Reclamação vinculada ao cliente com sucesso'
        })
      } catch (error) {
        reply.status(400).send({
          success: false,
          error: error.message
        })
      }
    }
  )

  // Histórico de atividades do cliente
  fastify.get(
    '/api/clients/:id/history',
    {
      preHandler: [requireAuth(), requirePermission(Permission.CLIENT_READ)]
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      try {
        const tenantId = request.user.tenantId
        if (!tenantId || tenantId.trim() === '') {
          return reply.status(400).send({
            success: false,
            error: 'Tenant ID é obrigatório'
          })
        }

        const client = await prisma.client.findFirst({
          where: { id: request.params.id, tenantId }
        })

        if (!client) {
          return reply.status(404).send({
            success: false,
            error: 'Cliente não encontrado'
          })
        }

        // Buscar histórico de reclamações
        const complaints = await prisma.complaint.findMany({
          where: {
            tenantId,
            OR: [
              { patientEmail: client.email },
              { patientPhone: client.phone }
            ]
          },
          include: {
            actions: {
              orderBy: { createdAt: 'desc' },
              take: 5,
              include: {
                user: {
                  select: { name: true }
                }
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        })

        reply.send({
          success: true,
          data: {
            complaints: complaints.map(complaint => ({
              id: complaint.id,
              protocol: complaint.protocol,
              title: complaint.title,
              status: complaint.status,
              priority: complaint.priority,
              createdAt: complaint.createdAt,
              actions: complaint.actions
            }))
          }
        })
      } catch (error) {
        reply.status(500).send({
          success: false,
          error: error.message
        })
      }
    }
  )
}