// Types para Módulo NPS - Net Promoter Score

import type { NPSCategory, NPSResponse, NPSSurvey } from '@/generated/prisma'

// ================================
// REQUEST TYPES
// ================================

export interface CreateNPSSurveyRequest {
  name?: string
  channel?: string
  expiresAt?: Date
}

export interface NPSResponseRequest {
  patientName?: string
  patientEmail?: string
  score: number
  comment?: string
}

export interface AuthenticatedFeedbackRequest {
  rating: number // 1-5 stars
  category: string
  subject: string
  message: string
  anonymous: boolean
}

export interface NPSFilters {
  dateFrom?: string
  dateTo?: string
  category?: NPSCategory
  channel?: string
  surveyId?: string
  scoreMin?: number
  scoreMax?: number
  hasComment?: boolean
}

export interface NPSExportRequest {
  format: 'csv' | 'xlsx'
  filters?: NPSFilters
  includeComments?: boolean
}

// ================================
// RESPONSE TYPES
// ================================

export interface NPSSurveyResponse extends NPSSurvey {
  _count: {
    responses: number
  }
  npsScore?: number
  distribution?: {
    promoters: number
    neutrals: number
    detractors: number
  }
}

export interface NPSResponseWithSurvey extends NPSResponse {
  survey: NPSSurvey
}

export interface NPSResultsResponse {
  surveys: NPSSurveyResponse[]
  overallNPS: number
  totalResponses: number
  distribution: {
    promoters: number
    neutrals: number
    detractors: number
  }
  monthlyTrend: {
    month: string
    npsScore: number
    responses: number
  }[]
  detractorAlerts: NPSResponse[]
}

export interface NPSStatsResponse {
  totalSurveys: number
  totalResponses: number
  overallNPS: number
  promoters: number
  neutrals: number
  detractors: number
  averageScore: number
  responsesByChannel: Record<string, number>
  monthlyTrend: {
    month: string
    score: number
    responses: number
  }[]
}

// ================================
// SERVICE TYPES
// ================================

export interface CreateNPSSurveyData {
  tenantId: string
  name?: string
  channel?: string
  expiresAt?: Date
}

export interface CreateNPSResponseData {
  tenantId: string
  surveyId: string
  patientName?: string
  patientEmail?: string
  score: number
  comment?: string
}

// ================================
// UTILITY TYPES
// ================================

export type NPSScoreCategory = 'PROMOTOR' | 'NEUTRO' | 'DETRATOR'

export interface NPSCalculation {
  totalResponses: number
  promoters: number
  neutrals: number
  detractors: number
  npsScore: number
  averageScore: number
}

export interface DetractorAlert {
  responseId: string
  patientName?: string
  patientEmail?: string
  score: number
  comment?: string
  surveyId: string
  createdAt: Date
}

// ================================
// CONSTANTS
// ================================

export const NPS_SCORE_THRESHOLDS = {
  PROMOTOR_MIN: 9,
  NEUTRO_MIN: 7,
  DETRATOR_MAX: 6,
} as const

export const NPS_CHANNELS = ['email', 'whatsapp', 'sms', 'website', 'manual'] as const

export const NPS_EXPORT_FORMATS = ['csv', 'xlsx'] as const
