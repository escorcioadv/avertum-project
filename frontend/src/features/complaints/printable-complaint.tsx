import type React from 'react'
import type { Complaint } from '../../types/complaint'
import type { ChatMessage } from '../../services/complaint-chat'

interface PrintableComplaintProps {
  complaint: Complaint
  messages?: ChatMessage[]
  tenantName?: string
}

export const PrintableComplaint: React.FC<PrintableComplaintProps> = ({
  complaint,
  messages = [],
  tenantName,
}) => {
  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  }

  const statusLabels: Record<string, string> = {
    ABERTA: 'Aberta',
    EM_ANALISE: 'Em Análise',
    RESOLVIDA: 'Resolvida',
    ENCERRADA: 'Encerrada',
  }

  const priorityLabels: Record<string, string> = {
    BAIXA: 'Baixa',
    MEDIA: 'Média',
    ALTA: 'Alta',
    URGENTE: 'Urgente',
  }

  const typeLabels: Record<string, string> = {
    ATENDIMENTO: 'Atendimento',
    FINANCEIRO: 'Financeiro',
    TRATAMENTO: 'Tratamento',
    ESTRUTURA: 'Estrutura',
    GERAL: 'Geral',
  }

  const actionTypeLabels: Record<string, string> = {
    STATUS_CHANGE: 'Mudança de Status',
    COMMENT: 'Comentário',
    ASSIGNMENT: 'Atribuição',
    ATTACHMENT: 'Anexo',
    EMAIL_SENT: 'Email Enviado',
    SYSTEM_ACTION: 'Ação do Sistema',
  }

  return (
    <div className="print-document bg-white text-black p-8 max-w-[210mm]">
      {/* Cabeçalho */}
      <header className="border-b-2 border-gray-800 pb-4 mb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-1">
              {tenantName || 'Avertum Jurídico'}
            </h1>
            <p className="text-sm text-gray-600">Gestão de Reclamações</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-semibold text-gray-900">
              Protocolo: {complaint.protocol}
            </p>
            <p className="text-xs text-gray-600">
              Impresso em: {formatDateTime(new Date().toISOString())}
            </p>
          </div>
        </div>
      </header>

      {/* Dados da Reclamação */}
      <section className="mb-6 print-section">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
          Dados da Reclamação
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Protocolo:</dt>
            <dd className="text-sm text-gray-900 mt-1">{complaint.protocol}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Status:</dt>
            <dd className="text-sm text-gray-900 mt-1">
              {statusLabels[complaint.status] || complaint.status}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Prioridade:</dt>
            <dd className="text-sm text-gray-900 mt-1">
              {priorityLabels[complaint.priority] || complaint.priority}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Categoria:</dt>
            <dd className="text-sm text-gray-900 mt-1">
              {typeLabels[complaint.type] || complaint.type}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Data de Criação:</dt>
            <dd className="text-sm text-gray-900 mt-1">{formatDateTime(complaint.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Última Atualização:</dt>
            <dd className="text-sm text-gray-900 mt-1">{formatDateTime(complaint.updatedAt)}</dd>
          </div>
          {complaint.slaDeadline && (
            <div>
              <dt className="text-xs font-semibold text-gray-600 uppercase">Prazo SLA:</dt>
              <dd className="text-sm text-gray-900 mt-1">
                {formatDateTime(complaint.slaDeadline)}
                {complaint.slaViolated && (
                  <span className="ml-2 text-red-600 font-semibold">(Violado)</span>
                )}
              </dd>
            </div>
          )}
          {complaint.assigneeName && (
            <div>
              <dt className="text-xs font-semibold text-gray-600 uppercase">Responsável:</dt>
              <dd className="text-sm text-gray-900 mt-1">{complaint.assigneeName}</dd>
            </div>
          )}
        </div>
      </section>

      {/* Dados do Paciente */}
      <section className="mb-6 print-section">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
          Dados do Paciente
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs font-semibold text-gray-600 uppercase">Nome:</dt>
            <dd className="text-sm text-gray-900 mt-1">{complaint.patientName}</dd>
          </div>
          {complaint.patientEmail && (
            <div>
              <dt className="text-xs font-semibold text-gray-600 uppercase">Email:</dt>
              <dd className="text-sm text-gray-900 mt-1">{complaint.patientEmail}</dd>
            </div>
          )}
          {complaint.patientPhone && (
            <div>
              <dt className="text-xs font-semibold text-gray-600 uppercase">Telefone:</dt>
              <dd className="text-sm text-gray-900 mt-1">{complaint.patientPhone}</dd>
            </div>
          )}
        </div>
      </section>

      {/* Descrição */}
      <section className="mb-6 print-section">
        <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
          Descrição
        </h2>
        <p className="text-sm text-gray-900 whitespace-pre-wrap leading-relaxed">
          {complaint.description}
        </p>
      </section>

      {/* Histórico de Ações */}
      {complaint.actions && complaint.actions.length > 0 && (
        <section className="mb-6 print-section">
          <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
            Histórico de Ações ({complaint.actions.length})
          </h2>
          <div className="space-y-3">
            {complaint.actions.map((action, index) => (
              <div
                key={action.id}
                className="border-l-4 border-blue-500 pl-3 py-2 bg-gray-50"
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-semibold text-gray-900">
                    {index + 1}. {actionTypeLabels[action.type] || action.type.replace('_', ' ')}
                  </span>
                  <span className="text-xs text-gray-600">{formatDateTime(action.createdAt)}</span>
                </div>
                {action.message && (
                  <p className="text-sm text-gray-900 mb-1">{action.message}</p>
                )}
                {action.userName && (
                  <p className="text-xs text-gray-600">Por: {action.userName}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mensagens do Chat */}
      {messages.length > 0 && (
        <section className="mb-6 print-section">
          <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
            Mensagens do Chat ({messages.length})
          </h2>
          <div className="space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`border-l-4 pl-3 py-2 ${
                  msg.isFromPatient
                    ? 'border-green-500 bg-green-50'
                    : 'border-blue-500 bg-blue-50'
                }`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className="text-xs font-semibold text-gray-900">
                    {msg.isFromPatient ? 'Paciente' : msg.user?.name || 'Sistema'}
                  </span>
                  <span className="text-xs text-gray-600">{formatDateTime(msg.createdAt)}</span>
                </div>
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{msg.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Anexos */}
      {complaint.attachments && complaint.attachments.length > 0 && (
        <section className="mb-6 print-section">
          <h2 className="text-lg font-bold text-gray-900 border-b border-gray-300 pb-2 mb-3">
            Anexos ({complaint.attachments.length})
          </h2>
          <div className="space-y-2">
            {complaint.attachments.map((att, index) => (
              <div key={att.id} className="flex justify-between items-center p-2 bg-gray-50">
                <div className="flex-1">
                  <span className="text-sm text-gray-900">
                    {index + 1}. {att.originalName}
                  </span>
                  <span className="text-xs text-gray-600 ml-2">
                    ({(att.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <span className="text-xs text-gray-600 truncate max-w-md" title={att.url}>
                  {att.url}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rodapé */}
      <footer className="border-t-2 border-gray-800 pt-4 mt-8 text-xs text-gray-600">
        <div className="flex justify-between items-center">
          <div>
            <p className="font-semibold">Documento gerado automaticamente pelo sistema Avertum</p>
            <p>Data de impressão: {formatDateTime(new Date().toISOString())}</p>
          </div>
          <div className="text-right">
            <p>Protocolo: {complaint.protocol}</p>
            <p>Página 1 de 1</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
