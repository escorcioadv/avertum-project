import React from 'react'
import { clsx } from 'clsx'

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  size?: 'sm' | 'md' | 'lg'
  label?: string
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, size = 'md', label, checked, ...props }, ref) => {
    const sizes = {
      sm: {
        container: 'w-8 h-4',
        thumb: 'w-3 h-3',
        translate: 'translate-x-4',
      },
      md: {
        container: 'w-11 h-6',
        thumb: 'w-5 h-5',
        translate: 'translate-x-5',
      },
      lg: {
        container: 'w-14 h-7',
        thumb: 'w-6 h-6',
        translate: 'translate-x-7',
      },
    }

    const sizeConfig = sizes[size]

    return (
      <label className={clsx('inline-flex items-center cursor-pointer', className)}>
        <div className="relative">
          <input
            type="checkbox"
            className="sr-only peer"
            ref={ref}
            checked={checked}
            {...props}
          />
          <div
            className={clsx(
              'rounded-full transition-colors',
              sizeConfig.container,
              checked ? 'bg-primary-600' : 'bg-gray-200',
              'peer-focus:ring-2 peer-focus:ring-primary-500 peer-focus:ring-offset-2'
            )}
          />
          <div
            className={clsx(
              'absolute top-0.5 left-0.5 bg-white rounded-full transition-transform',
              sizeConfig.thumb,
              checked && sizeConfig.translate
            )}
          />
        </div>
        {label && <span className="ml-3 text-sm font-medium text-gray-700">{label}</span>}
      </label>
    )
  }
)

Switch.displayName = 'Switch'

export { Switch }