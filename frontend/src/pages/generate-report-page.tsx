import {
  ArrowDownTrayIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  DocumentChartBarIcon,
  ExclamationTriangleIcon,
  CalendarIcon,
  CogIcon,
  DocumentTextIcon,
  UsersIcon,
  AcademicCapIcon,
  FunnelIcon,
  TagIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline'
import { useState } from 'react'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { reportsService, type ReportConfig, type ReportFilters } from '../services/reports'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'

interface ReportGenerationConfig {
  reportTypes: string[]
  format: 'pdf' | 'excel' | 'csv'
  includeCharts: boolean
  dateRange: {
    start?: Date
    end?: Date
  }
  filters: {
    status?: string[]
    category?: string[]
    priority?: string[]
  }
}

export function GenerateReportPage() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [reportConfig, setReportConfig] = useState<ReportGenerationConfig>({
    reportTypes: [],
    format: 'pdf',
    includeCharts: true,
    dateRange: {},
    filters: {}
  })

  const handleGenerateReport = async () => {
    if (reportConfig.reportTypes.length === 0) return

    try {
      setIsGenerating(true)

      // Simular chamada da API para geração de relatório
      console.log('Gerando relatório:', reportConfig)

      // Preparar filtros para a API
      const apiFilters = {
        startDate: reportConfig.dateRange.start,
        endDate: reportConfig.dateRange.end,
        status: reportConfig.filters.status,
        category: reportConfig.filters.category,
        priority: reportConfig.filters.priority
      }

      // Para cada tipo de relatório selecionado, fazer a geração
      for (const reportType of reportConfig.reportTypes) {
        const config: ReportConfig = {
          title: `${getReportTypeTitle(reportType)}`,
          type: reportType as any,
          format: reportConfig.format === 'pdf' ? 'pdf' : reportConfig.format === 'excel' ? 'excel' : 'csv',
          template: 'detailed',
          includeCharts: reportConfig.includeCharts
        }

        await reportsService.generateAndDownloadReport(config, apiFilters)
      }

      // Resetar configuração após geração
      setReportConfig({
        reportTypes: [],
        format: 'pdf',
        includeCharts: true,
        dateRange: {},
        filters: {}
      })
    } catch (error) {
      console.error('Erro ao gerar relatório:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const getReportTypeTitle = (type: string) => {
    const titles: Record<string, string> = {
      complaints: 'Reclamações',
      performance: 'Performance',
      satisfaction: 'Satisfação',
      documents: 'Documentos',
      clients: 'Clientes',
      compliance: 'Compliance'
    }
    return titles[type] || type
  }

  const actions = (
    <div className="flex items-center space-x-3">
      <button
        type="button"
        onClick={handleGenerateReport}
        disabled={reportConfig.reportTypes.length === 0 || isGenerating}
        className="btn-primary inline-flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isGenerating ? (
          <>
            <div className="animate-spin -ml-1 mr-2 h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
            Gerando...
          </>
        ) : (
          <>
            <DocumentChartBarIcon className="h-4 w-4 mr-2" />
            Gerar Relatório ({reportConfig.reportTypes.length})
          </>
        )}
      </button>
    </div>
  )

  return (
    <DashboardLayout
      title="Gerar Relatórios Personalizados"
      subtitle="Configure e gere relatórios detalhados com análises e insights do sistema"
      actions={actions}
    >
      <div className="space-y-8">
        {/* Tipos de Relatórios para Gerar */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
            Selecione os relatórios para gerar
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'complaints',
                title: 'Relatório de Reclamações',
                icon: ExclamationTriangleIcon,
                color: 'text-red-500',
                description: 'Análise completa das reclamações recebidas'
              },
              {
                id: 'performance',
                title: 'Relatório de Performance',
                icon: ChartBarIcon,
                color: 'text-blue-500',
                description: 'Métricas de tempo de resposta e resolução'
              },
              {
                id: 'satisfaction',
                title: 'Relatório de Satisfação',
                icon: CheckCircleIcon,
                color: 'text-green-500',
                description: 'Análise das pesquisas NPS e feedback'
              },
              {
                id: 'documents',
                title: 'Relatório de Documentos',
                icon: DocumentTextIcon,
                color: 'text-purple-500',
                description: 'Status e métricas dos documentos jurídicos'
              },
              {
                id: 'clients',
                title: 'Relatório de Clientes',
                icon: UsersIcon,
                color: 'text-indigo-500',
                description: 'Análise do comportamento e engagement'
              },
              {
                id: 'compliance',
                title: 'Relatório de Compliance',
                icon: CogIcon,
                color: 'text-emerald-500',
                description: 'Status de conformidade e auditoria'
              }
            ].map((type) => {
              const Icon = type.icon
              const isSelected = reportConfig.reportTypes.includes(type.id)
              return (
                <button
                  key={type.id}
                  onClick={() => {
                    const newReportTypes = isSelected
                      ? reportConfig.reportTypes.filter(rt => rt !== type.id)
                      : [...reportConfig.reportTypes, type.id]
                    setReportConfig(prev => ({ ...prev, reportTypes: newReportTypes }))
                  }}
                  className={`p-4 rounded-lg border-2 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <Icon className={`h-6 w-6 ${type.color} flex-shrink-0 mt-0.5`} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {type.title}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {type.description}
                      </div>
                    </div>
                    {isSelected && (
                      <CheckCircleIcon className="h-5 w-5 text-blue-500 flex-shrink-0" />
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Configurações do Relatório */}
        {reportConfig.reportTypes.length > 0 && (
          <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Configurações do Relatório
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              {/* Formato */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Formato do Relatório
                </label>
                <Select
                  value={reportConfig.format}
                  onValueChange={(value) => setReportConfig(prev => ({
                    ...prev,
                    format: value as 'pdf' | 'excel' | 'csv'
                  }))}
                >
                  <SelectTrigger
                    className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    icon={
                      <DocumentChartBarIcon className="h-4 w-4" />
                    }
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pdf">PDF (Relatório)</SelectItem>
                    <SelectItem value="excel">Excel (XLSX)</SelectItem>
                    <SelectItem value="csv">CSV (Planilha)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Incluir Gráficos */}
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="includeCharts"
                  checked={reportConfig.includeCharts}
                  onChange={(e) => setReportConfig(prev => ({
                    ...prev,
                    includeCharts: e.target.checked
                  }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="includeCharts" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Incluir gráficos e visualizações
                </label>
              </div>
            </div>

            {/* Filtros de Data */}
            <div className="mb-6">
              <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                Período dos Dados
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                    Data inicial
                  </label>
                  <div className="relative group/start-date">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <ClockIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="date"
                      value={reportConfig.dateRange.start ? reportConfig.dateRange.start.toISOString().split('T')[0] : ''}
                      onChange={(e) => setReportConfig(prev => ({
                        ...prev,
                        dateRange: {
                          ...prev.dateRange,
                          start: e.target.value ? new Date(e.target.value) : undefined
                        }
                      }))}
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                    Data final
                  </label>
                  <div className="relative group/end-date">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <ClockIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="date"
                      value={reportConfig.dateRange.end ? reportConfig.dateRange.end.toISOString().split('T')[0] : ''}
                      onChange={(e) => setReportConfig(prev => ({
                        ...prev,
                        dateRange: {
                          ...prev.dateRange,
                          end: e.target.value ? new Date(e.target.value) : undefined
                        }
                      }))}
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Filtros Avançados */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
                Filtros Avançados (Opcional)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Status */}
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Status
                  </label>
                  <Select
                    value={reportConfig.filters.status?.[0] || ""}
                    onValueChange={(value) => {
                      const currentValues = reportConfig.filters.status || []
                      const newValues = currentValues.includes(value)
                        ? currentValues.filter(v => v !== value)
                        : [...currentValues, value]
                      setReportConfig(prev => ({
                        ...prev,
                        filters: { ...prev.filters, status: newValues }
                      }))
                    }}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={<FunnelIcon className="h-4 w-4" />}
                    >
                      <SelectValue placeholder="Selecionar status..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Ativo</SelectItem>
                      <SelectItem value="pending">Pendente</SelectItem>
                      <SelectItem value="resolved">Resolvido</SelectItem>
                      <SelectItem value="closed">Fechado</SelectItem>
                    </SelectContent>
                  </Select>
                  {(reportConfig.filters.status?.length || 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {reportConfig.filters.status?.map(status => (
                        <span
                          key={status}
                          className="inline-flex items-center px-2 py-1 rounded-md text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                        >
                          {status === 'active' ? 'Ativo' : status === 'pending' ? 'Pendente' : status === 'resolved' ? 'Resolvido' : 'Fechado'}
                          <button
                            type="button"
                            onClick={() => {
                              const newValues = (reportConfig.filters.status || []).filter(v => v !== status)
                              setReportConfig(prev => ({
                                ...prev,
                                filters: { ...prev.filters, status: newValues }
                              }))
                            }}
                            className="ml-1 text-blue-500 hover:text-blue-700"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Categoria */}
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Categoria
                  </label>
                  <Select
                    value={reportConfig.filters.category?.[0] || ""}
                    onValueChange={(value) => {
                      const currentValues = reportConfig.filters.category || []
                      const newValues = currentValues.includes(value)
                        ? currentValues.filter(v => v !== value)
                        : [...currentValues, value]
                      setReportConfig(prev => ({
                        ...prev,
                        filters: { ...prev.filters, category: newValues }
                      }))
                    }}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={<TagIcon className="h-4 w-4" />}
                    >
                      <SelectValue placeholder="Selecionar categoria..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="atendimento">Atendimento</SelectItem>
                      <SelectItem value="financeiro">Financeiro</SelectItem>
                      <SelectItem value="tecnico">Técnico</SelectItem>
                      <SelectItem value="outros">Outros</SelectItem>
                    </SelectContent>
                  </Select>
                  {(reportConfig.filters.category?.length || 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {reportConfig.filters.category?.map(category => (
                        <span
                          key={category}
                          className="inline-flex items-center px-2 py-1 rounded-md text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
                        >
                          {category === 'atendimento' ? 'Atendimento' : category === 'financeiro' ? 'Financeiro' : category === 'tecnico' ? 'Técnico' : 'Outros'}
                          <button
                            type="button"
                            onClick={() => {
                              const newValues = (reportConfig.filters.category || []).filter(v => v !== category)
                              setReportConfig(prev => ({
                                ...prev,
                                filters: { ...prev.filters, category: newValues }
                              }))
                            }}
                            className="ml-1 text-green-500 hover:text-green-700"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Prioridade */}
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Prioridade
                  </label>
                  <Select
                    value={reportConfig.filters.priority?.[0] || ""}
                    onValueChange={(value) => {
                      const currentValues = reportConfig.filters.priority || []
                      const newValues = currentValues.includes(value)
                        ? currentValues.filter(v => v !== value)
                        : [...currentValues, value]
                      setReportConfig(prev => ({
                        ...prev,
                        filters: { ...prev.filters, priority: newValues }
                      }))
                    }}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={<ExclamationCircleIcon className="h-4 w-4" />}
                    >
                      <SelectValue placeholder="Selecionar prioridade..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="baixa">Baixa</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="alta">Alta</SelectItem>
                      <SelectItem value="critica">Crítica</SelectItem>
                    </SelectContent>
                  </Select>
                  {(reportConfig.filters.priority?.length || 0) > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {reportConfig.filters.priority?.map(priority => (
                        <span
                          key={priority}
                          className={`inline-flex items-center px-2 py-1 rounded-md text-xs ${
                            priority === 'critica'
                              ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                              : priority === 'alta'
                              ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300'
                              : priority === 'media'
                              ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300'
                              : 'bg-gray-100 dark:bg-gray-900/30 text-gray-700 dark:text-gray-300'
                          }`}
                        >
                          {priority === 'baixa' ? 'Baixa' : priority === 'media' ? 'Média' : priority === 'alta' ? 'Alta' : 'Crítica'}
                          <button
                            type="button"
                            onClick={() => {
                              const newValues = (reportConfig.filters.priority || []).filter(v => v !== priority)
                              setReportConfig(prev => ({
                                ...prev,
                                filters: { ...prev.filters, priority: newValues }
                              }))
                            }}
                            className="ml-1 hover:opacity-70"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Resumo da Geração */}
        {reportConfig.reportTypes.length > 0 && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
              </div>
              <div>
                <h4 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                  Resumo da Geração
                </h4>
                <div className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                  <p>Você está gerando <strong>{reportConfig.reportTypes.length}</strong> tipo(s) de relatório em formato <strong>{reportConfig.format.toUpperCase()}</strong>.</p>
                  <p className="mt-1">
                    Relatórios selecionados: {reportConfig.reportTypes.map(type => getReportTypeTitle(type)).join(', ')}
                  </p>
                  {(reportConfig.dateRange.start || reportConfig.dateRange.end) && (
                    <p className="mt-1">
                      Período: {reportConfig.dateRange.start?.toLocaleDateString() || 'Início'} até {reportConfig.dateRange.end?.toLocaleDateString() || 'Hoje'}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}