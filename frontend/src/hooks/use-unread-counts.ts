import { useEffect, useState } from 'react'
import { complaintChatService, UnreadCountsResponse } from '../services/complaint-chat'
import { useWebSocket } from './use-websocket'

export const useUnreadCounts = () => {
  const [counts, setCounts] = useState<UnreadCountsResponse>({})
  const [isLoading, setIsLoading] = useState(true)
  const { socket, isConnected } = useWebSocket()

  const loadCounts = async () => {
    try {
      setIsLoading(true)
      const data = await complaintChatService.getUnreadCounts()
      setCounts(data)
    } catch (error) {
      console.error('Erro ao carregar contadores:', error)
    } finally {
      setIsLoading(false)
    }
  }

  // WebSocket: atualizar contador ao receber nova mensagem
  useEffect(() => {
    if (!socket || !isConnected) return

    const handleNewMessage = (data: any) => {
      if (data.message) {
        // Para clínica: incrementar quando mensagem é do paciente
        // Para paciente: incrementar quando mensagem é da clínica
        const shouldIncrement = data.message.isFromPatient
          ? data.message.isFromPatient // clínica vê mensagens do paciente
          : !data.message.isFromPatient // paciente vê mensagens da clínica

        if (shouldIncrement) {
          setCounts(prev => ({
            ...prev,
            [data.complaintId]: (prev[data.complaintId] || 0) + 1
          }))
        }
      }
    }

    socket.on('complaint_message', handleNewMessage)

    return () => {
      socket.off('complaint_message', handleNewMessage)
    }
  }, [socket, isConnected])

  useEffect(() => {
    loadCounts()
  }, [])

  return {
    counts,
    isLoading,
    reload: loadCounts,
    getCount: (complaintId: string) => counts[complaintId] || 0
  }
}
