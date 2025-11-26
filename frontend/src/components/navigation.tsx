import {
  Bars3Icon,
  ChevronDownIcon,
  MoonIcon,
  SunIcon,
  UserCircleIcon,
} from '@heroicons/react/24/outline'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { useTheme } from '../contexts/theme-context'
import { UserMenu } from './user-menu'

interface NavigationProps {
  onMenuClick?: () => void
}

export function Navigation({ onMenuClick }: NavigationProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const { isAuthenticated, user } = useAuth()
  const { isDarkMode, toggleTheme } = useTheme()

  return (
    <header className="fixed top-0 left-0 right-0 z-40 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
        <div className="h-16 flex items-center justify-end pr-4">
          {/* Right side actions - Agrupamento limpo dos ícones à direita */}
          <div className="flex items-center gap-1">
              {isAuthenticated ? (
                <>
                  {/* Dark mode toggle */}
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-2 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    aria-label="Toggle dark mode"
                  >
                    {isDarkMode ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
                  </button>

                  {/* User menu */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                      className="flex items-center gap-2 py-2 pl-2 pr-0 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    >
                      <UserCircleIcon className="h-6 w-6" />
                      <span className="hidden md:block text-sm font-medium">{user?.name}</span>
                      <ChevronDownIcon className="h-4 w-4" />
                    </button>

                    {isUserMenuOpen && <UserMenu onClose={() => setIsUserMenuOpen(false)} />}
                  </div>

                  {/* Mobile menu button */}
                  <button
                    type="button"
                    onClick={onMenuClick}
                    className="lg:hidden p-2 pr-0 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    aria-label="Abrir menu"
                    title="Menu"
                  >
                    <Bars3Icon className="h-6 w-6" />
                  </button>
                </>
              ) : (
                <>
                  {/* Dark mode toggle para usuários não autenticados */}
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="p-2 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                    aria-label="Toggle dark mode"
                  >
                    {isDarkMode ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
                  </button>

                  <Link
                    to="/login"
                    className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors font-medium"
                  >
                    Entrar
                  </Link>
                  <Link to="/register" className="btn-gradient">
                    Cadastrar Clínica
                  </Link>
                </>
              )}
          </div>
        </div>
    </header>
  )
}
