import { BellIcon } from '@heroicons/react/24/outline'
import { Link } from 'react-router-dom'

// Notification bell component - WebSocket removed
// Notifications now load on click/navigation to /notifications page
export function NotificationBell() {
  return (
    <Link
      to="/notifications"
      className="relative p-2 text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 rounded-full"
      aria-label="Ver notificações"
    >
      <BellIcon className="h-6 w-6" aria-hidden="true" />
      <span className="sr-only">Ver notificações</span>
    </Link>
  )
}
