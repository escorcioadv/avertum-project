import type {
  NPSCreateRequest,
  NPSExportOptions,
  NPSFilters,
  NPSResponse,
  NPSResponseSubmit,
  NPSStats,
  NPSSurvey,
  NPSUpdateRequest,
} from '../types'
import { apiClient } from './api'

// Helper function to map backend survey to frontend format
// biome-ignore lint/suspicious/noExplicitAny: Backend types may vary
const mapBackendSurvey = (backendSurvey: any): NPSSurvey => ({
  id: backendSurvey.id,
  title: backendSurvey.name || 'Pesquisa NPS',
  description: backendSurvey.description,
  isActive: backendSurvey.isActive,
  expiresAt: backendSurvey.expiresAt ? new Date(backendSurvey.expiresAt) : undefined,
  createdAt: new Date(backendSurvey.createdAt),
  updatedAt: new Date(backendSurvey.updatedAt),
  tenantId: backendSurvey.tenantId,
  token: backendSurvey.linkToken || '',
  isPublic: backendSurvey.isActive || false,
  questions: backendSurvey.customQuestions || [],
  totalResponses: backendSurvey._count?.responses || 0,
  averageScore: backendSurvey.averageScore || 0,
  promoters: backendSurvey.distribution?.promoters || 0,
  neutrals: backendSurvey.distribution?.neutrals || 0,
  detractors: backendSurvey.distribution?.detractors || 0,
  npsScore: backendSurvey.npsScore || 0,
})

// Helper function to map backend response to frontend format
// biome-ignore lint/suspicious/noExplicitAny: Backend types may vary
const mapBackendResponse = (backendResponse: any): NPSResponse => ({
  id: backendResponse.id,
  surveyId: backendResponse.surveyId,
  score: backendResponse.score,
  comment: backendResponse.comment,
  respondentEmail: backendResponse.patientEmail,
  respondentName: backendResponse.patientName,
  ipAddress: backendResponse.ipAddress,
  userAgent: backendResponse.userAgent,
  createdAt: new Date(backendResponse.createdAt),
  source: backendResponse.survey?.channel || 'direct',
  referrer: backendResponse.referrer,
})

