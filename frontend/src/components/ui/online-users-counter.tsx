import { UsersIcon } from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'

interface OnlineUsersIndicatorProps {
  className?: string
}

export function OnlineUsersIndicator({ className }: OnlineUsersIndicatorProps) {
  const [onlineUsers, setOnlineUsers] = useState(1)

  useEffect(() => {
    // Simulação de usuários online
    const interval = setInterval(() => {
      setOnlineUsers(Math.floor(Math.random() * 10) + 1)
    }, 30000) // Atualiza a cada 30 segundos

    return () => clearInterval(interval)
  }, [])

  return (
    <div className={`flex items-center space-x-1.5 text-sm text-gray-600 dark:text-gray-400 ${className || ''}`}>
      <UsersIcon className="h-4 w-4" />
      <span>{onlineUsers}</span>
      <div className="relative">
        <span className="absolute inline-flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
        </span>
      </div>
    </div>
  )
}