import { useRef, useEffect, useState } from 'react'
import { PaperAirplaneIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline'
import { usePatientChat } from '../../hooks/use-patient-chat'
import { ChatMessage } from './chat-message'
import { TypingIndicator } from './typing-indicator'

interface PatientComplaintChatProps {
  complaintId: string
  clinicName: string
}

export const PatientComplaintChat: React.FC<PatientComplaintChatProps> = ({
  complaintId,
  clinicName
}) => {
  const {
    messages,
    isLoading,
    isSending,
    isClinicTyping,
    sendMessage,
    markAllAsRead
  } = usePatientChat(complaintId)

  const [inputValue, setInputValue] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll para última mensagem
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Marcar como lidas ao visualizar (só se houver mensagens não lidas)
  useEffect(() => {
    // Só marcar como lidas se houver mensagens não lidas
    const unreadMessages = messages.filter(m => !m.isFromPatient && !m.isRead)
    if (unreadMessages.length === 0) return

    const timer = setTimeout(() => {
      markAllAsRead()
    }, 1000)

    return () => clearTimeout(timer)
  }, [messages, markAllAsRead])

  const handleSend = async () => {
    if (!inputValue.trim() || isSending) return

    try {
      await sendMessage(inputValue)
      setInputValue('')
      inputRef.current?.focus()
    } catch (error) {
      // Erro já tratado no hook
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
        <div className="flex items-center gap-3 text-white">
          <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
            <ChatBubbleLeftIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-lg">Chat com a Clínica</h3>
            <p className="text-sm text-blue-100">{clinicName}</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="h-96 overflow-y-auto p-6 space-y-4 bg-gray-50 dark:bg-gray-900">
        {isLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <ChatBubbleLeftIcon className="h-16 w-16 text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 font-medium">
              Nenhuma mensagem ainda
            </p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
              Envie uma mensagem para iniciar a conversa
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isClinicTyping && <TypingIndicator userName="Clínica" />}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite sua mensagem..."
            rows={2}
            className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
            disabled={isSending}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isSending}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center self-end"
          >
            {isSending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
            ) : (
              <PaperAirplaneIcon className="h-5 w-5" />
            )}
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          Pressione Enter para enviar, Shift+Enter para nova linha
        </p>
      </div>
    </div>
  )
}
