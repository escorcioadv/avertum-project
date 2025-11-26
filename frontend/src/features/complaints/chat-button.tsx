import { ChatBubbleLeftIcon } from '@heroicons/react/24/outline'
import { useState } from 'react'
import { ChatModal } from './chat-modal'

interface ChatButtonProps {
  complaintId: string
  complaintProtocol: string
  patientName: string
  unreadCount: number
}

export const ChatButton: React.FC<ChatButtonProps> = ({
  complaintId,
  complaintProtocol,
  patientName,
  unreadCount
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="relative inline-flex items-center justify-center p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition"
        title="Chat com paciente"
      >
        <ChatBubbleLeftIcon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <ChatModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        complaintId={complaintId}
        complaintProtocol={complaintProtocol}
        patientName={patientName}
      />
    </>
  )
}
