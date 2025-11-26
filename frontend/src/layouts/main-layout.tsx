import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Footer } from '../components/footer'
import { Navigation } from '../components/navigation'

interface MainLayoutProps {
  children: ReactNode
  showNavigation?: boolean
  showFooter?: boolean
  className?: string
}

export function MainLayout({
  children,
  showNavigation = true,
  showFooter = true,
  className = '',
}: MainLayoutProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-screen bg-white dark:bg-zinc-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen bg-white dark:bg-zinc-950 ${className}`}>
      {showNavigation && <Navigation />}

      <main className={showNavigation ? 'pt-16' : ''}>{children}</main>

      {showFooter && <Footer />}
    </div>
  )
}
