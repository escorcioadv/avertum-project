import { Dialog, Transition } from '@headlessui/react'
import {
  AcademicCapIcon,
  ArrowLeftOnRectangleIcon,
  Bars3Icon,
  BuildingOfficeIcon,
  ChartBarIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  HomeIcon,
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline'
import { Fragment, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { AdminHeader } from '../components/admin-header'

interface AdminLayoutProps {
  children: React.ReactNode
  title?: string
  subtitle?: string
}

const adminNavigation = [
  {
    name: 'Dashboard Admin',
    href: '/admin',
    icon: HomeIcon,
    description: 'Visão geral do sistema',
  },
  {
    name: 'Gestão de Clínicas',
    href: '/admin/tenants',
    icon: BuildingOfficeIcon,
    description: 'Gerenciar clínicas do sistema',
  },
  {
    name: 'Configuração de Planos',
    href: '/admin/plans',
    icon: Cog6ToothIcon,
    description: 'Gerenciar planos e preços',
  },
  {
    name: 'Gestão de Templates',
    href: '/admin/templates',
    icon: DocumentTextIcon,
    description: 'Gerenciar templates de documentos',
  },
  {
    name: 'Gestão Educacional',
    href: '/admin/education',
    icon: AcademicCapIcon,
    description: 'Cursos e conteúdo educacional',
  },
  {
    name: 'Logs e Auditoria',
    href: '/admin/audit',
    icon: ClockIcon,
    description: 'Logs de sistema e auditoria',
  },
  {
    name: 'Métricas de Uso',
    href: '/admin/usage',
    icon: ChartBarIcon,
    description: 'Gráficos e relatórios de uso',
  },
  {
    name: 'Configurações',
    href: '/admin/settings',
    icon: Cog6ToothIcon,
    description: 'Configurações do sistema e integrações',
  },
]

function AdminSidebarContent({
  onClose,
  isCollapsed,
  onToggleCollapse
}: {
  onClose: () => void
  isCollapsed: boolean
  onToggleCollapse: () => void
}) {
  const location = useLocation()
  const { user, logout } = useAuth()

  const isCurrentPage = (href: string) => {
    if (href === '/admin') {
      return location.pathname === href
    }
    return location.pathname.startsWith(href)
  }

  // Função para obter as iniciais do usuário
  const getInitials = (name: string = '') => {
    const parts = name.trim().split(' ')
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  return (
    <div className="flex flex-col h-full">
      {/* Sidebar header */}
      <div className={`flex items-center px-4 py-4 border-b border-gray-200 dark:border-gray-700 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
        {isCollapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex items-center justify-center p-2 hover:opacity-80 transition-opacity"
            aria-label="Expandir sidebar"
          >
            <svg width="32" height="32" viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="256" cy="256" r="200" fill="none" stroke="#1e40af" strokeWidth="40"/>
              <circle cx="256" cy="256" r="140" fill="none" stroke="#1e40af" strokeWidth="40"/>
              <circle cx="256" cy="256" r="80" fill="none" stroke="#1e40af" strokeWidth="40"/>
              <path d="M 256 336 L 196 396 A 200 200 0 0 0 316 396 L 256 336 Z" fill="#10b981"/>
              <path d="M 256 276 L 216 316 A 140 140 0 0 0 296 316 L 256 276 Z" fill="#1e40af"/>
              <path d="M 256 216 L 236 236 A 80 80 0 0 0 276 236 L 256 216 Z" fill="#10b981"/>
            </svg>
          </button>
        ) : (
          <Link
            to="/admin"
            className="flex items-center space-x-3 hover:opacity-80 transition-opacity"
            onClick={onClose}
          >
            <img
              src="/logo.png"
              alt="Avertum Logo"
              className="h-8 w-auto"
            />
          </Link>
        )}
        {!isCollapsed && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:block p-2 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Recolher sidebar"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-2 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        <div className="space-y-1">
          {adminNavigation.map((item) => {
            const Icon = item.icon
            const current = isCurrentPage(item.href)

            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={onClose}
                title={isCollapsed ? item.name : undefined}
                className={`group flex items-center ${isCollapsed ? 'justify-center' : ''} px-3 py-2 text-sm font-medium rounded-md transition-colors ${current ? 'nav-link-active' : 'nav-link-inactive'
                  }`}
              >
                <Icon
                  className={`${isCollapsed ? '' : 'mr-3'} h-5 w-5 flex-shrink-0 ${current
                    ? 'text-primary-500'
                    : 'text-gray-400 group-hover:text-gray-500 dark:group-hover:text-gray-300'
                    }`}
                />
                {!isCollapsed && (
                  <div className="flex-1">
                    <div className="font-medium">{item.name}</div>
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Sidebar footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-3">
            {/* Avatar com iniciais */}
            <div className="flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-primary-600 dark:bg-primary-500 flex items-center justify-center">
                <span className="text-sm font-medium text-white">
                  {getInitials(user?.name || user?.email || 'U')}
                </span>
              </div>
            </div>

            {/* Botão de sair */}
            <button
              type="button"
              onClick={logout}
              className="flex-shrink-0 p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Sair"
              title="Sair"
            >
              <ArrowLeftOnRectangleIcon className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {/* Avatar com iniciais */}
            <div className="flex-shrink-0">
              <div className="w-10 h-10 rounded-full bg-primary-600 dark:bg-primary-500 flex items-center justify-center">
                <span className="text-sm font-medium text-white">
                  {getInitials(user?.name || user?.email || 'U')}
                </span>
              </div>
            </div>

            {/* Nome e email */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {user?.name || 'Usuário'}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {user?.email || ''}
              </p>
            </div>

            {/* Botão de sair */}
            <button
              type="button"
              onClick={logout}
              className="flex-shrink-0 p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-label="Sair"
              title="Sair"
            >
              <ArrowLeftOnRectangleIcon className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export function AdminLayout({ children, title, subtitle }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const location = useLocation()
  const isAdminSection = location.pathname.startsWith('/admin')

  const handleToggleCollapse = () => {
    setIsCollapsed(!isCollapsed)
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Admin Header - fixed at top */}
      <AdminHeader onMenuClick={() => setSidebarOpen(true)} />

      {/* Mobile sidebar */}
      <Transition.Root show={sidebarOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50 lg:hidden" onClose={setSidebarOpen}>
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-300"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-gray-900/80" />
          </Transition.Child>

          <div className="fixed inset-0 flex">
            <Transition.Child
              as={Fragment}
              enter="transition ease-in-out duration-300 transform"
              enterFrom="-translate-x-full"
              enterTo="translate-x-0"
              leave="transition ease-in-out duration-300 transform"
              leaveFrom="translate-x-0"
              leaveTo="-translate-x-full"
            >
              <Dialog.Panel className="relative mr-16 flex w-full max-w-xs flex-1">
                <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white dark:bg-gray-900 shadow-xl">
                  <AdminSidebarContent
                    onClose={() => setSidebarOpen(false)}
                    isCollapsed={false}
                    onToggleCollapse={handleToggleCollapse}
                  />
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition.Root>

      {/* Desktop sidebar */}
      <div className={`hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:flex-col transition-all duration-300 ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}>
        <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
          <AdminSidebarContent
            onClose={() => setSidebarOpen(false)}
            isCollapsed={isCollapsed}
            onToggleCollapse={handleToggleCollapse}
          />
        </div>
      </div>

      <div className={`transition-all duration-300 pt-16 ${isCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        {/* Main content */}
        <main className="py-8">
          <div className="px-4 sm:px-6 lg:px-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}