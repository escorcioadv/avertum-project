import { ArcElement, Chart as ChartJS, type ChartOptions, Legend, Tooltip } from 'chart.js'
import type React from 'react'
import { useEffect, useRef } from 'react'
import { Doughnut } from 'react-chartjs-2'

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend)

interface NPSScoreGaugeProps {
  score: number
  totalResponses: number
  size?: 'sm' | 'md' | 'lg'
  showAnimation?: boolean
  className?: string
}

export const NPSScoreGauge: React.FC<NPSScoreGaugeProps> = ({
  score,
  totalResponses,
  size = 'md',
  showAnimation = true,
  className = '',
}) => {
  const chartRef = useRef<ChartJS<'doughnut'> | null>(null)

  // Normalize score to 0-100 range for gauge display
  const normalizedScore = Math.max(-100, Math.min(100, score))
  const gaugeValue = (normalizedScore + 100) / 2 // Convert -100/100 to 0/100

  const getScoreColor = (score: number) => {
    if (score >= 50) return '#10b981' // green
    if (score >= 0) return '#f59e0b' // yellow
    return '#ef4444' // red
  }

  const getScoreLabel = (score: number) => {
    if (score >= 70) return 'Excelente'
    if (score >= 50) return 'Bom'
    if (score >= 30) return 'Razoável'
    if (score >= 0) return 'Precisa Melhorar'
    return 'Crítico'
  }

  const sizeConfig = {
    sm: { width: 200, height: 150, fontSize: '14px', titleSize: '18px' },
    md: { width: 250, height: 180, fontSize: '16px', titleSize: '24px' },
    lg: { width: 300, height: 220, fontSize: '18px', titleSize: '28px' },
  }

  const config = sizeConfig[size]
  const scoreColor = getScoreColor(normalizedScore)

  const data = {
    datasets: [
      {
        data: [gaugeValue, 100 - gaugeValue],
        backgroundColor: [scoreColor, '#f3f4f6'],
        borderColor: [scoreColor, '#e5e7eb'],
        borderWidth: 2,
        cutout: '75%',
        rotation: -90,
        circumference: 180,
      },
    ],
  }

  const options: ChartOptions<'doughnut'> = {
    responsive: false,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: false,
      },
    },
    animation: showAnimation
      ? {
          animateRotate: true,
          animateScale: false,
          duration: 2000,
          easing: 'easeOutQuart',
        }
      : false,
    elements: {
      arc: {
        borderWidth: 0,
      },
    },
  }

  // Custom plugin to draw text in center
  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return

    const drawCenterText = () => {
      const ctx = chart.ctx
      const centerX = chart.width / 2
      const centerY = chart.height / 2 + 20

      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'

      // Draw main score
      ctx.fillStyle = scoreColor
      ctx.font = `bold ${config.titleSize} Arial`
      ctx.fillText(score.toString(), centerX, centerY - 10)

      // Draw label
      ctx.fillStyle = '#6b7280'
      ctx.font = `${config.fontSize} Arial`
      ctx.fillText(getScoreLabel(normalizedScore), centerX, centerY + 25)

      // Draw response count
      ctx.fillStyle = '#9ca3af'
      ctx.font = `12px Arial`
      ctx.fillText(`${totalResponses} respostas`, centerX, centerY + 45)

      ctx.restore()
    }

    // Override the draw method to include our custom text
    const originalDraw = chart.draw
    chart.draw = function () {
      originalDraw.call(this)
      drawCenterText()
    }

    return () => {
      chart.draw = originalDraw
    }
  }, [score, totalResponses, normalizedScore, scoreColor, config, size])

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative">
        <div style={{ width: config.width, height: config.height }}>
          <Doughnut
            ref={chartRef}
            data={data}
            options={options}
            width={config.width}
            height={config.height}
          />
        </div>

        {/* Gauge Scale */}
        <div className="absolute bottom-0 left-0 right-0">
          <div className="flex justify-between text-xs text-gray-500 px-4">
            <span>-100</span>
            <span>0</span>
            <span>100</span>
          </div>
        </div>
      </div>

      {/* Score Interpretation */}
      <div className="mt-4 text-center max-w-xs">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: scoreColor }} />
          <span className="text-sm font-medium text-gray-700">NPS Score: {score}</span>
        </div>

        <p className="text-xs text-gray-500 leading-relaxed">
          {score >= 50 && 'Seus clientes são promotores ativos! Continue o excelente trabalho.'}
          {score >= 0 &&
            score < 50 &&
            'Há espaço para melhorias. Foque em converter neutros em promotores.'}
          {score < 0 && 'Atenção necessária. Priorize reduzir detratores e melhorar a experiência.'}
        </p>
      </div>
    </div>
  )
}
