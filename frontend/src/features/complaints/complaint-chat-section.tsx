import { useEffect, useRef, useState } from 'react'
import { PaperAirplaneIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline'
import { useComplaintChat } from '../../hooks/use-complaint-chat'
import { ChatMessage } from './chat-message'
import { TypingIndicator } from './typing-indicator'

interface ComplaintChatSectionProps {
  complaintId: string
  patientName: string
  patientEmail?: string
}

export const ComplaintChatSection: React.FC<ComplaintChatSectionProps> = ({
  complaintId,
  patientName,
  patientEmail
}) => {
  const {
    messages,
    isLoading,
    isSending,
    isPatientTyping,
    sendMessage,
    reload
  } = useComplaintChat(complaintId)

  const [inputValue, setInputValue] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll para última mensagem
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isPatientTyping])

  // Recarregar mensagens ao montar componente
  useEffect(() => {
    reload()
  }, [reload])

  // Focar input ao montar
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSend = async () => {
    if (!inputValue.trim() || isSending) return

    try {
      await sendMessage(inputValue)
      setInputValue('')
      // Focar novamente no input após enviar
      setTimeout(() => inputRef.current?.focus(), 100)
    } catch (error) {
      // Erro já tratado no hook
      console.error('Erro ao enviar mensagem:', error)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center flex-shrink-0">
            <ChatBubbleLeftIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
              Chat com {patientName}
            </h3>
            {patientEmail && (
              <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                {patientEmail}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-4 bg-gray-50 dark:bg-gray-900 rounded-lg p-4 min-h-[500px] max-h-[600px]">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Carregando mensagens...
              </p>
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12">
            <ChatBubbleLeftIcon className="mx-auto h-12 w-12 text-gray-400" aria-hidden="true" />
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Nenhuma mensagem ainda
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              Envie uma mensagem para iniciar a conversa com o paciente
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isPatientTyping && <TypingIndicator userName={patientName} />}
          </>
        )}
        <div ref={messagesEndRef} aria-live="polite" aria-atomic="true" />
      </div>

      {/* Input Area */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Digite sua mensagem..."
            rows={3}
            aria-label="Digite sua mensagem para o paciente"
            className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
            disabled={isSending}
          />
          <button
            onClick={handleSend}
            disabled={!inputValue.trim() || isSending}
            aria-label="Enviar mensagem"
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center self-end"
          >
            {isSending ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" aria-label="Enviando..." />
            ) : (
              <>
                <PaperAirplaneIcon className="h-5 w-5 mr-2" aria-hidden="true" />
                <span className="font-medium">Enviar</span>
              </>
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
