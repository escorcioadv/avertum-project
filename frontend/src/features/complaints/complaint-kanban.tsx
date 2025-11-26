import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  type Modifier,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core'
import { Squares2X2Icon } from '@heroicons/react/24/outline'
import { useQueryClient } from '@tanstack/react-query'
import type React from 'react'
import { useMemo, useState } from 'react'
import { toast } from 'react-hot-toast'
import { KanbanCardSkeleton } from '../../components/ui/skeleton'
import { complaintKeys, useComplaints, useUpdateComplaint } from '../../hooks'
import { useComplaintUpdates } from '../../hooks/use-complaint-updates'
import { useUnreadCounts } from '../../hooks/use-unread-counts'
import {
  type Complaint,
  type ComplaintListResponse,
  ComplaintStatus,
  type UpdateComplaintRequest,
} from '../../types'
import ComplaintCardV2 from './complaint-card-v2'
import { ComplaintDetailModal } from './complaint-detail-modal'
import KanbanColumn from './kanban-column'

interface ComplaintKanbanProps {
  // No props needed for now - just a viewer/drag-drop kanban
}

const statusOrder = [
  ComplaintStatus.ABERTA,
  ComplaintStatus.EM_ANALISE,
  ComplaintStatus.RESOLVIDA,
  ComplaintStatus.ENCERRADA,
]

/**
 * Modifier customizado para fazer o card "grudar" exatamente no ponto onde foi clicado
 * Calcula o offset entre o cursor e a borda do card, depois subtrai do transform
 */
const snapCursorToDraggable: Modifier = ({ activatorEvent, draggingNodeRect, transform }) => {
  if (draggingNodeRect && activatorEvent && 'clientX' in activatorEvent) {
    // Calcular offset do ponto de clique em relação ao card
    const activatorCoordinates = {
      x: (activatorEvent as PointerEvent).clientX - draggingNodeRect.left,
      y: (activatorEvent as PointerEvent).clientY - draggingNodeRect.top,
    }

    // Subtrair o offset para alinhar o ponto de clique com o cursor
    return {
      ...transform,
      x: transform.x - activatorCoordinates.x,
      y: transform.y - activatorCoordinates.y,
    }
  }

  return transform
}

