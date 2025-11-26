// Serviço de Gestão de Clientes

import type { PrismaClient } from '@/generated/prisma'
import bcrypt from 'bcrypt'
import type {
  Client,
  ClientAddress,
  ClientStatus,
  CreateClientRequest,
  UpdateClientRequest,
  ClientListRequest,
  ClientListResponse,
  ClientDetailResponse,
  CreateClientResponse,
  UpdateClientResponse,
  ClientStatsResponse,
  ClientExportRequest,
  BulkClientActionRequest,
  BulkClientActionResponse
} from './client-types'

export class ClientService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // CRUD BÁSICO
  // ================================

  async createClient(tenantId: string, data: CreateClientRequest): Promise<CreateClientResponse> {
    try {
      console.log('[client-service] createClient called for tenant:', tenantId)
      console.log('[client-service] client data:', { name: data.name, email: data.email, hasPassword: !!data.password })

      // Verificar se email já existe no tenant (se fornecido)
      if (data.email) {
        console.log('[client-service] checking email duplication:', data.email)
        const existingClient = await this.prisma.client.findFirst({
          where: {
            tenantId,
            email: data.email
          }
        })

        if (existingClient) {
          console.log('[client-service] email already exists as client')
          throw new Error('Já existe um cliente com este email')
        }

        // Verificar se email já está em uso como User
        const existingUser = await this.prisma.user.findUnique({
          where: { email: data.email }
        })

        if (existingUser) {
          console.log('[client-service] email already exists as user')
          throw new Error('Este email já está cadastrado no sistema')
        }
      }

      // Verificar se CPF já existe no tenant (se fornecido)
      if (data.cpf) {
        console.log('[client-service] checking CPF duplication:', data.cpf)
        const existingClient = await this.prisma.client.findFirst({
          where: {
            tenantId,
            cpf: data.cpf
          }
        })

        if (existingClient) {
          console.log('[client-service] CPF already exists')
          throw new Error('Já existe um cliente com este CPF')
        }
      }

      // Validar senha
      if (!data.password || data.password.length < 8) {
        throw new Error('Senha deve ter pelo menos 8 caracteres')
      }

      // Hash da senha (reduzido de 12 para 10 rounds para melhor performance)
      console.log('[client-service] hashing password...')
      const hashedPassword = await bcrypt.hash(data.password, 10)
      console.log('[client-service] password hashed successfully')

      // Criar cliente e usuário em uma transação
      console.log('[client-service] starting database transaction...')
      const result = await this.prisma.$transaction(async (tx) => {
        // Criar cliente
        console.log('[client-service] creating client in database...')
        const client = await tx.client.create({
          data: {
            tenantId,
            name: data.name,
            email: data.email,
            phone: data.phone,
            cpf: data.cpf,
            birthDate: data.birthDate ? new Date(data.birthDate) : undefined,
            address: data.address,
            password: hashedPassword,
            status: 'ACTIVE',
            tags: data.tags || [],
            notes: data.notes,
            customFields: data.customFields || {},
            totalComplaints: 0
          }
        })
        console.log('[client-service] client created with id:', client.id)

        // Criar User com role PACIENTE (se email foi fornecido)
        if (data.email) {
          console.log('[client-service] creating user account for client...')
          await tx.user.create({
            data: {
              tenantId,
              email: data.email,
              password: hashedPassword,
              name: data.name,
              role: 'PACIENTE',
              status: 'ACTIVE',
              phone: data.phone,
              address: data.address,
              emailVerified: false
            }
          })
          console.log('[client-service] user account created successfully')
        }

        return client
      })

      console.log('[client-service] transaction completed successfully')
      return {
        success: true,
        data: this.formatClient(result)
      }
    } catch (error) {
      console.error('[client-service] ERROR creating client:', error.message)
      throw new Error(`Erro ao criar cliente: ${error.message}`)
    }
  }

  async updateClient(clientId: string, tenantId: string, data: UpdateClientRequest): Promise<UpdateClientResponse> {
    try {
      // Verificar se cliente existe e pertence ao tenant
      const existingClient = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId }
      })

      if (!existingClient) {
        throw new Error('Cliente não encontrado')
      }

      // Verificar duplicação de email (se mudou)
      if (data.email && data.email !== existingClient.email) {
        const emailExists = await this.prisma.client.findFirst({
          where: {
            tenantId,
            email: data.email,
            id: { not: clientId }
          }
        })

        if (emailExists) {
          throw new Error('Já existe um cliente com este email')
        }
      }

      // Verificar duplicação de CPF (se mudou)
      if (data.cpf && data.cpf !== existingClient.cpf) {
        const cpfExists = await this.prisma.client.findFirst({
          where: {
            tenantId,
            cpf: data.cpf,
            id: { not: clientId }
          }
        })

        if (cpfExists) {
          throw new Error('Já existe um cliente com este CPF')
        }
      }

      const updatedData: any = {}

      if (data.name !== undefined) updatedData.name = data.name
      if (data.email !== undefined) updatedData.email = data.email
      if (data.phone !== undefined) updatedData.phone = data.phone
      if (data.cpf !== undefined) updatedData.cpf = data.cpf
      if (data.birthDate !== undefined) updatedData.birthDate = data.birthDate ? new Date(data.birthDate) : null
      if (data.address !== undefined) updatedData.address = data.address
      if (data.status !== undefined) updatedData.status = data.status
      if (data.tags !== undefined) updatedData.tags = data.tags
      if (data.notes !== undefined) updatedData.notes = data.notes
      if (data.customFields !== undefined) updatedData.customFields = data.customFields

      const client = await this.prisma.client.update({
        where: { id: clientId },
        data: updatedData
      })

      return {
        success: true,
        data: this.formatClient(client)
      }
    } catch (error) {
      throw new Error(`Erro ao atualizar cliente: ${error.message}`)
    }
  }

  async deleteClient(clientId: string, tenantId: string): Promise<void> {
    try {
      // Verificar se cliente existe e pertence ao tenant
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId }
      })

      if (!client) {
        throw new Error('Cliente não encontrado')
      }

      // Deletar cliente
      // Nota: As reclamações associadas mantêm os dados históricos do paciente (nome, email, telefone)
      // como strings independentes, então não há perda de informação
      await this.prisma.client.delete({
        where: { id: clientId }
      })
    } catch (error) {
      throw new Error(`Erro ao excluir cliente: ${error.message}`)
    }
  }

  async updatePassword(clientId: string, tenantId: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    try {
      console.log('[client-service] updatePassword called for clientId:', clientId)

      // Verificar se cliente existe e pertence ao tenant
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId },
        select: { id: true, email: true }
      })

      if (!client) {
        console.error('[client-service] ❌ Client not found:', clientId)
        throw new Error('Cliente não encontrado')
      }

      console.log('[client-service] Client found, email:', client.email)

      // Validar senha
      if (!newPassword || newPassword.length < 8) {
        console.error('[client-service] ❌ Password validation failed: length < 8')
        throw new Error('Senha deve ter pelo menos 8 caracteres')
      }

      // Hash da nova senha
      console.log('[client-service] Hashing password...')
      const hashedPassword = await bcrypt.hash(newPassword, 10)
      console.log('[client-service] Password hashed successfully')

      // Atualizar senha em uma transação (Cliente + User se houver)
      console.log('[client-service] Starting password update transaction...')
      await this.prisma.$transaction(async (tx) => {
        // Atualizar senha do cliente
        await tx.client.update({
          where: { id: clientId },
          data: { password: hashedPassword }
        })

        console.log('[client-service] ✅ Client password updated successfully')

        // Se o cliente tem email, atualizar também o User
        if (client.email) {
          console.log('[client-service] Updating user password for email:', client.email)
          const updateResult = await tx.user.updateMany({
            where: {
              email: client.email,
              tenantId,
              role: 'PACIENTE'
            },
            data: { password: hashedPassword }
          })

          console.log('[client-service] User update result count:', updateResult.count)

          if (updateResult.count === 0) {
            console.warn('[client-service] ⚠️ WARNING: No user record was updated for email:', client.email)
          } else {
            console.log('[client-service] ✅ User password updated successfully')
          }
        } else {
          console.log('[client-service] ℹ️ Client has no email, skipping user update')
        }
      })

      console.log('[client-service] ✅ Password update transaction completed successfully')

      return {
        success: true,
        message: 'Senha atualizada com sucesso'
      }
    } catch (error) {
      console.error('[client-service] ❌ Error updating password:', error.message)
      throw new Error(`Erro ao atualizar senha: ${error.message}`)
    }
  }

  // ================================
  // LISTAGEM E BUSCA
  // ================================

  async listClients(tenantId: string | null, filters: ClientListRequest = {}): Promise<ClientListResponse> {
    try {
      console.log('[client-service] listClients called for tenant:', tenantId)
      const page = filters.page || 1
      const limit = Math.min(filters.limit || 20, 100)
      const offset = (page - 1) * limit
      console.log('[client-service] pagination:', { page, limit, offset })

      // Para SUPER_ADMIN (tenantId null), buscar todos os clientes
      // Para outros usuários, filtrar por tenantId
      const where: any = tenantId ? { tenantId } : {}

      // Filtros
      if (filters.search) {
        where.OR = [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
          { phone: { contains: filters.search, mode: 'insensitive' } },
          { cpf: { contains: filters.search, mode: 'insensitive' } }
        ]
      }

      if (filters.status) {
        where.status = filters.status
      }

      if (filters.tags && filters.tags.length > 0) {
        where.tags = { hasSome: filters.tags }
      }

      // Ordenação
      const orderBy: any = {}
      if (filters.sortBy) {
        orderBy[filters.sortBy] = filters.sortOrder || 'asc'
      } else {
        orderBy.createdAt = 'desc'
      }
      console.log('[client-service] where:', JSON.stringify(where))
      console.log('[client-service] orderBy:', JSON.stringify(orderBy))

      console.log('[client-service] fetching clients from database...')
      const [clients, total] = await Promise.all([
        this.prisma.client.findMany({
          where,
          orderBy,
          skip: offset,
          take: limit
        }),
        this.prisma.client.count({ where })
      ])
      console.log('[client-service] clients fetched:', clients.length, 'total:', total)

      console.log('[client-service] formatting clients...')
      const formattedClients = clients.map(client => this.formatClient(client))
      console.log('[client-service] clients formatted')

      return {
        success: true,
        data: {
          clients: formattedClients,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
          }
        }
      }
    } catch (error) {
      console.error('[client-service] ERROR in listClients:', error.message)
      throw new Error(`Erro ao listar clientes: ${error.message}`)
    }
  }

  async getClientById(clientId: string, tenantId: string): Promise<ClientDetailResponse> {
    try {
      const client = await this.prisma.client.findFirst({
        where: { id: clientId, tenantId }
      })

      if (!client) {
        throw new Error('Cliente não encontrado')
      }

      // Buscar reclamações do cliente
      const complaints = await this.prisma.complaint.findMany({
        where: {
          tenantId,
          OR: [
            { patientEmail: client.email },
            { patientPhone: client.phone }
          ]
        },
        select: {
          id: true,
          protocol: true,
          title: true,
          status: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      })

      // Calcular estatísticas de reclamações
      const totalComplaints = complaints.length
      const openComplaints = complaints.filter(c => c.status === 'ABERTA' || c.status === 'EM_ANDAMENTO').length
      const resolvedComplaints = complaints.filter(c => c.status === 'RESOLVIDA').length

      // Calcular tempo médio de resolução
      const resolvedComplaintsWithDates = await this.prisma.complaint.findMany({
        where: {
          tenantId,
          status: 'RESOLVIDA',
          OR: [
            { patientEmail: client.email },
            { patientPhone: client.phone }
          ]
        },
        select: {
          createdAt: true,
          resolvedAt: true
        }
      })

      let averageResolutionTime = 0
      if (resolvedComplaintsWithDates.length > 0) {
        const totalDays = resolvedComplaintsWithDates.reduce((sum, complaint) => {
          if (complaint.resolvedAt) {
            const diffTime = complaint.resolvedAt.getTime() - complaint.createdAt.getTime()
            const diffDays = diffTime / (1000 * 60 * 60 * 24)
            return sum + diffDays
          }
          return sum
        }, 0)
        averageResolutionTime = Math.round((totalDays / resolvedComplaintsWithDates.length) * 100) / 100
      }

      return {
        success: true,
        data: {
          ...this.formatClient(client),
          complaints,
          complaintStats: {
            total: totalComplaints,
            open: openComplaints,
            resolved: resolvedComplaints,
            averageResolutionTime
          }
        }
      }
    } catch (error) {
      throw new Error(`Erro ao buscar cliente: ${error.message}`)
    }
  }

  // ================================
  // ESTATÍSTICAS
  // ================================

  async getClientStats(tenantId: string): Promise<ClientStatsResponse> {
    try {
      const [
        total,
        active,
        inactive,
        blocked,
        newThisMonth
      ] = await Promise.all([
        this.prisma.client.count({ where: { tenantId } }),
        this.prisma.client.count({ where: { tenantId, status: 'ACTIVE' } }),
        this.prisma.client.count({ where: { tenantId, status: 'INACTIVE' } }),
        this.prisma.client.count({ where: { tenantId, status: 'BLOCKED' } }),
        this.prisma.client.count({
          where: {
            tenantId,
            createdAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
            }
          }
        })
      ])

      // Clientes com e sem reclamações
      const withComplaints = await this.prisma.client.count({
        where: { tenantId, totalComplaints: { gt: 0 } }
      })
      const withoutComplaints = total - withComplaints

      // Média de reclamações por cliente
      const averageComplaintsPerClient = total > 0 ?
        await this.prisma.client.aggregate({
          where: { tenantId },
          _avg: { totalComplaints: true }
        }).then(result => result._avg.totalComplaints || 0) : 0

      // Top tags
      const clients = await this.prisma.client.findMany({
        where: { tenantId },
        select: { tags: true }
      })

      const tagCounts: Record<string, number> = {}
      clients.forEach(client => {
        client.tags.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1
        })
      })

      const topTags = Object.entries(tagCounts)
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10)

      // Clientes por mês (últimos 12 meses)
      const clientsByMonth = await this.getClientsByMonth(tenantId)

      return {
        success: true,
        data: {
          total,
          active,
          inactive,
          blocked,
          newThisMonth,
          withComplaints,
          withoutComplaints,
          averageComplaintsPerClient: Math.round(averageComplaintsPerClient * 100) / 100,
          topTags,
          clientsByMonth
        }
      }
    } catch (error) {
      throw new Error(`Erro ao calcular estatísticas: ${error.message}`)
    }
  }

  // ================================
  // AÇÕES EM MASSA
  // ================================

  async bulkAction(tenantId: string, data: BulkClientActionRequest): Promise<BulkClientActionResponse> {
    try {
      const results = {
        processed: data.clientIds.length,
        successful: 0,
        failed: 0,
        errors: [] as Array<{ clientId: string; error: string }>
      }

      for (const clientId of data.clientIds) {
        try {
          switch (data.action) {
            case 'activate':
              await this.updateClient(clientId, tenantId, { status: 'ACTIVE' })
              break
            case 'deactivate':
              await this.updateClient(clientId, tenantId, { status: 'INACTIVE' })
              break
            case 'block':
              await this.updateClient(clientId, tenantId, { status: 'BLOCKED' })
              break
            case 'unblock':
              await this.updateClient(clientId, tenantId, { status: 'ACTIVE' })
              break
            case 'delete':
              await this.deleteClient(clientId, tenantId)
              break
            case 'addTag':
              if (data.actionData?.tag) {
                const client = await this.prisma.client.findUnique({
                  where: { id: clientId },
                  select: { tags: true }
                })
                if (client && !client.tags.includes(data.actionData.tag)) {
                  await this.updateClient(clientId, tenantId, {
                    tags: [...client.tags, data.actionData.tag]
                  })
                }
              }
              break
            case 'removeTag':
              if (data.actionData?.tag) {
                const client = await this.prisma.client.findUnique({
                  where: { id: clientId },
                  select: { tags: true }
                })
                if (client) {
                  await this.updateClient(clientId, tenantId, {
                    tags: client.tags.filter(tag => tag !== data.actionData.tag)
                  })
                }
              }
              break
            default:
              throw new Error('Ação não suportada')
          }
          results.successful++
        } catch (error) {
          results.failed++
          results.errors.push({
            clientId,
            error: error.message
          })
        }
      }

      return {
        success: true,
        data: results
      }
    } catch (error) {
      throw new Error(`Erro na ação em massa: ${error.message}`)
    }
  }

  // ================================
  // EXPORTAÇÃO
  // ================================

  async exportClients(tenantId: string, request: ClientExportRequest): Promise<Buffer> {
    try {
      // Buscar clientes com filtros
      const clientsResponse = await this.listClients(tenantId, {
        ...request.filters,
        limit: 10000 // Máximo para export
      })

      const clients = clientsResponse.data.clients

      if (request.format === 'csv') {
        return this.exportToCSV(clients, request.includeComplaints)
      } else if (request.format === 'excel') {
        return this.exportToExcel(clients, request.includeComplaints)
      } else if (request.format === 'pdf') {
        return this.exportToPDF(clients, request.includeComplaints)
      }

      throw new Error('Formato de exportação não suportado')
    } catch (error) {
      throw new Error(`Erro ao exportar clientes: ${error.message}`)
    }
  }

  // ================================
  // HELPERS PRIVADOS
  // ================================

  private formatClient(client: any): Client {
    return {
      id: client.id,
      tenantId: client.tenantId,
      name: client.name,
      email: client.email,
      phone: client.phone,
      cpf: client.cpf,
      birthDate: client.birthDate,
      address: client.address as ClientAddress,
      status: client.status as ClientStatus,
      tags: client.tags || [],
      notes: client.notes,
      customFields: client.customFields || {},
      totalComplaints: client.totalComplaints || 0,
      lastComplaintAt: client.lastComplaintAt,
      createdAt: client.createdAt,
      updatedAt: client.updatedAt
    }
  }

  private async getClientsByMonth(tenantId: string): Promise<Array<{ month: string; count: number }>> {
    // Implementação simplificada - retorna dados dos últimos 12 meses
    const result = []
    const now = new Date()

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)

      const count = await this.prisma.client.count({
        where: {
          tenantId,
          createdAt: {
            gte: date,
            lt: nextMonth
          }
        }
      })

      result.push({
        month: date.toISOString().substring(0, 7), // YYYY-MM
        count
      })
    }

    return result
  }

  private exportToCSV(clients: Client[], includeComplaints: boolean): Buffer {
    // Implementação simplificada
    const headers = ['ID', 'Nome', 'Email', 'Telefone', 'CPF', 'Status', 'Tags', 'Data de Criação']
    const rows = [headers.join(',')]

    clients.forEach(client => {
      const row = [
        client.id,
        `"${client.name}"`,
        client.email || '',
        client.phone || '',
        client.cpf || '',
        client.status,
        `"${client.tags.join(', ')}"`,
        client.createdAt.toISOString().split('T')[0]
      ]
      rows.push(row.join(','))
    })

    return Buffer.from(rows.join('\n'), 'utf-8')
  }

  private exportToExcel(clients: Client[], includeComplaints: boolean): Buffer {
    try {
      // Implementação simplificada com estrutura Excel básica
      // Em produção, usar biblioteca como exceljs ou xlsx

      const headers = [
        'ID',
        'Nome',
        'Email',
        'Telefone',
        'CPF',
        'Data de Nascimento',
        'Status',
        'Tags',
        'Total de Reclamações',
        'Última Reclamação',
        'Endereço',
        'Observações',
        'Data de Criação',
        'Última Atualização'
      ]

      const rows = [headers]

      clients.forEach(client => {
        const row = [
          client.id,
          client.name,
          client.email || '',
          client.phone || '',
          client.cpf || '',
          client.birthDate ? client.birthDate.toISOString().split('T')[0] : '',
          client.status,
          client.tags.join(', '),
          client.totalComplaints.toString(),
          client.lastComplaintAt ? client.lastComplaintAt.toISOString().split('T')[0] : '',
          client.address ? `${client.address.street || ''} ${client.address.number || ''}, ${client.address.city || ''} - ${client.address.state || ''}` : '',
          client.notes || '',
          client.createdAt.toISOString().split('T')[0],
          client.updatedAt.toISOString().split('T')[0]
        ]
        rows.push(row)
      })

      // Gerar CSV formatado para Excel (separado por tabs)
      const csvContent = rows.map(row =>
        row.map(cell => `"${cell}"`).join('\t')
      ).join('\n')

      // Adicionar BOM para suporte a UTF-8 no Excel
      const bom = '\uFEFF'
      return Buffer.from(bom + csvContent, 'utf-8')
    } catch (error) {
      throw new Error(`Erro ao exportar para Excel: ${error.message}`)
    }
  }

  private exportToPDF(clients: Client[], includeComplaints: boolean): Buffer {
    try {
      // Implementação simplificada de PDF
      // Em produção, usar biblioteca como puppeteer, pdfkit ou jsPDF

      const currentDate = new Date().toLocaleDateString('pt-BR')

      // Cabeçalho HTML básico para conversão PDF
      let htmlContent = `
        <!DOCTYPE html>
        <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <title>Relatório de Clientes</title>
          <style>
            body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; }
            h1 { color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px; }
            .header { text-align: center; margin-bottom: 30px; }
            .date { text-align: right; margin-bottom: 20px; font-style: italic; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f8f9fa; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .status-active { color: #28a745; font-weight: bold; }
            .status-inactive { color: #dc3545; font-weight: bold; }
            .status-blocked { color: #fd7e14; font-weight: bold; }
            .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #666; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Relatório de Clientes</h1>
          </div>
          <div class="date">Gerado em: ${currentDate}</div>
          <p><strong>Total de clientes:</strong> ${clients.length}</p>

          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Email</th>
                <th>Telefone</th>
                <th>CPF</th>
                <th>Status</th>
                <th>Reclamações</th>
                <th>Data de Criação</th>
              </tr>
            </thead>
            <tbody>
      `

      // Adicionar dados dos clientes
      clients.forEach(client => {
        const statusClass = `status-${client.status.toLowerCase()}`
        const creationDate = client.createdAt.toLocaleDateString('pt-BR')

        htmlContent += `
          <tr>
            <td>${client.name}</td>
            <td>${client.email || '-'}</td>
            <td>${client.phone || '-'}</td>
            <td>${client.cpf || '-'}</td>
            <td class="${statusClass}">${client.status}</td>
            <td>${client.totalComplaints}</td>
            <td>${creationDate}</td>
          </tr>
        `
      })

      // Fechar HTML
      htmlContent += `
            </tbody>
          </table>

          <div class="footer">
            <p>Sistema de Gestão Jurídica - Relatório gerado automaticamente</p>
          </div>
        </body>
        </html>
      `

      // Para conversão real para PDF, seria necessário usar uma biblioteca como puppeteer
      // Por enquanto, retornamos o HTML como Buffer (pode ser aberto em navegador e impresso como PDF)
      return Buffer.from(htmlContent, 'utf-8')
    } catch (error) {
      throw new Error(`Erro ao exportar para PDF: ${error.message}`)
    }
  }
}