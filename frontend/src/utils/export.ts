import * as XLSX from 'xlsx'

/**
 * Export data to CSV format
 */
export const exportToCSV = (data: Record<string, unknown>[], filename: string) => {
  if (!data || data.length === 0) {
    console.warn('No data to export')
    return
  }

  // Convert array of objects to CSV string
  const headers = Object.keys(data[0])
  const csvContent = [
    headers.join(','),
    ...data.map((row) =>
      headers
        .map((header) => {
          const value = row[header]
          // Handle values with commas or quotes
          if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
            return `"${value.replace(/"/g, '""')}"`
          }
          return value
        })
        .join(',')
    ),
  ].join('\n')

  // Create blob and download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)

  link.setAttribute('href', url)
  link.setAttribute('download', `${filename}.csv`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Export data to Excel format
 */
export const exportToExcel = (data: Record<string, unknown>[], filename: string, sheetName = 'Sheet1') => {
  if (!data || data.length === 0) {
    console.warn('No data to export')
    return
  }

  // Create worksheet from data
  const worksheet = XLSX.utils.json_to_sheet(data)

  // Auto-size columns
  const maxWidth = 50
  const colWidths: { wch: number }[] = []
  const headers = Object.keys(data[0])

  headers.forEach((header, index) => {
    let maxLength = header.length

    data.forEach((row) => {
      const value = String(row[header] || '')
      if (value.length > maxLength) {
        maxLength = value.length
      }
    })

    colWidths[index] = { wch: Math.min(maxLength + 2, maxWidth) }
  })

  worksheet['!cols'] = colWidths

  // Create workbook and add worksheet
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)

  // Generate Excel file and download
  XLSX.writeFile(workbook, `${filename}.xlsx`)
}

/**
 * Format date for export
 */
export const formatDateForExport = (date: string | Date): string => {
  if (!date) return ''
  const d = new Date(date)
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Prepare document submissions data for export
 */
export const prepareSubmissionsForExport = (submissions: any[]) => {
  return submissions.map((submission) => ({
    'ID': submission.id,
    'Template': submission.link?.template?.name || 'N/A',
    'Nome do Paciente': submission.submitterName || 'N/A',
    'Email': submission.submitterEmail || 'N/A',
    'Telefone': submission.submitterPhone || 'N/A',
    'Status': getStatusLabel(submission.status),
    'Data de Submissão': formatDateForExport(submission.submittedAt),
    'Data de Conclusão': submission.completedAt ? formatDateForExport(submission.completedAt) : 'N/A',
    'IP Address': submission.ipAddress || 'N/A',
  }))
}

/**
 * Prepare document links data for export
 */
export const prepareLinksForExport = (links: any[]) => {
  return links.map((link) => ({
    'ID': link.id,
    'Nome': link.name,
    'Template': link.template?.name || 'N/A',
    'Status': getLinkStatusLabel(link.status),
    'Submissões Atuais': link.currentSubmissions,
    'Submissões Máximas': link.maxSubmissions || 'Ilimitado',
    'Requer Assinatura': link.requiresSignature ? 'Sim' : 'Não',
    'Data de Criação': formatDateForExport(link.createdAt),
    'Data de Expiração': link.expiresAt ? formatDateForExport(link.expiresAt) : 'Sem expiração',
    'URL Público': link.publicUrl,
  }))
}

/**
 * Prepare document templates data for export
 */
export const prepareTemplatesForExport = (templates: any[]) => {
  return templates.map((template) => ({
    'ID': template.id,
    'Nome': template.name,
    'Categoria': template.category,
    'Status': getTemplateStatusLabel(template.status),
    'Versão': template.version,
    'Número de Campos': template.fields?.length || 0,
    'Tamanho do Arquivo': formatFileSize(template.fileSize),
    'Criado Por': template.createdBy,
    'Data de Criação': formatDateForExport(template.createdAt),
    'Última Atualização': formatDateForExport(template.updatedAt),
  }))
}

/**
 * Helper functions for status labels
 */
const getStatusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    PENDING: 'Pendente',
    SUBMITTED: 'Enviado',
    SIGNED: 'Assinado',
    COMPLETED: 'Concluído',
    CANCELLED: 'Cancelado',
  }
  return labels[status] || status
}

const getLinkStatusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    ACTIVE: 'Ativo',
    EXPIRED: 'Expirado',
    COMPLETED: 'Concluído',
    CANCELLED: 'Cancelado',
  }
  return labels[status] || status
}

const getTemplateStatusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    ACTIVE: 'Ativo',
    INACTIVE: 'Inativo',
    DRAFT: 'Rascunho',
  }
  return labels[status] || status
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
}
