// Serviço de Auditoria e Logs

import type { AuditCategory, PrismaClient } from '@/generated/prisma'
import {
  type AuditError,
  AuditErrorCode,
  type AuditLogData,
  type AuditLogListResponse,
  type AuditStatsResponse,
  type ExportAuditLogsQuery,
  type ExportAuditResponse,
  type ListAuditLogsQuery,
  type SecurityEvent,
  type SecurityEventListResponse,
  type SecurityEventQuery,
  type TenantActivityReport,
  type UserActivityReport,
} from './audit-types'

export class AuditService {
  constructor(private readonly prisma: PrismaClient) {}

  // ================================
  // CONSULTA DE LOGS DE AUDITORIA
  // ================================

  async getAuditLogs(query: ListAuditLogsQuery): Promise<AuditLogListResponse> {
    const page = query.page || 1
    const limit = Math.min(query.limit || 50, 1000) // Máximo 1000 registros por página
    const skip = (page - 1) * limit

    // Construir filtros
    const where: Record<string, unknown> = {}

    if (query.tenantId) {
      where.tenantId = query.tenantId
    }

    if (query.userId) {
      where.userId = query.userId
    }

    if (query.category) {
      where.severity = query.category // Usando severity como categoria
    }

    if (query.action) {
      where.action = {
        contains: query.action,
        mode: 'insensitive',
      }
    }

    if (query.entityType) {
      where.resource = query.entityType
    }

    if (query.entityId) {
      where.resourceId = query.entityId
    }

    if (query.startDate || query.endDate) {
      where.timestamp = {}
      if (query.startDate) {
        where.timestamp.gte = query.startDate
      }
      if (query.endDate) {
        where.timestamp.lte = query.endDate
      }
    }

    if (query.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { resource: { contains: query.search, mode: 'insensitive' } },
        { resourceId: { contains: query.search, mode: 'insensitive' } },
      ]
    }