export const npsService = {
  // Survey Management
  async getSurveys(): Promise<NPSSurvey[]> {
    const response = await apiClient.get<{
      surveys: any[]
      total: number
      page: number
      totalPages: number
    }>('/nps/surveys')
    return response.data.surveys.map(mapBackendSurvey)
  },

  async getSurvey(id: string): Promise<NPSSurvey> {
    const response = await apiClient.get<any>(`/nps/surveys/${id}`)
    return mapBackendSurvey(response.data)
  },

  async createSurvey(data: NPSCreateRequest): Promise<NPSSurvey> {
    const response = await apiClient.post<any>('/nps/surveys', {
      name: data.title,
      description: data.description,
      expiresAt: data.expiresAt,
      isActive: data.isPublic ?? true,
      customQuestions: data.questions,
    })
    return mapBackendSurvey(response.data)
  },

  async updateSurvey(id: string, data: NPSUpdateRequest): Promise<NPSSurvey> {
    const response = await apiClient.patch<any>(`/nps/surveys/${id}`, {
      ...(data.title && { name: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.isPublic !== undefined && { isActive: data.isPublic }),
      ...(data.expiresAt && { expiresAt: data.expiresAt }),
      ...(data.channel && { channel: data.channel }),
      ...(data.questions !== undefined && { customQuestions: data.questions }),
    })
    return mapBackendSurvey(response.data)
  },

  async deleteSurvey(id: string): Promise<void> {
    await apiClient.delete(`/nps/surveys/${id}`)
  },

  async deleteAllSurveys(): Promise<{ success: boolean; message: string; deletedCount: number }> {
    const response = await apiClient.delete<{ success: boolean; message: string; deletedCount: number }>('/nps/surveys')
    return response.data
  },

  async activateSurvey(id: string): Promise<NPSSurvey> {
    const response = await apiClient.patch<any>(`/nps/surveys/${id}/activate`)
    return mapBackendSurvey(response.data)
  },

  async deactivateSurvey(id: string): Promise<NPSSurvey> {
    const response = await apiClient.patch<any>(`/nps/surveys/${id}/deactivate`)
    return mapBackendSurvey(response.data)
  },

  // Public Survey Access (no auth required)
  async getPublicSurvey(token: string): Promise<NPSSurvey> {
    const response = await apiClient.get<any>(`/public/nps/${token}`)
    return mapBackendSurvey(response.data)
  },

  async submitPublicResponse(token: string, data: NPSResponseSubmit): Promise<void> {
    await apiClient.post(`/public/nps/${token}`, data)
  },

  // Response Management
  async getResponses(surveyId: string, filters?: NPSFilters): Promise<NPSResponse[]> {
    const params = new URLSearchParams()

    // If surveyId is 'all', don't add it to params, otherwise add it
    if (surveyId !== 'all') {
      params.append('surveyId', surveyId)
    }

    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (value instanceof Date) {
            params.append(key, value.toISOString())
          } else {
            params.append(key, String(value))
          }
        }
      })
    }

    const url = `/nps/responses${params.toString() ? `?${params.toString()}` : ''}`
    // biome-ignore lint/suspicious/noExplicitAny: Backend response type may vary
    const response = await apiClient.get<{
      responses: any[]
      pagination: {
        page: number
        limit: number
        total: number
        totalPages: number
      }
    }>(url)
    return response.data.responses.map(mapBackendResponse)
  },

  async getResponse(id: string): Promise<NPSResponse> {
    const response = await apiClient.get<NPSResponse>(`/nps/responses/${id}`)
    return response.data
  },

  async deleteResponse(id: string): Promise<void> {
    await apiClient.delete(`/nps/responses/${id}`)
  },

  // Analytics & Statistics
  async getStats(surveyId?: string, dateFrom?: Date, dateTo?: Date): Promise<NPSStats> {
    const params = new URLSearchParams()
    if (surveyId) params.append('surveyId', surveyId)
    if (dateFrom) params.append('dateFrom', dateFrom.toISOString())
    if (dateTo) params.append('dateTo', dateTo.toISOString())

    const url = `/nps/stats${params.toString() ? `?${params.toString()}` : ''}`
    const response = await apiClient.get<{
      totalSurveys: number
      totalResponses: number
      overallNPS: number
      promoters: number
      neutrals: number
      detractors: number
      averageScore: number
      responsesByChannel: Record<string, number>
      monthlyTrend: { month: string; score: number; responses: number }[]
    }>(url)

    // Map backend response to frontend format
    return {
      totalResponses: response.data.totalResponses,
      averageScore: response.data.averageScore,
      promoters: response.data.promoters,
      neutrals: response.data.neutrals,
      detractors: response.data.detractors,
      npsScore: response.data.overallNPS,
      monthlyData: response.data.monthlyTrend.map((item) => ({
        month: item.month,
        totalResponses: item.responses,
        averageScore: 0, // Not provided by backend
        npsScore: item.score,
        promoters: 0,
        neutrals: 0,
        detractors: 0,
      })),
      dailyData: [], // Not provided by backend
    }
  },

  async getDashboardData(): Promise<{
    overview: NPSStats
    recentResponses: NPSResponse[]
    activeSurveys: NPSSurvey[]
  }> {
    const response = await apiClient.get('/nps/dashboard')
    return response.data as { overview: NPSStats; recentResponses: NPSResponse[]; activeSurveys: NPSSurvey[] }
  },

  // Export functionality
  async exportResponses(surveyId: string, options: NPSExportOptions): Promise<Blob> {
    const response = await apiClient.post(`/nps/surveys/${surveyId}/export`, options, {
      responseType: 'blob',
      headers: {
        Accept: 'application/octet-stream',
      },
    })
    return response.data as Blob
  },

  async exportAllResponses(options: NPSExportOptions): Promise<Blob> {
    const response = await apiClient.post('/nps/export', options, {
      responseType: 'blob',
      headers: {
        Accept: 'application/octet-stream',
      },
    })
    return response.data as Blob
  },

  // Survey Link Management
  async generateSurveyLink(id: string): Promise<{ url: string; qrCode: string }> {
    const response = await apiClient.post(`/nps/surveys/${id}/generate-link`)
    return response.data as { url: string; qrCode: string }
  },

  async getSurveyLink(id: string): Promise<{ url: string; qrCode: string }> {
    const response = await apiClient.get(`/nps/surveys/${id}/link`)
    return response.data as { url: string; qrCode: string }
  },

  // Notification & Reminder Management
  async scheduleReminder(
    surveyId: string,
    data: {
      recipientEmails: string[]
      scheduledAt: Date
      message?: string
    }
  ): Promise<void> {
    await apiClient.post(`/nps/surveys/${surveyId}/reminders`, data)
  },

  async getScheduledReminders(surveyId: string): Promise<
    Array<{
      id: string
      scheduledAt: Date
      status: 'pending' | 'sent' | 'failed'
      recipientCount: number
      message?: string
    }>
  > {
    const response = await apiClient.get(`/nps/surveys/${surveyId}/reminders`)
    return response.data as Array<{ id: string; scheduledAt: Date; status: 'pending' | 'sent' | 'failed'; recipientCount: number; message?: string }>
  },

  async cancelReminder(reminderId: string): Promise<void> {
    await apiClient.delete(`/nps/reminders/${reminderId}`)
  },

  // NPS to Complaint Conversion
  async convertToComplaint(responseId: string): Promise<{
    complaintId: string
    message: string
    redirectUrl: string
  }> {
    const response = await apiClient.post(`/nps/responses/${responseId}/convert-to-complaint`)
    return response.data as { complaintId: string; message: string; redirectUrl: string }
  },

  // Submit feedback from patient portal
  async submitMyFeedback(data: {
    rating: number // 1-5 stars
    category: string
    subject: string
    message: string
    anonymous: boolean
  }): Promise<{
    success: boolean
    feedbackId: string
    message: string
    npsCategory: string
  }> {
    const response = await apiClient.post<{
      success: boolean
      feedbackId: string
      message: string
      npsCategory: string
    }>('/my/feedback', data)
    return response.data
  },

  // Patient Feedback Portal
  async getMyFeedback(page = 1, limit = 20): Promise<{
    feedback: Array<{
      id: string
      rating: number
      category: string
      subject: string
      message: string
      anonymous: boolean
      patientName: string | null
      createdAt: string
    }>
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }> {
    const response = await apiClient.get<{
      feedback: Array<{
        id: string
        rating: number
        category: string
        subject: string
        message: string
        anonymous: boolean
        patientName: string | null
        createdAt: string
      }>
      pagination: {
        page: number
        limit: number
        total: number
        totalPages: number
      }
    }>(`/my/feedback?page=${page}&limit=${limit}`)

    // Backend now returns properly parsed data, just pass it through
    return response.data
  },
}
