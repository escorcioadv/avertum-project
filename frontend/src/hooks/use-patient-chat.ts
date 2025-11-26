import { useEffect, useState, useCallback } from 'react'
import { patientComplaintChatService } from '../services/patient-complaint-chat'
import type { ChatMessage } from '../services/complaint-chat'
import { useWebSocket } from './use-websocket'
import { toast } from 'react-hot-toast'

export const usePatientChat = (complaintId: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isClinicTyping, setIsClinicTyping] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const { socket, isConnected } = useWebSocket()

  // Carregar mensagens iniciais
  const loadMessages = useCallback(async () => {
    try {
      setIsLoading(true)
      const data = await patientComplaintChatService.getMessages(complaintId)
      setMessages(data.messages)

      // Contar não lidas (mensagens da clínica)
      const unread = data.messages.filter(m => !m.isFromPatient && !m.isRead).length
      setUnreadCount(unread)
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
      const newMessage = await patientComplaintChatService.sendMessage(complaintId, message)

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
      await patientComplaintChatService.markAsRead(complaintId, 'all')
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

        // Se é mensagem da clínica, incrementar contador e notificar
        if (!data.message.isFromPatient) {
          setUnreadCount(prev => prev + 1)

          // Tocar som
          const audio = new Audio('/sounds/notification.mp3')
          audio.volume = 0.5
          audio.play().catch(() => {})

          // Toast
          toast.success('Nova resposta da clínica', {
            icon: '💬',
            duration: 4000
          })

          // Web Push Notification (se permissão concedida)
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Nova resposta da clínica', {
              body: data.message.message.substring(0, 100) + '...',
              icon: '/favicon.png',
              tag: complaintId
            })
          }
        }
      }
    }

    // Ouvir "digitando"
    const handleUserTyping = (data: any) => {
      if (data.roomId === complaintId || data.complaintId === complaintId) {
        // Se tem userId, é da clínica
        setIsClinicTyping(data.isTyping && !!data.userId)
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

  // Marcar como lidas quando componente está visível
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && unreadCount > 0) {
        markAllAsRead()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [unreadCount, markAllAsRead])

  return {
    messages,
    unreadCount,
    isLoading,
    isSending,
    isClinicTyping,
    sendMessage,
    markAllAsRead,
    reload: loadMessages
  }
}
