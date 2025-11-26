import { useState } from 'react'
import {
  CheckCircleIcon,
  ClockIcon,
  ExclamationCircleIcon,
  PlayIcon,
  PauseIcon,
  XCircleIcon
} from '@heroicons/react/24/solid'

export type StatusType = 'active' | 'inactive' | 'pending' | 'processing' | 'completed' | 'error' | 'cancelled'

interface LiveStatusBadgeProps {
  entityId: string
  entityType: 'complaint' | 'document' | 'nps' | 'user' | 'course'
  initialStatus: StatusType
  size?: 'sm' | 'md' | 'lg'
  showLabel?: boolean
  className?: string
}

const statusConfig = {
  active: {
    label: 'Ativo',
    color: 'bg-green-100 text-green-800',
    icon: CheckCircleIcon,
    iconColor: 'text-green-600'
  },
  inactive: {
    label: 'Inativo',
    color: 'bg-gray-100 text-gray-800',
    icon: PauseIcon,
    iconColor: 'text-gray-600'
  },
  pending: {
    label: 'Pendente',
    color: 'bg-yellow-100 text-yellow-800',
    icon: ClockIcon,
    iconColor: 'text-yellow-600'
  },
  processing: {
    label: 'Processando',
    color: 'bg-blue-100 text-blue-800',
    icon: PlayIcon,
    iconColor: 'text-blue-600'
  },
  completed: {
    label: 'Concluído',
    color: 'bg-green-100 text-green-800',
    icon: CheckCircleIcon,
    iconColor: 'text-green-600'
  },
  error: {
    label: 'Erro',
    color: 'bg-red-100 text-red-800',
    icon: ExclamationCircleIcon,
    iconColor: 'text-red-600'
  },
  cancelled: {
    label: 'Cancelado',
    color: 'bg-gray-100 text-gray-800',
    icon: XCircleIcon,
    iconColor: 'text-gray-600'
  }
}

const sizeConfig = {
  sm: {
    badge: 'px-2 py-1 text-xs',
    icon: 'w-3 h-3'
  },
  md: {
    badge: 'px-2.5 py-1 text-sm',
    icon: 'w-4 h-4'
  },
  lg: {
    badge: 'px-3 py-1.5 text-sm',
    icon: 'w-5 h-5'
  }
}

export function LiveStatusBadge({
  entityId,
  entityType,
  initialStatus,
  size = 'md',
  showLabel = true,
  className = ''
}: LiveStatusBadgeProps) {
  const [currentStatus] = useState<StatusType>(initialStatus)
  const [isUpdating] = useState(false)

  // Real-time updates removed - status will update on page refresh

  const config = statusConfig[currentStatus]
  const sizeClasses = sizeConfig[size]
  const IconComponent = config.icon

  return (
    <div className={`
      inline-flex items-center gap-1.5 font-medium rounded-full border transition-all duration-300
      ${config.color}
      ${sizeClasses.badge}
      ${isUpdating ? 'animate-pulse scale-105' : ''}
      ${className}
    `}>
      <IconComponent className={`${sizeClasses.icon} ${config.iconColor}`} />

      {showLabel && (
        <span className="font-medium">
          {config.label}
        </span>
      )}

      {/* Update animation overlay */}
      {isUpdating && (
        <div className="absolute inset-0 bg-white bg-opacity-50 rounded-full animate-pulse" />
      )}
    </div>
  )
}

// Complaint-specific status badge
export function ComplaintStatusBadge({
  complaintId,
  initialStatus,
  size = 'md'
}: {
  complaintId: string
  initialStatus: 'ABERTA' | 'EM_ANALISE' | 'RESOLVIDA' | 'ENCERRADA'
  size?: 'sm' | 'md' | 'lg'
}) {
  const statusMap: Record<string, StatusType> = {
    'ABERTA': 'pending',
    'EM_ANALISE': 'processing',
    'RESOLVIDA': 'completed',
    'ENCERRADA': 'inactive'
  }

  return (
    <LiveStatusBadge
      entityId={complaintId}
      entityType="complaint"
      initialStatus={statusMap[initialStatus]}
      size={size}
    />
  )
}

// Document-specific status badge
export function DocumentStatusBadge({
  documentId,
  initialStatus,
  size = 'md'
}: {
  documentId: string
  initialStatus: 'DRAFT' | 'SENT' | 'SIGNED' | 'COMPLETED' | 'EXPIRED'
  size?: 'sm' | 'md' | 'lg'
}) {
  const statusMap: Record<string, StatusType> = {
    'DRAFT': 'inactive',
    'SENT': 'pending',
    'SIGNED': 'processing',
    'COMPLETED': 'completed',
    'EXPIRED': 'error'
  }

  return (
    <LiveStatusBadge
      entityId={documentId}
      entityType="document"
      initialStatus={statusMap[initialStatus]}
      size={size}
    />
  )
}

// User status badge (online/offline)
export function UserStatusBadge({
  userId,
  initialStatus,
  size = 'md'
}: {
  userId: string
  initialStatus: 'online' | 'away' | 'busy' | 'offline'
  size?: 'sm' | 'md' | 'lg'
}) {
  const statusMap: Record<string, StatusType> = {
    'online': 'active',
    'away': 'pending',
    'busy': 'processing',
    'offline': 'inactive'
  }

  return (
    <LiveStatusBadge
      entityId={userId}
      entityType="user"
      initialStatus={statusMap[initialStatus]}
      size={size}
      showLabel={false}
    />
  )
}