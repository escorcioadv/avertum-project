import {
  CategoryScale,
  Chart as ChartJS,
  type ChartOptions,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type React from 'react'
import { Line } from 'react-chartjs-2'

import type { NPSDailyData, NPSMonthlyData } from '../../types'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

interface NPSEvolutionChartProps {
  data: NPSMonthlyData[] | NPSDailyData[]
  type: 'monthly' | 'daily'
  showResponseVolume?: boolean
  height?: number
  className?: string
}

export const NPSEvolutionChart: React.FC<NPSEvolutionChartProps> = ({
  data,
  type,
  showResponseVolume = true,
  height = 400,
  className = '',
}) => {
  // Prepare chart data
  const labels = data.map((item) => {
    const dateStr = type === 'monthly' ? `${(item as NPSMonthlyData).month}-01` : (item as NPSDailyData).date
    const date = parseISO(dateStr)
    return type === 'monthly'
      ? format(date, 'MMM yyyy', { locale: ptBR })
      : format(date, 'dd/MM', { locale: ptBR })
  })

  const npsScores = data.map((item) => item.npsScore)
  const averageScores = data.map((item) => item.averageScore)
  const responseVolumes = data.map((item) => item.totalResponses)

  // Create gradient for NPS line
  const createGradient = (ctx: CanvasRenderingContext2D) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 400)
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.3)')
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.05)')
    return gradient
  }

  const chartData = {
    labels,
    datasets: [
      {
        label: 'NPS Score',
        data: npsScores,
        borderColor: '#10b981',
        backgroundColor: (context: { chart: { ctx: CanvasRenderingContext2D } }) => {
          const canvas = context.chart.ctx
          if (!canvas) return '#10b981'
          return createGradient(canvas)
        },
        borderWidth: 3,
        pointBackgroundColor: '#10b981',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 6,
        pointHoverRadius: 8,
        fill: true,
        tension: 0.4,
        yAxisID: 'y',
      },
      {
        label: 'Nota Média',
        data: averageScores,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        pointBackgroundColor: '#3b82f6',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: false,
        tension: 0.4,
        yAxisID: 'y1',
      },
      ...(showResponseVolume
        ? [
            {
              label: 'Volume de Respostas',
              data: responseVolumes,
              borderColor: '#8b5cf6',
              backgroundColor: 'rgba(139, 92, 246, 0.1)',
              borderWidth: 2,
              pointBackgroundColor: '#8b5cf6',
              pointBorderColor: '#ffffff',
              pointBorderWidth: 2,
              pointRadius: 3,
              pointHoverRadius: 5,
              fill: false,
              tension: 0.4,
              yAxisID: 'y2',
            },
          ]
        : []),
    ],
  }

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      title: {
        display: true,
        text: `Evolução NPS - ${type === 'monthly' ? 'Mensal' : 'Diária'}`,
        font: {
          size: 16,
          weight: 'bold',
        },
        color: '#374151',
      },
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 20,
        },
      },
      tooltip: {
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        titleColor: '#374151',
        bodyColor: '#374151',
        borderColor: '#d1d5db',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12,
        displayColors: true,
        callbacks: {
          title: (context) => {
            const index = context[0].dataIndex
            const item = data[index]
            const dateStr = type === 'monthly' ? `${(item as NPSMonthlyData).month}-01` : (item as NPSDailyData).date
            const date = parseISO(dateStr)
            return type === 'monthly'
              ? format(date, 'MMMM yyyy', { locale: ptBR })
              : format(date, "dd 'de' MMMM yyyy", { locale: ptBR })
          },
          label: (context) => {
            const datasetLabel = context.dataset.label
            const value = context.parsed.y

            if (datasetLabel === 'NPS Score') {
              return `${datasetLabel}: ${value}`
            } else if (datasetLabel === 'Nota Média') {
              return `${datasetLabel}: ${value.toFixed(1)}`
            } else if (datasetLabel === 'Volume de Respostas') {
              return `${datasetLabel}: ${value} respostas`
            }
            return `${datasetLabel}: ${value}`
          },
          afterBody: (context) => {
            const index = context[0].dataIndex
            const item = data[index] as NPSMonthlyData
            if (item.promoters !== undefined) {
              return [
                '',
                `Promotores: ${item.promoters}`,
                `Neutros: ${item.neutrals}`,
                `Detratores: ${item.detractors}`,
              ]
            }
            return []
          },
        },
      },
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: type === 'monthly' ? 'Mês' : 'Data',
        },
        grid: {
          display: false,
        },
      },
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: {
          display: true,
          text: 'NPS Score',
        },
        min: -100,
        max: 100,
        grid: {
          color: 'rgba(0, 0, 0, 0.1)',
        },
        ticks: {
          callback: (value) => `${value}`,
        },
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: {
          display: true,
          text: 'Nota Média (0-10)',
        },
        min: 0,
        max: 10,
        grid: {
          display: false,
        },
        ticks: {
          callback: (value) => `${value}`,
        },
      },
      ...(showResponseVolume
        ? {
            y2: {
              type: 'linear',
              display: false,
              position: 'right',
              min: 0,
              grid: {
                display: false,
              },
            },
          }
        : {}),
    },
    elements: {
      point: {
        hoverBorderWidth: 3,
      },
    },
    animation: {
      duration: 2000,
      easing: 'easeInOutQuart',
    },
  }

  // Add NPS benchmark lines
  const _addBenchmarkLines = () => {
    if (!chartData.datasets[0]) return

    const _benchmarks = [
      { value: 50, label: 'Excelente', color: '#10b981' },
      { value: 0, label: 'Zona Neutra', color: '#6b7280' },
      { value: -50, label: 'Crítico', color: '#ef4444' },
    ]

    // This would require additional Chart.js plugins for annotation
    // For now, we'll show these in the legend or as separate visual indicators
  }

  return (
    <div className={`bg-white p-6 rounded-lg shadow ${className}`}>
      <div style={{ height: `${height}px` }}>
        <Line data={chartData} options={options} />
      </div>

      {/* Benchmark Information */}
      <div className="mt-4 grid grid-cols-3 gap-4 text-center text-sm">
        <div className="p-2 bg-red-50 rounded">
          <div className="font-semibold text-red-600">Crítico</div>
          <div className="text-red-500">NPS &lt; 0</div>
        </div>
        <div className="p-2 bg-yellow-50 rounded">
          <div className="font-semibold text-yellow-600">Zona de Melhoria</div>
          <div className="text-yellow-500">0 ≤ NPS &lt; 50</div>
        </div>
        <div className="p-2 bg-green-50 rounded">
          <div className="font-semibold text-green-600">Excelente</div>
          <div className="text-green-500">NPS ≥ 50</div>
        </div>
      </div>

      {/* Key Insights */}
      {data.length >= 2 && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-semibold text-gray-900 mb-2">Insights</h4>
          <div className="space-y-1 text-sm text-gray-600">
            {(() => {
              const latest = data[data.length - 1]
              const previous = data[data.length - 2]
              const scoreDiff = latest.npsScore - previous.npsScore
              const responseDiff = latest.totalResponses - previous.totalResponses

              return (
                <>
                  <div className="flex items-center">
                    <div
                      className={`w-2 h-2 rounded-full mr-2 ${scoreDiff > 0 ? 'bg-green-500' : scoreDiff < 0 ? 'bg-red-500' : 'bg-gray-500'}`}
                    ></div>
                    <span>
                      NPS {scoreDiff > 0 ? 'aumentou' : scoreDiff < 0 ? 'diminuiu' : 'manteve-se'}
                      {scoreDiff !== 0 && ` ${Math.abs(scoreDiff)} pontos`} no último período
                    </span>
                  </div>
                  <div className="flex items-center">
                    <div
                      className={`w-2 h-2 rounded-full mr-2 ${responseDiff > 0 ? 'bg-blue-500' : responseDiff < 0 ? 'bg-orange-500' : 'bg-gray-500'}`}
                    ></div>
                    <span>
                      Volume de respostas{' '}
                      {responseDiff > 0 ? 'aumentou' : responseDiff < 0 ? 'diminuiu' : 'manteve-se'}
                      {responseDiff !== 0 && ` em ${Math.abs(responseDiff)} respostas`}
                    </span>
                  </div>
                </>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}
