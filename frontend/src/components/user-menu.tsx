import {
  ArrowRightOnRectangleIcon,
  BuildingOfficeIcon,
  CogIcon,
  ShieldCheckIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'

interface UserMenuProps {
  onClose: () => void
}

export function UserMenu({ onClose }: UserMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const { user, tenant, logout } = useAuth()

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [onClose])

  const handleLogout = async () => {
    await logout()
    onClose()
  }

  // Check if user is a patient
  const isPatient = user?.role === 'PACIENTE' || user?.role === 'paciente' || user?.email?.includes('paciente') || false

  // Check if user is a super admin
  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin'

  const menuItems = isPatient
    ? [
        {
          name: 'Meu Perfil',
          href: '/profile',
          icon: UserIcon,
          description: 'Gerenciar informações pessoais',
        },
      ]
    : [] // All other users (including Super Admin) have no menu items - only logout

  return (
    <div
      ref={menuRef}
      className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-50"
    >
      {/* User info header */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="flex-shrink-0">
            <div className="h-10 w-10 bg-gradient-to-r from-primary-500 to-accent-500 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {user?.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
          </div>
        </div>

        {tenant && !isPatient && !isSuperAdmin && (
          <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center space-x-2">
              <BuildingOfficeIcon className="h-4 w-4 text-gray-400" />
              <span className="text-xs text-gray-600 dark:text-gray-400">{tenant.name}</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-100 dark:bg-primary-900/50 text-primary-800 dark:text-primary-200 capitalize">
                {tenant.plan}
              </span>
            </div>
          </div>
        )}

        {isSuperAdmin && (
          <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center space-x-2">
              <ShieldCheckIcon className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">Super Administrador</span>
            </div>
          </div>
        )}
      </div>

      {/* Menu items */}
      {menuItems.length > 0 && (
        <div className="py-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={onClose}
                className="flex items-center px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <Icon className="h-5 w-5 text-gray-400 mr-3" />
                <div>
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{item.description}</div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {/* Logout */}
      <div className="border-t border-gray-200 dark:border-gray-700 py-1">
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center w-full px-4 py-3 text-sm text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          <ArrowRightOnRectangleIcon className="h-5 w-5 mr-3" />
          <div className='flex flex-col items-start'>
            <div className="font-medium">Sair</div>
            <div className="text-xs text-red-500 dark:text-red-400">Encerrar sessão</div>
          </div>
        </button>
      </div>
    </div>
  )
}
