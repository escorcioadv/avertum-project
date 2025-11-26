import { memo, useMemo } from 'react'
import type { ReactNode } from 'react'

interface MetricCardProps {
  title: string
  value: string | number
  change?: {
    value: string
    type: 'increase' | 'decrease' | 'neutral'
  }
  icon?: ReactNode
  description?: string
  className?: string
}

const MetricCardComponent = ({
  title,
  value,
  change,
  icon,
  description,
  className = '',
}: MetricCardProps) => {
  const changeStyles = useMemo(() => {
    if (!change) return null

    const getChangeColor = (type: string) => {
      switch (type) {
        case 'increase':
          return 'text-green-600 dark:text-green-400'
        case 'decrease':
          return 'text-red-600 dark:text-red-400'
        default:
          return 'text-gray-600 dark:text-gray-400'
      }
    }

    const getChangeIcon = (type: string) => {
      switch (type) {
        case 'increase':
          return '↗'
        case 'decrease':
          return '↘'
        default:
          return '→'
      }
    }

    return {
      color: getChangeColor(change.type),
      icon: getChangeIcon(change.type),
    }
  }, [change])

  return (
    <div className={`card-hover p-4 sm:p-6 ${className}`}>
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400 break-words">{title}</p>
          <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
          {description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 break-words">{description}</p>
          )}
          {change && changeStyles && (
            <div className={`flex items-center mt-2 text-xs sm:text-sm ${changeStyles.color}`}>
              <span className="mr-1 text-base sm:text-lg leading-none">{changeStyles.icon}</span>
              <span>{change.value}</span>
            </div>
          )}
        </div>
        {icon && (
          <div className="flex-shrink-0">
            <div className="p-2 sm:p-3 bg-primary-100 dark:bg-primary-900/50 rounded-lg">
              <div className="h-5 w-5 sm:h-6 sm:w-6 text-primary-600 dark:text-primary-400">{icon}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Memoize the component for performance optimization
export const MetricCard = memo(MetricCardComponent)
