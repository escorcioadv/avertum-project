import {
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  PlusIcon,
  UserIcon,
  ChatBubbleBottomCenterTextIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { useMyComplaints } from '../hooks/use-complaints'
import { useUnreadCounts } from '../hooks/use-unread-counts'

const getStatusColor = (status: string) => {
  switch (status) {
    case 'ABERTA':
      return 'bg-red-100 text-red-800'
    case 'EM_ANALISE':
      return 'bg-yellow-100 text-yellow-800'
    case 'RESOLVIDA':
      return 'bg-green-100 text-green-800'
    case 'FECHADA':
      return 'bg-gray-100 text-gray-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'ALTA':
      return 'text-red-600'
    case 'MEDIA':
      return 'text-yellow-600'
    case 'BAIXA':
      return 'text-green-600'
    default:
      return 'text-gray-600'
  }
}

const getTypeColor = (type: string) => {
  switch (type) {
    case 'ATENDIMENTO':
      return 'bg-blue-100 text-blue-800'
    case 'TRATAMENTO':
      return 'bg-purple-100 text-purple-800'
    case 'AGENDAMENTO':
      return 'bg-orange-100 text-orange-800'
    case 'FINANCEIRO':
      return 'bg-green-100 text-green-800'
    case 'ESTRUTURA':
      return 'bg-gray-100 text-gray-800'
    default:
      return 'bg-gray-100 text-gray-800'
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

export const PatientComplaintsPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, tenant } = useAuth()
  const [selectedFilter, setSelectedFilter] = useState('all')
  const [page] = useState(1)
  const [limit] = useState(20)
  const [searchTerm, setSearchTerm] = useState('')

  // Fetch complaints from API
  const statusFilter = selectedFilter === 'all' ? undefined : selectedFilter
  const { data, isLoading, isError, error } = useMyComplaints(page, limit, statusFilter)

  // Fetch unread counts for badges
  const { counts, getCount } = useUnreadCounts()

  // Handle 401 errors (not authenticated) - redirect to login
  useEffect(() => {
    if (error && 'response' in error && (error as any).response?.status === 401) {
      console.error('[Patient Complaints] 401 error detected - user not authenticated')
      // User is not authenticated, should redirect to login
      // But let's show a better error message instead of silent fail
    }
  }, [error])

  // Calculate statistics from real data
  const stats = useMemo(() => {
    if (!data?.complaints) {
      return {
        openCount: 0,
        resolvedCount: 0,
        avgResponseTime: '0 dias',
      }
    }

    const openCount = data.complaints.filter((c) =>
      ['ABERTA', 'EM_ANALISE'].includes(c.status)
    ).length

    const resolvedCount = data.complaints.filter((c) => c.status === 'RESOLVIDA').length

    // Calculate average response time (simplified - based on creation to last update)
    const responseTimes = data.complaints
      .filter((c) => c.status === 'RESOLVIDA' && c.updatedAt && c.createdAt)
      .map((c) => {
        const created = new Date(c.createdAt).getTime()
        const updated = new Date(c.updatedAt).getTime()
        return Math.floor((updated - created) / (1000 * 60 * 60 * 24)) // days
      })

    const avgResponseTime =
      responseTimes.length > 0
        ? `${Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)} dias`
        : '0 dias'

    return { openCount, resolvedCount, avgResponseTime }
  }, [data?.complaints])

  // Filter by search term
  const filteredComplaints = useMemo(() => {
    if (!data?.complaints) return []

    if (!searchTerm.trim()) return data.complaints

    const searchLower = searchTerm.toLowerCase()
    return data.complaints.filter(
      (complaint) =>
        complaint.protocol?.toLowerCase().includes(searchLower) ||
        complaint.title?.toLowerCase().includes(searchLower) ||
        complaint.description?.toLowerCase().includes(searchLower)
    )
  }, [data?.complaints, searchTerm])

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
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
                  <span>{tenant?.name || 'Avertum'} / Reclamações</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Minhas Reclamações
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Acompanhe suas solicitações e feedback
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/patient/complaints/new')}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                  >
                    <PlusIcon className="h-4 w-4" />
                    Nova Reclamação
                  </button>
                </div>
              </div>

              <div className="space-y-6">
          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-600 dark:text-gray-400">Carregando reclamações...</span>
            </div>
          )}

          {/* Error State */}
          {isError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4 ring-1 ring-red-200 dark:ring-red-700">
              <div className="flex">
                <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
                <div className="ml-3 flex-1">
                  <h3 className="text-sm font-medium text-red-800 dark:text-red-200">
                    {(error as any)?.response?.status === 401
                      ? 'Sessão expirada'
                      : 'Erro ao carregar reclamações'}
                  </h3>
                  <p className="mt-2 text-sm text-red-700 dark:text-red-300">
                    {(error as any)?.response?.status === 401
                      ? 'Sua sessão expirou. Por favor, faça login novamente para acessar suas reclamações.'
                      : error?.message || 'Ocorreu um erro ao buscar suas reclamações. Tente novamente.'}
                  </p>
                  {(error as any)?.response?.status === 401 && (
                    <button
                      type="button"
                      onClick={() => navigate('/auth/login')}
                      className="mt-3 inline-flex items-center gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium rounded-lg py-2 px-4 ring-blue-600 hover:ring-blue-700 text-white bg-blue-600 hover:bg-blue-700"
                    >
                      Fazer Login
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Content */}
          {!isLoading && !isError && (
            <>
              {/* Quick Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 overflow-hidden rounded-lg p-5 ring-1 ring-red-200 dark:ring-red-700">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ExclamationTriangleIcon className="h-6 w-6 text-red-600 dark:text-red-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-red-700 dark:text-red-300 truncate">
                          Reclamações Abertas
                        </dt>
                        <dd className="text-lg font-semibold text-red-900 dark:text-red-100">
                          {stats.openCount}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 overflow-hidden rounded-lg p-5 ring-1 ring-green-200 dark:ring-green-700">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <CheckCircleIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-green-700 dark:text-green-300 truncate">
                          Reclamações Resolvidas
                        </dt>
                        <dd className="text-lg font-semibold text-green-900 dark:text-green-100">
                          {stats.resolvedCount}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 overflow-hidden rounded-lg p-5 ring-1 ring-yellow-200 dark:ring-yellow-700">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <ClockIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                    </div>
                    <div className="ml-5 w-0 flex-1">
                      <dl>
                        <dt className="text-sm font-medium text-yellow-700 dark:text-yellow-300 truncate">
                          Tempo Médio Resposta
                        </dt>
                        <dd className="text-lg font-semibold text-yellow-900 dark:text-yellow-100">
                          {stats.avgResponseTime}
                        </dd>
                      </dl>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Filtros */}
          {!isLoading && !isError && (
            <div className="bg-gray-50/50 dark:bg-gray-900/20 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
              <div className="px-6 py-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      placeholder="Buscar por protocolo ou título..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                <div className="flex-shrink-0 sm:w-48">
                  <Select
                    value={selectedFilter}
                    onValueChange={(value) => setSelectedFilter(value)}
                  >
                    <SelectTrigger className="rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition py-2.5 px-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas</SelectItem>
                      <SelectItem value="ABERTA">Abertas</SelectItem>
                      <SelectItem value="EM_ANALISE">Em Análise</SelectItem>
                      <SelectItem value="RESOLVIDA">Resolvidas</SelectItem>
                      <SelectItem value="FECHADA">Fechadas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            </div>
          )}

          {/* Lista de Reclamações */}
          {!isLoading && !isError && (
            <div className="space-y-4">
            {filteredComplaints.map((complaint) => (
              <div
                key={complaint.id}
                className="group relative bg-white dark:bg-gray-900/50 rounded-xl overflow-hidden ring-1 ring-gray-200/60 dark:ring-gray-700/60 hover:ring-blue-400/60 dark:hover:ring-blue-500/60 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20"
              >
                {/* Status indicator bar */}
                <div className={`absolute top-0 left-0 right-0 h-1 ${
                  complaint.status === 'ABERTA' ? 'bg-gradient-to-r from-red-500 to-red-600' :
                  complaint.status === 'EM_ANALISE' ? 'bg-gradient-to-r from-yellow-500 to-yellow-600' :
                  complaint.status === 'RESOLVIDA' ? 'bg-gradient-to-r from-green-500 to-green-600' :
                  'bg-gradient-to-r from-gray-400 to-gray-500'
                }`}></div>

                <div className="px-6 py-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Header badges */}
                      <div className="flex flex-wrap items-center gap-2 mb-3">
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
                        {getCount(complaint.id) > 0 && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-500 text-white shadow-sm animate-pulse">
                            {getCount(complaint.id)} nova{getCount(complaint.id) > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      {/* Title */}
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {complaint.title}
                      </h3>

                      {/* Description */}
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2 leading-relaxed">
                        {complaint.description}
                      </p>

                      {/* Footer info */}
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1.5">
                          <ClockIcon className="h-3.5 w-3.5" />
                          {formatDate(complaint.createdAt)}
                        </span>
                        {complaint.actions && complaint.actions.length > 0 && (
                          <span className="flex items-center gap-1.5">
                            <ChatBubbleBottomCenterTextIcon className="h-3.5 w-3.5" />
                            {complaint.actions.length} {complaint.actions.length === 1 ? 'ação' : 'ações'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action button */}
                    <div className="flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/patient/complaints/${complaint.id}`)}
                        className="inline-flex items-center gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 text-sm font-medium rounded-lg py-2.5 px-4 ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 hover:shadow-md"
                      >
                        <EyeIcon className="h-4 w-4" />
                        <span className="hidden sm:inline">Ver Detalhes</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Última ação/resposta */}
                {complaint.actions && complaint.actions.length > 0 && (
                  <div className="px-6 py-4 bg-gradient-to-r from-gray-50/80 to-gray-100/50 dark:from-gray-800/50 dark:to-gray-900/30 border-t border-gray-200/60 dark:border-gray-700/60">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 mt-0.5">
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                          <UserIcon className="h-4 w-4 text-white" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">
                            {complaint.actions[complaint.actions.length - 1].userName}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {formatDate(complaint.actions[complaint.actions.length - 1].createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                          {complaint.actions[complaint.actions.length - 1].message || 'Ação registrada'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              ))}

              {filteredComplaints.length === 0 && (
                <div className="text-center py-12">
                  <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                    Nenhuma reclamação encontrada
                  </h3>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {searchTerm
                      ? 'Nenhuma reclamação corresponde à busca realizada.'
                      : 'Você ainda não tem reclamações ou nenhuma corresponde aos filtros aplicados.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}