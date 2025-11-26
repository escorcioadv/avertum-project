export interface NPSSurvey {
  id: string
  title: string
  description?: string
  isActive: boolean
  expiresAt?: Date
  createdAt: Date
  updatedAt: Date
  tenantId: string

  // Survey link details
  token: string
  isPublic: boolean

  // Custom questions
  questions?: NPSQuestion[]

  // Response statistics
  totalResponses: number
  averageScore: number
  promoters: number
  neutrals: number
  detractors: number
  npsScore: number
}

export interface NPSResponse {
  id: string
  surveyId: string
  score: number // 0-10
  comment?: string
  respondentEmail?: string
  respondentName?: string
  ipAddress?: string
  userAgent?: string
  createdAt: Date

  // Response source tracking
  source: 'direct' | 'email' | 'whatsapp' | 'qr_code'
  referrer?: string
}

export interface NPSStats {
  totalResponses: number
  averageScore: number
  promoters: number // score 9-10
  neutrals: number // score 7-8
  detractors: number // score 0-6
  npsScore: number // (promoters - detractors) / total * 100

  // Time-based data for charts
  monthlyData: NPSMonthlyData[]
  dailyData: NPSDailyData[]
}

export interface NPSMonthlyData {
  month: string // YYYY-MM format
  totalResponses: number
  averageScore: number
  npsScore: number
  promoters: number
  neutrals: number
  detractors: number
}

export interface NPSDailyData {
  date: string // YYYY-MM-DD format
  totalResponses: number
  averageScore: number
  npsScore: number
}

export enum NPSQuestionType {
  SCALE = 'SCALE', // 0-10 (NPS padrão)
  TEXT = 'TEXT', // Resposta aberta
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE', // Múltipla escolha
  YES_NO = 'YES_NO', // Sim/Não
}

export interface NPSQuestion {
  id?: string
  type: NPSQuestionType
  question: string
  isRequired: boolean
  order: number
  options?: string[] // Para MULTIPLE_CHOICE
}

export interface NPSCreateRequest {
  title: string
  description?: string
  expiresAt?: Date
  isPublic: boolean
  questions?: NPSQuestion[] // Perguntas customizadas (opcional)
}

export interface NPSUpdateRequest {
  title?: string
  description?: string
  isActive?: boolean
  isPublic?: boolean
  expiresAt?: Date
  channel?: 'email' | 'whatsapp' | 'sms' | 'website' | 'manual'
  questions?: NPSQuestion[]
}

export interface NPSResponseSubmit {
  score: number
  comment?: string
  respondentEmail?: string
  respondentName?: string
}

export interface NPSFilters {
  dateFrom?: Date
  dateTo?: Date
  scoreMin?: number
  scoreMax?: number
  source?: 'direct' | 'email' | 'whatsapp' | 'qr_code'
  hasComment?: boolean
}

export interface NPSExportOptions {
  format: 'csv' | 'xlsx' | 'pdf'
  includeComments: boolean
  dateRange?: {
    from: Date
    to: Date
  }
  filters?: NPSFilters
}

// NPS Categories based on score
export type NPSCategory = 'detractor' | 'neutral' | 'promoter'

export const getNPSCategory = (score: number): NPSCategory => {
  if (score >= 9) return 'promoter'
  if (score >= 7) return 'neutral'
  return 'detractor'
}

export const NPS_CATEGORY_CONFIG = {
  detractor: {
    label: 'Detratores',
    color: '#ef4444',
    bgColor: '#fef2f2',
    range: '0-6',
  },
  neutral: {
    label: 'Neutros',
    color: '#f59e0b',
    bgColor: '#fffbeb',
    range: '7-8',
  },
  promoter: {
    label: 'Promotores',
    color: '#10b981',
    bgColor: '#f0fdf4',
    range: '9-10',
  },
}
