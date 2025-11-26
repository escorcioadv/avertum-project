// Serviço para Gestão de NPS - Net Promoter Score

import { randomBytes } from 'node:crypto'
import { endOfMonth, format, startOfMonth, subMonths } from 'date-fns'
import { type NPSCategory, PrismaClient } from '@/generated/prisma'
import {
  type CreateNPSResponseData,
  type CreateNPSSurveyData,
  type DetractorAlert,
  NPS_SCORE_THRESHOLDS,
  type NPSCalculation,
  type NPSFilters,
  type NPSResultsResponse,
  type NPSStatsResponse,
} from './nps-types'

export class NPSService {
  constructor(private prisma: PrismaClient) {}

  // ================================
  // SURVEY MANAGEMENT
  // ================================

  async createSurvey(data: CreateNPSSurveyData & { description?: string; customQuestions?: unknown; isActive?: boolean }) {
    const linkToken = this.generateLinkToken()

    const survey = await this.prisma.nPSSurvey.create({
      data: {
        tenantId: data.tenantId,
        name: data.name || `Pesquisa NPS - ${format(new Date(), 'dd/MM/yyyy')}`,
        description: data.description,
        linkToken,
        channel: data.channel,
        expiresAt: data.expiresAt,
        isActive: data.isActive ?? true,
        customQuestions: data.customQuestions,
      },
    })

    return {
      ...survey,
      publicUrl: `/public/nps/${linkToken}`,
    }
  }

