import React, { useState, useEffect } from 'react'
import {
  ChartBarIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
  EyeIcon,
  CalendarDaysIcon
} from '@heroicons/react/24/outline'

interface AnalyticsMetric {
  id: string
  label: string
  value: string | number
  change: number
  changeType: 'positive' | 'negative' | 'neutral'
  icon: React.ReactNode
  trend: number[]
}

interface ChartData {
  labels: string[]
  datasets: Array<{
    label: string
    data: number[]
    backgroundColor?: string
    borderColor?: string
    fill?: boolean
  }>
}

interface AnalyticsData {
  kpis: AnalyticsMetric[]
  charts: {
    complaintsTimeline: ChartData
    npsEvolution: ChartData
    documentsCompletion: ChartData
    educationProgress: ChartData
  }
  insights: Array<{
    type: 'success' | 'warning' | 'error' | 'info'
    title: string
    description: string
    action?: string
  }>
}

const AdvancedAnalytics: React.FC = () => {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null)
  const [dateRange, setDateRange] = useState('30days')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedChart, setSelectedChart] = useState<string | null>(null)

  useEffect(() => {
    loadAnalyticsData()
  }, [dateRange])

  const loadAnalyticsData = async () => {
    setIsLoading(true)
    try {
      // Mock data - in real app, this would fetch from API
      const mockData: AnalyticsData = {
        kpis: [
          {
            id: 'complaints_total',
            label: 'Total de Reclamações',
            value: '1,247',
            change: 12.5,
            changeType: 'positive',
            icon: <ChartBarIcon className="w-6 h-6" />,
            trend: [45, 52, 48, 61, 42, 58, 65]
          },
          {
            id: 'resolution_time',
            label: 'Tempo Médio de Resolução',
            value: '3.2 dias',
            change: -8.3,
            changeType: 'positive',
            icon: <ArrowTrendingDownIcon className="w-6 h-6" />,
            trend: [28, 34, 31, 29, 26, 23, 19]
          },
          {
            id: 'nps_score',
            label: 'NPS Score',
            value: '76',
            change: 15.2,
            changeType: 'positive',
            icon: <ArrowTrendingUpIcon className="w-6 h-6" />,
            trend: [61, 63, 67, 69, 72, 74, 76]
          },
          {
            id: 'document_completion',
            label: 'Taxa de Conclusão de Docs',
            value: '94.2%',
            change: 4.1,
            changeType: 'positive',
            icon: <EyeIcon className="w-6 h-6" />,
            trend: [87, 89, 91, 92, 93, 93, 94]
          }
        ],
        charts: {
          complaintsTimeline: {
            labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'],
            datasets: [{
              label: 'Reclamações Recebidas',
              data: [65, 78, 82, 67, 89, 95],
              backgroundColor: 'rgba(59, 130, 246, 0.1)',
              borderColor: 'rgba(59, 130, 246, 1)',
              fill: true
            }, {
              label: 'Reclamações Resolvidas',
              data: [58, 72, 79, 71, 86, 92],
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              borderColor: 'rgba(16, 185, 129, 1)',
              fill: true
            }]
          },
          npsEvolution: {
            labels: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'],
            datasets: [{
              label: 'NPS Score',
              data: [61, 63, 67, 69, 72, 76],
              backgroundColor: 'rgba(168, 85, 247, 0.1)',
              borderColor: 'rgba(168, 85, 247, 1)',
              fill: true
            }]
          },
          documentsCompletion: {
            labels: ['Modelo A', 'Modelo B', 'Modelo C', 'Modelo D'],
            datasets: [{
              label: 'Taxa de Conclusão (%)',
              data: [94, 87, 96, 89],
              backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(251, 191, 36, 0.8)', 'rgba(34, 197, 94, 0.8)', 'rgba(251, 191, 36, 0.8)'] as any
            }]
          },
          educationProgress: {
            labels: ['Curso 1', 'Curso 2', 'Curso 3', 'Curso 4', 'Curso 5'],
            datasets: [{
              label: 'Progresso Médio (%)',
              data: [78, 85, 92, 67, 89],
              backgroundColor: 'rgba(239, 68, 68, 0.8)'
            }]
          }
        },
        insights: [
          {
            type: 'success',
            title: 'Melhoria no NPS',
            description: 'O NPS Score aumentou 15.2% no último período, indicando maior satisfação dos clientes.',
            action: 'Ver detalhes'
          },
          {
            type: 'warning',
            title: 'Prazo de Resolução',
            description: 'Algumas reclamações estão próximas do prazo SLA. Considere redistribuir a carga de trabalho.',
            action: 'Ver reclamações'
          },
          {
            type: 'info',
            title: 'Novo Padrão Identificado',
            description: 'IA identificou padrão em reclamações sobre horários de atendimento.',
            action: 'Analisar padrão'
          }
        ]
      }

      // Simulate API delay
      setTimeout(() => {
        setAnalyticsData(mockData)
        setIsLoading(false)
      }, 1000)

    } catch (error) {
      console.error('Error loading analytics:', error)
      setIsLoading(false)
    }
  }

  const MetricCard: React.FC<{ metric: AnalyticsMetric }> = ({ metric }) => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <div className="flex-shrink-0">
            <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center text-blue-600 dark:text-blue-400">
              {metric.icon}
            </div>
          </div>
          <div className="ml-4">
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400">{metric.label}</h3>
            <p className="text-2xl font-semibold text-gray-900 dark:text-gray-100">{metric.value}</p>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <div className={`flex items-center ${
            metric.changeType === 'positive'
              ? 'text-green-600 dark:text-green-400'
              : metric.changeType === 'negative'
                ? 'text-red-600 dark:text-red-400'
                : 'text-gray-600 dark:text-gray-400'
          }`}>
            {metric.changeType === 'positive' ? (
              <ArrowTrendingUpIcon className="w-4 h-4 mr-1" />
            ) : metric.changeType === 'negative' ? (
              <ArrowTrendingDownIcon className="w-4 h-4 mr-1" />
            ) : null}
            <span className="text-sm font-medium">{Math.abs(metric.change)}%</span>
          </div>

          <div className="mt-2">
            <MiniChart data={metric.trend} color={
              metric.changeType === 'positive' ? '#10b981' :
              metric.changeType === 'negative' ? '#ef4444' : '#6b7280'
            } />
          </div>
        </div>
      </div>
    </div>
  )

  const MiniChart: React.FC<{ data: number[], color: string }> = ({ data, color }) => (
    <svg width="60" height="20" viewBox="0 0 60 20">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        points={data.map((value, index) => {
          const x = (index / (data.length - 1)) * 60
          const y = 20 - (value / Math.max(...data)) * 20
          return `${x},${y}`
        }).join(' ')}
      />
    </svg>
  )

  const SimpleChart: React.FC<{
    data: ChartData,
    type: 'line' | 'bar',
    title: string,
    height?: number
  }> = ({ data, type, title, height = 300 }) => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 border border-gray-200 dark:border-gray-700">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{title}</h3>

      <div className="relative" style={{ height }}>
        <div className="absolute inset-0 flex items-end justify-between px-4 pb-8">
          {data.labels.map((label, index) => {
            const maxValue = Math.max(...data.datasets.flatMap(d => d.data))
            return (
              <div key={label} className="flex flex-col items-center">
                {data.datasets.map((dataset, dsIndex) => {
                  const value = dataset.data[index]
                  const heightPercent = (value / maxValue) * 80

                  return (
                    <div
                      key={dsIndex}
                      className={`w-8 ${type === 'bar' ? 'mr-1' : ''} mb-2`}
                      style={{
                        height: `${heightPercent}%`,
                        backgroundColor: dataset.backgroundColor || dataset.borderColor,
                        opacity: 0.8
                      }}
                      title={`${dataset.label}: ${value}`}
                    />
                  )
                })}
                <span className="text-xs text-gray-500 dark:text-gray-400 mt-2">{label}</span>
              </div>
            )
          })}
        </div>

        {/* Y-axis labels */}
        <div className="absolute left-0 top-0 h-full flex flex-col justify-between py-4">
          {[100, 75, 50, 25, 0].map(value => (
            <span key={value} className="text-xs text-gray-400">
              {Math.round((value / 100) * Math.max(...data.datasets.flatMap(d => d.data)))}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4">
        {data.datasets.map((dataset, index) => (
          <div key={index} className="flex items-center">
            <div
              className="w-3 h-3 rounded mr-2"
              style={{ backgroundColor: dataset.borderColor || dataset.backgroundColor }}
            />
            <span className="text-sm text-gray-600 dark:text-gray-400">{dataset.label}</span>
          </div>
        ))}
      </div>
    </div>
  )

  const InsightCard: React.FC<{ insight: AnalyticsData['insights'][0] }> = ({ insight }) => (
    <div className={`p-4 rounded-lg border-l-4 ${
      insight.type === 'success'
        ? 'bg-green-50 dark:bg-green-900/20 border-green-400'
        : insight.type === 'warning'
        ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-400'
        : insight.type === 'error'
        ? 'bg-red-50 dark:bg-red-900/20 border-red-400'
        : 'bg-blue-50 dark:bg-blue-900/20 border-blue-400'
    }`}>
      <h4 className={`font-medium ${
        insight.type === 'success'
          ? 'text-green-800 dark:text-green-200'
          : insight.type === 'warning'
          ? 'text-yellow-800 dark:text-yellow-200'
          : insight.type === 'error'
          ? 'text-red-800 dark:text-red-200'
          : 'text-blue-800 dark:text-blue-200'
      }`}>
        {insight.title}
      </h4>
      <p className={`mt-1 text-sm ${
        insight.type === 'success'
          ? 'text-green-700 dark:text-green-300'
          : insight.type === 'warning'
          ? 'text-yellow-700 dark:text-yellow-300'
          : insight.type === 'error'
          ? 'text-red-700 dark:text-red-300'
          : 'text-blue-700 dark:text-blue-300'
      }`}>
        {insight.description}
      </p>
      {insight.action && (
        <button className={`mt-2 text-sm font-medium ${
          insight.type === 'success'
            ? 'text-green-600 hover:text-green-500'
            : insight.type === 'warning'
            ? 'text-yellow-600 hover:text-yellow-500'
            : insight.type === 'error'
            ? 'text-red-600 hover:text-red-500'
            : 'text-blue-600 hover:text-blue-500'
        }`}>
          {insight.action} →
        </button>
      )}
    </div>
  )

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        </div>
      </div>
    )
  }

  if (!analyticsData) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400">Erro ao carregar dados de analytics</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Analytics Avançado
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Insights inteligentes sobre o desempenho da plataforma
          </p>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="appearance-none bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="7days">Últimos 7 dias</option>
              <option value="30days">Últimos 30 dias</option>
              <option value="90days">Últimos 90 dias</option>
              <option value="1year">Último ano</option>
            </select>
            <CalendarDaysIcon className="absolute right-2 top-2 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {analyticsData.kpis.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SimpleChart
          data={analyticsData.charts.complaintsTimeline}
          type="line"
          title="Timeline de Reclamações"
        />
        <SimpleChart
          data={analyticsData.charts.npsEvolution}
          type="line"
          title="Evolução do NPS"
        />
        <SimpleChart
          data={analyticsData.charts.documentsCompletion}
          type="bar"
          title="Taxa de Conclusão de Documentos"
        />
        <SimpleChart
          data={analyticsData.charts.educationProgress}
          type="bar"
          title="Progresso dos Cursos"
        />
      </div>

      {/* Insights */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 border border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
          Insights Inteligentes
        </h3>
        <div className="space-y-4">
          {analyticsData.insights.map((insight, index) => (
            <InsightCard key={index} insight={insight} />
          ))}
        </div>
      </div>
    </div>
  )
}

export default AdvancedAnalytics