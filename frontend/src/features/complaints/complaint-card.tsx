import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  CalendarIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  EyeSlashIcon,
  PaperClipIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import React from 'react'
import { ComplaintStatusBadge } from '../../components/ui/live-status-badge'
import type { Complaint } from '../../types'
import { ComplaintPriority, ComplaintType } from '../../types'

const priorityConfig = {
  [ComplaintPriority.BAIXA]: {
    label: 'Baixa',
    color: 'text-green-600 bg-green-100',
    icon: '●',
  },
  [ComplaintPriority.MEDIA]: {
    label: 'Média',
    color: 'text-yellow-600 bg-yellow-100',
    icon: '●',
  },
  [ComplaintPriority.ALTA]: {
    label: 'Alta',
    color: 'text-orange-600 bg-orange-100',
    icon: '●',
  },
  [ComplaintPriority.URGENTE]: {
    label: 'Urgente',
    color: 'text-red-600 bg-red-100',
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

interface ComplaintCardProps {
  complaint: Complaint
  isDragging?: boolean
  isExpanded?: boolean
  onToggleExpand?: (complaintId: string) => void
}

export const ComplaintCard: React.FC<ComplaintCardProps> = React.memo(({
  complaint,
  isDragging = false,
  isExpanded = false,
  onToggleExpand,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: dndIsDragging,
  } = useSortable({
    id: complaint.id,
    data: {
      type: 'complaint',
      complaint,
    },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    })
  }

  const daysSinceCreated = Math.floor(
    (Date.now() - new Date(complaint.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  )

  // Calcular status SLA em tempo real, ignorando o flag do backend
  const isOverdue = complaint.slaDeadline
    ? new Date() >= new Date(complaint.slaDeadline)
    : false
  const hasAttachments = complaint.attachments && complaint.attachments.length > 0

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`
        bg-white dark:bg-gray-800 rounded-lg border shadow-sm hover:shadow-md transition-shadow duration-200 cursor-grab
        ${dndIsDragging || isDragging
          ? 'opacity-80 cursor-grabbing'
          : ''}
        ${isOverdue ? 'border-l-4 border-l-red-500 dark:border-l-red-400' : 'border-gray-200 dark:border-gray-700'}
        text-left w-full
      `}
    >
      <div className="p-3">
        {/* Header */}
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-[10px] font-mono text-gray-500 dark:text-gray-400">{complaint.protocol}</span>
              {isOverdue && (
                <ExclamationTriangleIcon className="h-3.5 w-3.5 text-red-500 dark:text-red-400" title="SLA violado" />
              )}
            </div>
            <h3 className="text-xs font-semibold text-gray-900 dark:text-white line-clamp-2 leading-tight">
              {complaint.title || `${complaint.description.substring(0, 50)}...`}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 ml-2 flex-shrink-0">
            {/* Eye Button */}
            {onToggleExpand && (
              <button
                type="button"
                data-no-dnd="true"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleExpand(complaint.id)
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                title={isExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
              >
                {isExpanded ? (
                  <EyeSlashIcon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                ) : (
                  <EyeIcon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                )}
              </button>
            )}

            {/* Priority Badge */}
            <span
              className={`
              inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium
              ${priorityConfig[complaint.priority].color}
            `}
            >
              <span className="mr-0.5">{priorityConfig[complaint.priority].icon}</span>
              {priorityConfig[complaint.priority].label}
            </span>
          </div>
        </div>

        {/* Info Row */}
        <div className="space-y-1.5 mb-2">
          {/* Patient */}
          <div className="flex items-center gap-1.5">
            <UserIcon className="h-3 w-3 text-gray-400 dark:text-gray-500 flex-shrink-0" />
            <span className="text-[11px] text-gray-600 dark:text-gray-300 truncate">{complaint.patientName}</span>
          </div>

          {/* Type */}
          <div className="flex items-center gap-1.5">
            <DocumentTextIcon className="h-3 w-3 text-gray-400 dark:text-gray-500 flex-shrink-0" />
            <span className="text-[11px] text-gray-600 dark:text-gray-300">
              {typeLabels[complaint.type] || 'Geral'}
            </span>
          </div>

          {/* Assignee */}
          {complaint.assigneeName && (
            <div className="flex items-center gap-1.5">
              <div className="w-4 h-4 bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                  {complaint.assigneeName.charAt(0).toUpperCase()}
                </span>
              </div>
              <span className="text-[11px] text-gray-600 dark:text-gray-300 truncate">{complaint.assigneeName}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2">
            {/* Created Date */}
            <div className="flex items-center text-[10px] text-gray-500 dark:text-gray-400">
              <CalendarIcon className="h-3 w-3 mr-0.5" />
              <span>{formatDate(complaint.createdAt)}</span>
            </div>

            {/* Days Open */}
            <div className="flex items-center text-[10px] text-gray-500 dark:text-gray-400">
              <ClockIcon className="h-3 w-3 mr-0.5" />
              <span>{daysSinceCreated}d</span>
            </div>

            {/* Attachments */}
            {hasAttachments && (
              <div className="flex items-center text-[10px] text-gray-500 dark:text-gray-400">
                <PaperClipIcon className="h-3 w-3 mr-0.5" />
                <span>{complaint.attachments?.length}</span>
              </div>
            )}
          </div>

          {/* SLA Indicator */}
          {complaint.slaDeadline && (
            <div
              className={`
              text-[10px] px-1.5 py-0.5 rounded font-medium
              ${isOverdue ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200' : 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200'}
            `}
            >
              {isOverdue ? 'Vencido' : 'OK'}
            </div>
          )}
        </div>

        {/* Expanded Details Section */}
        <div
          className={`
            overflow-hidden transition-all duration-300 ease-in-out
            ${isExpanded ? 'max-h-[1000px] opacity-100 mt-3' : 'max-h-0 opacity-0'}
          `}
        >
          <div className="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-3">
            {/* Description */}
            <div>
              <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                <DocumentTextIcon className="h-3.5 w-3.5" />
                Descrição Completa
              </h4>
              <p className="text-[11px] text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                {complaint.description}
              </p>
            </div>

            {/* Timeline Preview */}
            {complaint.actions && complaint.actions.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                  <ClockIcon className="h-3.5 w-3.5" />
                  Últimas Ações ({Math.min(3, complaint.actions.length)})
                </h4>
                <div className="space-y-1.5">
                  {complaint.actions.slice(0, 3).map((action) => (
                    <div key={action.id} className="flex items-start gap-1.5 text-[11px]">
                      <span className="text-gray-400 dark:text-gray-500">•</span>
                      <div className="flex-1">
                        <span className="text-gray-600 dark:text-gray-400">
                          {new Date(action.createdAt).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="text-gray-500 dark:text-gray-500 mx-1">-</span>
                        <span className="text-gray-700 dark:text-gray-300">
                          {action.message || action.type.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Attachments */}
            {hasAttachments && (
              <div>
                <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
                  <PaperClipIcon className="h-3.5 w-3.5" />
                  Anexos ({complaint.attachments?.length})
                </h4>
                <div className="space-y-1">
                  {complaint.attachments?.map((attachment) => (
                    <div key={attachment.id} className="flex items-center gap-1.5 text-[11px]">
                      <PaperClipIcon className="h-3 w-3 text-gray-400 dark:text-gray-500" />
                      <span className="text-gray-700 dark:text-gray-300 truncate flex-1">
                        {attachment.originalName}
                      </span>
                      <span className="text-gray-500 dark:text-gray-400">
                        ({(attachment.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Additional Info */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              {complaint.assigneeName && (
                <div>
                  <span className="text-[10px] text-gray-500 dark:text-gray-400">Responsável:</span>
                  <p className="text-[11px] text-gray-700 dark:text-gray-300 font-medium">
                    {complaint.assigneeName}
                  </p>
                </div>
              )}
              {complaint.slaDeadline && (
                <div>
                  <span className="text-[10px] text-gray-500 dark:text-gray-400">Prazo SLA:</span>
                  <p className={`text-[11px] font-medium ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                    {new Date(complaint.slaDeadline).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

ComplaintCard.displayName = 'ComplaintCard'

export default ComplaintCard
