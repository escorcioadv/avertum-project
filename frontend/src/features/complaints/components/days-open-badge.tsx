import { ClockIcon } from '@heroicons/react/24/outline'

interface DaysOpenBadgeProps {
  createdAt: string
  size?: 'sm' | 'md'
}

export const DaysOpenBadge: React.FC<DaysOpenBadgeProps> = ({ createdAt, size = 'sm' }) => {
  const daysOpen = Math.floor(
    (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)
  )

  const getColor = (): string => {
    if (daysOpen === 0) return 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
    if (daysOpen <= 2) return 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300'
    if (daysOpen <= 7) return 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300'
    if (daysOpen <= 14) return 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300'
    return 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
  }

  const sizeClasses = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1'

  return (
    <div
      className={`flex items-center gap-0.5 rounded font-medium ${getColor()} ${sizeClasses}`}
      role="status"
      aria-label={`Reclamação aberta há ${daysOpen} dias`}
    >
      <ClockIcon className="h-3 w-3" aria-hidden="true" />
      <span>{daysOpen}d</span>
    </div>
  )
}
