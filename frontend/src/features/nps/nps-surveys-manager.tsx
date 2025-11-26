import {
  CalendarIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  LinkIcon,
  PencilIcon,
  PlusIcon,
  Squares2X2Icon,
  TrashIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import { npsService } from '../../services'
import type { NPSSurvey } from '../../types'

interface NPSSurveysManagerProps {
  className?: string
}

export const NPSSurveysManager: React.FC<NPSSurveysManagerProps> = ({ className = '' }) => {
  const navigate = useNavigate()
  const [copiedToken, setCopiedToken] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false)
  const queryClient = useQueryClient()

  // Fetch surveys
  const { data: surveys = [], isLoading, error } = useQuery({
    queryKey: ['nps-surveys'],
    queryFn: async () => {
      const result = await npsService.getSurveys()
      return result
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  })

  // Toggle survey status
  const toggleSurveyMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      if (isActive) {
        return await npsService.deactivateSurvey(id)
      }
      return await npsService.activateSurvey(id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps-surveys'] })
    },
  })

  // Delete survey mutation
  const deleteSurveyMutation = useMutation({
    mutationFn: async (id: string) => {
      return await npsService.deleteSurvey(id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps-surveys'] })
      setDeletingId(null)
      toast.success('Pesquisa excluída com sucesso!')
    },
    onError: () => {
      toast.error('Erro ao excluir pesquisa')
    },
  })

  // Delete all surveys mutation
  const deleteAllSurveysMutation = useMutation({
    mutationFn: async () => {
      return await npsService.deleteAllSurveys()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['nps-surveys'] })
      setShowDeleteAllModal(false)
      toast.success(data.message)
    },
    onError: () => {
      toast.error('Erro ao excluir pesquisas')
    },
  })

  const handleCopyLink = (survey: NPSSurvey) => {
    const publicUrl = `${window.location.origin}/public/nps/${survey.token}`
    navigator.clipboard.writeText(publicUrl)
    setCopiedToken(survey.id)
    setTimeout(() => setCopiedToken(null), 2000)
  }

  const handleEditSurvey = (surveyId: string) => {
    navigate(`/nps/surveys/edit/${surveyId}`)
  }

  const handleDeleteClick = (surveyId: string) => {
    setDeletingId(surveyId)
  }

  const handleConfirmDelete = () => {
    if (deletingId) {
      deleteSurveyMutation.mutate(deletingId)
    }
  }

  const handleCancelDelete = () => {
    setDeletingId(null)
  }

  const handleDeleteAllClick = () => {
    if (surveys.length > 0) {
      setShowDeleteAllModal(true)
    }
  }

  const handleConfirmDeleteAll = () => {
    deleteAllSurveysMutation.mutate()
  }

  const handleCancelDeleteAll = () => {
    setShowDeleteAllModal(false)
  }

  const getStatusBadge = (survey: NPSSurvey) => {
    if (!survey.isActive) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
          <XCircleIcon className="w-3.5 h-3.5" />
          Inativa
        </span>
      )
    }

    if (survey.expiresAt && new Date(survey.expiresAt) < new Date()) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
          <XCircleIcon className="w-3.5 h-3.5" />
          Expirada
        </span>
      )
    }

    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
        <CheckCircleIcon className="w-3.5 h-3.5" />
        Ativa
      </span>
    )
  }

  if (isLoading) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          <div className="space-y-4">
            {Array.from({ length: 3 }, (_, i) => ({ id: `skeleton-${i}` })).map((item) => (
              <div key={item.id} className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center text-red-600 dark:text-red-400">
          <p>Erro ao carregar pesquisas</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`max-w-7xl mx-auto p-8 ${className}`}>
      <div className="group relative w-full h-full">
        {/* Rotating blur background */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-indigo-200/40 dark:via-indigo-500/20"></div>
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-purple-200/30 dark:via-purple-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
        </div>

        {/* Border gradient */}
        <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-blue-400/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-blue-700/40"></div>

        {/* Card */}
        <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.3)] rounded-2xl shadow-lg ring-indigo-200/50 hover:ring-indigo-300/60 dark:ring-indigo-700/50 dark:hover:ring-indigo-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
          <div className="space-y-6 p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>NPS / Pesquisas</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                    <Squares2X2Icon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Gerenciar Pesquisas
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Crie e gerencie links de pesquisa NPS
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  {surveys.length > 0 && (
                    <button
                      type="button"
                      onClick={handleDeleteAllClick}
                      disabled={deleteAllSurveysMutation.isPending}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-all shadow-lg hover:shadow-xl disabled:opacity-50"
                    >
                      <TrashIcon className="w-5 h-5" />
                      Excluir Todas
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/nps/surveys/new')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg font-medium transition-all shadow-lg hover:shadow-xl"
                  >
                    <PlusIcon className="w-5 h-5" />
                    Nova Pesquisa
                  </button>
                </div>
              </div>
            </div>

            {/* Surveys List */}
            <div className="space-y-4">
              {surveys.length === 0 ? (
                <div className="text-center py-12 bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 rounded-xl ring-1 ring-gray-200 dark:ring-gray-700">
                  <Squares2X2Icon className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    Nenhuma pesquisa criada
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    Crie sua primeira pesquisa NPS para começar a coletar feedback
                  </p>
                </div>
              ) : (
                surveys.map((survey) => (
                  <div
                    key={survey.id}
                    className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 p-6 rounded-xl ring-1 ring-gray-200/60 dark:ring-gray-700/60 hover:ring-indigo-300 dark:hover:ring-indigo-600 transition-all"
                  >
                    <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                      {/* Survey Info */}
                      <div className="flex-1 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                              {survey.title}
                            </h3>
                            {survey.description && (
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                {survey.description}
                              </p>
                            )}
                          </div>
                          {getStatusBadge(survey)}
                        </div>

                        {/* Metrics */}
                        <div className="flex flex-wrap items-center gap-4 text-sm">
                          <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                            <CalendarIcon className="w-4 h-4" />
                            <span>Criada em {new Date(survey.createdAt).toLocaleDateString('pt-BR')}</span>
                          </div>
                          {survey.expiresAt && (
                            <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                              <CalendarIcon className="w-4 h-4" />
                              <span>
                                Expira em {new Date(survey.expiresAt).toLocaleDateString('pt-BR')}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <span className="text-gray-600 dark:text-gray-400">Respostas:</span>
                            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                              {survey.totalResponses}
                            </span>
                          </div>
                          {survey.totalResponses > 0 && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-gray-600 dark:text-gray-400">NPS:</span>
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                {survey.npsScore}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Public Link */}
                        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-3 py-2 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700">
                          <LinkIcon className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                          <code className="text-xs text-gray-600 dark:text-gray-400 truncate flex-1">
                            {window.location.origin}/public/nps/{survey.token}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(survey)}
                            className="flex-shrink-0 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                            title="Copiar link"
                          >
                            {copiedToken === survey.id ? (
                              <CheckCircleIcon className="w-4 h-4 text-green-600 dark:text-green-400" />
                            ) : (
                              <ClipboardDocumentIcon className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 items-center">
                        <button
                          type="button"
                          onClick={() => handleEditSurvey(survey.id)}
                          title="Editar pesquisa"
                          className="p-2 rounded-lg transition-colors bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
                        >
                          <PencilIcon className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSurveyMutation.mutate({ id: survey.id, isActive: survey.isActive })}
                          disabled={toggleSurveyMutation.isPending}
                          title={survey.isActive ? 'Desativar pesquisa' : 'Ativar pesquisa'}
                          className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                            survey.isActive
                              ? 'bg-orange-100 text-orange-700 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:hover:bg-orange-900/50'
                              : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300 dark:hover:bg-green-900/50'
                          }`}
                        >
                          {survey.isActive ? <XCircleIcon className="w-5 h-5" /> : <CheckCircleIcon className="w-5 h-5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(survey.id)}
                          title="Excluir pesquisa"
                          className="p-2 rounded-lg transition-colors bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <TrashIcon className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Confirmar Exclusão
              </h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Tem certeza que deseja excluir esta pesquisa? Esta ação não pode ser desfeita e todas as respostas associadas serão perdidas.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={handleCancelDelete}
                disabled={deleteSurveyMutation.isPending}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteSurveyMutation.isPending}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {deleteSurveyMutation.isPending ? 'Excluindo...' : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Confirmation Modal */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                <TrashIcon className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Excluir Todas as Pesquisas
              </h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              Tem certeza que deseja excluir <strong className="text-red-600 dark:text-red-400">TODAS</strong> as pesquisas?
            </p>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Esta ação não pode ser desfeita. Todas as {surveys.length} pesquisa(s) e suas respostas associadas serão permanentemente excluídas.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={handleCancelDeleteAll}
                disabled={deleteAllSurveysMutation.isPending}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAll}
                disabled={deleteAllSurveysMutation.isPending}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {deleteAllSurveysMutation.isPending ? 'Excluindo...' : 'Excluir Todas'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