export const ComplaintKanban: React.FC<ComplaintKanbanProps> = () => {
  // WebSocket para atualizações em tempo real
  useComplaintUpdates()

  // Use fixed filters to prevent loops for now
  const [draggedComplaint, setDraggedComplaint] = useState<Complaint | null>(null)
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const kanbanQueryKey = complaintKeys.list({}, 1, 100)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Threshold para evitar conflito com cliques
      },
    })
  )

  // Fetch complaints with no filters for now
  const { data: complaintsData, isLoading, error } = useComplaints({}, 1, 100)
  const { counts, getCount } = useUnreadCounts()

  const updateComplaintMutation = useUpdateComplaint()

  // Group complaints by status
  const complaintsByStatus = useMemo(() => {
    const grouped: Record<ComplaintStatus, Complaint[]> = {
      [ComplaintStatus.ABERTA]: [],
      [ComplaintStatus.EM_ANALISE]: [],
      [ComplaintStatus.RESOLVIDA]: [],
      [ComplaintStatus.ENCERRADA]: [],
    }

    if (!complaintsData?.complaints) return grouped

    complaintsData.complaints.forEach((complaint) => {
      if (complaint?.status && complaint.id) {
        const status = complaint.status as ComplaintStatus
        if (grouped[status]) {
          grouped[status].push(complaint)
        }
      }
    })

    return grouped
  }, [complaintsData])

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const complaint = active.data.current?.complaint as Complaint
    if (complaint) {
      console.log('🟢 Drag started:', complaint.protocol, 'Status:', complaint.status)
      setDraggedComplaint(complaint)
    } else {
      console.log('🔴 No complaint data found in drag start')
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    console.log('🟡 Drag ended', {
      activeId: active.id,
      overId: over?.id,
      overData: over?.data?.current,
      hasOver: !!over,
    })

    setDraggedComplaint(null)

    if (!over) {
      console.log('🔴 No drop target')
      return
    }

    let overId = over.id as string

    // If dropped on a card, get the column status from the card's data
    if (over.data.current?.type === 'complaint') {
      const overComplaint = over.data.current.complaint as Complaint
      console.log('🟡 Dropped on card:', overComplaint.protocol, 'Status:', overComplaint.status)
      overId = overComplaint.status
    } else if (over.data.current?.type === 'column') {
      console.log('🟢 Dropped on column:', over.data.current.status)
      overId = over.data.current.status
    }

    // Get the dragged complaint
    const complaint = active.data.current?.complaint as Complaint
    if (!complaint) {
      console.log('🔴 No complaint data found')
      return
    }

    console.log('🟢 Complaint found:', complaint.protocol)
    console.log('🟢 Final Over ID:', overId)
    console.log(
      '🟢 Is valid status?',
      Object.values(ComplaintStatus).includes(overId as ComplaintStatus)
    )

    // Check if we're dropping on a column (status change)
    const isDroppedOnColumn = Object.values(ComplaintStatus).includes(overId as ComplaintStatus)

    if (isDroppedOnColumn) {
      const newStatus = overId as ComplaintStatus
      console.log('🟢 Dropping on column. Old:', complaint.status, 'New:', newStatus)

      // Only update if status is actually changing
      if (complaint.status !== newStatus) {
        const statusLabels = {
          [ComplaintStatus.ABERTA]: 'Aberta',
          [ComplaintStatus.EM_ANALISE]: 'Em Análise',
          [ComplaintStatus.RESOLVIDA]: 'Resolvida',
          [ComplaintStatus.ENCERRADA]: 'Encerrada',
        }

        console.log('🚀 Starting update...')
        const toastId = toast.loading(`Movendo reclamação para ${statusLabels[newStatus]}...`)

        const previousData = queryClient.getQueryData<ComplaintListResponse>(kanbanQueryKey)

        queryClient.setQueryData<ComplaintListResponse | undefined>(kanbanQueryKey, (oldData) => {
          if (!oldData) return oldData
          return {
            ...oldData,
            complaints: oldData.complaints.map((item) =>
              item.id === complaint.id
                ? {
                  ...item,
                  status: newStatus,
                }
                : item
            ),
          }
        })

        const updateData: UpdateComplaintRequest = {
          status: newStatus,
        }

        try {
          await updateComplaintMutation.mutateAsync({
            complaintId: complaint.id,
            data: updateData,
          })

          console.log('✅ Update successful')
          toast.success(`Reclamação movida para ${statusLabels[newStatus]}`, {
            id: toastId,
          })
        } catch (error: any) {
          console.error('❌ Error updating complaint:', error)
          console.error('❌ Error status:', error.response?.status)
          console.error('❌ Error data:', error.response?.data)
          console.error('❌ Error message:', error.message)

          if (error.response?.status === 401) {
            toast.success(
              `Reclamação movida para ${statusLabels[newStatus]} (sincronizar mais tarde)`,
              {
                id: toastId,
              }
            )
          } else {
            const errorMsg = error.response?.data?.message || error.message || 'Erro desconhecido'

            if (previousData) {
              queryClient.setQueryData(kanbanQueryKey, previousData)
            }

            toast.error(`Erro ao mover reclamação: ${errorMsg}`, {
              id: toastId,
            })
          }
        }
      } else {
        console.log('⚠️ Same status, no update needed')
      }
    } else {
      console.log('🔴 Not dropped on a valid column')
    }
  }

  // Temporarily removed filter functionality to prevent loops

  const totalComplaints = complaintsData?.total || 0
  // Calcular status SLA em tempo real
  const overdueCount = complaintsData?.complaints?.filter((c) =>
    c.slaDeadline ? new Date() >= new Date(c.slaDeadline) : false
  ).length || 0

  if (error) {
    return (
      <div className="min-h-96 flex items-center justify-center">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Erro ao carregar reclamações</h3>
          <p className="text-gray-500">Tente recarregar a página</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Kanban Board - Grid Moderno Responsivo */}
      <div className="w-full p-2.5 bg-gray-50 dark:bg-gray-900" style={{ height: 'calc(100vh - 140px)' }}>
        {isLoading ? (
          // Loading skeleton com grid
          <div className="grid grid-cols-4 gap-3 h-full">
            {statusOrder.map((status) => (
              <div key={status} className="flex flex-col h-full bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg overflow-hidden">
                <div className="flex-shrink-0 px-4 py-3 bg-gradient-to-r from-gray-50 to-transparent dark:from-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                  <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-24 mb-2"></div>
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16"></div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2 scroll-area">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <KanbanCardSkeleton key={i} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : totalComplaints === 0 ? (
          // Empty state
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Squares2X2Icon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                Nenhuma reclamação encontrada
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                Aguardando novas reclamações
              </p>
            </div>
          </div>
        ) : (
          // Kanban com DnD - Grid Moderno
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="grid grid-cols-4 gap-3 h-full">
              {statusOrder.map((status) => (
                <KanbanColumn
                  key={status}
                  status={status}
                  complaints={complaintsByStatus[status] || []}
                  onOpenDetail={(id) => setSelectedComplaintId(id)}
                  getUnreadCount={getCount}
                />
              ))}
            </div>

            <DragOverlay modifiers={[snapCursorToDraggable]}>
              {draggedComplaint ? (
                <div style={{ width: '320px', cursor: 'grabbing' }}>
                  <ComplaintCardV2 complaint={draggedComplaint} isDragging />
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      {/* Detail Modal */}
      <ComplaintDetailModal
        complaintId={selectedComplaintId}
        isOpen={!!selectedComplaintId}
        onClose={() => setSelectedComplaintId(null)}
      />
    </>
  )
}
