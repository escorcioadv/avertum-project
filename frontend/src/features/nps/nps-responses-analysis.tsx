import {
  ArrowDownTrayIcon,
  CalendarIcon,
  ChartBarSquareIcon,
  ChatBubbleLeftRightIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DocumentArrowDownIcon,
  EyeIcon,
  EyeSlashIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type React from 'react'
import { useMemo, useState } from 'react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { npsService } from '../../services'
import type { NPSFilters, NPSResponse } from '../../types'
import { getNPSCategory, NPS_CATEGORY_CONFIG } from '../../types'

interface NPSResponsesAnalysisProps {
  className?: string
}

export const NPSResponsesAnalysis: React.FC<NPSResponsesAnalysisProps> = ({ className = '' }) => {
  const queryClient = useQueryClient()
  const [selectedSurvey, setSelectedSurvey] = useState<string>('all')
  const [showFilters, setShowFilters] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [currentPage, setCurrentPage] = useState(1)
  const [filters, setFilters] = useState<NPSFilters>({})
  const itemsPerPage = 10

  // Fetch surveys for filter dropdown
  const { data: surveys = [] } = useQuery({
    queryKey: ['nps-surveys'],
    queryFn: () => npsService.getSurveys(),
  })

  // Fetch responses
  const { data: responses = [], isLoading, error } = useQuery({
    queryKey: ['nps-responses', selectedSurvey, filters],
    queryFn: () => npsService.getResponses(selectedSurvey, filters),
    refetchInterval: 30000,
  })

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

  // Pagination
  const totalPages = Math.ceil(filteredResponses.length / itemsPerPage)
  const paginatedResponses = filteredResponses.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  )

  const toggleRowExpansion = (responseId: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(responseId)) {
      newExpanded.delete(responseId)
    } else {
      newExpanded.add(responseId)
    }
    setExpandedRows(newExpanded)
  }

  const handleExportExcel = async () => {
    if (!selectedSurvey || selectedSurvey === 'all') {
      try {
        const blob = await npsService.exportAllResponses({
          format: 'xlsx',
          includeComments: true,
          filters,
        })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `nps-todas-respostas-${format(new Date(), 'yyyy-MM-dd')}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } catch (error) {
        console.error('Error exporting all responses:', error)
      }
    } else {
      try {
        const blob = await npsService.exportResponses(selectedSurvey, {
          format: 'xlsx',
          includeComments: true,
          filters,
        })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `nps-respostas-${format(new Date(), 'yyyy-MM-dd')}.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } catch (error) {
        console.error('Error exporting responses:', error)
      }
    }
  }

  const clearFilters = () => {
    setFilters({})
    setSearchTerm('')
    setSelectedSurvey('all')
    setCurrentPage(1)
  }

  const applyFilters = () => {
    setCurrentPage(1)
    // Force refetch by invalidating the query
    queryClient.invalidateQueries({ queryKey: ['nps-responses'] })
  }

  const hasActiveFilters = Object.keys(filters).length > 0 || searchTerm || selectedSurvey !== 'all'

  const renderCustomAnswers = (response: NPSResponse & { customAnswers?: any }) => {
    if (!response.customAnswers || typeof response.customAnswers !== 'object') {
      return (
        <div className="text-sm text-gray-500 italic">
          Nenhuma pergunta personalizada respondida
        </div>
      )
    }

    const answers = response.customAnswers
    const survey = surveys.find((s) => s.id === response.surveyId)
    const customQuestions = survey?.questions || []

    if (customQuestions.length === 0) {
      return (
        <div className="text-sm text-gray-500 italic">
          Esta pesquisa não possui perguntas personalizadas
        </div>
      )
    }

    return (
      <div className="space-y-3">
        {customQuestions.map((question, index) => {
          const questionId = question.id || `question-${index}`
          const answer = answers[questionId]

          if (answer === undefined || answer === null) {
            return null
          }

          return (
            <div key={questionId} className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-lg">
              <div className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                {question.question}
              </div>
              <div className="text-sm text-gray-900 dark:text-white">
                {question.type === 'YES_NO' ? (
                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                    answer === 'yes'
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                      : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
                  }`}>
                    {answer === 'yes' ? 'Sim' : 'Não'}
                  </span>
                ) : question.type === 'SCALE' ? (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{answer}/10</span>
                    <div className="flex-1 bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{ width: `${(answer / 10) * 100}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <span>{answer}</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className={`max-w-7xl mx-auto p-8 ${className}`}>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-24 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`max-w-7xl mx-auto p-8 ${className}`}>
        <div className="text-center text-red-600 dark:text-red-400">
          <p>Erro ao carregar respostas NPS</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`max-w-7xl mx-auto p-8 ${className}`}>
      <div className="group relative w-full h-full">
        {/* Rotating blur background */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-cyan-200/40 dark:via-cyan-500/20"></div>
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-teal-200/30 dark:via-teal-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
        </div>

        {/* Border gradient */}
        <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-cyan-200/60 via-cyan-300/40 to-cyan-400/60 dark:from-cyan-500/40 dark:via-cyan-600/30 dark:to-cyan-700/40"></div>

        {/* Card */}
        <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(34,211,238,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(34,211,238,0.3)] rounded-2xl shadow-lg ring-cyan-200/50 hover:ring-cyan-300/60 dark:ring-cyan-700/50 dark:hover:ring-cyan-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
          <div className="space-y-6 p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-500"></span>
                <span>NPS / Análise de Respostas</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                    Análise Detalhada de Respostas
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                    {filteredResponses.length} de {responses.length} respostas
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFilters(!showFilters)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-medium transition-all"
                  >
                    <FunnelIcon className="w-5 h-5" />
                    {showFilters ? 'Ocultar Filtros' : 'Mostrar Filtros'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    disabled={filteredResponses.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-lg font-medium transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <DocumentArrowDownIcon className="w-5 h-5" />
                    Exportar Excel
                  </button>
                </div>
              </div>
            </div>

            {/* Filters */}
            {showFilters && (
              <div className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 border border-gray-200/60 dark:border-gray-700/60 rounded-xl p-5 ring-1 ring-gray-200/50 dark:ring-gray-700/50 space-y-4">
                {/* Search and Survey Selection */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Search Bar */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Buscar
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="text"
                        className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                        placeholder="Nome, email ou comentário..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Survey Selection */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Pesquisa
                    </label>
                    <Select value={selectedSurvey} onValueChange={setSelectedSurvey}>
                      <SelectTrigger className="w-full bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white px-4 py-2.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todas as Pesquisas</SelectItem>
                        {surveys.map((survey) => (
                          <SelectItem key={survey.id} value={survey.id}>
                            {survey.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Advanced Filters */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {/* Date From */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Data Inicial
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="date"
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        value={filters.dateFrom ? format(filters.dateFrom, 'yyyy-MM-dd') : ''}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            dateFrom: e.target.value ? new Date(e.target.value) : undefined,
                          }))
                        }
                      />
                    </div>
                  </div>

                  {/* Date To */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Data Final
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="date"
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        value={filters.dateTo ? format(filters.dateTo, 'yyyy-MM-dd') : ''}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            dateTo: e.target.value ? new Date(e.target.value) : undefined,
                          }))
                        }
                      />
                    </div>
                  </div>

                  {/* Score Min */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Nota Mínima
                    </label>
                    <div className="relative">
                      <select
                        className="w-full px-4 py-2.5 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white appearance-none cursor-pointer focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                        value={filters.scoreMin || ''}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            scoreMin: e.target.value ? Number.parseInt(e.target.value, 10) : undefined,
                          }))
                        }
                      >
                        <option value="">Todas</option>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                          <option key={score} value={score}>
                            {score}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                        <ChevronDownIcon className="h-4 w-4" />
                      </div>
                    </div>
                  </div>

                  {/* Score Max */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Nota Máxima
                    </label>
                    <div className="relative">
                      <select
                        className="w-full px-4 py-2.5 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white appearance-none cursor-pointer focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                        value={filters.scoreMax || ''}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            scoreMax: e.target.value ? Number.parseInt(e.target.value, 10) : undefined,
                          }))
                        }
                      >
                        <option value="">Todas</option>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                          <option key={score} value={score}>
                            {score}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-400">
                        <ChevronDownIcon className="h-4 w-4" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Additional Filters */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <input
                        type="checkbox"
                        className="rounded border-gray-300 text-cyan-600 focus:ring-cyan-500"
                        checked={filters.hasComment || false}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            hasComment: e.target.checked ? true : undefined,
                          }))
                        }
                      />
                      Apenas com comentários
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                      >
                        <XMarkIcon className="w-4 h-4" />
                        Limpar Filtros
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={applyFilters}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-700 hover:from-cyan-700 hover:to-cyan-800 text-white rounded-lg text-sm font-medium transition-all shadow-md hover:shadow-lg"
                    >
                      <ChartBarSquareIcon className="w-4 h-4" />
                      Aplicar Filtros
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Responses Table */}
            <div className="space-y-3">
              {paginatedResponses.length === 0 ? (
                <div className="text-center py-12 bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 rounded-xl ring-1 ring-gray-200 dark:ring-gray-700">
                  <ChatBubbleLeftRightIcon className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    Nenhuma resposta encontrada
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {hasActiveFilters
                      ? 'Tente ajustar os filtros ou termo de busca.'
                      : 'Ainda não há respostas para mostrar.'}
                  </p>
                </div>
              ) : (
                paginatedResponses.map((response) => {
                  const category = getNPSCategory(response.score)
                  const categoryConfig = NPS_CATEGORY_CONFIG[category]
                  const isExpanded = expandedRows.has(response.id)
                  const isAnonymous = !response.respondentName

                  return (
                    <div
                      key={response.id}
                      className="bg-gradient-to-br from-white/80 to-gray-50/50 dark:from-gray-800/80 dark:to-gray-900/50 rounded-xl ring-1 ring-gray-200 dark:ring-gray-700 overflow-hidden hover:ring-cyan-300 dark:hover:ring-cyan-600 transition-all"
                    >
                      {/* Main Row */}
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          {/* Left: Score + Info */}
                          <div className="flex items-start gap-4 flex-1">
                            {/* Score Badge */}
                            <div
                              className="flex items-center justify-center w-14 h-14 rounded-full text-white font-bold text-lg flex-shrink-0"
                              style={{ backgroundColor: categoryConfig.color }}
                            >
                              {response.score}
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                {isAnonymous ? (
                                  <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                                    <EyeSlashIcon className="w-4 h-4" />
                                    <span className="font-medium">Resposta Anônima</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    <UserIcon className="w-4 h-4 text-gray-400" />
                                    <h4 className="font-semibold text-gray-900 dark:text-white">
                                      {response.respondentName}
                                    </h4>
                                  </div>
                                )}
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

                              {!isAnonymous && response.respondentEmail && (
                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                                  {response.respondentEmail}
                                </p>
                              )}

                              {response.comment && (
                                <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                                  <div className="flex items-start gap-2">
                                    <ChatBubbleLeftRightIcon className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                                    <p className="text-sm text-gray-700 dark:text-gray-300">{response.comment}</p>
                                  </div>
                                </div>
                              )}

                              <div className="mt-3 flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                                <span className="flex items-center gap-1">
                                  <CalendarIcon className="w-3 h-3" />
                                  {format(new Date(response.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                                </span>
                                <span className="capitalize">{response.source}</span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Expand Button */}
                          <button
                            type="button"
                            onClick={() => toggleRowExpansion(response.id)}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                            title={isExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
                          >
                            {isExpanded ? (
                              <ChevronUpIcon className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                            ) : (
                              <ChevronDownIcon className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Expanded Content: Custom Answers */}
                      {isExpanded && (
                        <div className="border-t border-gray-200 dark:border-gray-700 p-5 bg-gray-50/50 dark:bg-gray-900/30">
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                            <EyeIcon className="w-4 h-4" />
                            Respostas Personalizadas
                          </h4>
                          {renderCustomAnswers(response as any)}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Página {currentPage} de {totalPages}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
