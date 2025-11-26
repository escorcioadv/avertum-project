// Types for SLA module

import type { ComplaintType, Priority } from '@/generated/prisma'

export interface SLARuleData {
  id: string
  type: string // 'ALL' or ComplaintType
  priority: string // 'ALL' or Priority
  deadlineHours: number
  warningHours: number | null
  description: string | null
  order: number
  createdAt: Date
  updatedAt: Date
}

export interface SLASettingsData {
  id: string
  tenantId: string
  escalationEnabled: boolean
  escalationHours: number | null
  notifyOnViolation: boolean
  notifyBeforeViolation: boolean
  warningHoursBeforeViolation: number | null
  notificationEmails: string[]
  rules: SLARuleData[]
  createdAt: Date
  updatedAt: Date
}

export interface CreateSLASettingsRequest {
  tenantId: string
  escalationEnabled?: boolean
  escalationHours?: number
  notifyOnViolation?: boolean
  notifyBeforeViolation?: boolean
  warningHoursBeforeViolation?: number
  notificationEmails?: string[]
}

export interface UpdateSLASettingsRequest {
  escalationEnabled?: boolean
  escalationHours?: number
  notifyOnViolation?: boolean
  notifyBeforeViolation?: boolean
  warningHoursBeforeViolation?: number
  notificationEmails?: string[]
}

export interface CreateSLARuleRequest {
  type: string // 'ALL' or ComplaintType value
  priority: string // 'ALL' or Priority value
  deadlineHours: number
  warningHours?: number
  description?: string
  order?: number
}

export interface UpdateSLARuleRequest {
  type?: string
  priority?: string
  deadlineHours?: number
  warningHours?: number
  description?: string
  order?: number
}

export interface SLAMatchResult {
  deadlineHours: number
  warningHours: number | null
  matchedRule?: SLARuleData
  usingDefault: boolean
}

export enum SLAErrorCode {
  SETTINGS_NOT_FOUND = 'SETTINGS_NOT_FOUND',
  RULE_NOT_FOUND = 'RULE_NOT_FOUND',
  INVALID_RULE_TYPE = 'INVALID_RULE_TYPE',
  INVALID_RULE_PRIORITY = 'INVALID_RULE_PRIORITY',
  CREATE_FAILED = 'CREATE_FAILED',
  UPDATE_FAILED = 'UPDATE_FAILED',
  DELETE_FAILED = 'DELETE_FAILED',
}

export interface SLAError extends Error {
  code: SLAErrorCode
  statusCode: number
}
