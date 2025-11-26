import { useDroppable } from '@dnd-kit/core'
import { InboxIcon } from '@heroicons/react/24/outline'
import React from 'react'
import type { Complaint, ComplaintStatus } from '../../types'
import ComplaintCardV2 from './complaint-card-v2'

const statusConfig = {
  ABERTA: {
    label: 'Aberta',
    accent: 'bg-blue-500',
    badge: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    ringColor: 'ring-blue-500',
    text: 'text-gray-900 dark:text-gray-100',
  },
  EM_ANALISE: {
    label: 'Em Análise',
    accent: 'bg-amber-500',
    badge: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    ringColor: 'ring-amber-500',
    text: 'text-gray-900 dark:text-gray-100',
  },
  RESOLVIDA: {
    label: 'Resolvida',
    accent: 'bg-emerald-500',
    badge: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    ringColor: 'ring-emerald-500',
    text: 'text-gray-900 dark:text-gray-100',
  },
  ENCERRADA: {
    label: 'Encerrada',
    accent: 'bg-gray-400',
    badge: 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700',
    ringColor: 'ring-gray-400',
    text: 'text-gray-900 dark:text-gray-100',
  },
}

interface KanbanColumnProps {
  status: ComplaintStatus
  complaints: Complaint[]
  title?: string
  onOpenDetail?: (complaintId: string) => void
  getUnreadCount?: (complaintId: string) => number
}

export const KanbanColumn: React.FC<KanbanColumnProps> = React.memo(({
  status,
  complaints,
  title,
  onOpenDetail,
  getUnreadCount,
}) => {
  const { isOver, setNodeRef } = useDroppable({
    id: status,
    data: {
      type: 'column',
      status,
    },
  })

  const config = statusConfig[status]
  const totalComplaints = complaints.length

  return (
    <div
      ref={setNodeRef}
      className={`
        relative
        flex flex-col h-full
        bg-white/80 dark:bg-gray-800/80
        backdrop-blur-sm
        rounded-xl
        border border-gray-200/50 dark:border-gray-700/50
        shadow-lg shadow-gray-200/50 dark:shadow-none
        overflow-hidden
        transition-all duration-200
        ${isOver ? `ring-2 ${config.ringColor}` : ''}
      `}
    >
      {/* Header Minimalista Moderno */}
      <div className="
        flex items-center justify-between
        px-4 py-3
        bg-gradient-to-r from-gray-50 to-transparent dark:from-gray-900/50
        border-b border-gray-200 dark:border-gray-700
      ">
        <div className="flex items-center gap-2.5">
          {/* Accent Line Vertical */}
          <div className={`w-1 h-6 rounded-full ${config.accent}`} />

          <h3 className={`font-semibold text-sm ${config.text}`}>
            {title || config.label}
          </h3>

          {/* Badge Moderno com Outline */}
          <span className={`text-xs font-medium px-2 py-0.5 rounded-md ${config.badge}`}>
            {totalComplaints}
          </span>
        </div>
      </div>

      {/* Área de Cards - Clean com Gradiente Sutil */}
      <div
        className="
          flex-1 overflow-y-auto
          p-3 space-y-2.5
          bg-gradient-to-b from-transparent to-gray-50/30 dark:to-gray-900/30
          scroll-area
        "
      >
        {complaints.map((complaint) => (
          <ComplaintCardV2
            key={complaint.id}
            complaint={complaint}
            onOpenDetail={onOpenDetail}
            unreadCount={getUnreadCount ? getUnreadCount(complaint.id) : 0}
          />
        ))}

        {/* Empty State Moderno */}
        {complaints.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full p-8">
            <div className="
              w-16 h-16 rounded-full
              bg-gray-100 dark:bg-gray-800
              flex items-center justify-center
              mb-4
            ">
              <InboxIcon className="w-8 h-8 text-gray-400 dark:text-gray-600" />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
              Nenhuma reclamação
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-600">
              {config.label.toLowerCase()}
            </p>
          </div>
        )}
      </div>

      {/* Overlay quando isOver */}
      {isOver && (
        <div className={`
          absolute inset-0
          bg-blue-500/5
          border-2 border-blue-500 border-dashed
          rounded-xl
          pointer-events-none
        `} />
      )}
    </div>
  )
})

KanbanColumn.displayName = 'KanbanColumn'

export default KanbanColumn
