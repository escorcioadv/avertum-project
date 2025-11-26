import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useWebSocket } from './use-websocket'
import { complaintKeys } from './use-complaints'

interface ComplaintCreatedPayload {
  complaintId: string
  tenantId: string
  complaint: {
    id: string
    protocol: string
    patientName: string
    patientEmail: string
    type: string
    priority: string
    status: string
    createdAt: string
    slaDeadline: string | null
    description: string
  }
  timestamp: string
}

interface ComplaintUpdatedPayload {
  complaintId: string
  update: any
  timestamp: string
}

/**
 * Hook para escutar eventos WebSocket de reclamações em tempo real
 * Automaticamente invalida queries do React Query quando eventos ocorrem
 *
 * Eventos suportados:
 * - complaint_created: Nova reclamação criada
 * - complaint_updated: Reclamação atualizada (status, prioridade, atribuição, etc)
 *
 * @returns {Object} { isConnected: boolean } - Status da conexão WebSocket
 */
export const useComplaintUpdates = () => {
  const { socket, isConnected } = useWebSocket()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!socket || !isConnected) {
      console.log('[useComplaintUpdates] WebSocket not connected')
      return
    }

    console.log('[useComplaintUpdates] Setting up listeners')

    // Handler para nova reclamação criada
    const handleComplaintCreated = (data: ComplaintCreatedPayload) => {
      console.log('[WebSocket] Nova reclamação criada:', data)

      // Invalidar todas as queries de listagem para refetch
      queryClient.invalidateQueries({ queryKey: complaintKeys.lists() })

      // Também invalidar stats (se existir)
      queryClient.invalidateQueries({ queryKey: complaintKeys.stats() })
    }

    // Handler para reclamação atualizada (status, prioridade, etc)
    const handleComplaintUpdated = (data: ComplaintUpdatedPayload) => {
      console.log('[WebSocket] Reclamação atualizada:', data)

      // Invalidar queries de listagem
      queryClient.invalidateQueries({ queryKey: complaintKeys.lists() })

      // Invalidar query específica da reclamação
      queryClient.invalidateQueries({
        queryKey: complaintKeys.detail(data.complaintId)
      })

      // Invalidar stats
      queryClient.invalidateQueries({ queryKey: complaintKeys.stats() })
    }

    // Registrar listeners
    socket.on('complaint_created', handleComplaintCreated)
    socket.on('complaint_updated', handleComplaintUpdated)

    console.log('[useComplaintUpdates] Listeners registered')

    // Cleanup ao desmontar
    return () => {
      console.log('[useComplaintUpdates] Removing listeners')
      socket.off('complaint_created', handleComplaintCreated)
      socket.off('complaint_updated', handleComplaintUpdated)
    }
  }, [socket, isConnected, queryClient])

  return {
    isConnected
  }
}
