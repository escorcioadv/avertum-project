import { ArrowLeftIcon } from '@heroicons/react/24/outline'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { Breadcrumbs } from '../components/breadcrumbs'
import { Navigation } from '../components/navigation'
import { Sidebar } from '../components/sidebar'

interface DashboardLayoutProps {
  children: ReactNode
  title?: ReactNode
  subtitle?: string
  actions?: ReactNode
  className?: string
  showBreadcrumbs?: boolean
  showBackButton?: boolean
  onBack?: () => void
  disableScroll?: boolean
}

export function DashboardLayout({
  children,
  title,
  subtitle,
  actions,
  className = '',
  showBreadcrumbs = true,
  showBackButton = false,
  onBack,
  disableScroll = false,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-950 overflow-x-hidden">
      <Navigation onMenuClick={() => setSidebarOpen(!sidebarOpen)} />

      <div className="flex pt-16 overflow-x-hidden">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className={`flex-1 lg:pl-64 overflow-x-hidden h-[calc(100vh-4rem)] ${disableScroll ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          <main className={`px-4 sm:px-6 lg:px-8 ${disableScroll ? '' : 'py-8'} ${className}`}>
            {/* Page header */}
            {(title || subtitle || actions || showBackButton) && (
              <div className="mb-8">
                {showBreadcrumbs && <Breadcrumbs />}

                <div className="mt-4 md:flex md:items-center md:justify-between">
                  <div className="min-w-0 flex-1 flex items-center gap-4">
                    {showBackButton && onBack && (
                      <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                        title="Voltar"
                      >
                        <ArrowLeftIcon className="h-6 w-6" />
                      </button>
                    )}
                    <div className="flex-1">
                      {title && (
                        <h1 className="text-2xl font-bold leading-7 text-gray-900 dark:text-white sm:truncate sm:text-3xl sm:tracking-tight">
                          {title}
                        </h1>
                      )}
                      {subtitle && (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>
                      )}
                    </div>
                  </div>

                  {actions && <div className="mt-4 flex md:ml-4 md:mt-0">{actions}</div>}
                </div>
              </div>
            )}

            {/* Page content */}
            <div className="fade-in">{children}</div>
          </main>
        </div>
      </div>
    </div>
  )
}
