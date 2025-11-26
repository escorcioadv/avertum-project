import { memo } from 'react'

interface SkeletonProps {
  className?: string
  variant?: 'text' | 'circular' | 'rectangular' | 'rounded'
  width?: string | number
  height?: string | number
  animation?: 'pulse' | 'wave' | 'none'
}

const SkeletonComponent = ({
  className = '',
  variant = 'text',
  width,
  height,
  animation = 'pulse',
}: SkeletonProps) => {
  const baseClasses = 'bg-gray-200 dark:bg-gray-700'

  const animationClasses = {
    pulse: 'animate-pulse',
    wave: 'animate-[wave_2s_ease-in-out_infinite]',
    none: '',
  }

  const variantClasses = {
    text: 'rounded h-4',
    circular: 'rounded-full',
    rectangular: '',
    rounded: 'rounded-lg',
  }

  const style: React.CSSProperties = {}
  if (width) style.width = typeof width === 'number' ? `${width}px` : width
  if (height) style.height = typeof height === 'number' ? `${height}px` : height

  return (
    <div
      className={`${baseClasses} ${variantClasses[variant]} ${animationClasses[animation]} ${className}`}
      style={style}
      aria-label="Loading..."
      role="status"
    >
      <span className="sr-only">Loading...</span>
    </div>
  )
}

export const Skeleton = memo(SkeletonComponent)

// Specialized skeleton components
export const CardSkeleton = memo(() => (
  <div className="bg-white dark:bg-gray-800 rounded-xl p-6 ring-1 ring-gray-200 dark:ring-gray-700 space-y-4">
    <div className="flex items-center justify-between">
      <Skeleton width={120} height={24} variant="rounded" />
      <Skeleton width={80} height={32} variant="rounded" />
    </div>
    <Skeleton width="100%" height={16} variant="rounded" />
    <Skeleton width="80%" height={16} variant="rounded" />
    <Skeleton width="60%" height={16} variant="rounded" />
  </div>
))

CardSkeleton.displayName = 'CardSkeleton'

export const TableRowSkeleton = memo(() => (
  <tr className="animate-pulse">
    <td className="px-6 py-4">
      <Skeleton width={16} height={16} variant="rectangular" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={100} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={150} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={80} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={80} height={24} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={60} height={24} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={100} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={80} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={120} height={16} variant="rounded" />
    </td>
    <td className="px-6 py-4">
      <Skeleton width={24} height={24} variant="circular" />
    </td>
  </tr>
))

TableRowSkeleton.displayName = 'TableRowSkeleton'

export const KanbanCardSkeleton = memo(() => (
  <div className="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-sm ring-1 ring-gray-200 dark:ring-gray-700 space-y-3">
    <div className="flex items-center justify-between">
      <Skeleton width={80} height={20} variant="rounded" />
      <Skeleton width={60} height={20} variant="rounded" />
    </div>
    <Skeleton width="100%" height={16} variant="rounded" />
    <Skeleton width="80%" height={16} variant="rounded" />
    <div className="flex items-center justify-between pt-2">
      <Skeleton width={100} height={20} variant="rounded" />
      <Skeleton width={24} height={24} variant="circular" />
    </div>
  </div>
))

KanbanCardSkeleton.displayName = 'KanbanCardSkeleton'

export const ChartSkeleton = memo(() => (
  <div className="bg-white dark:bg-gray-900/50 rounded-xl p-6 ring-1 ring-gray-200/60 dark:ring-gray-700/60 space-y-4">
    <Skeleton width={200} height={24} variant="rounded" />
    <div className="h-72 flex items-end justify-between gap-2">
      {[40, 65, 80, 55, 90, 45, 70, 85].map((height, i) => (
        <Skeleton
          key={i}
          width="100%"
          height={`${height}%`}
          variant="rectangular"
          animation="wave"
        />
      ))}
    </div>
  </div>
))

ChartSkeleton.displayName = 'ChartSkeleton'

export const StatCardSkeleton = memo(() => (
  <div className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-900/20 dark:to-gray-800/20 rounded-lg p-5 ring-1 ring-gray-200 dark:ring-gray-700">
    <Skeleton width={120} height={16} variant="rounded" className="mb-2" />
    <Skeleton width={80} height={32} variant="rounded" className="mb-2" />
    <Skeleton width={150} height={12} variant="rounded" />
  </div>
))

StatCardSkeleton.displayName = 'StatCardSkeleton'
