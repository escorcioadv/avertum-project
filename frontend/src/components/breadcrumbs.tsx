import { ChevronRightIcon, HomeIcon } from '@heroicons/react/20/solid'
import { Link, useLocation } from 'react-router-dom'

interface BreadcrumbItem {
  name: string
  href?: string
  current?: boolean
}

export function Breadcrumbs() {
  const location = useLocation()

  // Map of routes to breadcrumb names
  const routeNames: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/complaints': 'Reclamações',
    '/documents': 'Documentos',
    '/nps': 'NPS',
    '/training': 'Treinamentos',
    '/clients': 'Clientes',
    '/reports': 'Relatórios',
    '/notifications': 'Notificações',
    '/admin': 'Administração',
    '/tenant': 'Clínica',
    '/settings': 'Configurações',
    '/profile': 'Perfil',
  }

  // Generate breadcrumbs from current path
  const generateBreadcrumbs = (): BreadcrumbItem[] => {
    const pathSegments = location.pathname.split('/').filter(Boolean)
    const breadcrumbs: BreadcrumbItem[] = []

    // Always start with home
    breadcrumbs.push({
      name: 'Início',
      href: '/dashboard',
    })

    // Build breadcrumbs from path segments
    let currentPath = ''
    pathSegments.forEach((segment, index) => {
      currentPath += `/${segment}`
      const isLast = index === pathSegments.length - 1

      const name = routeNames[currentPath] || segment.charAt(0).toUpperCase() + segment.slice(1)

      breadcrumbs.push({
        name,
        href: isLast ? undefined : currentPath,
        current: isLast,
      })
    })

    return breadcrumbs
  }

  const breadcrumbs = generateBreadcrumbs()

  // Don't show breadcrumbs on home page
  if (location.pathname === '/dashboard') {
    return null
  }

  return (
    <nav className="flex" aria-label="Breadcrumb">
      <ol className="flex items-center space-x-2">
        {breadcrumbs.map((breadcrumb, index) => (
          <li key={breadcrumb.name}>
            <div className="flex items-center">
              {index > 0 && (
                <ChevronRightIcon
                  className="h-4 w-4 text-gray-400 mr-2 flex-shrink-0"
                  aria-hidden="true"
                />
              )}

              {breadcrumb.href ? (
                <Link
                  to={breadcrumb.href}
                  className="flex items-center text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                >
                  {index === 0 && <HomeIcon className="h-4 w-4 mr-1 flex-shrink-0" />}
                  {breadcrumb.name}
                </Link>
              ) : (
                <span
                  className="flex items-center text-sm font-medium text-gray-900 dark:text-white"
                  aria-current={breadcrumb.current ? 'page' : undefined}
                >
                  {index === 0 && <HomeIcon className="h-4 w-4 mr-1 flex-shrink-0" />}
                  {breadcrumb.name}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </nav>
  )
}
