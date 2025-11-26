import {
  CheckCircleIcon,
  ClockIcon,
  EyeIcon,
  PlusIcon,
  UserIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import type React from 'react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { npsService } from '../services/nps'

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const PatientFeedbackPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, tenant } = useAuth()
  const [selectedFilter, setSelectedFilter] = useState('all')
  const [feedbacks, setFeedbacks] = useState<Array<{
    id: string
    rating: number
    category: string
    subject: string
    message: string
    anonymous: boolean
    patientName: string | null
    createdAt: string
  }>>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Load feedbacks on mount
  useEffect(() => {
    const loadFeedbacks = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const response = await npsService.getMyFeedback(1, 20)
        setFeedbacks(response.feedback)
      } catch (err) {
        console.error('Error loading feedbacks:', err)
        setError('Erro ao carregar avaliações. Tente novamente.')
        toast.error('Erro ao carregar avaliações')
      } finally {
        setIsLoading(false)
      }
    }

    loadFeedbacks()
  }, [])

  const filteredFeedbacks = feedbacks.filter((feedback) => {
    if (selectedFilter === 'all') return true
    return feedback.category === selectedFilter
  })

  const categories = ['Atendimento', 'Qualidade do Serviço', 'Instalações', 'Pontualidade', 'Comunicação', 'Preço/Valor', 'Geral', 'Outro']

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
                  <span>{tenant?.name || 'Avertum'} / Avaliações</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Minhas Avaliações
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Acompanhe suas avaliações e feedback
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/patient/feedback/new')}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                  >
                    <PlusIcon className="h-4 w-4" />
                    Nova Avaliação
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {/* Quick Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 overflow-hidden rounded-lg p-5 ring-1 ring-blue-200 dark:ring-blue-700">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <StarIconSolid className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-blue-700 dark:text-blue-300 truncate">
                            Total de Avaliações
                          </dt>
                          <dd className="text-lg font-semibold text-blue-900 dark:text-blue-100">
                            {feedbacks.length}
                          </dd>
                        </dl>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 overflow-hidden rounded-lg p-5 ring-1 ring-yellow-200 dark:ring-yellow-700">
                    <div className="flex items-center">
                      <div className="flex-shrink-0">
                        <StarIconSolid className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                      </div>
                      <div className="ml-5 w-0 flex-1">
                        <dl>
                          <dt className="text-sm font-medium text-yellow-700 dark:text-yellow-300 truncate">
                            Média de Avaliação
                          </dt>
                          <dd className="text-lg font-semibold text-yellow-900 dark:text-yellow-100">
                            {feedbacks.length > 0
                              ? (feedbacks.reduce((acc, f) => acc + f.rating, 0) / feedbacks.length).toFixed(1)
                              : '0.0'}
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
                            Última Avaliação
                          </dt>
                          <dd className="text-lg font-semibold text-green-900 dark:text-green-100">
                            Recente
                          </dd>
                        </dl>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filtros */}
                <div className="bg-gray-50/50 dark:bg-gray-900/20 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
                  <div className="px-6 py-4">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          placeholder="Buscar por assunto..."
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
                            {categories.map((cat) => (
                              <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Loading state */}
                {isLoading && (
                  <div className="text-center py-12">
                    <div className="animate-spin h-12 w-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Carregando avaliações...
                    </p>
                  </div>
                )}

                {/* Error state */}
                {error && !isLoading && (
                  <div className="text-center py-12">
                    <StarIcon className="mx-auto h-12 w-12 text-red-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                      Erro ao carregar avaliações
                    </h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {error}
                    </p>
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="mt-4 inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                    >
                      Tentar Novamente
                    </button>
                  </div>
                )}

                {/* Lista de Feedbacks */}
                {!isLoading && !error && (
                  <div className="space-y-4">
                    {filteredFeedbacks.map((feedback) => (
                    <div
                      key={feedback.id}
                      className="group relative bg-white dark:bg-gray-900/50 rounded-xl overflow-hidden ring-1 ring-gray-200/60 dark:ring-gray-700/60 hover:ring-blue-400/60 dark:hover:ring-blue-500/60 transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/10 dark:hover:shadow-blue-500/20"
                    >
                      {/* Rating bar */}
                      <div className={`absolute top-0 left-0 right-0 h-1 ${
                        feedback.rating === 5 ? 'bg-gradient-to-r from-green-500 to-green-600' :
                        feedback.rating === 4 ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                        feedback.rating === 3 ? 'bg-gradient-to-r from-yellow-500 to-yellow-600' :
                        'bg-gradient-to-r from-orange-500 to-orange-600'
                      }`}></div>

                      <div className="px-6 py-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            {/* Header */}
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <StarIconSolid
                                    key={star}
                                    className={`h-5 w-5 ${
                                      star <= feedback.rating
                                        ? 'text-yellow-400'
                                        : 'text-gray-300 dark:text-gray-600'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
                                {feedback.category}
                              </span>
                              {feedback.anonymous ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                                  <UserIcon className="h-3.5 w-3.5" />
                                  Anônimo
                                </span>
                              ) : (
                                feedback.patientName && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">
                                    <UserIcon className="h-3.5 w-3.5" />
                                    {feedback.patientName}
                                  </span>
                                )
                              )}
                            </div>

                            {/* Subject */}
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {feedback.subject}
                            </h3>

                            {/* Message */}
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2 leading-relaxed">
                              {feedback.message}
                            </p>

                            {/* Footer info */}
                            <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                              <span className="flex items-center gap-1.5">
                                <ClockIcon className="h-3.5 w-3.5" />
                                {formatDate(feedback.createdAt)}
                              </span>
                            </div>
                          </div>

                          {/* Action button */}
                          <div className="flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/patient/feedback/${feedback.id}`)}
                              className="inline-flex items-center gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 text-sm font-medium rounded-lg py-2.5 px-4 ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 hover:shadow-md"
                            >
                              <EyeIcon className="h-4 w-4" />
                              <span className="hidden sm:inline">Ver Detalhes</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                    ))}

                    {filteredFeedbacks.length === 0 && (
                      <div className="text-center py-12">
                        <StarIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                          Nenhuma avaliação encontrada
                        </h3>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                          Você ainda não fez avaliações ou nenhuma corresponde aos filtros aplicados.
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
