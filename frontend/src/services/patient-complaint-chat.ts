import { apiClient } from './api'
import type { ChatMessage } from './complaint-chat'

export interface PatientChatMessagesResponse {
  messages: ChatMessage[]
  total: number
}

class PatientComplaintChatService {
  /**
   * Enviar mensagem (paciente → clínica)
   */
  async sendMessage(complaintId: string, message: string): Promise<ChatMessage> {
    const response = await apiClient.post<ChatMessage>(
      `/my/complaints/${complaintId}/messages`,
      { message }
    )
    return response.data
  }

  /**
   * Listar mensagens do paciente
   */
  async getMessages(
    complaintId: string,
    options?: {
      limit?: number
      offset?: number
    }
  ): Promise<PatientChatMessagesResponse> {
    const response = await apiClient.get<PatientChatMessagesResponse>(
      `/my/complaints/${complaintId}/messages`,
      { params: options }
    )
    return response.data
  }

  /**
   * Marcar mensagens da clínica como lidas
   */
  async markAsRead(
    complaintId: string,
    messageIds: string[] | 'all'
  ): Promise<{ success: boolean; markedCount: number }> {
    const response = await apiClient.patch<{ success: boolean; markedCount: number }>(
      `/my/complaints/${complaintId}/messages/mark-read`,
      { messageIds }
    )
    return response.data
  }
}

export const patientComplaintChatService = new PatientComplaintChatService()
