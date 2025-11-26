import { Dialog, Transition } from '@headlessui/react'
import {
  AcademicCapIcon,
  BellIcon,
  BuildingOfficeIcon,
  ChartBarIcon,
  ClipboardDocumentListIcon,
  CogIcon,
  CreditCardIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  HomeIcon,
  ShieldCheckIcon,
  UsersIcon,
  XMarkIcon,
  ArrowLeftOnRectangleIcon,
  UserCircleIcon,
  ChevronLeftIcon,
} from '@heroicons/react/24/outline'
import { Fragment, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../contexts/auth-context'
import { complaintService } from '../services/complaint'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

interface NavigationItem {
  name: string
  href: string
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>
  description: string
  badge?: string
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const location = useLocation()
  const { user, logout, isAuthenticated } = useAuth()
  const [isCollapsed, setIsCollapsed] = useState(false)

  const toggleCollapse = () => {
    setIsCollapsed(!isCollapsed)
  }

  // Detect if user is a patient (based on role)
  const isPatient = user?.role === 'PACIENTE' || user?.role === 'paciente' || user?.email?.includes('paciente') || false

  // Fetch complaint stats to get open complaints count (only for clinic users)
  const { data: complaintStats } = useQuery({
    queryKey: ['complaint-stats'],
    queryFn: () => complaintService.getComplaintStats(),
    enabled: isAuthenticated && !isPatient, // Only fetch for authenticated clinic users
    refetchInterval: 60000, // Refresh every minute
    retry: false,
  })

  // Patient navigation - focused on patient needs
  const patientNavigation: NavigationItem[] = [
    {
      name: 'Portal do Paciente',
      href: '/patient',
      icon: HomeIcon,
      description: 'Sua área pessoal',
    },
    {
      name: 'Minhas Reclamações',
      href: '/patient/complaints',
      icon: ExclamationTriangleIcon,
      description: 'Suas reclamações',
    },
    {
      name: 'Minhas Avaliações',
      href: '/patient/feedback',
      icon: ChartBarIcon,
      description: 'Avalie nosso serviço',
    },
    {
      name: 'Perfil',
      href: '/profile',
      icon: UserCircleIcon,
      description: 'Meu perfil',
    },
  ]

  // Clinic/Staff navigation - full system access
  const clinicNavigation: NavigationItem[] = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: HomeIcon,
      description: 'Visão geral do sistema',
    },
    {
      name: 'Reclamações',
      href: '/complaints',
      icon: ExclamationTriangleIcon,
      description: 'Gestão de reclamações',
      badge: complaintStats?.openComplaints ? String(complaintStats.openComplaints) : undefined,
    },
    {
      name: 'Documentos',
      href: '/documents',
      icon: DocumentTextIcon,
      description: 'Biblioteca de documentos',
    },
    {
      name: 'NPS',
      href: '/nps',
      icon: ChartBarIcon,
      description: 'Pesquisas de satisfação',
    },
    {
      name: 'Treinamentos',
      href: '/training',
      icon: AcademicCapIcon,
      description: 'Cursos e certificações',
    },
    {
      name: 'Clientes',
      href: '/clients',
      icon: UsersIcon,
      description: 'Gestão de clientes',
    },
    {
      name: 'Relatórios',
      href: '/reports',
      icon: ClipboardDocumentListIcon,
      description: 'Relatórios e analytics',
    },
    {
      name: 'Notificações',
      href: '/notifications',
      icon: BellIcon,
      description: 'Central de notificações',
    },
    {
      name: 'Planos e Pagamentos',
      href: '/clinic/billing',
      icon: CreditCardIcon,
      description: 'Gerencie sua assinatura e pagamentos',
    },
    {
      name: 'Configurações',
      href: '/clinic/settings',
      icon: CogIcon,
      description: 'Configurações da clínica',
    },
  ]

  // Choose navigation based on user type
  const navigation = isPatient ? patientNavigation : clinicNavigation

  const adminNavigation: NavigationItem[] = [
    {
      name: 'Administração',
      href: '/admin',
      icon: ShieldCheckIcon,
      description: 'Painel administrativo',
    },
    {
      name: 'Clínica',
      href: '/tenant',
      icon: BuildingOfficeIcon,
      description: 'Configurações da clínica',
    },
    {
      name: 'Configurações',
      href: '/settings',
      icon: CogIcon,
      description: 'Configurações do sistema',
    },
  ]

  const isCurrentPage = (href: string) => {
    // For exact matches (like /patient), only match the exact path
    if (href === '/patient') {
      return location.pathname === href
    }
    // For sub-routes, use the original logic
    return location.pathname === href || location.pathname.startsWith(`${href}/`)
  }

  // Função para obter as iniciais do usuário
  const getInitials = (name: string = '') => {
    const parts = name.trim().split(' ')
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    }
    return name.substring(0, 2).toUpperCase()
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Sidebar header */}
      <div className={`flex items-center px-4 py-4 border-b border-gray-200 dark:border-gray-700 ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
        {isCollapsed ? (
          <button
            type="button"
            onClick={toggleCollapse}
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
            to={isPatient ? '/patient' : '/dashboard'}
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
              onClick={toggleCollapse}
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
        {/* Main navigation */}
        <div className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon
            const current = isCurrentPage(item.href)

            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={onClose}
                title={isCollapsed ? item.name : undefined}
                className={`group flex items-center ${isCollapsed ? 'justify-center' : ''} px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  current ? 'nav-link-active' : 'nav-link-inactive'
                }`}
              >
                <Icon
                  className={`${isCollapsed ? '' : 'mr-3'} h-5 w-5 flex-shrink-0 ${
                    current
                      ? 'text-primary-500'
                      : 'text-gray-400 group-hover:text-gray-500 dark:group-hover:text-gray-300'
                  }`}
                />
                {!isCollapsed && (
                  <>
                    <span className="flex-1">{item.name}</span>
                    {item.badge && (
                      <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </Link>
            )
          })}
        </div>

        {/* Admin navigation - only for super admins and not patients */}
        {(user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin') && !isPatient && (
          <div className="pt-6">
            {!isCollapsed && (
              <div className="px-3 mb-2">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Administração
                </h3>
              </div>
            )}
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
                    className={`group flex items-center ${isCollapsed ? 'justify-center' : ''} px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                      current ? 'nav-link-active' : 'nav-link-inactive'
                    }`}
                  >
                    <Icon
                      className={`${isCollapsed ? '' : 'mr-3'} h-5 w-5 flex-shrink-0 ${
                        current
                          ? 'text-primary-500'
                          : 'text-gray-400 group-hover:text-gray-500 dark:group-hover:text-gray-300'
                      }`}
                    />
                    {!isCollapsed && item.name}
                  </Link>
                )
              })}
            </div>
          </div>
        )}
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
              className="p-2 rounded-md text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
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

  return (
    <>
      {/* Mobile sidebar */}
      <Transition.Root show={isOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50 lg:hidden" onClose={onClose}>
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
                  <SidebarContent />
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition.Root>

      {/* Desktop sidebar */}
      <div className={`hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:flex-col transition-all duration-300 ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}>
        <div className="flex grow flex-col gap-y-5 overflow-y-auto bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
          <SidebarContent />
        </div>
      </div>
    </>
  )
}
