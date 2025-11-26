import type {
  AuthenticatedComplaintResponse,
  BulkActionRequest,
  Complaint,
  ComplaintActionRequest,
  ComplaintFilters,
  ComplaintListResponse,
  ComplaintStats,
  CreateComplaintRequest,
  ExportRequest,
  PublicComplaintDetails,
  PublicComplaintResponse,
  UpdateComplaintRequest,
} from '../types/complaint'
import { apiClient } from './api'

export class ComplaintService {
  private readonly apiPrefix = '/complaints'

  // ================================
  // PUBLIC API (no auth required)
  // ================================

  /**
   * Create a new complaint through public portal
   */
  async createPublicComplaint(
    data: CreateComplaintRequest,
    tenantId: string
  ): Promise<PublicComplaintResponse> {
    const formData = new FormData()

    // Add text fields
    formData.append('patientName', data.patientName)
    if (data.patientEmail) formData.append('patientEmail', data.patientEmail)
    if (data.patientPhone) formData.append('patientPhone', data.patientPhone)
    if (data.type) formData.append('type', data.type)
    if (data.priority) formData.append('priority', data.priority)
    if (data.title) formData.append('title', data.title)
    formData.append('description', data.description)
    formData.append('captchaToken', data.captchaToken)

    // Add file attachments
    if (data.attachments) {
      data.attachments.forEach((file, _index) => {
        formData.append(`attachments`, file)
      })
    }

    const response = await apiClient.post<PublicComplaintResponse>('/public/complaints', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        'x-tenant-id': tenantId,
      },
    })

    return response.data
  }

  /**
   * Get complaint details by protocol (public tracking)
   */
  async getPublicComplaint(protocol: string): Promise<PublicComplaintDetails> {
    const response = await apiClient.get<PublicComplaintDetails>(`/public/complaints/${protocol}`)

    return response.data
  }

  // ================================
  // AUTHENTICATED API
  // ================================

  /**
   * List complaints with filters and pagination
   */
  async listComplaints(
    filters: ComplaintFilters = {},
    page = 1,
    limit = 20
  ): Promise<ComplaintListResponse> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...Object.fromEntries(
        Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
      ),
    })

    const response = await apiClient.get<ComplaintListResponse>(`${this.apiPrefix}?${queryParams}`)

    return response.data
  }

  /**
   * Get complaint details
   */
  async getComplaint(complaintId: string): Promise<Complaint> {
    const response = await apiClient.get<{ complaint: Complaint; actions: any[] }>(
      `${this.apiPrefix}/${complaintId}`
    )
    return response.data.complaint
  }

  /**
   * Update complaint
   */
  async updateComplaint(complaintId: string, data: UpdateComplaintRequest): Promise<Complaint> {
    const response = await apiClient.patch<Complaint>(`${this.apiPrefix}/${complaintId}`, data)

    return response.data
  }

  /**
   * Add action to complaint (comment, status change, etc.)
   */
  async addComplaintAction(
    complaintId: string,
    action: ComplaintActionRequest
  ): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>(
      `${this.apiPrefix}/${complaintId}/actions`,
      action
    )

    return response.data
  }

  /**
   * Get complaint timeline
   */
  async getComplaintTimeline(complaintId: string): Promise<{
    complaintId: string
    timeline: Record<string, unknown>[]
  }> {
    const response = await apiClient.get<{
      complaintId: string
      timeline: Record<string, unknown>[]
    }>(`${this.apiPrefix}/${complaintId}/timeline`)

    return response.data
  }

  /**
   * Bulk actions on multiple complaints
   */
  async bulkAction(data: BulkActionRequest): Promise<{
    message: string
    results: Record<string, unknown>[]
  }> {
    const response = await apiClient.post<{
      message: string
      results: Record<string, unknown>[]
    }>(`${this.apiPrefix}/bulk-action`, data)

    return response.data
  }

  /**
   * Export complaint dossier as PDF
   */
  async exportComplaintDossier(complaintId: string): Promise<{
    downloadUrl: string
    hash: string
    message: string
  }> {
    const response = await apiClient.post<{
      downloadUrl: string
      hash: string
      message: string
    }>(`${this.apiPrefix}/${complaintId}/export`)

    return response.data
  }

  /**
   * Export complaints data
   */
  async exportComplaintsData(data: ExportRequest): Promise<{
    downloadUrl: string
    message: string
  }> {
    const response = await apiClient.post<{
      downloadUrl: string
      message: string
    }>(`${this.apiPrefix}/export`, data)

    return response.data
  }

  /**
   * Get complaint statistics
   */
  async getComplaintStats(): Promise<ComplaintStats> {
    const response = await apiClient.get<ComplaintStats>(`${this.apiPrefix}/stats`)
    return response.data
  }

  // ================================
  // PATIENT PORTAL API
  // ================================

  /**
   * List my complaints (for logged-in patients)
   */
  async listMyComplaints(
    page = 1,
    limit = 20,
    status?: string
  ): Promise<{
    complaints: Complaint[]
    pagination: {
      page: number
      limit: number
      total: number
      totalPages: number
    }
  }> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    })

    if (status) {
      queryParams.append('status', status)
    }

    const response = await apiClient.get<{
      complaints: Complaint[]
      pagination: {
        page: number
        limit: number
        total: number
        totalPages: number
      }
    }>(`/my/complaints?${queryParams}`)

    return response.data
  }

  /**
   * Get my complaint details (for logged-in patients)
   */
  async getMyComplaint(complaintId: string): Promise<{ complaint: Complaint }> {
    const response = await apiClient.get<{ complaint: Complaint }>(
      `/my/complaints/${complaintId}`
    )
    return response.data
  }

  /**
   * Create complaint for authenticated patient
   */
  async createMyComplaint(data: {
    title?: string
    description: string
    type?: string
    contactPhone?: string
  }): Promise<AuthenticatedComplaintResponse> {
    const response = await apiClient.post<AuthenticatedComplaintResponse>('/my/complaints', data)
    return response.data
  }
}

export const complaintService = new ComplaintService()
