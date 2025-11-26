import type {
  BulkLinkAction,
  BulkTemplateAction,
  CreateLinkRequest,
  CreateLinkResponse,
  CreateTemplateRequest,
  DocumentFilters,
  DocumentLink,
  DocumentLinkListResponse,
  DocumentPreview,
  DocumentStats,
  DocumentSubmission,
  DocumentSubmissionListResponse,
  DocumentTemplate,
  DocumentTemplateListResponse,
  DocumentValidationResult,
  ExportDocumentsRequest,
  SignatureRequest,
  SignatureStatusUpdate,
  SubmitDocumentRequest,
  UpdateLinkRequest,
  UpdateTemplateRequest,
} from '../types/document'
import { apiClient } from './api'

export class DocumentService {
  // ================================
  // DOCUMENT TEMPLATES
  // ================================

  /**
   * List document templates with filters and pagination
   */
  async listTemplates(
    filters: DocumentFilters = {},
    page = 1,
    limit = 20
  ): Promise<DocumentTemplateListResponse> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...Object.fromEntries(
        Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
      ),
    })

    const response = await apiClient.get<DocumentTemplateListResponse>(
      `/documents/templates?${queryParams}`
    )

    return response.data
  }

  /**
   * Get template details
   * Returns template with content, tenantIds, and tenants array
   */
  async getTemplate(templateId: string): Promise<{ template: DocumentTemplate }> {
    const response = await apiClient.get<{ template: DocumentTemplate }>(`/documents/templates/${templateId}`)
    return response.data
  }

  /**
   * Create new template
   */
  async createTemplate(data: CreateTemplateRequest): Promise<DocumentTemplate> {
    // If file is provided, use multipart/form-data
    if (data.file) {
      const formData = new FormData()

      formData.append('name', data.name)
      if (data.description) formData.append('description', data.description)
      formData.append('category', data.category)
      formData.append('file', data.file)
      if (data.content) formData.append('content', data.content)
      formData.append('fields', JSON.stringify(data.fields))
      if (data.tenantIds && data.tenantIds.length > 0) {
        formData.append('tenantIds', JSON.stringify(data.tenantIds))
      }

      const response = await apiClient.post<DocumentTemplate>('/documents/templates', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      return response.data
    }

    // If no file, send JSON (content-based template)
    const response = await apiClient.post<DocumentTemplate>('/documents/templates', {
      name: data.name,
      description: data.description,
      category: data.category,
      content: data.content,
      fields: data.fields,
      tenantIds: data.tenantIds,
    })

    return response.data
  }

  /**
   * Update template
   * Supports updating content, fields, and tenantIds
   */
  async updateTemplate(templateId: string, data: UpdateTemplateRequest): Promise<DocumentTemplate> {
    // Build request body with all supported fields
    const requestBody: UpdateTemplateRequest = {}

    if (data.name !== undefined) requestBody.name = data.name
    if (data.description !== undefined) requestBody.description = data.description
    if (data.category !== undefined) requestBody.category = data.category
    if (data.content !== undefined) requestBody.content = data.content
    if (data.fields !== undefined) requestBody.fields = data.fields
    if (data.tenantIds !== undefined) requestBody.tenantIds = data.tenantIds
    if (data.isActive !== undefined) requestBody.isActive = data.isActive
    if (data.status !== undefined) requestBody.status = data.status

    const response = await apiClient.patch<DocumentTemplate>(
      `/documents/templates/${templateId}`,
      requestBody
    )

    return response.data
  }

  /**
   * Delete template
   */
  async deleteTemplate(templateId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(
      `/documents/templates/${templateId}`
    )
    return response.data
  }

  /**
   * Download template as Word document
   */
  async downloadTemplateWord(templateId: string): Promise<Blob> {
    const response = await apiClient.get<Blob>(
      `/documents/templates/${templateId}/download/word`,
      {
        responseType: 'blob',
      }
    )
    return response.data
  }

  /**
   * Get template versions
   */
  async getTemplateVersions(templateId: string): Promise<DocumentTemplate[]> {
    const response = await apiClient.get<DocumentTemplate[]>(
      `/documents/templates/${templateId}/versions`
    )
    return response.data
  }

  /**
   * Bulk actions on templates
   */
  async bulkTemplateAction(data: BulkTemplateAction): Promise<{
    message: string
    results: Array<{ id: string; success: boolean; error?: string }>
  }> {
    const response = await apiClient.post<{
      message: string
      results: Array<{ id: string; success: boolean; error?: string }>
    }>('/documents/templates/bulk-action', data)

    return response.data
  }

  /**
   * Fill template with data and generate PDF
   * @param templateId - Template ID to fill
   * @param formData - Form data with field values
   * @returns PDF Blob for printing/viewing
   */
  async fillTemplate(templateId: string, formData: Record<string, any>): Promise<Blob> {
    const response = await apiClient.post<Blob>(
      `/documents/templates/${templateId}/fill`,
      { formData },
      {
        responseType: 'blob',
      }
    )
    return response.data
  }

  // ================================
  // DOCUMENT LINKS
  // ================================

  /**
   * List document links with filters and pagination
   */
  async listLinks(
    filters: DocumentFilters = {},
    page = 1,
    limit = 20
  ): Promise<DocumentLinkListResponse> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...Object.fromEntries(
        Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
      ),
    })

    const response = await apiClient.get<DocumentLinkListResponse>(
      `/documents/links?${queryParams}`
    )

    return response.data
  }

  /**
   * Get link details
   */
  async getLink(linkId: string): Promise<DocumentLink> {
    const response = await apiClient.get<DocumentLink>(`/documents/links/${linkId}`)
    return response.data
  }

  /**
   * Create new document link
   */
  async createLink(data: CreateLinkRequest): Promise<CreateLinkResponse> {
    const response = await apiClient.post<CreateLinkResponse>('/documents/links', data)
    return response.data
  }

  /**
   * Update document link
   */
  async updateLink(linkId: string, data: UpdateLinkRequest): Promise<DocumentLink> {
    const response = await apiClient.patch<DocumentLink>(`/documents/links/${linkId}`, data)

    return response.data
  }

  /**
   * Delete document link
   */
  async deleteLink(linkId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/documents/links/${linkId}`)
    return response.data
  }

  /**
   * Generate QR code for link
   */
  async generateQRCode(linkId: string): Promise<{ qrCodeUrl: string }> {
    const response = await apiClient.post<{ qrCodeUrl: string }>(
      `/documents/links/${linkId}/qr-code`
    )
    return response.data
  }

  /**
   * Bulk actions on links
   */
  async bulkLinkAction(data: BulkLinkAction): Promise<{
    message: string
    results: Record<string, unknown>[]
  }> {
    const response = await apiClient.post<{
      message: string
      results: Record<string, unknown>[]
    }>('/documents/links/bulk-action', data)

    return response.data
  }

  // ================================
  // PUBLIC API (no auth required)
  // ================================

  /**
   * Get public document form by token
   */
  async getPublicForm(token: string): Promise<{
    link: Pick<DocumentLink, 'id' | 'name' | 'description' | 'status' | 'expiresAt' | 'settings' | 'requiresSignature'>
    template: Pick<DocumentTemplate, 'id' | 'name' | 'fields'>
    qrCode?: string
  }> {
    const response = await apiClient.get<{
      link: Pick<DocumentLink, 'id' | 'name' | 'description' | 'status' | 'expiresAt' | 'settings' | 'requiresSignature'>
      template: Pick<DocumentTemplate, 'id' | 'name' | 'fields'>
      qrCode?: string
    }>(`/public/documents/fill/${token}`)

    return response.data
  }

  /**
   * Submit public document form
   */
  async submitPublicForm(
    token: string,
    data: SubmitDocumentRequest
  ): Promise<{
    submissionId: string
    message: string
    documentUrl?: string
  }> {
    const response = await apiClient.post<{
      submissionId: string
      message: string
      documentUrl?: string
    }>(`/public/documents/fill/${token}`, data)

    return response.data
  }

  /**
   * Validate form data
   */
  async validateForm(
    token: string,
    formData: Record<string, unknown>
  ): Promise<DocumentValidationResult> {
    const response = await apiClient.post<DocumentValidationResult>(
      `/public/documents/validate/${token}`,
      { formData }
    )

    return response.data
  }

  /**
   * Preview document with form data
   */
  async previewDocument(
    token: string,
    formData: Record<string, unknown>
  ): Promise<DocumentPreview> {
    const response = await apiClient.post<DocumentPreview>(`/public/documents/preview/${token}`, {
      formData,
    })

    return response.data
  }

  // ================================
  // DOCUMENT SUBMISSIONS
  // ================================

  /**
   * List document submissions with filters and pagination
   */
  async listSubmissions(
    filters: DocumentFilters = {},
    page = 1,
    limit = 20
  ): Promise<DocumentSubmissionListResponse> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...Object.fromEntries(
        Object.entries(filters).filter(([_, value]) => value !== undefined && value !== '')
      ),
    })

    const response = await apiClient.get<DocumentSubmissionListResponse>(
      `/documents/submissions?${queryParams}`
    )

    return response.data
  }

  /**
   * Get submission details
   */
  async getSubmission(submissionId: string): Promise<DocumentSubmission> {
    const response = await apiClient.get<DocumentSubmission>(
      `/documents/submissions/${submissionId}`
    )
    return response.data
  }

  /**
   * Update submission status
   */
  async updateSubmission(
    submissionId: string,
    data: { status?: string; notes?: string }
  ): Promise<DocumentSubmission> {
    const response = await apiClient.patch<DocumentSubmission>(
      `/documents/submissions/${submissionId}`,
      data
    )

    return response.data
  }

  /**
   * Download generated document
   */
  async downloadDocument(submissionId: string): Promise<{
    downloadUrl: string
    fileName: string
  }> {
    const response = await apiClient.get<{
      downloadUrl: string
      fileName: string
    }>(`/documents/submissions/${submissionId}/download`)

    return response.data
  }

  // ================================
  // DIGITAL SIGNATURES
  // ================================

  /**
   * Send signature request
   */
  async sendSignatureRequest(data: SignatureRequest): Promise<{
    message: string
    signatureUrl: string
  }> {
    const response = await apiClient.post<{
      message: string
      signatureUrl: string
    }>('/documents/signatures/request', data)

    return response.data
  }

  /**
   * Get signature status
   */
  async getSignatureStatus(submissionId: string): Promise<{
    submissionId: string
    signatories: Array<{
      id: string
      name: string
      email: string
      status: string
      signedAt?: string
    }>
  }> {
    const response = await apiClient.get<{
      submissionId: string
      signatories: Array<{
        id: string
        name: string
        email: string
        status: string
        signedAt?: string
      }>
    }>(`/documents/signatures/status/${submissionId}`)

    return response.data
  }

  /**
   * Update signature status (webhook endpoint)
   */
  async updateSignatureStatus(data: SignatureStatusUpdate): Promise<{
    message: string
  }> {
    const response = await apiClient.post<{
      message: string
    }>('/documents/signatures/update', data)

    return response.data
  }

  // ================================
  // STATISTICS AND REPORTS
  // ================================

  /**
   * Get document statistics
   */
  async getDocumentStats(): Promise<DocumentStats> {
    const response = await apiClient.get<DocumentStats>('/documents/stats')
    return response.data
  }

  /**
   * Export documents data
   */
  async exportDocuments(data: ExportDocumentsRequest): Promise<{
    downloadUrl: string
    message: string
  }> {
    const response = await apiClient.post<{
      downloadUrl: string
      message: string
    }>('/documents/export', data)

    return response.data
  }

  // ================================
  // DOCUMENT REMINDERS
  // ================================

  /**
   * Update reminder configuration for a document link
   */
  async updateReminderConfiguration(
    linkId: string,
    reminderDays: number[]
  ): Promise<{
    success: boolean
    message: string
    reminderDays: number[]
  }> {
    const response = await apiClient.patch<{
      success: boolean
      message: string
      reminderDays: number[]
    }>(`/documents/links/${linkId}/reminders`, { reminderDays })

    return response.data
  }

  /**
   * Send manual reminder for a document link
   */
  async sendDocumentReminder(linkId: string): Promise<{
    success: boolean
    message: string
    remindersSent: number
  }> {
    const response = await apiClient.post<{
      success: boolean
      message: string
      remindersSent: number
    }>(`/documents/links/${linkId}/reminders/send`)

    return response.data
  }

  /**
   * Get uncompleted document links with reminder status
   */
  async getUncompletedLinks(page = 1, limit = 20): Promise<{
    links: Array<DocumentLink & {
      daysSinceCreated: number
      isExpired: boolean
      urgencyLevel: 'baixa' | 'média' | 'alta' | 'urgente'
    }>
    total: number
    page: number
    limit: number
    totalPages: number
  }> {
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    })

    const response = await apiClient.get<{
      links: Array<DocumentLink & {
        daysSinceCreated: number
        isExpired: boolean
        urgencyLevel: 'baixa' | 'média' | 'alta' | 'urgente'
      }>
      total: number
      page: number
      limit: number
      totalPages: number
    }>(`/documents/links/uncompleted?${queryParams}`)

    return response.data
  }

  // ================================
  // CATEGORIES
  // ================================

  /**
   * Get available categories
   */
  async getCategories(): Promise<string[]> {
    const response = await apiClient.get<string[]>('/documents/categories')
    return response.data
  }

  /**
   * Create new category
   */
  async createCategory(name: string): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/documents/categories', { name })
    return response.data
  }
}

export const documentService = new DocumentService()
