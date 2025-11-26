import { useEffect, useState, useCallback } from 'react'
import { complaintChatService, ChatMessage } from '../services/complaint-chat'
import { useWebSocket } from './use-websocket'
import { toast } from 'react-hot-toast'

export const useComplaintChat = (complaintId: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isPatientTyping, setIsPatientTyping] = useState(false)
  const [isSending, setIsSending] = useState(false)

  const { socket, isConnected } = useWebSocket()

  // Carregar mensagens iniciais
  const loadMessages = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await complaintChatService.getMessages(complaintId, {
        includeUnreadCount: true
      })
      setMessages(data.messages)
      setUnreadCount(data.unreadCount || 0)
    } catch (error) {
      console.error('Erro ao carregar mensagens:', error)
      toast.error('Erro ao carregar mensagens')
    } finally {
      setIsLoading(false)
    }
  }, [complaintId])

  // Enviar mensagem
  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim()) return

    try {
      setIsSending(true)
      const newMessage = await complaintChatService.sendMessage(complaintId, message)

      // WebSocket vai adicionar a mensagem para todos (incluindo você) em tempo real
      // Não fazer optimistic update para evitar duplicatas

      return newMessage
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error)
      toast.error('Erro ao enviar mensagem')
      throw error
    } finally {
      setIsSending(false)
    }
  }, [complaintId])

  // Marcar todas como lidas
  const markAllAsRead = useCallback(async () => {
    try {
      await complaintChatService.markAsRead(complaintId, 'all')
      setMessages(prev => prev.map(msg => ({ ...msg, isRead: true })))
      setUnreadCount(0)
    } catch (error) {
      console.error('Erro ao marcar como lidas:', error)
    }
  }, [complaintId])

  // WebSocket: join room e ouvir eventos
  useEffect(() => {
    if (!socket || !isConnected) return

    // Entrar na room do complaint
    socket.emit('join_complaint_room', complaintId)

    // Ouvir nova mensagem
    const handleNewMessage = (data: any) => {
      if (data.complaintId === complaintId && data.message) {
        // Prevenir duplicatas: só adicionar se não existir no array
        setMessages(prev => {
          const exists = prev.some(msg => msg.id === data.message.id)
          return exists ? prev : [...prev, data.message]
        })

        // Se é mensagem do paciente, incrementar contador e notificar
        if (data.message.isFromPatient) {
          setUnreadCount(prev => prev + 1)

          // Tocar som de notificação
          const audio = new Audio('/sounds/notification.mp3')
          audio.volume = 0.5
          audio.play().catch(() => {})

          // Toast
          toast('Nova mensagem do paciente', {
            icon: '💬',
            duration: 3000
          })
        }
      }
    }

    // Ouvir "digitando"
    const handleUserTyping = (data: any) => {
      if (data.roomId === complaintId || data.complaintId === complaintId) {
        setIsPatientTyping(data.isTyping && !data.userId) // Paciente não tem userId
      }
    }

    socket.on('complaint_message', handleNewMessage)
    socket.on('user_typing', handleUserTyping)

    return () => {
      socket.emit('leave_complaint_room', complaintId)
      socket.off('complaint_message', handleNewMessage)
      socket.off('user_typing', handleUserTyping)
    }
  }, [socket, isConnected, complaintId])

  // Carregar mensagens ao montar
  useEffect(() => {
    loadMessages()
  }, [loadMessages])

  return {
    messages,
    unreadCount,
    isLoading,
    isSending,
    isPatientTyping,
    sendMessage,
    markAllAsRead,
    reload: loadMessages
  }
}