    const [logs, total, categoriesCount, actionsCount, entitiesCount] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: {
          tenant: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.groupBy({
        by: ['severity'],
        where,
        _count: { severity: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where,
        _count: { action: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['resource'],
        where: { ...where, resource: { not: null } },
        _count: { resource: true },
      }),
    ])

    // Buscar informações dos usuários
    const userIds = [...new Set(logs.map((log) => log.userId).filter((id): id is string => id !== null))]
    const users = userIds.length > 0 ? await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    }) : []

    const userMap = new Map(users.map((user) => [user.id, user]))

    const auditLogs = logs.map((log) => this.mapToAuditLogData(log, userMap))

    return {
      logs: auditLogs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        totalLogs: total,
        categoriesBreakdown: categoriesCount.reduce(
          (acc, item) => {
            acc[item.severity] = item._count.severity
            return acc
          },
          {} as Record<string, number>
        ),
        actionsBreakdown: actionsCount.reduce(
          (acc, item) => {
            acc[item.action] = item._count.action
            return acc
          },
          {} as Record<string, number>
        ),
        entityTypesBreakdown: entitiesCount.reduce(
          (acc, item) => {
            if (item.resource) {
              acc[item.resource] = item._count.resource
            }
            return acc
          },
          {} as Record<string, number>
        ),
      },
    }
  }

  async getAuditLogById(logId: string): Promise<AuditLogData> {
    const log = await this.prisma.auditLog.findUnique({
      where: { id: logId },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!log) {
      throw this.createAuditError(AuditErrorCode.AUDIT_LOG_NOT_FOUND, 'Audit log not found', 404)
    }

    // Buscar informações do usuário
    const user = await this.prisma.user.findUnique({
      where: { id: log.userId },
      select: { id: true, name: true, email: true },
    })

    const userMap = new Map(user ? [[user.id, user]] : [])

    return this.mapToAuditLogData(log, userMap)
  }

  // ================================
  // ESTATÍSTICAS DE AUDITORIA
  // ================================

  async getAuditStats(
    tenantId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<AuditStatsResponse> {
    const where: Record<string, unknown> = {}

    if (tenantId) {
      where.tenantId = tenantId
    }

    if (startDate || endDate) {
      where.timestamp = {}
      if (startDate) where.timestamp.gte = startDate
      if (endDate) where.timestamp.lte = endDate
    }

    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const thisWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    const [
      totalLogs,
      logsToday,
      logsThisWeek,
      logsThisMonth,
      categoriesStats,
      actionsStats,
      entitiesStats,
      timelineData,
      topUsersData,
      topTenantsData,
    ] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.count({
        where: { ...where, timestamp: { ...where.timestamp, gte: today } },
      }),
      this.prisma.auditLog.count({
        where: { ...where, timestamp: { ...where.timestamp, gte: thisWeek } },
      }),
      this.prisma.auditLog.count({
        where: { ...where, timestamp: { ...where.timestamp, gte: thisMonth } },
      }),
      this.prisma.auditLog.groupBy({
        by: ['severity'],
        where,
        _count: { severity: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where,
        _count: { action: true },
        orderBy: { _count: { action: 'desc' } },
        take: 10,
      }),
      this.prisma.auditLog.groupBy({
        by: ['resource'],
        where: { ...where, resource: { not: null } },
        _count: { resource: true },
        orderBy: { _count: { resource: 'desc' } },
        take: 10,
      }),
      this.getTimelineData(where),
      this.getTopUsersData(where),
      this.getTopTenantsData(where),
    ])

    return {
      overview: {
        totalLogs,
        logsToday,
        logsThisWeek,
        logsThisMonth,
      },
      categories: categoriesStats.map((item) => ({
        category: item.severity,
        count: item._count.severity,
        percentage: totalLogs > 0 ? (item._count.severity / totalLogs) * 100 : 0,
      })),
      actions: actionsStats.map((item) => ({
        action: item.action,
        count: item._count.action,
        percentage: totalLogs > 0 ? (item._count.action / totalLogs) * 100 : 0,
      })),
      entities: entitiesStats.map((item) => ({
        entityType: item.resource || 'unknown',
        count: item._count.resource,
        percentage: totalLogs > 0 ? (item._count.resource / totalLogs) * 100 : 0,
      })),
      timeline: timelineData,
      topUsers: topUsersData,
      topTenants: topTenantsData,
    }
  }

  // ================================
  // EVENTOS DE SEGURANÇA
  // ================================

  async getSecurityEvents(query: SecurityEventQuery): Promise<SecurityEventListResponse> {
    // Por enquanto, vamos simular eventos de segurança baseados em logs de auditoria
    // Em uma implementação real, isso seria uma tabela separada
    const page = query.page || 1
    const limit = Math.min(query.limit || 50, 1000)
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {
      severity: 'CRITICAL', // Usando severity como indicador de eventos de segurança
    }

    if (query.tenantId) {
      where.tenantId = query.tenantId
    }

    if (query.startDate || query.endDate) {
      where.timestamp = {}
      if (query.startDate) where.timestamp.gte = query.startDate
      if (query.endDate) where.timestamp.lte = query.endDate
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ])

    // Mapear logs para eventos de segurança
    const events: SecurityEvent[] = logs.map((log) => ({
      id: log.id,
      type: this.mapActionToSecurityEventType(log.action),
      userId: log.userId,
      tenantId: log.tenantId || undefined,
      ipAddress: log.ip || '',
      userAgent: log.userAgent || '',
      details: log.details ? JSON.parse(log.details) : {},
      severity: this.determineSeverity(log.action),
      createdAt: log.timestamp,
    }))

    const severityBreakdown = events.reduce(
      (acc, event) => {
        acc[event.severity] = (acc[event.severity] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    const typeBreakdown = events.reduce(
      (acc, event) => {
        acc[event.type] = (acc[event.type] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    return {
      events,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        totalEvents: total,
        severityBreakdown,
        typeBreakdown,
      },
    }
  }

  // ================================
  // RELATÓRIOS DE ATIVIDADE
  // ================================

  async getUserActivityReport(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<UserActivityReport> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        tenant: {
          select: { id: true, name: true },
        },
      },
    })

    if (!user) {
      throw this.createAuditError(AuditErrorCode.AUDIT_LOG_NOT_FOUND, 'User not found', 404)
    }

    const where = {
      userId,
      timestamp: {
        gte: startDate,
        lte: endDate,
      },
    }

    const [totalActions, categoriesBreakdown, actionsBreakdown, entitiesBreakdown, recentActions] =
      await Promise.all([
        this.prisma.auditLog.count({ where }),
        this.prisma.auditLog.groupBy({
          by: ['severity'],
          where,
          _count: { severity: true },
        }),
        this.prisma.auditLog.groupBy({
          by: ['action'],
          where,
          _count: { action: true },
        }),
        this.prisma.auditLog.groupBy({
          by: ['resource'],
          where: { ...where, resource: { not: null } },
          _count: { resource: true },
        }),
        this.prisma.auditLog.findMany({
          where,
          orderBy: { timestamp: 'desc' },
          take: 20,
        }),
      ])

    const timeline = await this.getTimelineData(where)

    return {
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      tenantId: user.tenant?.id,
      tenantName: user.tenant?.name,
      period: { from: startDate, to: endDate },
      summary: {
        totalActions,
        categoriesBreakdown: categoriesBreakdown.reduce(
          (acc, item) => {
            acc[item.severity] = item._count.severity
            return acc
          },
          {} as Record<string, number>
        ),
        actionsBreakdown: actionsBreakdown.reduce(
          (acc, item) => {
            acc[item.action] = item._count.action
            return acc
          },
          {} as Record<string, number>
        ),
        entitiesBreakdown: entitiesBreakdown.reduce(
          (acc, item) => {
            if (item.resource) {
              acc[item.resource] = item._count.resource
            }
            return acc
          },
          {} as Record<string, number>
        ),
      },
      timeline,
      recentActions: recentActions.map((log) => this.mapToAuditLogData(log, new Map())),
    }
  }

  async getTenantActivityReport(
    tenantId: string,
    startDate: Date,
    endDate: Date
  ): Promise<TenantActivityReport> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      throw this.createAuditError(AuditErrorCode.AUDIT_LOG_NOT_FOUND, 'Tenant not found', 404)
    }

    const where = {
      tenantId,
      timestamp: {
        gte: startDate,
        lte: endDate,
      },
    }

    const [
      totalActions,
      activeUsers,
      categoriesBreakdown,
      actionsBreakdown,
      entitiesBreakdown,
      topUsers,
      recentActions,
    ] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        select: { userId: true },
        distinct: ['userId'],
      }),
      this.prisma.auditLog.groupBy({
        by: ['severity'],
        where,
        _count: { severity: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['action'],
        where,
        _count: { action: true },
      }),
      this.prisma.auditLog.groupBy({
        by: ['resource'],
        where: { ...where, resource: { not: null } },
        _count: { resource: true },
      }),
      this.getTopUsersData(where),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        take: 20,
      }),
    ])

    const timeline = await this.getTimelineData(where)

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      period: { from: startDate, to: endDate },
      summary: {
        totalActions,
        activeUsers: activeUsers.length,
        categoriesBreakdown: categoriesBreakdown.reduce(
          (acc, item) => {
            acc[item.severity] = item._count.severity
            return acc
          },
          {} as Record<string, number>
        ),
        actionsBreakdown: actionsBreakdown.reduce(
          (acc, item) => {
            acc[item.action] = item._count.action
            return acc
          },
          {} as Record<string, number>
        ),
        entitiesBreakdown: entitiesBreakdown.reduce(
          (acc, item) => {
            if (item.resource) {
              acc[item.resource] = item._count.resource
            }
            return acc
          },
          {} as Record<string, number>
        ),
      },
      timeline: timeline.map((item) => ({
        date: item.date,
        actions: item.count,
        activeUsers: 0, // TODO: Calcular usuários ativos por dia
      })),
      topUsers,
      recentActions: recentActions.map((log) => this.mapToAuditLogData(log, new Map())),
    }
  }

  // ================================
  // EXPORTAÇÃO
  // ================================

  async exportAuditLogs(query: ExportAuditLogsQuery): Promise<ExportAuditResponse> {
    // Implementação simplificada - em produção, usar uma queue para processamento assíncrono
    const format = query.format || 'csv'
    const fileName = `audit-logs-${new Date().toISOString().split('T')[0]}.${format}`

    // Por enquanto, retornamos uma URL fictícia
    // Em produção, isso geraria o arquivo e retornaria uma URL real
    return {
      downloadUrl: `/api/admin/audit-logs/download/${fileName}`,
      fileName,
      format,
      recordCount: 0, // TODO: Implementar contagem real
      generatedAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 horas
    }
  }

  // ================================
  // MÉTODOS AUXILIARES
  // ================================

  private async getTimelineData(
    where: Record<string, unknown>
  ): Promise<{ date: string; count: number }[]> {
    // Simplificado - em produção, usar agregação por data
    const logs = await this.prisma.auditLog.findMany({
      where,
      select: { timestamp: true },
      orderBy: { timestamp: 'desc' },
      take: 30 * 24, // Últimos 30 dias
    })

    const timeline = logs.reduce(
      (acc, log) => {
        const date = log.timestamp.toISOString().split('T')[0]
        acc[date] = (acc[date] || 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    return Object.entries(timeline).map(([date, count]) => ({ date, count }))
  }

  private async getTopUsersData(
    where: Record<string, unknown>
  ): Promise<Array<{ userId: string; userName: string; actionCount: number }>> {
    const userActions = await this.prisma.auditLog.groupBy({
      by: ['userId'],
      where,
      _count: { userId: true },
      orderBy: { _count: { userId: 'desc' } },
      take: 10,
    })

    const userIds = userActions.map((item) => item.userId)
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true },
    })

    const userMap = new Map(users.map((user) => [user.id, user]))

    return userActions.map((item) => ({
      userId: item.userId,
      userName: userMap.get(item.userId)?.name || 'Unknown',
      actionCount: item._count.userId,
    }))
  }

  private async getTopTenantsData(
    where: Record<string, unknown>
  ): Promise<Array<{ tenantId: string; tenantName: string; actionCount: number }>> {
    const tenantActions = await this.prisma.auditLog.groupBy({
      by: ['tenantId'],
      where: { ...where, tenantId: { not: null } },
      _count: { tenantId: true },
      orderBy: { _count: { tenantId: 'desc' } },
      take: 10,
    })

    const tenantIds = tenantActions.map((item) => item.tenantId).filter(Boolean) as string[]
    const tenants = await this.prisma.tenant.findMany({
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    })

    const tenantMap = new Map(tenants.map((tenant) => [tenant.id, tenant]))

    return tenantActions.map((item) => ({
      tenantId: item.tenantId || '',
      tenantName: tenantMap.get(item.tenantId || '')?.name || 'Unknown',
      actionCount: item._count.tenantId,
    }))
  }

  private mapToAuditLogData(log: unknown, userMap: Map<string, unknown>): AuditLogData {
    return {
      id: log.id,
      tenantId: log.tenantId,
      userId: log.userId,
      category: log.severity, // Usando severity como category
      action: log.action,
      entityType: log.resource || '', // Usando resource como entityType
      entityId: log.resourceId || '', // Usando resourceId como entityId
      previousData: null, // Campo não existe no schema
      newData: log.details ? JSON.parse(log.details) : null,
      ipAddress: log.ip,
      userAgent: log.userAgent,
      createdAt: log.timestamp,
      user: userMap.get(log.userId),
      tenant: log.tenant,
    }
  }

  private mapActionToSecurityEventType(action: string): SecurityEvent['type'] {
    switch (action.toLowerCase()) {
      case 'login':
        return 'LOGIN_SUCCESS'
      case 'login_failed':
        return 'LOGIN_FAILED'
      case 'password_change':
        return 'PASSWORD_CHANGED'
      case 'unauthorized_access':
        return 'UNAUTHORIZED_ACCESS'
      default:
        return 'SUSPICIOUS_ACTIVITY'
    }
  }

  private determineSeverity(action: string): SecurityEvent['severity'] {
    const criticalActions = ['delete', 'suspend', 'unauthorized_access']
    const highActions = ['update', 'password_change']
    const mediumActions = ['create', 'login_failed']

    const lowerAction = action.toLowerCase()

    if (criticalActions.some((a) => lowerAction.includes(a))) {
      return 'CRITICAL'
    }
    if (highActions.some((a) => lowerAction.includes(a))) {
      return 'HIGH'
    }
    if (mediumActions.some((a) => lowerAction.includes(a))) {
      return 'MEDIUM'
    }
    return 'LOW'
  }

  private createAuditError(code: AuditErrorCode, message: string, statusCode: number): AuditError {
    const error = new Error(message) as AuditError
    error.code = code
    error.statusCode = statusCode
    return error
  }
}
