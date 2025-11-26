import {
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  ChartBarIcon,
  CheckCircleIcon,
  DocumentChartBarIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline'
import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { DashboardLayout } from '../layouts/dashboard-layout'
import type { ReportConfig, ReportFilters } from '../services/reports'
import { reportsService } from '../services/reports'

type ReportType = {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}

type ExportFormat = 'xlsx' | 'pdf'

const availableReports: ReportType[] = [
  {
    id: 'complaints',
    title: 'Relatório de Reclamações',
    description: 'Análise completa das reclamações recebidas',
    icon: ExclamationTriangleIcon,
    color: 'text-red-500'
  },
  {
    id: 'analytics',
    title: 'Relatório de Performance',
    description: 'Métricas de tempo de resposta e resolução',
    icon: ChartBarIcon,
    color: 'text-blue-500'
  },
  {
    id: 'nps',
    title: 'Relatório de Satisfação',
    description: 'Análise das pesquisas NPS e feedback',
    icon: CheckCircleIcon,
    color: 'text-green-500'
  },
  {
    id: 'documents',
    title: 'Relatório de Documentos',
    description: 'Status e métricas dos documentos jurídicos',
    icon: DocumentChartBarIcon,
    color: 'text-purple-500'
  },
  {
    id: 'education',
    title: 'Relatório de Treinamentos',
    description: 'Progresso e certificações da equipe',
    icon: ChartBarIcon,
    color: 'text-indigo-500'
  },
  {
    id: 'audit',
    title: 'Relatório de Compliance',
    description: 'Status de conformidade e auditoria',
    icon: CheckCircleIcon,
    color: 'text-emerald-500'
  }
]

export function ExportReportPage() {
  const navigate = useNavigate()
  const [isExporting, setIsExporting] = useState(false)
  const [selectedReport, setSelectedReport] = useState<string | null>(null)
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat | null>(null)

  const handleExportData = async () => {
    if (!selectedReport || !selectedFormat) {
      toast.error('Selecione um relatório e um formato')
      return
    }

    setIsExporting(true)
    try {
      const report = availableReports.find(r => r.id === selectedReport)

      if (!report) {
        toast.error('Relatório não encontrado')
        return
      }

      // ✅ Configurar relatório para geração
      const config: ReportConfig = {
        title: report.title,
        subtitle: report.description,
        format: selectedFormat === 'xlsx' ? 'excel' : selectedFormat,
        type: selectedReport as any,
        template: 'detailed',
        includeCharts: true,
        groupBy: 'status'
      }

      // Filtros (últimos 30 dias)
      const endDate = new Date()
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - 30)

      const filters: ReportFilters = {
        startDate,
        endDate
      }

      // ✅ Chamar service para gerar relatório
      const { blob, isEmpty } = await reportsService.generateReport({ config, filters })

      // ✅ Download do arquivo
      const fileName = `${report.title.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}`
      const extension = selectedFormat === 'xlsx' ? 'xlsx' : 'pdf'

      await reportsService.downloadReport(`${fileName}.${extension}`, blob)

      // ✅ Mostrar mensagem apropriada
      if (isEmpty) {
        toast('Não há dados', { icon: 'ℹ️' })
      } else {
        toast.success(`Relatório exportado em ${selectedFormat.toUpperCase()}!`)
      }

      // ✅ Navegar de volta após 1 segundo
      setTimeout(() => {
        navigate('/reports')
      }, 1000)
    } catch (error: any) {
      console.error('Error exporting data:', error)

      // ✅ Mensagem de erro mais específica
      // Não mostrar erro se for relatório vazio (isso não é erro)
      if (error.response?.status === 403) {
        toast.error('Você não tem permissão para gerar este relatório')
      } else if (error.response?.status === 404) {
        toast.error('Dados não encontrados para o relatório')
      } else if (error.message?.includes('empty') || error.response?.headers?.['x-report-empty']) {
        // Relatório vazio - não é erro
        toast('Não há dados', { icon: 'ℹ️' })
      } else {
        toast.error('Erro ao exportar dados. Tente novamente.')
      }
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto p-8">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="space-y-6 p-8">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Relatórios / Exportar</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <button
                      type="button"
                      onClick={() => navigate('/reports')}
                      className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                    >
                      <ArrowLeftIcon className="h-6 w-6" />
                    </button>
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <ArrowDownTrayIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Exportar Relatório</h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Selecione o relatório e o formato de exportação
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Select Report */}
              <div>
                <label className="block text-sm font-medium text-gray-900 dark:text-white mb-3">
                  Selecione o Relatório
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {availableReports.map((report) => (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => setSelectedReport(report.id)}
                      className={`text-left border rounded-lg p-4 transition-all ${
                        selectedReport === report.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500'
                          : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-700'
                      }`}
                    >
                      <div className="flex items-start space-x-3">
                        <div className={`flex-shrink-0 ${report.color}`}>
                          <report.icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                            {report.title}
                          </h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {report.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Select Format */}
              <div>
                <label className="block text-sm font-medium text-gray-900 dark:text-white mb-3">
                  Selecione o Formato
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedFormat('xlsx')}
                    className={`border rounded-lg p-6 transition-all ${
                      selectedFormat === 'xlsx'
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500'
                        : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-700'
                    }`}
                  >
                    <div className="text-center">
                      <DocumentChartBarIcon className="h-12 w-12 mx-auto text-green-600 dark:text-green-400" />
                      <h4 className="text-base font-medium text-gray-900 dark:text-white mt-3">Excel (.xlsx)</h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Planilha editável com dados estruturados</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedFormat('pdf')}
                    className={`border rounded-lg p-6 transition-all ${
                      selectedFormat === 'pdf'
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500'
                        : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-700'
                    }`}
                  >
                    <div className="text-center">
                      <DocumentChartBarIcon className="h-12 w-12 mx-auto text-red-600 dark:text-red-400" />
                      <h4 className="text-base font-medium text-gray-900 dark:text-white mt-3">PDF (.pdf)</h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Documento portátil para impressão</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-4 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => navigate('/reports')}
                  className="inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg py-3 px-6 ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={!selectedReport || !selectedFormat || isExporting}
                  className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-3 px-6 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExporting ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                      Exportando...
                    </>
                  ) : (
                    <>
                      <ArrowDownTrayIcon className="h-5 w-5" />
                      Exportar Relatório
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
