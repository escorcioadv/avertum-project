import {
  CheckIcon,
  ClockIcon,
  DocumentArrowDownIcon,
  DocumentTextIcon,
  EyeIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { documentService } from '../../services'
import type { DocumentSubmission, DocumentFilters, DocumentSubmissionStatus } from '../../types'

interface SubmissionListProps {
  className?: string
}

const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  SIGNED: 'bg-green-100 text-green-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-800',
} as const

const STATUS_LABELS = {
  PENDING: 'Pendente',
  SUBMITTED: 'Submetido',
  SIGNED: 'Assinado',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
} as const

const STATUS_ICONS = {
  PENDING: ClockIcon,
  SUBMITTED: DocumentTextIcon,
  SIGNED: CheckIcon,
  COMPLETED: CheckIcon,
  CANCELLED: XMarkIcon,
} as const

export const SubmissionList: React.FC<SubmissionListProps> = ({ className = '' }) => {
  const [submissions, setSubmissions] = useState<DocumentSubmission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<DocumentSubmissionStatus | ''>('')
  const [selectedSubmission, setSelectedSubmission] = useState<DocumentSubmission | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalSubmissions, setTotalSubmissions] = useState(0)
  const pageSize = 20

  const loadSubmissions = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const filters: DocumentFilters = {}
      if (searchTerm) filters.search = searchTerm
      if (selectedStatus) filters.status = selectedStatus

      const response = await documentService.listSubmissions(filters, currentPage, pageSize)

      setSubmissions(response.submissions)
      setTotalPages(response.totalPages)
      setTotalSubmissions(response.total)
    } catch (err) {
      console.error('Erro ao carregar submissões:', err)
      setError('Erro ao carregar submissões. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }, [searchTerm, selectedStatus, currentPage])

  useEffect(() => {
    loadSubmissions()
  }, [loadSubmissions])

  const handleSearch = (value: string) => {
    setSearchTerm(value)
    setCurrentPage(1) // Reset to first page on search
  }

  const handleStatusFilter = (status: DocumentSubmissionStatus | '') => {
    setSelectedStatus(status)
    setCurrentPage(1) // Reset to first page on filter
  }

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
  }

  const handleViewSubmission = (submission: DocumentSubmission) => {
    setSelectedSubmission(submission)
  }

  const handleUpdateSubmissionStatus = async (
    submissionId: string,
    status: string,
    notes?: string
  ) => {
    try {
      await documentService.updateSubmission(submissionId, { status, notes })

      // Refresh the list
      await loadSubmissions()

      // Update selected submission if it's the one being updated
      if (selectedSubmission?.id === submissionId) {
        const updatedSubmission = await documentService.getSubmission(submissionId)
        setSelectedSubmission(updatedSubmission)
      }
    } catch (err) {
      console.error('Erro ao atualizar submissão:', err)
      setError('Erro ao atualizar submissão. Tente novamente.')
    }
  }

  const handleDownloadDocument = async (submissionId: string) => {
    try {
      const response = await documentService.downloadDocument(submissionId)

      // Open download URL in new tab
      window.open(response.downloadUrl, '_blank')
    } catch (err) {
      console.error('Erro ao baixar documento:', err)
      setError('Erro ao baixar documento. Tente novamente.')
    }
  }

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const clearFilters = () => {
    setSearchTerm('')
    setSelectedStatus('')
    setCurrentPage(1)
  }

  if (loading && submissions.length === 0) {
    return (
      <div className={`space-y-6 ${className}`}>
        <div className="animate-pulse">
          <div className="h-8 bg-gray-300 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Lista de Submissões</h2>
          <p className="text-sm text-gray-600 mt-1">
            {totalSubmissions} submissão{totalSubmissions !== 1 ? 'ões' : ''} encontrada{totalSubmissions !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <FunnelIcon className="h-4 w-4 mr-2" />
            Filtros
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className={`space-y-4 ${showFilters ? 'block' : 'hidden'}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Search */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Buscar por nome ou email..."
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => handleStatusFilter(e.target.value as DocumentSubmissionStatus | '')}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md leading-5 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            >
              <option value="">Todos os status</option>
              <option value="PENDING">Pendente</option>
              <option value="SUBMITTED">Submetido</option>
              <option value="SIGNED">Assinado</option>
              <option value="COMPLETED">Concluído</option>
              <option value="CANCELLED">Cancelado</option>
            </select>
          </div>

          {/* Clear Filters */}
          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-md bg-red-50 p-4">
          <div className="flex">
            <XMarkIcon className="h-5 w-5 text-red-400" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Erro</h3>
              <div className="mt-2 text-sm text-red-700">
                <p>{error}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submissions List */}
      {submissions.length === 0 && !loading ? (
        <div className="text-center py-12">
          <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhuma submissão encontrada</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchTerm || selectedStatus
              ? 'Tente ajustar os filtros de busca.'
              : 'Não há submissões de documentos ainda.'}
          </p>
        </div>
      ) : (
        <div className="bg-white shadow overflow-hidden sm:rounded-md">
          <ul role="list" className="divide-y divide-gray-200">
            {submissions.map((submission) => {
              const StatusIcon = STATUS_ICONS[submission.status]

              return (
                <li key={submission.id} className="px-6 py-4 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[submission.status]}`}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {STATUS_LABELS[submission.status]}
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3">
                          <div>
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {submission.submitterName}
                            </p>
                            <p className="text-sm text-gray-500 truncate">
                              {submission.submitterEmail}
                            </p>
                          </div>

                          <div className="hidden sm:block">
                            <p className="text-sm font-medium text-gray-900">
                              {submission.link.name}
                            </p>
                            <p className="text-sm text-gray-500">
                              {submission.link.template.name}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
                          <div className="flex items-center">
                            <UserIcon className="h-4 w-4 mr-1" />
                            Submetido em {formatDateTime(submission.submittedAt)}
                          </div>

                          {submission.completedAt && (
                            <div className="flex items-center">
                              <CheckIcon className="h-4 w-4 mr-1" />
                              Concluído em {formatDateTime(submission.completedAt)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {/* View Details Button */}
                      <button
                        type="button"
                        onClick={() => handleViewSubmission(submission)}
                        className="inline-flex items-center p-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                        title="Ver detalhes"
                      >
                        <EyeIcon className="h-4 w-4" />
                      </button>

                      {/* Download Document Button */}
                      {submission.generatedDocumentUrl && (
                        <button
                          type="button"
                          onClick={() => handleDownloadDocument(submission.id)}
                          className="inline-flex items-center p-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                          title="Baixar documento"
                        >
                          <DocumentArrowDownIcon className="h-4 w-4" />
                        </button>
                      )}

                      {/* Edit Status Button */}
                      {(submission.status === 'PENDING' || submission.status === 'SUBMITTED') && (
                        <button
                          type="button"
                          onClick={() => {
                            // This could open a modal for status update
                            // For now, we'll just set it to the next logical status
                            const nextStatus = submission.status === 'PENDING' ? 'SUBMITTED' : 'SIGNED'
                            handleUpdateSubmissionStatus(submission.id, nextStatus)
                          }}
                          className="inline-flex items-center p-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                          title="Atualizar status"
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Anterior
            </button>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Próximo
            </button>
          </div>

          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Mostrando{' '}
                <span className="font-medium">{((currentPage - 1) * pageSize) + 1}</span>
                {' '}até{' '}
                <span className="font-medium">
                  {Math.min(currentPage * pageSize, totalSubmissions)}
                </span>
                {' '}de{' '}
                <span className="font-medium">{totalSubmissions}</span>
                {' '}resultados
              </p>
            </div>

            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Anterior
                </button>

                {/* Page numbers */}
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = i + 1
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        page === currentPage
                          ? 'z-10 bg-indigo-50 border-indigo-500 text-indigo-600'
                          : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  )
                })}

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Próximo
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Submission Detail Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                Detalhes da Submissão
              </h3>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="px-6 py-4 space-y-6">
              {/* Submission Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Informações do Submetido</h4>
                  <div className="space-y-2 text-sm">
                    <div><span className="font-medium">Nome:</span> {selectedSubmission.submitterName}</div>
                    <div><span className="font-medium">Email:</span> {selectedSubmission.submitterEmail}</div>
                    {selectedSubmission.submitterPhone && (
                      <div><span className="font-medium">Telefone:</span> {selectedSubmission.submitterPhone}</div>
                    )}
                    <div><span className="font-medium">Status:</span>
                      <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[selectedSubmission.status]}`}>
                        {STATUS_LABELS[selectedSubmission.status]}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-3">Informações do Documento</h4>
                  <div className="space-y-2 text-sm">
                    <div><span className="font-medium">Link:</span> {selectedSubmission.link.name}</div>
                    <div><span className="font-medium">Template:</span> {selectedSubmission.link.template.name}</div>
                    <div><span className="font-medium">Submetido em:</span> {formatDateTime(selectedSubmission.submittedAt)}</div>
                    {selectedSubmission.completedAt && (
                      <div><span className="font-medium">Concluído em:</span> {formatDateTime(selectedSubmission.completedAt)}</div>
                    )}
                  </div>
                </div>
              </div>

              {/* Form Data */}
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">Dados do Formulário</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                    {JSON.stringify(selectedSubmission.formData, null, 2)}
                  </pre>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                {selectedSubmission.generatedDocumentUrl && (
                  <button
                    type="button"
                    onClick={() => handleDownloadDocument(selectedSubmission.id)}
                    className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                  >
                    <DocumentArrowDownIcon className="h-4 w-4 mr-2" />
                    Baixar Documento
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {loading && submissions.length > 0 && (
        <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
        </div>
      )}
    </div>
  )
}