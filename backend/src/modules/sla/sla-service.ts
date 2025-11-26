// SLA Management Service

import { type FastifyInstance } from 'fastify'
import { type ComplaintType, type Priority, PrismaClient } from '@/generated/prisma'
import {
  type CreateSLARuleRequest,
  type CreateSLASettingsRequest,
  type SLAError,
  SLAErrorCode,
  type SLAMatchResult,
  type SLARuleData,
  type SLASettingsData,
  type UpdateSLARuleRequest,
  type UpdateSLASettingsRequest,
} from './sla-types'

export class SLAService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly app: FastifyInstance
  ) {}

  // ================================
  // SLA SETTINGS OPERATIONS
  // ================================

  /**
   * Get SLA settings for a tenant
   */
  async getSLASettings(tenantId: string): Promise<SLASettingsData | null> {
    const settings = await this.prisma.sLASettings.findUnique({
      where: { tenantId },
      include: {
        rules: {
          orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        },
      },
    })

    if (!settings) {
      return null
    }

    return {
      id: settings.id,
      tenantId: settings.tenantId,
      escalationEnabled: settings.escalationEnabled,
      escalationHours: settings.escalationHours,
      notifyOnViolation: settings.notifyOnViolation,
      notifyBeforeViolation: settings.notifyBeforeViolation,
      warningHoursBeforeViolation: settings.warningHoursBeforeViolation,
      notificationEmails: settings.notificationEmails,
      createdAt: settings.createdAt,
      updatedAt: settings.updatedAt,
      rules: settings.rules.map((rule) => ({
        id: rule.id,
        type: rule.type,
        priority: rule.priority,
        deadlineHours: rule.deadlineHours,
        warningHours: rule.warningHours,
        description: rule.description,
        order: rule.order,
        createdAt: rule.createdAt,
        updatedAt: rule.updatedAt,
      })),
    }
  }

  /**
   * Create SLA settings for a tenant with default rules
   */
  async createSLASettings(data: CreateSLASettingsRequest): Promise<SLASettingsData> {
    try {
      // Check if settings already exist
      const existing = await this.prisma.sLASettings.findUnique({
        where: { tenantId: data.tenantId },
      })

      if (existing) {
        throw this.createSLAError(
          SLAErrorCode.CREATE_FAILED,
          'SLA settings already exist for this tenant',
          400
        )
      }

      // Create settings with default rules
      const settings = await this.prisma.sLASettings.create({
        data: {
          tenantId: data.tenantId,
          escalationEnabled: data.escalationEnabled ?? false,
          escalationHours: data.escalationHours ?? null,
          notifyOnViolation: data.notifyOnViolation ?? true,
          notifyBeforeViolation: data.notifyBeforeViolation ?? false,
          warningHoursBeforeViolation: data.warningHoursBeforeViolation ?? null,
          notificationEmails: data.notificationEmails ?? [],
          rules: {
            create: this.getDefaultRules(),
          },
        },
        include: {
          rules: {
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          },
        },
      })

      return this.mapSettingsToData(settings)
    } catch (error) {
      console.error('Create SLA settings error:', error)
      throw this.createSLAError(
        SLAErrorCode.CREATE_FAILED,
        'Failed to create SLA settings',
        500
      )
    }
  }

  /**
   * Update SLA settings for a tenant
   */
  async updateSLASettings(
    tenantId: string,
    data: UpdateSLASettingsRequest
  ): Promise<SLASettingsData> {
    try {
      const settings = await this.prisma.sLASettings.update({
        where: { tenantId },
        data: {
          escalationEnabled: data.escalationEnabled,
          escalationHours: data.escalationHours,
          notifyOnViolation: data.notifyOnViolation,
          notifyBeforeViolation: data.notifyBeforeViolation,
          warningHoursBeforeViolation: data.warningHoursBeforeViolation,
          notificationEmails: data.notificationEmails,
        },
        include: {
          rules: {
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          },
        },
      })

      return this.mapSettingsToData(settings)
    } catch (error) {
      console.error('Update SLA settings error:', error)
      throw this.createSLAError(
        SLAErrorCode.UPDATE_FAILED,
        'Failed to update SLA settings',
        500
      )
    }
  }

  /**
   * Get or create SLA settings for a tenant
   */
  async getOrCreateSLASettings(tenantId: string): Promise<SLASettingsData> {
    let settings = await this.getSLASettings(tenantId)

    if (!settings) {
      settings = await this.createSLASettings({ tenantId })
    }

    return settings
  }

  // ================================
  // SLA RULES OPERATIONS
  // ================================

  /**
   * Create a new SLA rule
   */
  async createSLARule(tenantId: string, data: CreateSLARuleRequest): Promise<SLARuleData> {
    try {
      // Ensure settings exist
      const settings = await this.getOrCreateSLASettings(tenantId)

      // Validate rule type and priority
      this.validateRuleTypeAndPriority(data.type, data.priority)

      const rule = await this.prisma.sLARule.create({
        data: {
          settingsId: settings.id,
          type: data.type,
          priority: data.priority,
          deadlineHours: data.deadlineHours,
          warningHours: data.warningHours ?? null,
          description: data.description ?? null,
          order: data.order ?? 0,
        },
      })

      return this.mapRuleToData(rule)
    } catch (error) {
      console.error('Create SLA rule error:', error)
      throw this.createSLAError(SLAErrorCode.CREATE_FAILED, 'Failed to create SLA rule', 500)
    }
  }

  /**
   * Update an SLA rule
   */
  async updateSLARule(
    ruleId: string,
    tenantId: string,
    data: UpdateSLARuleRequest
  ): Promise<SLARuleData> {
    try {
      // Verify rule belongs to tenant
      const existingRule = await this.prisma.sLARule.findFirst({
        where: {
          id: ruleId,
          settings: { tenantId },
        },
      })

      if (!existingRule) {
        throw this.createSLAError(SLAErrorCode.RULE_NOT_FOUND, 'Rule not found', 404)
      }

      // Validate if type or priority is being updated
      if (data.type || data.priority) {
        this.validateRuleTypeAndPriority(
          data.type ?? existingRule.type,
          data.priority ?? existingRule.priority
        )
      }

      const rule = await this.prisma.sLARule.update({
        where: { id: ruleId },
        data: {
          type: data.type,
          priority: data.priority,
          deadlineHours: data.deadlineHours,
          warningHours: data.warningHours,
          description: data.description,
          order: data.order,
        },
      })

      return this.mapRuleToData(rule)
    } catch (error) {
      console.error('Update SLA rule error:', error)
      throw this.createSLAError(SLAErrorCode.UPDATE_FAILED, 'Failed to update SLA rule', 500)
    }
  }

  /**
   * Delete an SLA rule
   */
  async deleteSLARule(ruleId: string, tenantId: string): Promise<void> {
    try {
      // Verify rule belongs to tenant
      const existingRule = await this.prisma.sLARule.findFirst({
        where: {
          id: ruleId,
          settings: { tenantId },
        },
      })

      if (!existingRule) {
        throw this.createSLAError(SLAErrorCode.RULE_NOT_FOUND, 'Rule not found', 404)
      }

      await this.prisma.sLARule.delete({
        where: { id: ruleId },
      })
    } catch (error) {
      console.error('Delete SLA rule error:', error)
      throw this.createSLAError(SLAErrorCode.DELETE_FAILED, 'Failed to delete SLA rule', 500)
    }
  }

  /**
   * Bulk update SLA rules (replaces all rules)
   */
  async bulkUpdateSLARules(
    tenantId: string,
    rules: CreateSLARuleRequest[]
  ): Promise<SLARuleData[]> {
    try {
      // Ensure settings exist
      const settings = await this.getOrCreateSLASettings(tenantId)

      // Validate all rules
      for (const rule of rules) {
        this.validateRuleTypeAndPriority(rule.type, rule.priority)
      }

      // Delete existing rules and create new ones in a transaction
      await this.prisma.$transaction(async (tx) => {
        // Delete all existing rules
        await tx.sLARule.deleteMany({
          where: { settingsId: settings.id },
        })

        // Create new rules
        for (const [index, ruleData] of rules.entries()) {
          await tx.sLARule.create({
            data: {
              settingsId: settings.id,
              type: ruleData.type,
              priority: ruleData.priority,
              deadlineHours: ruleData.deadlineHours,
              warningHours: ruleData.warningHours ?? null,
              description: ruleData.description ?? null,
              order: ruleData.order ?? index,
            },
          })
        }
      })

      // Fetch updated settings with rules
      const updatedSettings = await this.getSLASettings(tenantId)
      return updatedSettings?.rules ?? []
    } catch (error) {
      console.error('Bulk update SLA rules error:', error)
      throw this.createSLAError(SLAErrorCode.UPDATE_FAILED, 'Failed to update SLA rules', 500)
    }
  }

  // ================================
  // SLA CALCULATION
  // ================================

  /**
   * Calculate SLA deadline for a complaint based on tenant rules
   * Calculates in UTC but adds hours correctly (timezone-agnostic)
   */
  async calculateSLADeadline(
    tenantId: string,
    complaintType: ComplaintType,
    priority: Priority
  ): Promise<Date> {
    const matchResult = await this.matchSLARule(tenantId, complaintType, priority)

    // Create deadline by adding hours to current UTC time
    // Frontend will display in local timezone automatically
    const deadline = new Date()
    deadline.setTime(deadline.getTime() + matchResult.deadlineHours * 60 * 60 * 1000)

    this.app.log.info('[SLA Deadline] Calculated:', {
      tenantId,
      complaintType,
      priority,
      deadlineHours: matchResult.deadlineHours,
      deadline: deadline.toISOString(),
      createdAt: new Date().toISOString(),
    })

    return deadline
  }

  /**
   * Find matching SLA rule for given complaint type and priority
   *
   * Precedence order (in priority from most to least specific):
   * 1. Exact match: type + priority
   * 2. Priority-specific: ALL type + specific priority (e.g., ALL + ALTA = 24h)
   * 3. Type-specific: specific type + ALL priority (e.g., ATENDIMENTO + ALL = 72h)
   * 4. Fallback: ALL + ALL (universal rule)
   */
  async matchSLARule(
    tenantId: string,
    complaintType: ComplaintType,
    priority: Priority
  ): Promise<SLAMatchResult> {
    const settings = await this.getSLASettings(tenantId)

    this.app.log.info('[SLA Match] Starting match:', {
      tenantId,
      complaintType,
      priority,
      hasSettings: !!settings,
      rulesCount: settings?.rules?.length || 0,
    })

    if (!settings || settings.rules.length === 0) {
      this.app.log.warn('[SLA Match] No rules configured, using defaults')
      // Use default SLA if no rules configured
      return this.getDefaultSLA(complaintType, priority)
    }

    // Step 1: Try to find exact match (type + priority)
    const exactMatch = settings.rules.find(
      (rule) => rule.type === complaintType && rule.priority === priority
    )

    if (exactMatch) {
      this.app.log.info('[SLA Match] Found EXACT match:', {
        type: exactMatch.type,
        priority: exactMatch.priority,
        deadlineHours: exactMatch.deadlineHours,
      })
      return {
        deadlineHours: exactMatch.deadlineHours,
        warningHours: exactMatch.warningHours,
        matchedRule: exactMatch,
        usingDefault: false,
      }
    }

    // Step 2: Try priority-specific match (ALL type + specific priority)
    // IMPORTANT: This must come BEFORE type-specific to ensure priority takes precedence
    // Example: ATENDIMENTO + ALTA should match "ALL + ALTA" (24h) not "ATENDIMENTO + ALL" (72h)
    const priorityMatch = settings.rules.find(
      (rule) => rule.type === 'ALL' && rule.priority === priority
    )

    if (priorityMatch) {
      this.app.log.info('[SLA Match] Found PRIORITY-SPECIFIC match:', {
        type: priorityMatch.type,
        priority: priorityMatch.priority,
        deadlineHours: priorityMatch.deadlineHours,
      })
      return {
        deadlineHours: priorityMatch.deadlineHours,
        warningHours: priorityMatch.warningHours,
        matchedRule: priorityMatch,
        usingDefault: false,
      }
    }

    // Step 3: Try type-specific match (specific type + ALL priority)
    const typeMatch = settings.rules.find(
      (rule) => rule.type === complaintType && rule.priority === 'ALL'
    )

    if (typeMatch) {
      this.app.log.info('[SLA Match] Found TYPE-SPECIFIC match:', {
        type: typeMatch.type,
        priority: typeMatch.priority,
        deadlineHours: typeMatch.deadlineHours,
      })
      return {
        deadlineHours: typeMatch.deadlineHours,
        warningHours: typeMatch.warningHours,
        matchedRule: typeMatch,
        usingDefault: false,
      }
    }

    // Step 4: Try fallback (ALL + ALL)
    const allMatch = settings.rules.find((rule) => rule.type === 'ALL' && rule.priority === 'ALL')

    if (allMatch) {
      this.app.log.info('[SLA Match] Found FALLBACK match (ALL + ALL):', {
        deadlineHours: allMatch.deadlineHours,
      })
      return {
        deadlineHours: allMatch.deadlineHours,
        warningHours: allMatch.warningHours,
        matchedRule: allMatch,
        usingDefault: false,
      }
    }

    // Final fallback to default SLA
    this.app.log.warn('[SLA Match] No match found, using defaults')
    return this.getDefaultSLA(complaintType, priority)
  }

  // ================================
  // UTILITY METHODS
  // ================================

  /**
   * Get default SLA rules for initial setup
   */
  private getDefaultRules(): CreateSLARuleRequest[] {
    return [
      {
        type: 'ALL',
        priority: 'URGENTE',
        deadlineHours: 4,
        warningHours: 2,
        description: 'Casos urgentes devem ser atendidos em até 4 horas',
        order: 1,
      },
      {
        type: 'ALL',
        priority: 'ALTA',
        deadlineHours: 24,
        warningHours: 12,
        description: 'Casos de alta prioridade devem ser atendidos em até 24 horas',
        order: 2,
      },
      {
        type: 'TRATAMENTO',
        priority: 'ALL',
        deadlineHours: 48,
        warningHours: 24,
        description: 'Reclamações de tratamento devem ser atendidas em até 48 horas',
        order: 3,
      },
      {
        type: 'ATENDIMENTO',
        priority: 'ALL',
        deadlineHours: 72,
        warningHours: 48,
        description: 'Reclamações de atendimento devem ser atendidas em até 72 horas',
        order: 4,
      },
      {
        type: 'FINANCEIRO',
        priority: 'ALL',
        deadlineHours: 96,
        warningHours: 72,
        description: 'Reclamações financeiras devem ser atendidas em até 96 horas',
        order: 5,
      },
      {
        type: 'ALL',
        priority: 'ALL',
        deadlineHours: 168,
        warningHours: 120,
        description: 'Prazo padrão para todos os outros casos (7 dias)',
        order: 6,
      },
    ]
  }

  /**
   * Get default SLA for a complaint type and priority (fallback)
   * Applies same precedence logic as matchSLARule:
   * 1. Priority takes precedence over type
   * 2. Type is used if priority doesn't match
   * 3. Fallback to 168h (7 days)
   */
  private getDefaultSLA(complaintType: ComplaintType, priority: Priority): SLAMatchResult {
    // Priority-specific defaults (takes precedence)
    const priorityDefaults: Record<Priority, number> = {
      URGENTE: 4,
      ALTA: 24,
      MEDIA: 48,
      BAIXA: 96,
    }

    // Type-specific defaults
    const typeDefaults: Record<ComplaintType, number> = {
      TRATAMENTO: 48,
      ATENDIMENTO: 72,
      FINANCEIRO: 96,
      ESTRUTURA: 120,
      GERAL: 168,
    }

    // Apply precedence: priority > type > fallback
    let deadlineHours = 168 // fallback (7 days)

    if (priorityDefaults[priority]) {
      deadlineHours = priorityDefaults[priority]
      this.app.log.info('[SLA Default] Using priority-based default:', {
        priority,
        deadlineHours,
      })
    } else if (typeDefaults[complaintType]) {
      deadlineHours = typeDefaults[complaintType]
      this.app.log.info('[SLA Default] Using type-based default:', {
        complaintType,
        deadlineHours,
      })
    } else {
      this.app.log.warn('[SLA Default] No match found, using fallback:', {
        complaintType,
        priority,
        deadlineHours,
      })
    }

    return {
      deadlineHours,
      warningHours: Math.floor(deadlineHours * 0.5), // Warning at 50% of deadline
      usingDefault: true,
    }
  }

  /**
   * Validate rule type and priority
   */
  private validateRuleTypeAndPriority(type: string, priority: string): void {
    const validTypes = ['ALL', 'ATENDIMENTO', 'FINANCEIRO', 'TRATAMENTO', 'ESTRUTURA', 'GERAL']
    const validPriorities = ['ALL', 'BAIXA', 'MEDIA', 'ALTA', 'URGENTE']

    if (!validTypes.includes(type)) {
      throw this.createSLAError(SLAErrorCode.INVALID_RULE_TYPE, 'Invalid rule type', 400)
    }

    if (!validPriorities.includes(priority)) {
      throw this.createSLAError(
        SLAErrorCode.INVALID_RULE_PRIORITY,
        'Invalid rule priority',
        400
      )
    }
  }

  /**
   * Map Prisma model to data type
   */
  private mapSettingsToData(settings: any): SLASettingsData {
    return {
      id: settings.id,
      tenantId: settings.tenantId,
      escalationEnabled: settings.escalationEnabled,
      escalationHours: settings.escalationHours,
      notifyOnViolation: settings.notifyOnViolation,
      notifyBeforeViolation: settings.notifyBeforeViolation,
      warningHoursBeforeViolation: settings.warningHoursBeforeViolation,
      notificationEmails: settings.notificationEmails,
      createdAt: settings.createdAt,
      updatedAt: settings.updatedAt,
      rules: settings.rules.map((rule: any) => this.mapRuleToData(rule)),
    }
  }

  /**
   * Map Prisma rule model to data type
   */
  private mapRuleToData(rule: any): SLARuleData {
    return {
      id: rule.id,
      type: rule.type,
      priority: rule.priority,
      deadlineHours: rule.deadlineHours,
      warningHours: rule.warningHours,
      description: rule.description,
      order: rule.order,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    }
  }

  /**
   * Create SLA error
   */
  private createSLAError(code: SLAErrorCode, message: string, statusCode: number): SLAError {
    const error = new Error(message) as SLAError
    error.code = code
    error.statusCode = statusCode
    return error
  }
}