  async getSurvey(surveyId: string, tenantId: string) {
    const survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        id: surveyId,
        tenantId,
      },
      include: {
        _count: {
          select: { responses: true },
        },
      },
    })

    if (!survey) {
      const error = new Error('Pesquisa não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    // Calculate NPS for this survey
    const responses = await this.prisma.nPSResponse.findMany({
      where: { surveyId: survey.id },
    })

    const npsCalculation = this.calculateNPS(responses)

    return {
      ...survey,
      npsScore: npsCalculation.npsScore,
      distribution: {
        promoters: npsCalculation.promoters,
        neutrals: npsCalculation.neutrals,
        detractors: npsCalculation.detractors,
      },
    }
  }

  async getSurveyByToken(token: string) {
    const survey = await this.prisma.nPSSurvey.findUnique({
      where: { linkToken: token },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    })

    if (!survey) {
      const error = new Error('Link de pesquisa não encontrado')
      ;(error as unknown).statusCode = 404
      throw error
    }

    if (!survey.isActive) {
      const error = new Error('Pesquisa inativa')
      ;(error as unknown).statusCode = 400
      throw error
    }

    if (survey.tenant.status !== 'ACTIVE') {
      const error = new Error('Clínica inativa')
      ;(error as unknown).statusCode = 400
      throw error
    }

    if (survey.expiresAt && survey.expiresAt < new Date()) {
      const error = new Error('Link de pesquisa expirado')
      ;(error as unknown).statusCode = 400
      throw error
    }

    return survey
  }

  async listSurveys(tenantId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit

    const [surveys, total] = await Promise.all([
      this.prisma.nPSSurvey.findMany({
        where: { tenantId },
        include: {
          _count: {
            select: { responses: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.nPSSurvey.count({
        where: { tenantId },
      }),
    ])

    // Calculate NPS for each survey
    const surveysWithNPS = await Promise.all(
      surveys.map(async (survey) => {
        const responses = await this.prisma.nPSResponse.findMany({
          where: { surveyId: survey.id },
        })

        const npsCalculation = this.calculateNPS(responses)

        return {
          ...survey,
          npsScore: npsCalculation.npsScore,
          distribution: {
            promoters: npsCalculation.promoters,
            neutrals: npsCalculation.neutrals,
            detractors: npsCalculation.detractors,
          },
        }
      })
    )

    return {
      surveys: surveysWithNPS,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async updateSurvey(surveyId: string, tenantId: string, data: Partial<CreateNPSSurveyData & { description?: string; isActive?: boolean; customQuestions?: unknown }>) {
    const survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        id: surveyId,
        tenantId,
      },
    })

    if (!survey) {
      const error = new Error('Pesquisa não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    return this.prisma.nPSSurvey.update({
      where: { id: surveyId },
      data: {
        name: data.name,
        description: data.description,
        channel: data.channel,
        expiresAt: data.expiresAt,
        isActive: data.isActive !== undefined ? data.isActive : (data.expiresAt ? data.expiresAt > new Date() : undefined),
        customQuestions: data.customQuestions,
      },
    })
  }

  async activateSurvey(surveyId: string, tenantId: string) {
    const survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        id: surveyId,
        tenantId,
      },
    })

    if (!survey) {
      const error = new Error('Pesquisa não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    return this.prisma.nPSSurvey.update({
      where: { id: surveyId },
      data: {
        isActive: true,
      },
    })
  }

  async deactivateSurvey(surveyId: string, tenantId: string) {
    const survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        id: surveyId,
        tenantId,
      },
    })

    if (!survey) {
      const error = new Error('Pesquisa não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    return this.prisma.nPSSurvey.update({
      where: { id: surveyId },
      data: {
        isActive: false,
      },
    })
  }

  async deleteSurvey(surveyId: string, tenantId: string) {
    const survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        id: surveyId,
        tenantId,
      },
    })

    if (!survey) {
      const error = new Error('Pesquisa não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    // Delete all responses first (cascade)
    await this.prisma.nPSResponse.deleteMany({
      where: { surveyId },
    })

    // Then delete the survey
    await this.prisma.nPSSurvey.delete({
      where: { id: surveyId },
    })

    return { success: true, message: 'Pesquisa excluída com sucesso' }
  }

  async deleteAllSurveys(tenantId: string) {
    // Get all survey IDs for this tenant
    const surveys = await this.prisma.nPSSurvey.findMany({
      where: { tenantId },
      select: { id: true },
    })

    if (surveys.length === 0) {
      return { success: true, message: 'Nenhuma pesquisa para excluir', deletedCount: 0 }
    }

    const surveyIds = surveys.map(s => s.id)

    // Delete all responses for these surveys
    await this.prisma.nPSResponse.deleteMany({
      where: {
        surveyId: { in: surveyIds },
      },
    })

    // Delete all surveys
    const result = await this.prisma.nPSSurvey.deleteMany({
      where: { tenantId },
    })

    return {
      success: true,
      message: `${result.count} pesquisa(s) excluída(s) com sucesso`,
      deletedCount: result.count
    }
  }

  // ================================
  // RESPONSE MANAGEMENT
  // ================================

  async submitResponse(data: CreateNPSResponseData) {
    // Verify survey exists and is active
    const _survey = await this.getSurveyByToken(
      await this.prisma.nPSSurvey
        .findUniqueOrThrow({
          where: { id: data.surveyId },
          select: { linkToken: true },
        })
        .then((s) => s.linkToken)
    )

    // Determine NPS category based on score
    const category = this.categorizeScore(data.score)

    const response = await this.prisma.nPSResponse.create({
      data: {
        tenantId: data.tenantId,
        surveyId: data.surveyId,
        patientName: data.patientName,
        patientEmail: data.patientEmail,
        score: data.score,
        comment: data.comment,
        category,
      },
    })

    // If detractor, create alert (this will check settings internally)
    if (category === 'DETRATOR') {
      await this.createDetractorAlert({
        id: response.id,
        tenantId: response.tenantId,
        score: response.score,
        patientName: response.patientName || undefined,
        patientEmail: response.patientEmail || undefined,
        comment: response.comment || undefined,
      })
    }

    return response
  }

  async submitAuthenticatedFeedback(data: {
    tenantId: string
    userId: string
    userName: string
    userEmail: string
    rating: number // 1-5
    category: string
    subject: string
    message: string
    anonymous: boolean
  }) {
    // Get or create default survey for patient portal feedback
    const surveyName = 'Portal do Paciente - Feedback'
    let survey = await this.prisma.nPSSurvey.findFirst({
      where: {
        tenantId: data.tenantId,
        name: surveyName,
      },
    })

    if (!survey) {
      // Create default survey for portal feedback
      survey = await this.prisma.nPSSurvey.create({
        data: {
          tenantId: data.tenantId,
          name: surveyName,
          linkToken: this.generateLinkToken(),
          channel: 'manual',
          isActive: true,
        },
      })
    }

    // Convert rating (1-5) to NPS score (0-10)
    // Formula: (rating - 1) * 2.5
    // 1 star = 0, 2 stars = 2.5, 3 stars = 5, 4 stars = 7.5, 5 stars = 10
    const score = Math.round((data.rating - 1) * 2.5)

    // Format comment with anonymity marker and category/subject
    // [ANON] prefix allows identifying anonymous feedback in queries
    const anonymityMarker = data.anonymous ? '[ANON] ' : ''
    const comment = `${anonymityMarker}[${data.category}] ${data.subject}\n\n${data.message}`

    // Determine NPS category based on score
    const category = this.categorizeScore(score)

    // Create response
    // Note: We always save patientEmail (even when anonymous) to enable user-specific queries
    // Privacy is maintained by: 1) not saving patientName when anonymous, 2) filtering in API responses
    const response = await this.prisma.nPSResponse.create({
      data: {
        tenantId: data.tenantId,
        surveyId: survey.id,
        patientName: data.anonymous ? null : data.userName,
        patientEmail: data.userEmail, // Always save email for query purposes
        score,
        comment,
        category,
      },
    })

    // If detractor, create alert
    if (category === 'DETRATOR') {
      await this.createDetractorAlert({
        id: response.id,
        tenantId: response.tenantId,
        score: response.score,
        patientName: response.patientName || undefined,
        patientEmail: response.patientEmail || undefined,
        comment: response.comment || undefined,
      })
    }

    console.log(
      `📝 Authenticated feedback submitted: ${response.id} (rating: ${data.rating}/5, score: ${score}/10, category: ${category})`
    )

    return {
      id: response.id,
      score: response.score,
      category: response.category,
      message: 'Feedback enviado com sucesso!',
    }
  }

  async listResponses(tenantId: string, filters: NPSFilters = {}, page = 1, limit = 20) {
    const skip = (page - 1) * limit

    const where: Record<string, unknown> = {
      tenantId,
      ...(filters.surveyId && { surveyId: filters.surveyId }),
      ...(filters.category && { category: filters.category }),
      ...((filters.dateFrom || filters.dateTo) && {
        createdAt: {
          ...(filters.dateFrom && { gte: new Date(filters.dateFrom) }),
          ...(filters.dateTo && { lte: new Date(filters.dateTo) }),
        },
      }),
      ...((filters.scoreMin !== undefined || filters.scoreMax !== undefined) && {
        score: {
          ...(filters.scoreMin !== undefined && { gte: filters.scoreMin }),
          ...(filters.scoreMax !== undefined && { lte: filters.scoreMax }),
        },
      }),
      ...(filters.hasComment && {
        comment: {
          not: null,
        },
      }),
    }

    if (filters.channel) {
      where.survey = {
        channel: filters.channel,
      }
    }

    const [responses, total] = await Promise.all([
      this.prisma.nPSResponse.findMany({
        where,
        include: {
          survey: {
            select: {
              id: true,
              name: true,
              channel: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.nPSResponse.count({ where }),
    ])

    return {
      responses,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  // ================================
  // ANALYTICS & REPORTING
  // ================================

  async getResults(tenantId: string, filters: NPSFilters = {}): Promise<NPSResultsResponse> {
    const where: Record<string, unknown> = {
      tenantId,
      ...(filters.surveyId && { surveyId: filters.surveyId }),
      ...((filters.dateFrom || filters.dateTo) && {
        createdAt: {
          ...(filters.dateFrom && { gte: new Date(filters.dateFrom) }),
          ...(filters.dateTo && { lte: new Date(filters.dateTo) }),
        },
      }),
    }

    // Get all responses
    const responses = await this.prisma.nPSResponse.findMany({
      where,
      include: {
        survey: {
          select: {
            id: true,
            name: true,
            channel: true,
          },
        },
      },
    })

    // Calculate overall NPS
    const overallNPS = this.calculateNPS(responses)

    // Get surveys with their stats
    const surveys = await this.prisma.nPSSurvey.findMany({
      where: {
        tenantId,
        ...(filters.surveyId && { id: filters.surveyId }),
      },
      include: {
        _count: {
          select: { responses: true },
        },
      },
    })

    const surveysWithNPS = await Promise.all(
      surveys.map(async (survey) => {
        const surveyResponses = responses.filter((r) => r.surveyId === survey.id)
        const npsCalculation = this.calculateNPS(surveyResponses)

        return {
          ...survey,
          npsScore: npsCalculation.npsScore,
          distribution: {
            promoters: npsCalculation.promoters,
            neutrals: npsCalculation.neutrals,
            detractors: npsCalculation.detractors,
          },
        }
      })
    )

    // Get monthly trend (last 12 months)
    const monthlyTrend = await this.getMonthlyTrend(tenantId, filters)

    // Get recent detractor alerts
    const detractorAlerts = await this.prisma.nPSResponse.findMany({
      where: {
        tenantId,
        category: 'DETRATOR',
        createdAt: {
          gte: subMonths(new Date(), 1), // Last month
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    return {
      surveys: surveysWithNPS,
      overallNPS: overallNPS.npsScore,
      totalResponses: overallNPS.totalResponses,
      distribution: {
        promoters: overallNPS.promoters,
        neutrals: overallNPS.neutrals,
        detractors: overallNPS.detractors,
      },
      monthlyTrend,
      detractorAlerts,
    }
  }

  async getStats(tenantId: string): Promise<NPSStatsResponse> {
    const [totalSurveys, totalResponses, allResponses, _responsesByChannel] = await Promise.all([
      this.prisma.nPSSurvey.count({ where: { tenantId } }),
      this.prisma.nPSResponse.count({ where: { tenantId } }),
      this.prisma.nPSResponse.findMany({ where: { tenantId } }),
      this.prisma.nPSResponse.groupBy({
        by: ['surveyId'],
        where: { tenantId },
        _count: { score: true },
      }),
    ])

    const npsCalculation = this.calculateNPS(allResponses)
    const monthlyTrend = await this.getMonthlyTrend(tenantId)

    // Get responses by channel
    const channelCounts: Record<string, number> = {}
    const surveysChannels = await this.prisma.nPSSurvey.findMany({
      where: { tenantId },
      select: { id: true, channel: true, _count: { select: { responses: true } } },
    })

    surveysChannels.forEach((survey) => {
      const channel = survey.channel || 'unknown'
      channelCounts[channel] = (channelCounts[channel] || 0) + survey._count.responses
    })

    return {
      totalSurveys,
      totalResponses,
      overallNPS: npsCalculation.npsScore,
      promoters: npsCalculation.promoters,
      neutrals: npsCalculation.neutrals,
      detractors: npsCalculation.detractors,
      averageScore: npsCalculation.averageScore,
      responsesByChannel: channelCounts,
      monthlyTrend,
    }
  }

  // ================================
  // EXPORT FUNCTIONALITY
  // ================================

  async exportResponses(
    tenantId: string,
    filters: NPSFilters = {},
    exportFormat: 'csv' | 'xlsx' = 'csv'
  ) {
    const { responses } = await this.listResponses(tenantId, filters, 1, 10000)

    // TODO: Implement actual CSV/Excel generation
    // For now, return data structure that can be used for export
    const exportData = responses.map((response) => ({
      ID: response.id,
      Data: format(response.createdAt, 'dd/MM/yyyy HH:mm'),
      Pesquisa: response.survey.name,
      Canal: response.survey.channel || 'N/A',
      'Nome do Paciente': response.patientName || 'N/A',
      Email: response.patientEmail || 'N/A',
      Nota: response.score,
      Categoria: response.category,
      Comentário: response.comment || 'N/A',
    }))

    return {
      data: exportData,
      filename: `nps-responses-${format(new Date(), 'yyyy-MM-dd')}.${exportFormat}`,
      totalRecords: exportData.length,
    }
  }

  // ================================
  // DETRACTOR ALERTS
  // ================================

  async getDetractorAlerts(tenantId: string, limit = 50): Promise<DetractorAlert[]> {
    const detractors = await this.prisma.nPSResponse.findMany({
      where: {
        tenantId,
        category: 'DETRATOR',
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return detractors.map((response) => ({
      responseId: response.id,
      patientName: response.patientName,
      patientEmail: response.patientEmail,
      score: response.score,
      comment: response.comment,
      surveyId: response.surveyId,
      createdAt: response.createdAt,
    }))
  }

  // ================================
  // NPS TO COMPLAINT INTEGRATION
  // ================================

  async createComplaintFromNPS(npsResponseId: string): Promise<string> {
    const npsResponse = await this.prisma.nPSResponse.findUnique({
      where: { id: npsResponseId },
      include: {
        survey: {
          select: {
            name: true,
            channel: true,
          },
        },
      },
    })

    if (!npsResponse) {
      const error = new Error('Resposta NPS não encontrada')
      ;(error as unknown).statusCode = 404
      throw error
    }

    // Only create complaint for detractors (score <= 6)
    if (npsResponse.score > NPS_SCORE_THRESHOLDS.DETRATOR_MAX) {
      const error = new Error('Apenas detratores (nota ≤ 6) podem gerar reclamações')
      ;(error as unknown).statusCode = 400
      throw error
    }

    // Import complaint service dynamically to avoid circular dependency
    const { complaintService } = await import('../complaint/complaint-service')

    // Create complaint using the new createFromNPS method
    const complaint = await complaintService.createFromNPS({
      tenantId: npsResponse.tenantId,
      npsResponseId: npsResponse.id,
      patientName: npsResponse.patientName || 'Cliente NPS',
      patientEmail: npsResponse.patientEmail,
      score: npsResponse.score,
      comment: npsResponse.comment,
      surveyName: npsResponse.survey.name,
      channel: npsResponse.survey.channel,
    })

    // Log the conversion in NPS response actions
    await this.prisma.nPSResponse.update({
      where: { id: npsResponseId },
      data: {
        // We could add a field to track if this was converted to complaint
        // For now, we'll just rely on the complaint creation
      },
    })

    console.log(
      `🔄 NPS Response ${npsResponseId} converted to complaint ${complaint.id} (score: ${npsResponse.score})`
    )

    return complaint.id
  }

  private async createDetractorAlert(response: {
    id: string
    tenantId: string
    score: number
    patientName?: string
    patientEmail?: string
    comment?: string
  }) {
    // Get tenant settings
    const settings = await this.getSettings(response.tenantId)

    // Check if alerts are enabled and score meets threshold
    if (!settings.detractorAlertEnabled || response.score > settings.detractorAlertThreshold) {
      return
    }

    console.log(
      `🚨 Detractor Alert: Score ${response.score} from ${response.patientName || 'Paciente'}`
    )

    // TODO: Implement actual notification system
    // This could trigger:
    // - Email notifications to management (if settings.detractorAlertChannels.email)
    // - WhatsApp notifications (if settings.detractorAlertChannels.whatsapp)
    // - Slack/Teams notifications

    // Automatic complaint creation based on settings
    if (settings.autoConvertToComplaint && response.score <= settings.autoConvertThreshold) {
      console.log(
        `⚠️  Auto-converting to complaint (score: ${response.score}, threshold: ${settings.autoConvertThreshold})`
      )

      try {
        await this.createComplaintFromNPS(response.id)
        console.log(`✅ Automatically created complaint from NPS response ${response.id}`)
      } catch (error) {
        console.error(`❌ Failed to auto-create complaint from NPS response ${response.id}:`, error)
      }
    }
  }

  // ================================
  // SETTINGS MANAGEMENT
  // ================================

  async getSettings(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { planLimits: true },
    })

    if (!tenant || !tenant.planLimits || typeof tenant.planLimits !== 'object') {
      // Return default settings
      return {
        detractorAlertEnabled: true,
        detractorAlertEmail: '',
        detractorAlertThreshold: 6,
        detractorAlertChannels: {
          email: true,
          whatsapp: false,
        },
        autoConvertToComplaint: false,
        autoConvertThreshold: 4,
        defaultChannel: 'email',
        defaultLinkExpiration: 30,
        defaultExportFormat: 'csv',
        defaultIncludeComments: true,
      }
    }

    const planLimits = tenant.planLimits as Record<string, unknown>
    return planLimits.npsSettings || {
      detractorAlertEnabled: true,
      detractorAlertEmail: '',
      detractorAlertThreshold: 6,
      detractorAlertChannels: {
        email: true,
        whatsapp: false,
      },
      autoConvertToComplaint: false,
      autoConvertThreshold: 4,
      defaultChannel: 'email',
      defaultLinkExpiration: 30,
      defaultExportFormat: 'csv',
      defaultIncludeComments: true,
    }
  }

  async updateSettings(tenantId: string, settings: Record<string, unknown>) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { planLimits: true },
    })

    const currentPlanLimits = (tenant?.planLimits as Record<string, unknown>) || {}

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: {
        planLimits: {
          ...currentPlanLimits,
          npsSettings: settings,
        },
      },
    })

    return settings
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private generateLinkToken(): string {
    return randomBytes(32).toString('hex')
  }

  private categorizeScore(score: number): NPSCategory {
    if (score >= NPS_SCORE_THRESHOLDS.PROMOTOR_MIN) {
      return 'PROMOTOR'
    } else if (score >= NPS_SCORE_THRESHOLDS.NEUTRO_MIN) {
      return 'NEUTRO'
    } else {
      return 'DETRATOR'
    }
  }

  private calculateNPS(responses: { score: number }[]): NPSCalculation {
    if (responses.length === 0) {
      return {
        totalResponses: 0,
        promoters: 0,
        neutrals: 0,
        detractors: 0,
        npsScore: 0,
        averageScore: 0,
      }
    }

    const totalResponses = responses.length
    const promoters = responses.filter((r) => r.score >= NPS_SCORE_THRESHOLDS.PROMOTOR_MIN).length
    const neutrals = responses.filter(
      (r) =>
        r.score >= NPS_SCORE_THRESHOLDS.NEUTRO_MIN && r.score < NPS_SCORE_THRESHOLDS.PROMOTOR_MIN
    ).length
    const detractors = responses.filter((r) => r.score <= NPS_SCORE_THRESHOLDS.DETRATOR_MAX).length

    const promoterPercentage = (promoters / totalResponses) * 100
    const detractorPercentage = (detractors / totalResponses) * 100
    const npsScore = Math.round(promoterPercentage - detractorPercentage)

    const averageScore = responses.reduce((sum, r) => sum + r.score, 0) / totalResponses

    return {
      totalResponses,
      promoters,
      neutrals,
      detractors,
      npsScore,
      averageScore: Math.round(averageScore * 10) / 10,
    }
  }

  private async getMonthlyTrend(tenantId: string, filters: NPSFilters = {}) {
    const last12Months = Array.from({ length: 12 }, (_, i) => {
      const date = subMonths(new Date(), 11 - i)
      return {
        start: startOfMonth(date),
        end: endOfMonth(date),
        month: format(date, 'yyyy-MM'),
      }
    })

    const monthlyData = await Promise.all(
      last12Months.map(async ({ start, end, month }) => {
        const responses = await this.prisma.nPSResponse.findMany({
          where: {
            tenantId,
            createdAt: {
              gte: start,
              lte: end,
            },
            ...(filters.surveyId && { surveyId: filters.surveyId }),
          },
        })

        const npsCalculation = this.calculateNPS(responses)

        return {
          month,
          npsScore: npsCalculation.npsScore,
          responses: npsCalculation.totalResponses,
        }
      })
    )

    return monthlyData
  }
}

// Export singleton instance
export const npsService = new NPSService(new PrismaClient())
