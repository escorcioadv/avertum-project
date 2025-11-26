import { apiClient } from './api'

export interface ChatMessage {
  id: string
  message: string
  createdAt: string
  user: {
    id: string
    name: string
    email: string
  } | null
  isFromPatient: boolean
  isRead: boolean
}

export interface ChatMessagesResponse {
  messages: ChatMessage[]
  total: number
  unreadCount?: number
}

export interface UnreadCountsResponse {
  [complaintId: string]: number
}

class ComplaintChatService {
  /**
   * Enviar mensagem (clínica → paciente)
   */
  async sendMessage(complaintId: string, message: string): Promise<ChatMessage> {
    const response = await apiClient.post<ChatMessage>(
      `/complaints/${complaintId}/messages`,
      { message }
    )
    return response.data
  }

  /**
   * Listar mensagens com paginação
   */
  async getMessages(
    complaintId: string,
    options?: {
      limit?: number
      offset?: number
      includeUnreadCount?: boolean
    }
  ): Promise<ChatMessagesResponse> {
    const response = await apiClient.get<ChatMessagesResponse>(
      `/complaints/${complaintId}/messages`,
      { params: options }
    )
    return response.data
  }

  /**
   * Marcar mensagens como lidas
   */
  async markAsRead(
    complaintId: string,
    messageIds: string[] | 'all'
  ): Promise<{ success: boolean; markedCount: number }> {
    const response = await apiClient.patch<{ success: boolean; markedCount: number }>(
      `/complaints/${complaintId}/messages/mark-read`,
      { messageIds }
    )
    return response.data
  }

  /**
   * Obter contadores de mensagens não lidas (para badges)
   */
  async getUnreadCounts(): Promise<UnreadCountsResponse> {
    const response = await apiClient.get<UnreadCountsResponse>(
      '/complaints/unread-counts'
    )
    return response.data
  }
}

export const complaintChatService = new ComplaintChatService()
