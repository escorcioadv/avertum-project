import { DashboardLayout } from '@/layouts/dashboard-layout'
import { ClinicInfoSettings } from '@/components/clinic-info-settings'
import { useAuth } from '@/contexts/auth-context'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { CogIcon } from '@heroicons/react/24/outline'

export const ClinicSettingsPage = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // Verificar se usuário tem permissão (ADMIN ou SUPER_ADMIN)
    if (!user || !['ADMIN', 'SUPER_ADMIN'].includes(user.role.toUpperCase())) {
      navigate('/dashboard')
    }
  }, [user, navigate])

  if (!user) {
    return null
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="border-b border-gray-200 dark:border-gray-700 pb-6">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-primary-100 dark:bg-primary-900/20 rounded-lg">
              <CogIcon className="h-8 w-8 text-primary-600 dark:text-primary-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Configurações da Clínica
              </h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Gerencie as informações da sua clínica
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <ClinicInfoSettings />
      </div>
    </DashboardLayout>
  )
}
