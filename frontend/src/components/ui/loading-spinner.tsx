import { memo, useMemo } from 'react'

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  color?: 'primary' | 'white' | 'gray'
  className?: string
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
} as const

const colorClasses = {
  primary: 'border-primary-600',
  white: 'border-white',
  gray: 'border-gray-600',
} as const

const LoadingSpinnerComponent = ({
  size = 'md',
  color = 'primary',
  className = '',
}: LoadingSpinnerProps) => {
  const spinnerClasses = useMemo(
    () =>
      `animate-spin rounded-full border-2 border-t-transparent ${sizeClasses[size]} ${colorClasses[color]} ${className}`,
    [size, color, className]
  )
  return (
    <output className={spinnerClasses} aria-label="Loading">
      <span className="sr-only">Loading...</span>
    </output>
  )
}

// Memoize the component for performance optimization
export const LoadingSpinner = memo(LoadingSpinnerComponent)

const LoadingPageComponent = ({ message = 'Carregando...' }: { message?: string }) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <LoadingSpinner size="xl" />
      <p className="mt-4 text-gray-600 text-lg">{message}</p>
    </div>
  )
}

// Memoize the LoadingPage component too
export const LoadingPage = memo(LoadingPageComponent)
