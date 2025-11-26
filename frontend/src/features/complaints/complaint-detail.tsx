import { Tab } from '@headlessui/react'
import {
  ArrowDownTrayIcon,
  ArrowLeftIcon,
  CalendarIcon,
  ChatBubbleLeftIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  PaperClipIcon,
  PencilIcon,
  ClockIcon as TimelineIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { useComplaint, useComplaintTimeline, useExportComplaintDossier } from '../../hooks'
import { useComplaintChat } from '../../hooks/use-complaint-chat'
import type { ComplaintAction } from '../../types/complaint'
import { ComplaintPriority, ComplaintStatus, ComplaintType } from '../../types'
import { AddActionForm } from './add-action-form'
import { AttachmentsViewer } from './attachments-viewer'
import { ComplaintChatSection } from './complaint-chat-section'
import { ComplaintTimeline } from './complaint-timeline'

const statusConfig = {
  [ComplaintStatus.ABERTA]: {
    label: 'Aberta',
    color: 'text-blue-600 bg-blue-100',
    icon: DocumentTextIcon,
  },
  [ComplaintStatus.EM_ANALISE]: {
    label: 'Em Análise',
    color: 'text-yellow-600 bg-yellow-100',
    icon: ClockIcon,
  },
  [ComplaintStatus.RESOLVIDA]: {
    label: 'Resolvida',
    color: 'text-green-600 bg-green-100',
    icon: ClockIcon,
  },
  [ComplaintStatus.ENCERRADA]: {
    label: 'Encerrada',
    color: 'text-gray-600 bg-gray-100',
    icon: ClockIcon,
  },
}

const priorityConfig = {
  [ComplaintPriority.BAIXA]: {
    label: 'Baixa',
    color: 'text-green-600 bg-green-100',
  },
  [ComplaintPriority.MEDIA]: {
    label: 'Média',
    color: 'text-yellow-600 bg-yellow-100',
  },
  [ComplaintPriority.ALTA]: {
    label: 'Alta',
    color: 'text-orange-600 bg-orange-100',
  },
  [ComplaintPriority.URGENTE]: {
    label: 'Urgente',
    color: 'text-red-600 bg-red-100',
  },
}

const typeLabels = {
  [ComplaintType.ATENDIMENTO]: 'Atendimento',
  [ComplaintType.FINANCEIRO]: 'Financeiro',
  [ComplaintType.TRATAMENTO]: 'Tratamento',
  [ComplaintType.ESTRUTURA]: 'Estrutura',
  [ComplaintType.GERAL]: 'Geral',
}

interface ComplaintDetailProps {
  complaintId: string
  onBack?: () => void
}

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

export const ComplaintDetail: React.FC<ComplaintDetailProps> = ({ complaintId, onBack }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [lastExportHash, setLastExportHash] = useState<string | null>(null)

  const {
    data: complaint,
    isLoading: isLoadingComplaint,
    error: complaintError,
    refetch: refetchComplaint,
  } = useComplaint(complaintId)

  const {
    data: timelineData,
    isLoading: isLoadingTimeline,
    refetch: refetchTimeline,
  } = useComplaintTimeline(complaintId)

  const actions = timelineData as ComplaintAction[] | undefined

  const { unreadCount: unreadChatCount } = useComplaintChat(complaintId)

  const exportDossierMutation = useExportComplaintDossier()

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const handleActionAdded = () => {
    refetchComplaint()
    refetchTimeline()
  }

  const handleExportDossier = async () => {
    try {
      const result = await exportDossierMutation.mutateAsync(complaintId)

      // Store hash for display
      setLastExportHash(result.hash)

      // Open download link
      const link = document.createElement('a')
      link.href = result.downloadUrl
      link.download = `dossie-${complaint?.protocol}.pdf`
      link.target = '_blank'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      // Show success message with hash
      toast.success(`${result.message}\nHash SHA-256: ${result.hash.substring(0, 16)}...`)
    } catch (error) {
      console.error('Error exporting dossier:', error)
      toast.error('Erro ao exportar dossiê')
    }
  }

  if (isLoadingComplaint) {
    return (
      <div className="min-h-96 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando reclamação...</p>
        </div>
      </div>
    )
  }

  if (complaintError || !complaint) {
    return (
      <div className="min-h-96 flex items-center justify-center">
        <div className="text-center">
          <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-red-500" />
          <h3 className="mt-2 text-lg font-medium text-gray-900">Erro ao carregar reclamação</h3>
          <p className="mt-1 text-gray-500">
            A reclamação não foi encontrada ou você não tem permissão para visualizá-la
          </p>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mt-4 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
            >
              Voltar
            </button>
          )}
        </div>
      </div>
    )
  }

  const daysSinceCreated = Math.floor(
    (Date.now() - new Date(complaint.createdAt).getTime()) / (1000 * 60 * 60 * 24)
  )

  const tabs = [
    {
      name: 'Timeline',
      icon: TimelineIcon,
      count: complaint.actions?.length || 0,
      content: (
        <div className="space-y-6">
          <AddActionForm
            complaintId={complaintId}
            currentStatus={complaint.status}
            currentPriority={complaint.priority}
            onSuccess={handleActionAdded}
          />
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Histórico de Ações</h3>
            <ComplaintTimeline
              actions={actions || complaint.actions || []}
              isLoading={isLoadingTimeline}
            />
          </div>
        </div>
      ),
    },
    {
      name: 'Anexos',
      icon: PaperClipIcon,
      count: complaint.attachments?.length || 0,
      content: (
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">Arquivos Anexados</h3>
          <AttachmentsViewer attachments={complaint.attachments || []} />
        </div>
      ),
    },
    {
      name: 'Chat',
      icon: ChatBubbleLeftIcon,
      count: unreadChatCount,
      content: (
        <ComplaintChatSection
          complaintId={complaintId}
          patientName={complaint.patientName}
          patientEmail={complaint.patientEmail}
        />
      ),
    },
  ]

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
              >
                <ArrowLeftIcon className="h-5 w-5" />
              </button>
            )}

            <div>
              <div className="flex items-center space-x-3 mb-1">
                <h1 className="text-2xl font-bold text-gray-900">
                  {complaint.title || `Reclamação ${complaint.protocol}`}
                </h1>

                {/* Status Badge */}
                <span
                  className={`
                  inline-flex items-center px-3 py-1 rounded-full text-sm font-medium
                  ${statusConfig[complaint.status].color}
                `}
                >
                  {React.createElement(statusConfig[complaint.status].icon, {
                    className: 'w-4 h-4 mr-1.5',
                  })}
                  {statusConfig[complaint.status].label}
                </span>

                {/* Priority Badge */}
                <span
                  className={`
                  inline-flex items-center px-2 py-1 rounded-full text-xs font-medium
                  ${priorityConfig[complaint.priority].color}
                `}
                >
                  {priorityConfig[complaint.priority].label}
                </span>

                {/* SLA Warning */}
                {complaint.slaDeadline && new Date() >= new Date(complaint.slaDeadline) && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium text-red-600 bg-red-100">
                    <ExclamationTriangleIcon className="w-3 h-3 mr-1" />
                    SLA Violado
                  </span>
                )}
              </div>

              <p className="text-sm text-gray-500">Protocolo: {complaint.protocol}</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              <PencilIcon className="h-4 w-4" />
              <span>Editar</span>
            </button>

            <div className="relative group">
              <button
                type="button"
                onClick={handleExportDossier}
                disabled={exportDossierMutation.isPending}
                className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 disabled:opacity-50"
                title="Exportar dossiê completo da reclamação em PDF com hash SHA-256 para validação de integridade"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                <span>{exportDossierMutation.isPending ? 'Exportando...' : 'Exportar PDF'}</span>
              </button>

              {/* Tooltip */}
              <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 text-xs text-white bg-gray-900 rounded-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                Gera PDF com hash SHA-256 para validação
                <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full flex">
          {/* Left Panel - Complaint Info */}
          <div className="w-1/3 border-r border-gray-200 bg-gray-50 overflow-y-auto">
            <div className="p-6 space-y-6">
              {/* Patient Info */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Informações do Paciente</h3>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <UserIcon className="h-5 w-5 text-gray-400 mr-3" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{complaint.patientName}</p>
                      {complaint.patientEmail && (
                        <p className="text-sm text-gray-500">{complaint.patientEmail}</p>
                      )}
                      {complaint.patientPhone && (
                        <p className="text-sm text-gray-500">{complaint.patientPhone}</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Complaint Details */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Detalhes da Reclamação</h3>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-700">Tipo:</span>
                    <p className="text-sm text-gray-900">
                      {typeLabels[complaint.type] || 'Não categorizado'}
                    </p>
                  </div>

                  <div>
                    <span className="text-sm font-medium text-gray-700">Descrição:</span>
                    <p className="text-sm text-gray-900 mt-1 whitespace-pre-wrap">
                      {complaint.description}
                    </p>
                  </div>

                  {complaint.assigneeName && (
                    <div>
                      <span className="text-sm font-medium text-gray-700">Responsável:</span>
                      <p className="text-sm text-gray-900">{complaint.assigneeName}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Timeline Info */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Informações Temporais</h3>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <CalendarIcon className="h-5 w-5 text-gray-400 mr-3" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Criado em:</p>
                      <p className="text-sm text-gray-900">{formatDate(complaint.createdAt)}</p>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <ClockIcon className="h-5 w-5 text-gray-400 mr-3" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Tempo aberto:</p>
                      <p className="text-sm text-gray-900">
                        {daysSinceCreated} dia{daysSinceCreated !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  {complaint.slaDeadline && (() => {
                    // Calcular status SLA em tempo real
                    const isViolated = new Date() >= new Date(complaint.slaDeadline)
                    return (
                      <div className="flex items-center">
                        <ExclamationTriangleIcon
                          className={`
                          h-5 w-5 mr-3
                          ${isViolated ? 'text-red-500' : 'text-yellow-500'}
                        `}
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-700">Prazo SLA:</p>
                          <p
                            className={`
                            text-sm
                            ${isViolated ? 'text-red-600' : 'text-gray-900'}
                          `}
                          >
                            {formatDate(complaint.slaDeadline)}
                          </p>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>

              {/* Quick Stats */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Estatísticas</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white rounded-lg p-3 border border-gray-200">
                    <p className="text-2xl font-bold text-gray-900">
                      {complaint.actions?.length || 0}
                    </p>
                    <p className="text-sm text-gray-500">Ações</p>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-gray-200">
                    <p className="text-2xl font-bold text-gray-900">
                      {complaint.attachments?.length || 0}
                    </p>
                    <p className="text-sm text-gray-500">Anexos</p>
                  </div>
                </div>
              </div>

              {/* Document Security Info */}
              {lastExportHash && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Verificação de Integridade</h3>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <svg className="h-5 w-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <div className="ml-3 flex-1">
                        <p className="text-sm font-medium text-green-800">
                          Último PDF exportado com sucesso
                        </p>
                        <div className="mt-2">
                          <p className="text-xs text-green-700 mb-1">Hash SHA-256 para validação:</p>
                          <code className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded font-mono break-all">
                            {lastExportHash}
                          </code>
                        </div>
                        <p className="text-xs text-green-600 mt-2">
                          Este hash pode ser usado para verificar a integridade do documento PDF.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Tabs */}
          <div className="flex-1 flex flex-col">
            <Tab.Group>
              <Tab.List className="flex space-x-1 bg-gray-50 border-b border-gray-200">
                {tabs.map((tab) => (
                  <Tab
                    key={tab.name}
                    className={({ selected }) =>
                      classNames(
                        'px-6 py-3 text-sm font-medium leading-5 focus:outline-none',
                        selected
                          ? 'bg-white text-indigo-700 border-b-2 border-indigo-500'
                          : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                      )
                    }
                  >
                    <div className="flex items-center space-x-2">
                      <tab.icon className="h-5 w-5" />
                      <span>{tab.name}</span>
                      {tab.count > 0 && (
                        <span className="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">
                          {tab.count}
                        </span>
                      )}
                    </div>
                  </Tab>
                ))}
              </Tab.List>

              <Tab.Panels className="flex-1 overflow-y-auto">
                {tabs.map((tab) => (
                  <Tab.Panel key={`panel-${tab.name}`} className="h-full p-6">
                    {tab.content}
                  </Tab.Panel>
                ))}
              </Tab.Panels>
            </Tab.Group>
          </div>
        </div>
      </div>
    </div>
  )
}
