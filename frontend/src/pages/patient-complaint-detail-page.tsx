import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  UserIcon,
  ChatBubbleBottomCenterTextIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { PatientComplaintChat } from '../features/complaints/patient-complaint-chat'
import { complaintService } from '../services/complaint'

const getStatusColor = (status: string) => {
  switch (status) {
    case 'ABERTA':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
    case 'EM_ANALISE':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
    case 'RESOLVIDA':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
    case 'FECHADA':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
  }
}

const getTypeColor = (type: string) => {
  switch (type) {
    case 'ATENDIMENTO':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
    case 'TRATAMENTO':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300'
    case 'AGENDAMENTO':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300'
    case 'FINANCEIRO':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
    case 'ESTRUTURA':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
  }
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const PatientComplaintDetailPage: React.FC = () => {
  const navigate = useNavigate()
  const { tenant } = useAuth()
  const { id } = useParams<{ id: string }>()

  // Buscar reclamação da API
  const { data, isLoading, error } = useQuery({
    queryKey: ['my-complaint', id],
    queryFn: () => complaintService.getMyComplaint(id!),
    enabled: !!id,
  })

  const complaint = data?.complaint

  // Loading state
  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-8 animate-pulse">
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mb-4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-6"></div>
            <div className="space-y-3">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-4/6"></div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Error state
  if (error) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl shadow-lg p-8">
            <div className="flex items-start gap-4">
              <ExclamationTriangleIcon className="h-6 w-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-semibold text-red-900 dark:text-red-100 mb-2">
                  Erro ao carregar reclamação
                </h3>
                <p className="text-sm text-red-700 dark:text-red-300 mb-4">
                  Não foi possível carregar os detalhes da reclamação. Por favor, tente novamente.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/patient/complaints')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                  Voltar para lista
                </button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Not found state
  if (!complaint) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto">
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-2xl shadow-lg p-8">
            <div className="flex items-start gap-4">
              <ExclamationTriangleIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
                  Reclamação não encontrada
                </h3>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-4">
                  A reclamação solicitada não foi encontrada ou você não tem permissão para visualizá-la.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/patient/complaints')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                  Voltar para lista
                </button>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="relative p-8 flex flex-col h-full">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>{tenant?.name || 'Avertum'} / Reclamações / {complaint.protocol}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    {complaint.protocol}
                  </span>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm ${getStatusColor(complaint.status)}`}>
                    {complaint.status === 'ABERTA' ? '🔴 Aberta' :
                     complaint.status === 'EM_ANALISE' ? '🟡 Em Análise' :
                     complaint.status === 'RESOLVIDA' ? '🟢 Resolvida' :
                     '⚪ Fechada'}
                  </span>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm ${getTypeColor(complaint.type)}`}>
                    {complaint.type}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white mb-4">
                  {complaint.title}
                </h2>

                <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mb-6">
                  <span className="flex items-center gap-1.5">
                    <ClockIcon className="h-3.5 w-3.5" />
                    Criado em {formatDate(complaint.createdAt)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ChatBubbleBottomCenterTextIcon className="h-3.5 w-3.5" />
                    Atualizado em {formatDate(complaint.updatedAt)}
                  </span>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/30 rounded-lg p-6 ring-1 ring-gray-200 dark:ring-gray-700">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                    Descrição
                  </h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {complaint.description}
                  </p>
                </div>
              </div>

              {/* Chat com a Clínica */}
              <div className="mt-8">
                <PatientComplaintChat
                  complaintId={id || ''}
                  clinicName={tenant?.name || 'Clínica'}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
