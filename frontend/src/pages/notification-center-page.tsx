import { BellSlashIcon } from '@heroicons/react/24/outline'

// NotificationCenterPage - WebSocket removed
// Real-time notifications disabled for system stability
export default function NotificationCenterPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <BellSlashIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h2 className="mt-4 text-2xl font-bold text-gray-900">
            Central de Notificações Temporariamente Desabilitada
          </h2>
          <p className="mt-2 text-gray-600">
            As notificações em tempo real foram desabilitadas para melhorar a estabilidade do sistema.
          </p>
          <p className="mt-2 text-sm text-gray-500">
            Você ainda receberá notificações por email para eventos importantes.
          </p>
        </div>
      </div>
    </div>
  )
}
