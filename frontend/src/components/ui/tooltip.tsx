import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { memo } from 'react'

interface TooltipProps {
  children: React.ReactNode
  content: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  delayDuration?: number
  className?: string
}

const TooltipComponent = ({
  children,
  content,
  side = 'top',
  align = 'center',
  delayDuration = 200,
  className = '',
}: TooltipProps) => {
  return (
    <TooltipPrimitive.Provider delayDuration={delayDuration}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>
          {children}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal container={document.body}>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={5}
            className={`
              z-50 overflow-hidden rounded-lg bg-gray-900 dark:bg-gray-700 px-3 py-1.5
              text-xs text-white shadow-md animate-in fade-in-0 zoom-in-95
              data-[state=closed]:animate-out data-[state=closed]:fade-out-0
              data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2
              data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2
              data-[side=top]:slide-in-from-bottom-2 ${className}
            `}
          >
            {content}
            <TooltipPrimitive.Arrow className="fill-gray-900 dark:fill-gray-700" />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}

export const Tooltip = memo(TooltipComponent)

// Simple tooltip without Radix (fallback)
interface SimpleTooltipProps {
  children: React.ReactNode
  text: string
  position?: 'top' | 'bottom' | 'left' | 'right'
}

const SimpleTooltipComponent = ({
  children,
  text,
  position = 'top',
}: SimpleTooltipProps) => {
  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  }

  return (
    <div className="relative group inline-block">
      {children}
      <div
        className={`
          absolute ${positionClasses[position]} w-max max-w-xs
          px-3 py-1.5 text-xs text-white bg-gray-900 dark:bg-gray-700
          rounded-lg shadow-lg pointer-events-none
          opacity-0 group-hover:opacity-100 transition-opacity duration-200
          z-50
        `}
        role="tooltip"
      >
        {text}
      </div>
    </div>
  )
}

export const SimpleTooltip = memo(SimpleTooltipComponent)
