import { useDraggable } from '@dnd-kit/core'
import {
  ArrowsPointingOutIcon,
  CalendarIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  DocumentTextIcon,
  PaperClipIcon,
} from '@heroicons/react/24/outline'
import React, { useState } from 'react'
import type { Complaint } from '../../types'
import { ComplaintPriority, ComplaintType } from '../../types'
import { ChatModal } from './chat-modal'
import { SLAStatusBadge } from './components/sla-status-badge'

const priorityConfig = {
  [ComplaintPriority.BAIXA]: {
    label: 'Baixa',
    bg: 'bg-green-50 dark:bg-green-950/30',
    border: 'border-l-4 border-l-green-500 dark:border-l-green-400',
    badge: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
    icon: '●',
  },
  [ComplaintPriority.MEDIA]: {
    label: 'Média',
    bg: 'bg-yellow-50 dark:bg-yellow-950/30',
    border: 'border-l-4 border-l-yellow-500 dark:border-l-yellow-400',
    badge: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300',
    icon: '●',
  },
  [ComplaintPriority.ALTA]: {
    label: 'Alta',
    bg: 'bg-orange-50 dark:bg-orange-950/30',
    border: 'border-l-4 border-l-orange-500 dark:border-l-orange-400',
    badge: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
    icon: '●',
  },
  [ComplaintPriority.URGENTE]: {
    label: 'Urgente',
    bg: 'bg-red-50 dark:bg-red-950/30',
    border: 'border-l-4 border-l-red-500 dark:border-l-red-400',
    badge: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
    icon: '⚠',
  },
}

const typeLabels = {
  [ComplaintType.ATENDIMENTO]: 'Atendimento',
  [ComplaintType.FINANCEIRO]: 'Financeiro',
  [ComplaintType.TRATAMENTO]: 'Tratamento',
  [ComplaintType.ESTRUTURA]: 'Estrutura',
  [ComplaintType.GERAL]: 'Geral',
}

interface ComplaintCardV2Props {
  complaint: Complaint
  isDragging?: boolean
  onOpenDetail?: (complaintId: string) => void
  unreadCount?: number
}

const calculateTimeRemaining = (deadline: string): string => {
  const now = new Date()
  const deadlineDate = new Date(deadline)
  const diffMs = deadlineDate.getTime() - now.getTime()

  if (diffMs < 0) {
    return 'Vencido'
  }

  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const days = Math.floor(hours / 24)

  if (hours < 24) {
    return `${hours}h restantes`
  }

  return `${days}d restantes`
}

export const ComplaintCardV2: React.FC<ComplaintCardV2Props> = React.memo(
  ({ complaint, isDragging = false, onOpenDetail, unreadCount = 0 }) => {
    const [isChatModalOpen, setIsChatModalOpen] = useState(false)
    const {
      attributes,
      listeners,
      setNodeRef,
      isDragging: dndIsDragging,
    } = useDraggable({
      id: complaint.id,
      data: {
        type: 'complaint',
        complaint,
      },
    })

    // Quando arrastando, o card original fica invisível (DragOverlay assume)
    const style = {
      opacity: dndIsDragging ? 0 : 1,
    }

    const formatDate = (dateString: string) => {
      return new Date(dateString).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      })
    }

    const hasAttachments = complaint.attachments && complaint.attachments.length > 0
    const config = priorityConfig[complaint.priority]
    // Calcular status SLA em tempo real, ignorando o flag do backend
    const isViolated = complaint.slaDeadline
      ? new Date() >= new Date(complaint.slaDeadline)
      : false

    // Truncar descrição para 20 caracteres
    const truncatedDescription = complaint.description.length > 20
      ? `${complaint.description.substring(0, 20)}...`
      : complaint.description

    return (
      <div
        ref={setNodeRef}
        style={style}
        {...listeners}
        {...attributes}
        className={`
          bg-white dark:bg-gray-800
          rounded-lg
          p-0
          border border-gray-200 dark:border-gray-700
          shadow-sm hover:shadow-md
          hover:border-gray-300 dark:hover:border-gray-600
          transition-shadow duration-200
          cursor-grab active:cursor-grabbing
          ${isViolated
            ? 'border-2 border-red-500 dark:border-red-400 bg-red-50/50 dark:bg-red-950/30'
            : ''
          }
          text-left w-full
        `}
      >
        <div className="p-2.5">
          {/* HEADER */}
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                  {complaint.protocol}
                </span>
                {complaint.slaDeadline && <SLAStatusBadge complaint={complaint} size="sm" />}
              </div>
              <h3 className={`text-sm font-semibold ${isViolated ? 'text-red-700 dark:text-red-300' : 'text-gray-900 dark:text-white'} line-clamp-1 leading-snug`}>
                {complaint.title || truncatedDescription}
              </h3>
            </div>

            {/* Priority Badge (right) */}
            <span
              className={`
                inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ml-2 flex-shrink-0
                ${config.badge}
              `}
              role="status"
              aria-label={`Prioridade: ${config.label}`}
            >
              <span className="mr-1">{config.icon}</span>
              {config.label}
            </span>
          </div>

          {/* METADATA */}
          <div className="space-y-1.5 mb-2">
            {/* Type */}
            <div className={`flex items-center gap-1.5 text-xs ${isViolated ? 'text-red-700 dark:text-red-300' : 'text-gray-600 dark:text-gray-300'}`}>
              <DocumentTextIcon className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500 flex-shrink-0" />
              <span>{typeLabels[complaint.type] || 'Geral'}</span>
            </div>
          </div>

          {/* FOOTER */}
          <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-1.5">
              {/* Deadline or Created Date */}
              <div className="flex items-center text-[10px] text-gray-500 dark:text-gray-400">
                <CalendarIcon className="h-3 w-3 mr-0.5" />
                <span>{formatDate(complaint.slaDeadline || complaint.createdAt)}</span>
              </div>

              {/* Time Remaining Badge */}
              {complaint.slaDeadline && (
                <div className="flex items-center gap-0.5 rounded font-medium bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-[10px] px-1.5 py-0.5">
                  <ClockIcon className="h-3 w-3" />
                  <span>{calculateTimeRemaining(complaint.slaDeadline)}</span>
                </div>
              )}

              {/* Attachments */}
              {hasAttachments && (
                <div className="flex items-center text-[10px] text-gray-500 dark:text-gray-400">
                  <PaperClipIcon className="h-3 w-3 mr-0.5" />
                  <span>{complaint.attachments?.length}</span>
                </div>
              )}
            </div>

            {/* Action buttons - Right side */}
            <div className="flex items-center gap-1">
              {/* Chat Button */}
              <button
                type="button"
                data-no-dnd="true"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsChatModalOpen(true)
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="relative p-1 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                title="Chat com paciente"
                aria-label="Abrir chat com paciente"
              >
                <ChatBubbleLeftIcon className="h-3.5 w-3.5 text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Expand Button */}
              {onOpenDetail && (
                <button
                  type="button"
                  data-no-dnd="true"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenDetail(complaint.id)
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="p-1 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors"
                  title="Ver detalhes completos"
                  aria-label="Abrir modal com detalhes completos da reclamação"
                >
                  <ArrowsPointingOutIcon className="h-3.5 w-3.5 text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Chat Modal */}
        <ChatModal
          isOpen={isChatModalOpen}
          onClose={() => setIsChatModalOpen(false)}
          complaintId={complaint.id}
          complaintProtocol={complaint.protocol}
          patientName={complaint.patientName}
        />
      </div>
    )
  }
)

ComplaintCardV2.displayName = 'ComplaintCardV2'

export default ComplaintCardV2
