import {
  ArrowDownTrayIcon,
  CalendarIcon,
  ChatBubbleLeftRightIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  StarIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type React from 'react'
import { useMemo, useState } from 'react'

import { npsService } from '../../services'
import type { NPSFilters, NPSResponse } from '../../types'
import { getNPSCategory, NPS_CATEGORY_CONFIG } from '../../types'
import { NPSToComplaintModal } from './components/nps-to-complaint-modal'

interface NPSResponseListProps {
  surveyId?: string
  className?: string
}

export const NPSResponseList: React.FC<NPSResponseListProps> = ({ surveyId, className = '' }) => {
  const [filters, setFilters] = useState<NPSFilters>({})
  const [searchTerm, setSearchTerm] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [selectedResponse, setSelectedResponse] = useState<NPSResponse | null>(null)
  const [responseToConvert, setResponseToConvert] = useState<NPSResponse | null>(null)

  // Fetch responses
  const {
    data: responses = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['nps-responses', surveyId, filters],
    queryFn: () => (surveyId ? npsService.getResponses(surveyId, filters) : []),
    enabled: !!surveyId,
  })

  // Fetch surveys for filter dropdown (currently unused but available for future filter enhancement)
  // const { data: surveys = [] } = useQuery({
  //   queryKey: ['nps-surveys'],
  //   queryFn: () => npsService.getSurveys(),
  // })

  // Filter and search responses
  const filteredResponses = useMemo(() => {
    return responses.filter((response) => {
      // Search in name, email, or comment
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase()
        const matchesSearch =
          response.respondentName?.toLowerCase().includes(searchLower) ||
          response.respondentEmail?.toLowerCase().includes(searchLower) ||
          response.comment?.toLowerCase().includes(searchLower)

        if (!matchesSearch) return false
      }

      return true
    })
  }, [responses, searchTerm])

  const handleDeleteResponse = async (responseId: string) => {
    if (window.confirm('Tem certeza que deseja excluir esta resposta?')) {
      try {
        await npsService.deleteResponse(responseId)
        refetch()
      } catch (error) {
        console.error('Error deleting response:', error)
      }
    }
  }

  const handleExportResponses = async () => {
    if (!surveyId) return

    try {
      const blob = await npsService.exportResponses(surveyId, {
        format: 'csv',
        includeComments: true,
        filters,
      })

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `nps-responses-${format(new Date(), 'yyyy-MM-dd')}.csv`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error('Error exporting responses:', error)
    }
  }

  const handleConvertToComplaint = (response: NPSResponse) => {
    // Only allow conversion for detractors (score <= 6)
    if (response.score > 6) {
      alert('Apenas detratores (nota ≤ 6) podem gerar reclamações.')
      return
    }
    setResponseToConvert(response)
  }

  const ResponseCard: React.FC<{ response: NPSResponse }> = ({ response }) => {
    const category = getNPSCategory(response.score)
    const categoryConfig = NPS_CATEGORY_CONFIG[category]

    return (
      <div className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-4">
            {/* Score Badge */}
            <div
              className="flex items-center justify-center w-12 h-12 rounded-full text-white font-bold text-lg"
              style={{ backgroundColor: categoryConfig.color }}
            >
              {response.score}
            </div>

            {/* Response Details */}
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-2">
                <h4 className="font-medium text-gray-900">
                  {response.respondentName || 'Resposta Anônima'}
                </h4>
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                  style={{
                    backgroundColor: categoryConfig.bgColor,
                    color: categoryConfig.color,
                  }}
                >
                  {categoryConfig.label}
                </span>
              </div>

              {response.respondentEmail && (
                <p className="text-sm text-gray-600 mb-2">{response.respondentEmail}</p>
              )}

              {response.comment && (
                <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <ChatBubbleLeftRightIcon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-gray-700">{response.comment}</p>
                  </div>
                </div>
              )}

              {/* Metadata */}
              <div className="mt-3 flex items-center space-x-4 text-xs text-gray-500">
                <span className="flex items-center">
                  <CalendarIcon className="w-3 h-3 mr-1" />
                  {format(new Date(response.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                </span>
                <span className="capitalize">{response.source}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2">
            {/* Convert to Complaint button - only for detractors */}
            {response.score <= 6 && (
              <button
                type="button"
                onClick={() => handleConvertToComplaint(response)}
                className="p-2 text-orange-400 hover:text-orange-600 transition-colors"
                title="Criar reclamação"
              >
                <ExclamationTriangleIcon className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedResponse(response)}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              title="Ver detalhes"
            >
              <EyeIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteResponse(response.id)}
              className="p-2 text-gray-400 hover:text-red-600 transition-colors"
              title="Excluir resposta"
            >
              <TrashIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Respostas NPS</h2>
          <p className="text-gray-600">
            {filteredResponses.length} de {responses.length} respostas
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <FunnelIcon className="w-4 h-4 mr-2" />
            Filtros
          </button>

          <button
            type="button"
            onClick={handleExportResponses}
            disabled={!surveyId || responses.length === 0}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm bg-indigo-600 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="w-4 h-4 mr-2" />
            Exportar
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="Buscar por nome, email ou comentário..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Advanced Filters */}
        {showFilters && (
          <div className="bg-gray-50 p-4 rounded-lg space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Date Range */}
              <div>
                <label htmlFor="date-from" className="block text-sm font-medium text-gray-700 mb-1">
                  Data Inicial
                </label>
                <input
                  id="date-from"
                  type="date"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  value={filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      dateFrom: e.target.value ? new Date(e.target.value) : undefined,
                    }))
                  }
                />
              </div>

              <div>
                <label htmlFor="date-to" className="block text-sm font-medium text-gray-700 mb-1">
                  Data Final
                </label>
                <input
                  id="date-to"
                  type="date"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  value={filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      dateTo: e.target.value ? new Date(e.target.value) : undefined,
                    }))
                  }
                />
              </div>

              {/* Score Range */}
              <div>
                <label htmlFor="score-min" className="block text-sm font-medium text-gray-700 mb-1">
                  Nota Mínima
                </label>
                <select
                  id="score-min"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  value={filters.scoreMin || ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      scoreMin: e.target.value ? parseInt(e.target.value, 10) : undefined,
                    }))
                  }
                >
                  <option value="">Todas</option>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                    <option key={`min-score-${score}`} value={score}>
                      {score}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="score-max" className="block text-sm font-medium text-gray-700 mb-1">
                  Nota Máxima
                </label>
                <select
                  id="score-max"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                  value={filters.scoreMax || ''}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      scoreMax: e.target.value ? parseInt(e.target.value, 10) : undefined,
                    }))
                  }
                >
                  <option value="">Todas</option>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                    <option key={`max-score-${score}`} value={score}>
                      {score}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Additional Filters */}
            <div className="flex items-center space-x-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  className="rounded border-gray-300 text-indigo-600 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                  checked={filters.hasComment || false}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      hasComment: e.target.checked ? true : undefined,
                    }))
                  }
                />
                <span className="ml-2 text-sm text-gray-700">Apenas com comentários</span>
              </label>

              <select
                className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                value={filters.source || ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    source:
                      (e.target.value as 'direct' | 'email' | 'whatsapp' | 'qr_code') || undefined,
                  }))
                }
              >
                <option value="">Todas as fontes</option>
                <option value="direct">Direto</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="qr_code">QR Code</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Response List */}
      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={`skeleton-loading-${i}-${Date.now()}`}
              className="animate-pulse bg-white border border-gray-200 rounded-lg p-6"
            >
              <div className="flex items-start space-x-4">
                <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-16 bg-gray-200 rounded"></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredResponses.length > 0 ? (
        <div className="space-y-4">
          {filteredResponses.map((response) => (
            <ResponseCard key={response.id} response={response} />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <StarIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhuma resposta encontrada</h3>
          <p className="mt-1 text-sm text-gray-500">
            {searchTerm || Object.keys(filters).length > 0
              ? 'Tente ajustar os filtros ou termo de busca.'
              : 'Ainda não há respostas para esta pesquisa.'}
          </p>
        </div>
      )}

      {/* Response Detail Modal */}
      {selectedResponse && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex items-start">
                  <div
                    className="flex items-center justify-center w-16 h-16 rounded-full text-white font-bold text-xl mr-4"
                    style={{
                      backgroundColor:
                        NPS_CATEGORY_CONFIG[getNPSCategory(selectedResponse.score)].color,
                    }}
                  >
                    {selectedResponse.score}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-medium text-gray-900">
                      {selectedResponse.respondentName || 'Resposta Anônima'}
                    </h3>
                    {selectedResponse.respondentEmail && (
                      <p className="text-sm text-gray-600">{selectedResponse.respondentEmail}</p>
                    )}
                  </div>
                </div>

                {selectedResponse.comment && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Comentário:</h4>
                    <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">
                      {selectedResponse.comment}
                    </p>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-500">Data:</span>
                    <p>
                      {format(new Date(selectedResponse.createdAt), 'dd/MM/yyyy HH:mm', {
                        locale: ptBR,
                      })}
                    </p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-500">Origem:</span>
                    <p className="capitalize">{selectedResponse.source}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-gray-600 text-base font-medium text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 sm:ml-3 sm:w-auto sm:text-sm"
                  onClick={() => setSelectedResponse(null)}
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NPS to Complaint Conversion Modal */}
      {responseToConvert && (
        <NPSToComplaintModal
          response={responseToConvert}
          onClose={() => setResponseToConvert(null)}
          onSuccess={(complaintId) => {
            console.log('Complaint created:', complaintId)
            setResponseToConvert(null)
            // Optional: Show success toast or redirect
            refetch() // Refresh the responses list
          }}
        />
      )}
    </div>
  )
}
