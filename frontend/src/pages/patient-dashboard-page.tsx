import {
  ExclamationTriangleIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { apiClient } from '../services/api'
import { requestNotificationPermission } from '../utils/notification-permission'

interface Complaint {
  id: string
  protocol: string
  title: string
  status: string
  priority: string
  createdAt: string
}

interface Feedback {
  id: string
  rating: number
  category: string
  subject: string
  date: string
}

export const PatientDashboardPage: React.FC = () => {
  const { user, tenant } = useAuth()
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [feedback, setFeedback] = useState<Feedback[]>([])
  const [isLoadingComplaints, setIsLoadingComplaints] = useState(true)
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(true)

  useEffect(() => {
    const fetchMyComplaints = async () => {
      try {
        setIsLoadingComplaints(true)
        const response = await apiClient.get<{ complaints: Complaint[] }>('/my/complaints', {
          params: { limit: 5 },
        })
        setComplaints(response.data.complaints || [])
      } catch (error) {
        console.error('Error fetching my complaints:', error)
        setComplaints([])
      } finally {
        setIsLoadingComplaints(false)
      }
    }

    const fetchMyFeedback = async () => {
      try {
        setIsLoadingFeedback(true)
        const response = await apiClient.get<{ feedback: Feedback[] }>('/my/feedback', {
          params: { limit: 5 },
        })
        setFeedback(response.data.feedback || [])
      } catch (error) {
        console.error('Error fetching my feedback:', error)
        setFeedback([])
      } finally {
        setIsLoadingFeedback(false)
      }
    }

    fetchMyComplaints()
    fetchMyFeedback()
  }, [])

  // Solicitar permissão para notificações ao montar
  useEffect(() => {
    requestNotificationPermission()
  }, [])

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ABERTA':
        return 'bg-red-100 text-red-800'
      case 'EM_ANALISE':
        return 'bg-yellow-100 text-yellow-800'
      case 'RESOLVIDA':
        return 'bg-green-100 text-green-800'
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

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto">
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
                  <span>{tenant?.name || 'Avertum'} / Portal do Paciente</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                  Bem-vindo(a), {user?.name}
                </h2>
                <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                  Acompanhe suas reclamações e avaliações
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Minhas Reclamações */}
                <div className="bg-white/70 dark:bg-gray-900/30 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
                  <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Minhas Reclamações
                    </h3>
                  </div>
                  <div className="p-6">
                    {isLoadingComplaints ? (
                      <div className="flex justify-center items-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                      </div>
                    ) : complaints.length === 0 ? (
                      <div className="text-center py-8">
                        <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Você ainda não tem reclamações
                        </p>
                        <Link
                          to="/patient/complaints/new"
                          className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                        >
                          Criar primeira reclamação
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {complaints.map((complaint) => (
                          <Link
                            key={complaint.id}
                            to={`/patient/complaints/${complaint.id}`}
                            className="group block"
                          >
                            <div className="bg-white dark:bg-gray-900/50 rounded-xl p-4 ring-1 ring-gray-200/60 dark:ring-gray-700/60 hover:ring-blue-400/60 dark:hover:ring-blue-500/60 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <div className="flex-shrink-0 mt-0.5">
                                    <ExclamationTriangleIcon className={`h-5 w-5 ${getPriorityColor(complaint.priority)}`} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                      {complaint.title}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                      {complaint.protocol} • {new Date(complaint.createdAt).toLocaleDateString('pt-BR')}
                                    </p>
                                  </div>
                                </div>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold flex-shrink-0 ${getStatusColor(complaint.status)}`}>
                                  {complaint.status}
                                </span>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className="mt-6">
                      <Link
                        to="/patient/complaints"
                        className="w-full inline-flex justify-center items-center px-4 py-2 ring-1 rounded-lg shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 ring-gray-300 dark:ring-gray-600 transition-all hover:shadow-md"
                      >
                        Ver todas as reclamações
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Minhas Avaliações */}
                <div className="bg-white/70 dark:bg-gray-900/30 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
                  <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Minhas Avaliações
                    </h3>
                  </div>
                  <div className="p-6">
                    {isLoadingFeedback ? (
                      <div className="flex justify-center items-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                      </div>
                    ) : feedback.length === 0 ? (
                      <div className="text-center py-8">
                        <StarIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                          Você ainda não fez avaliações
                        </p>
                        <Link
                          to="/patient/feedback/new"
                          className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                        >
                          Fazer primeira avaliação
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {feedback.map((item) => (
                          <Link
                            key={item.id}
                            to={`/patient/feedback/${item.id}`}
                            className="group block"
                          >
                            <div className="bg-white dark:bg-gray-900/50 rounded-xl p-4 ring-1 ring-gray-200/60 dark:ring-gray-700/60 hover:ring-blue-400/60 dark:hover:ring-blue-500/60 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                  <div className="flex items-center gap-0.5 flex-shrink-0 mt-0.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <StarIcon
                                        key={star}
                                        className={`h-4 w-4 ${
                                          star <= item.rating
                                            ? 'text-yellow-400 fill-yellow-400'
                                            : 'text-gray-300 dark:text-gray-600'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                      {item.subject}
                                    </p>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                      {item.category} • {item.date}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                    <div className="mt-6">
                      <Link
                        to="/patient/feedback"
                        className="w-full inline-flex justify-center items-center px-4 py-2 ring-1 rounded-lg shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 ring-gray-300 dark:ring-gray-600 transition-all hover:shadow-md"
                      >
                        Ver todas as avaliações
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}