import { ArcElement, Chart as ChartJS, type ChartOptions, Legend, Tooltip } from 'chart.js'
import type React from 'react'
import { Doughnut } from 'react-chartjs-2'
import { NPS_CATEGORY_CONFIG } from '../../types'

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend)

interface NPSDistributionChartProps {
  promoters: number
  neutrals: number
  detractors: number
  totalResponses: number
  showPercentages?: boolean
  size?: 'sm' | 'md' | 'lg'
  showLegend?: boolean
  className?: string
}

export const NPSDistributionChart: React.FC<NPSDistributionChartProps> = ({
  promoters,
  neutrals,
  detractors,
  totalResponses,
  showPercentages = true,
  size = 'md',
  showLegend = true,
  className = '',
}) => {
  const sizeConfig = {
    sm: { width: 200, height: 200 },
    md: { width: 250, height: 250 },
    lg: { width: 300, height: 300 },
  }

  const config = sizeConfig[size]

  // Calculate percentages
  const promoterPerc = totalResponses > 0 ? Math.round((promoters / totalResponses) * 100) : 0
  const neutralPerc = totalResponses > 0 ? Math.round((neutrals / totalResponses) * 100) : 0
  const detractorPerc = totalResponses > 0 ? Math.round((detractors / totalResponses) * 100) : 0

  const data = {
    labels: [
      `Promotores (${showPercentages ? `${promoterPerc}%` : promoters})`,
      `Neutros (${showPercentages ? `${neutralPerc}%` : neutrals})`,
      `Detratores (${showPercentages ? `${detractorPerc}%` : detractors})`,
    ],
    datasets: [
      {
        data: [promoters, neutrals, detractors],
        backgroundColor: [
          NPS_CATEGORY_CONFIG.promoter.color,
          NPS_CATEGORY_CONFIG.neutral.color,
          NPS_CATEGORY_CONFIG.detractor.color,
        ],
        borderColor: [
          NPS_CATEGORY_CONFIG.promoter.color,
          NPS_CATEGORY_CONFIG.neutral.color,
          NPS_CATEGORY_CONFIG.detractor.color,
        ],
        borderWidth: 2,
        hoverBackgroundColor: [
          `${NPS_CATEGORY_CONFIG.promoter.color}80`,
          `${NPS_CATEGORY_CONFIG.neutral.color}80`,
          `${NPS_CATEGORY_CONFIG.detractor.color}80`,
        ],
        hoverBorderWidth: 3,
      },
    ],
  }

  const options: ChartOptions<'doughnut'> = {
    responsive: false,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: showLegend,
        position: 'bottom',
        labels: {
          padding: 20,
          usePointStyle: true,
          pointStyle: 'circle',
          font: {
            size: size === 'lg' ? 14 : size === 'md' ? 12 : 10,
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const value = context.parsed
            const percentage = totalResponses > 0 ? Math.round((value / totalResponses) * 100) : 0
            return `${context.label}: ${value} (${percentage}%)`
          },
        },
      },
    },
    animation: {
      animateRotate: true,
      animateScale: true,
      duration: 1500,
      easing: 'easeOutQuart',
    },
    cutout: '40%',
  }

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div style={{ width: config.width, height: config.height }}>
        <Doughnut data={data} options={options} />
      </div>

      {/* Summary Statistics */}
      <div className="mt-4 w-full max-w-sm">
        <div className="grid grid-cols-3 gap-2 text-center">
          {/* Promoters */}
          <div
            className="p-3 rounded-lg"
            style={{ backgroundColor: NPS_CATEGORY_CONFIG.promoter.bgColor }}
          >
            <div
              className="text-2xl font-bold"
              style={{ color: NPS_CATEGORY_CONFIG.promoter.color }}
            >
              {promoters}
            </div>
            <div className="text-xs text-gray-600">Promotores</div>
            <div
              className="text-xs font-medium"
              style={{ color: NPS_CATEGORY_CONFIG.promoter.color }}
            >
              {promoterPerc}%
            </div>
          </div>

          {/* Neutrals */}
          <div
            className="p-3 rounded-lg"
            style={{ backgroundColor: NPS_CATEGORY_CONFIG.neutral.bgColor }}
          >
            <div
              className="text-2xl font-bold"
              style={{ color: NPS_CATEGORY_CONFIG.neutral.color }}
            >
              {neutrals}
            </div>
            <div className="text-xs text-gray-600">Neutros</div>
            <div
              className="text-xs font-medium"
              style={{ color: NPS_CATEGORY_CONFIG.neutral.color }}
            >
              {neutralPerc}%
            </div>
          </div>

          {/* Detractors */}
          <div
            className="p-3 rounded-lg"
            style={{ backgroundColor: NPS_CATEGORY_CONFIG.detractor.bgColor }}
          >
            <div
              className="text-2xl font-bold"
              style={{ color: NPS_CATEGORY_CONFIG.detractor.color }}
            >
              {detractors}
            </div>
            <div className="text-xs text-gray-600">Detratores</div>
            <div
              className="text-xs font-medium"
              style={{ color: NPS_CATEGORY_CONFIG.detractor.color }}
            >
              {detractorPerc}%
            </div>
          </div>
        </div>

        {/* Total Responses */}
        <div className="mt-3 text-center p-2 bg-gray-50 rounded-lg">
          <div className="text-lg font-semibold text-gray-900">{totalResponses}</div>
          <div className="text-xs text-gray-600">Total de Respostas</div>
        </div>

        {/* Quick Insights */}
        <div className="mt-3 text-xs text-gray-600 space-y-1">
          {promoterPerc > 50 && (
            <div className="flex items-center">
              <div className="w-2 h-2 rounded-full bg-green-500 mr-2"></div>
              <span>Maioria dos clientes são promotores</span>
            </div>
          )}
          {detractorPerc > 30 && (
            <div className="flex items-center">
              <div className="w-2 h-2 rounded-full bg-red-500 mr-2"></div>
              <span>Alto número de detratores - atenção necessária</span>
            </div>
          )}
          {neutralPerc > 40 && (
            <div className="flex items-center">
              <div className="w-2 h-2 rounded-full bg-yellow-500 mr-2"></div>
              <span>Muitos neutros - oportunidade de conversão</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
