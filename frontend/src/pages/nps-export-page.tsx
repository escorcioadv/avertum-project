import {
  DocumentArrowDownIcon,
  CalendarIcon,
  FunnelIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState, useId, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'

import { DashboardLayout } from '../layouts/dashboard-layout'
import { npsService } from '../services'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'

interface ExportFilters {
  dateFrom: string
  dateTo: string
  surveyId: string
  category: string
  format: 'csv' | 'xlsx'
}

interface Survey {
  id: string
  name: string
  isActive: boolean
  expiresAt?: string
}

export const NPSExportPage: React.FC = () => {
  const navigate = useNavigate()
  const [isExporting, setIsExporting] = useState(false)
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [isLoadingSurveys, setIsLoadingSurveys] = useState(true)
  const [exportFilters, setExportFilters] = useState<ExportFilters>({
    dateFrom: '',
    dateTo: '',
    surveyId: 'all',
    category: 'all',
    format: 'csv'
  })

  // Generate unique IDs for form elements
  const dateFromId = useId()
  const dateToId = useId()

  // Set default date range to last 30 days
  const getDefaultDateRange = () => {
    const today = new Date()
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)

    return {
      from: thirtyDaysAgo.toISOString().split('T')[0],
      to: today.toISOString().split('T')[0]
    }
  }

  // Load surveys on component mount
  useEffect(() => {
    const loadSurveys = async () => {
      try {
        setIsLoadingSurveys(true)
        const surveysData = await npsService.getSurveys()
        setSurveys(surveysData as any)
      } catch (error) {
        console.error('Error loading surveys:', error)
        toast.error('Erro ao carregar pesquisas')
      } finally {
        setIsLoadingSurveys(false)
      }
    }

    loadSurveys()

    // Set default date range
    const defaultRange = getDefaultDateRange()
    setExportFilters(prev => ({
      ...prev,
      dateFrom: defaultRange.from,
      dateTo: defaultRange.to
    }))
  }, [])

  const handleExportFilterChange = (field: keyof ExportFilters, value: string) => {
    setExportFilters(prev => ({ ...prev, [field]: value }))
  }

  const handleExport = async () => {
    try {
      setIsExporting(true)

      // Validate date range
      if (exportFilters.dateFrom && exportFilters.dateTo && exportFilters.dateFrom > exportFilters.dateTo) {
        toast.error('Data inicial deve ser anterior à data final')
        return
      }

      // Prepare filters object
      const filters: any = {}

      if (exportFilters.dateFrom) {
        filters.dateFrom = exportFilters.dateFrom
      }
      if (exportFilters.dateTo) {
        filters.dateTo = exportFilters.dateTo
      }
      if (exportFilters.surveyId && exportFilters.surveyId !== 'all') {
        filters.surveyId = exportFilters.surveyId
      }
      if (exportFilters.category && exportFilters.category !== 'all') {
        filters.category = exportFilters.category
      }

      // Call the export API
      const blob = await npsService.exportAllResponses({
        format: exportFilters.format,
        filters,
        includeComments: true
      })

      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `relatorio-nps-${new Date().toISOString().split('T')[0]}.${exportFilters.format}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Relatório exportado com sucesso!')

    } catch (error: any) {
      console.error('Error exporting NPS data:', error)
      const errorMessage = error?.response?.data?.error || 'Erro ao exportar relatório'
      toast.error(errorMessage)
    } finally {
      setIsExporting(false)
    }
  }

  const handleReset = () => {
    const defaultRange = getDefaultDateRange()
    setExportFilters({
      dateFrom: defaultRange.from,
      dateTo: defaultRange.to,
      surveyId: 'all',
      category: 'all',
      format: 'csv'
    })
  }

  const actions = (
    <div className="flex items-center space-x-3">
      <button
        type="button"
        onClick={handleReset}
        disabled={isExporting}
        className="border border-gray-300 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Limpar Filtros
      </button>

      <button
        type="button"
        onClick={handleExport}
        disabled={isExporting}
        className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
      >
        {isExporting ? (
          <>
            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Exportando...
          </>
        ) : (
          <>
            <DocumentArrowDownIcon className="h-4 w-4" />
            Exportar Relatório
          </>
        )}
      </button>
    </div>
  )

  return (
    <DashboardLayout
      title="Exportar Relatório NPS"
      subtitle="Configure os filtros e exporte os dados de satisfação dos clientes"
      actions={actions}
    >
      {/* Main Export Form */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-3 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <DocumentArrowDownIcon className="h-5 w-5 text-indigo-600" />
              Configurações de Exportação
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              Selecione os filtros desejados para personalizar seu relatório de NPS
            </p>
          </div>

          <div className="p-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Left Column - Filters */}
              <div className="space-y-6">
                <h4 className="text-md font-medium text-gray-900 border-b border-gray-200 pb-2">
                  Filtros de Dados
                </h4>

                {/* Date Range */}
                <div>
                  <label className="block text-sm font-medium mb-3 text-gray-700">
                    Período de Data
                  </label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor={dateFromId}
                        className="block text-xs font-medium mb-1 text-gray-600"
                      >
                        Data inicial
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                          <CalendarIcon className="h-4 w-4" />
                        </div>
                        <input
                          id={dateFromId}
                          type="date"
                          value={exportFilters.dateFrom}
                          onChange={(e) => handleExportFilterChange('dateFrom', e.target.value)}
                          disabled={isExporting}
                          className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition px-10 py-3 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor={dateToId}
                        className="block text-xs font-medium mb-1 text-gray-600"
                      >
                        Data final
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                          <CalendarIcon className="h-4 w-4" />
                        </div>
                        <input
                          id={dateToId}
                          type="date"
                          value={exportFilters.dateTo}
                          onChange={(e) => handleExportFilterChange('dateTo', e.target.value)}
                          disabled={isExporting}
                          className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-indigo-500 focus:outline-none transition px-10 py-3 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Survey Filter */}
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700">
                    Pesquisa
                  </label>
                  <Select
                    value={exportFilters.surveyId}
                    onValueChange={(value) => handleExportFilterChange('surveyId', value)}
                    disabled={isExporting || isLoadingSurveys}
                  >
                    <SelectTrigger icon={<FunnelIcon className="h-4 w-4" />}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as Pesquisas</SelectItem>
                      {surveys.map((survey) => (
                        <SelectItem key={survey.id} value={survey.id}>
                          {survey.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isLoadingSurveys && (
                    <p className="text-xs text-gray-500 mt-1">Carregando pesquisas...</p>
                  )}
                </div>

                {/* Category Filter */}
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700">
                    Categoria de Resposta
                  </label>
                  <Select
                    value={exportFilters.category}
                    onValueChange={(value) => handleExportFilterChange('category', value)}
                    disabled={isExporting}
                  >
                    <SelectTrigger icon={<FunnelIcon className="h-4 w-4" />}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas as Categorias</SelectItem>
                      <SelectItem value="PROMOTOR">Promotores (9-10)</SelectItem>
                      <SelectItem value="NEUTRO">Neutros (7-8)</SelectItem>
                      <SelectItem value="DETRATOR">Detratores (0-6)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Right Column - Format and Preview */}
              <div className="space-y-6">
                <h4 className="text-md font-medium text-gray-900 border-b border-gray-200 pb-2">
                  Formato e Configurações
                </h4>

                {/* Format Selection */}
                <div>
                  <label className="block text-sm font-medium mb-2 text-gray-700">
                    Formato do Arquivo
                  </label>
                  <Select
                    value={exportFilters.format}
                    onValueChange={(value) => handleExportFilterChange('format', value as 'csv' | 'xlsx')}
                    disabled={isExporting}
                  >
                    <SelectTrigger icon={<DocumentArrowDownIcon className="h-4 w-4" />}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="csv">CSV (Excel)</SelectItem>
                      <SelectItem value="xlsx">XLSX (Excel avançado)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* File Content Preview */}
                <div>
                  <h5 className="text-sm font-medium text-gray-700 mb-3">
                    Conteúdo do Relatório
                  </h5>
                  <div className="bg-gray-50 rounded-lg p-4 text-sm">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="font-medium text-gray-600">Campos incluídos:</div>
                      <div className="font-medium text-gray-600">Formato:</div>

                      <div className="text-gray-800">
                        • ID da resposta<br />
                        • Data e hora<br />
                        • Nome da pesquisa<br />
                        • Canal utilizado
                      </div>
                      <div className="text-gray-800">
                        • Nome do paciente<br />
                        • Email do paciente<br />
                        • Nota (0-10)<br />
                        • Categoria e comentários
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-gray-200">
                      <div className="flex items-center gap-2 text-green-700">
                        <CheckCircleIcon className="h-4 w-4" />
                        <span className="text-xs font-medium">
                          Comentários incluídos • Compatível com Excel • Codificação UTF-8
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Export Summary */}
                <div className="bg-indigo-50 rounded-lg p-4">
                  <h5 className="text-sm font-medium text-indigo-900 mb-2">
                    Resumo da Exportação
                  </h5>
                  <div className="text-xs text-indigo-700 space-y-1">
                    <div>
                      <span className="font-medium">Período:</span>{' '}
                      {exportFilters.dateFrom && exportFilters.dateTo
                        ? `${new Date(exportFilters.dateFrom).toLocaleDateString('pt-BR')} até ${new Date(exportFilters.dateTo).toLocaleDateString('pt-BR')}`
                        : 'Todas as datas'
                      }
                    </div>
                    <div>
                      <span className="font-medium">Pesquisa:</span>{' '}
                      {exportFilters.surveyId === 'all'
                        ? 'Todas as pesquisas'
                        : surveys.find(s => s.id === exportFilters.surveyId)?.name || 'Pesquisa selecionada'
                      }
                    </div>
                    <div>
                      <span className="font-medium">Categoria:</span>{' '}
                      {exportFilters.category === 'all' ? 'Todas' : exportFilters.category}
                    </div>
                    <div>
                      <span className="font-medium">Formato:</span>{' '}
                      {exportFilters.format.toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
      </div>

      {/* Help Section */}
      <div className="mt-8 bg-blue-50 rounded-lg border border-blue-200">
          <div className="p-5">
            <h3 className="text-lg font-medium text-blue-900 mb-3">
              📋 Como usar o relatório exportado
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-blue-800">
              <div>
                <h4 className="font-medium mb-2">Para análise de dados:</h4>
                <ul className="space-y-1 text-blue-700">
                  <li>• Use filtros de data para análises temporais</li>
                  <li>• Separe por categoria para identificar padrões</li>
                  <li>• Analise comentários de detratores para melhorias</li>
                  <li>• Compare diferentes pesquisas lado a lado</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-2">Para relatórios gerenciais:</h4>
                <ul className="space-y-1 text-blue-700">
                  <li>• Use formato XLSX para gráficos avançados</li>
                  <li>• Filtre por período para relatórios mensais</li>
                  <li>• Exporte promotores para campanhas de marketing</li>
                  <li>• Archive dados históricos regularmente</li>
                </ul>
              </div>
            </div>
        </div>
      </div>
    </DashboardLayout>
  )
}