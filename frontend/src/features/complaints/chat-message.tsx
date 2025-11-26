import { formatDistanceToNow } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { UserIcon } from '@heroicons/react/24/solid'
import type { ChatMessage as ChatMessageType } from '../../services/complaint-chat'

interface ChatMessageProps {
  message: ChatMessageType
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const isFromPatient = message.isFromPatient

  return (
    <div className={`flex ${isFromPatient ? 'justify-start' : 'justify-end'}`}>
      <div className={`flex gap-2 max-w-[70%] ${isFromPatient ? 'flex-row' : 'flex-row-reverse'}`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${
          isFromPatient
            ? 'bg-gray-300 dark:bg-gray-600'
            : 'bg-blue-500'
        }`}>
          <UserIcon className="h-4 w-4 text-white" />
        </div>

        {/* Message Bubble */}
        <div className={`rounded-lg px-4 py-2 ${
          isFromPatient
            ? 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700'
            : 'bg-blue-600 text-white'
        }`}>
          {!isFromPatient && message.user && (
            <p className="text-xs font-semibold mb-1 opacity-90">
              {message.user.name}
            </p>
          )}
          <p className={`text-sm ${isFromPatient ? 'text-gray-900 dark:text-white' : 'text-white'}`}>
            {message.message}
          </p>
          <p className={`text-xs mt-1 ${
            isFromPatient
              ? 'text-gray-500 dark:text-gray-400'
              : 'text-blue-100'
          }`}>
            {formatDistanceToNow(new Date(message.createdAt), {
              addSuffix: true,
              locale: ptBR
            })}
          </p>
        </div>
      </div>
    </div>
  )
}
