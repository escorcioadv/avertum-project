import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  DocumentTextIcon,
  PencilIcon,
  PlusIcon,
  QuestionMarkCircleIcon,
  Squares2X2Icon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type React from 'react'
import { useEffect, useId, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { npsService } from '../services'
import type { NPSCreateRequest, NPSQuestion } from '../types'
import { NPSQuestionType } from '../types'

export const NPSSurveyCreatePage: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const uid = useId()
  const { id } = useParams<{ id: string }>()
  const isEditMode = !!id

  const [formData, setFormData] = useState<NPSCreateRequest>({
    title: `Pesquisa NPS - ${new Date().toLocaleDateString('pt-BR')}`,
    description: '',
    isPublic: true,
    questions: [], // Perguntas customizadas opcionais
  })

  const [showQuestions, setShowQuestions] = useState(false)

  // Load survey data when in edit mode
  const { data: surveyData } = useQuery({
    queryKey: ['nps-survey', id],
    queryFn: () => npsService.getSurvey(id!),
    enabled: isEditMode,
  })

  // Populate form data when survey data loads
  useEffect(() => {
    if (surveyData && isEditMode) {
      setFormData({
        title: surveyData.title,
        description: surveyData.description || '',
        expiresAt: surveyData.expiresAt,
        isPublic: surveyData.isPublic,
        questions: surveyData.questions || [], // Load custom questions from backend
      })
      if (surveyData.questions && surveyData.questions.length > 0) {
        setShowQuestions(true) // Show questions section if there are custom questions
      }
    }
  }, [surveyData, isEditMode])

  // Create survey mutation
  const createSurveyMutation = useMutation({
    mutationFn: async (data: NPSCreateRequest) => {
      return await npsService.createSurvey(data)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps-surveys'] })
      navigate('/nps')
    },
  })

  // Update survey mutation
  const updateSurveyMutation = useMutation({
    mutationFn: async (data: { id: string; title: string; description?: string; expiresAt?: Date; isPublic?: boolean; questions?: NPSQuestion[] }) => {
      return await npsService.updateSurvey(data.id, {
        title: data.title,
        description: data.description,
        expiresAt: data.expiresAt,
        isPublic: data.isPublic,
        questions: data.questions,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps-surveys'] })
      queryClient.invalidateQueries({ queryKey: ['nps-survey', id] })
      navigate('/nps')
    },
  })

  const handleInputChange = (field: keyof NPSCreateRequest, value: string | boolean | Date) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleAddQuestion = () => {
    const newQuestion: NPSQuestion = {
      id: `temp-${Date.now()}`,
      type: NPSQuestionType.TEXT,
      question: '',
      isRequired: false,
      order: formData.questions?.length || 0,
    }
    setFormData((prev) => ({
      ...prev,
      questions: [...(prev.questions || []), newQuestion],
    }))
  }

  const handleRemoveQuestion = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions?.filter((_, i) => i !== index) || [],
    }))
  }

  const handleQuestionChange = (index: number, field: keyof NPSQuestion, value: any) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions?.map((q, i) => (i === index ? { ...q, [field]: value } : q)) || [],
    }))
  }

  const handleMoveQuestion = (index: number, direction: 'up' | 'down') => {
    if (!formData.questions) return
    const newQuestions = [...formData.questions]
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= newQuestions.length) return

    ;[newQuestions[index], newQuestions[targetIndex]] = [newQuestions[targetIndex], newQuestions[index]]
    newQuestions.forEach((q, i) => {
      q.order = i
    })

    setFormData((prev) => ({ ...prev, questions: newQuestions }))
  }

  const handleAddOption = (questionIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions?.map((q, i) =>
        i === questionIndex
          ? { ...q, options: [...(q.options || []), ''] }
          : q
      ) || [],
    }))
  }

  const handleOptionChange = (questionIndex: number, optionIndex: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions?.map((q, i) =>
        i === questionIndex
          ? { ...q, options: q.options?.map((opt, oi) => (oi === optionIndex ? value : opt)) }
          : q
      ) || [],
    }))
  }

  const handleRemoveOption = (questionIndex: number, optionIndex: number) => {
    setFormData((prev) => ({
      ...prev,
      questions: prev.questions?.map((q, i) =>
        i === questionIndex
          ? { ...q, options: q.options?.filter((_, oi) => oi !== optionIndex) }
          : q
      ) || [],
    }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isEditMode && id) {
      updateSurveyMutation.mutate({
        id,
        title: formData.title,
        description: formData.description,
        expiresAt: formData.expiresAt,
        isPublic: formData.isPublic,
        questions: formData.questions,
      })
    } else {
      createSurveyMutation.mutate(formData)
    }
  }

  const questionTypeLabels = {
    [NPSQuestionType.SCALE]: 'Escala (0-10)',
    [NPSQuestionType.TEXT]: 'Texto Aberto',
    [NPSQuestionType.MULTIPLE_CHOICE]: 'Múltipla Escolha',
    [NPSQuestionType.YES_NO]: 'Sim/Não',
  }

  return (
    <DashboardLayout
      showBreadcrumbs={false}
    >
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
                  <span>NPS / Pesquisas / {isEditMode ? 'Editar Pesquisa' : 'Nova Pesquisa'}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                  {isEditMode ? 'Editar Pesquisa NPS' : 'Nova Pesquisa NPS'}
                </h2>
                <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                  {isEditMode
                    ? 'Atualize os dados da pesquisa de satisfação'
                    : 'Preencha os dados para criar uma nova pesquisa de satisfação'}
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Informações da Pesquisa
                    </h2>
                  </div>

                  {/* Title */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={`${uid}-title`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Título da Pesquisa *
                    </label>
                    <div className="relative group/title">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <DocumentTextIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        id={`${uid}-title`}
                        value={formData.title}
                        onChange={(e) => handleInputChange('title', e.target.value)}
                        placeholder="Ex: Pesquisa de Satisfação - Janeiro 2025"
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        required
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={`${uid}-description`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Descrição (opcional)
                    </label>
                    <div className="relative group/description">
                      <div className="absolute top-3 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Info icon"
                        >
                          <title>Info icon</title>
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="12" y1="16" x2="12" y2="12"></line>
                          <line x1="12" y1="8" x2="12.01" y2="8"></line>
                        </svg>
                      </div>
                      <textarea
                        id={`${uid}-description`}
                        value={formData.description}
                        onChange={(e) => handleInputChange('description', e.target.value)}
                        rows={4}
                        placeholder="Descreva o objetivo desta pesquisa..."
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600 resize-none"
                      />
                    </div>
                  </div>

                  {/* Expiration Date */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={`${uid}-expiresAt`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Data de Expiração (opcional)
                    </label>
                    <div className="relative group/expires">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <CalendarIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="date"
                        id={`${uid}-expiresAt`}
                        value={formData.expiresAt ? formData.expiresAt.toISOString().split('T')[0] : ''}
                        onChange={(e) =>
                          handleInputChange(
                            'expiresAt',
                            e.target.value ? new Date(e.target.value) : undefined as unknown as Date
                          )
                        }
                        min={new Date().toISOString().split('T')[0]}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                      Se definido, a pesquisa não aceitará mais respostas após esta data
                    </p>
                  </div>

                  {/* Public Checkbox */}
                  <div className="col-span-1 md:col-span-2">
                    <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/50 dark:from-blue-900/30 dark:to-blue-800/20 p-4 rounded-lg ring-1 ring-blue-200 dark:ring-blue-700">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id={`${uid}-isPublic`}
                          checked={formData.isPublic}
                          onChange={(e) => handleInputChange('isPublic', e.target.checked)}
                          className="mt-1 w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                        />
                        <div className="flex-1">
                          <label htmlFor={`${uid}-isPublic`} className="text-sm font-medium text-gray-900 dark:text-white">
                            Pesquisa pública
                          </label>
                          <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                            Permite que qualquer pessoa com o link possa responder a pesquisa
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Custom Questions Section */}
                <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Perguntas Customizadas (Opcional)
                      </h3>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                        Por padrão, a pesquisa usa NPS padrão (nota 0-10 + comentário). Adicione perguntas extras se desejar.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQuestions(!showQuestions)}
                      className="inline-flex items-center gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 text-sm font-medium rounded-lg py-2.5 px-4 ring-blue-300 hover:ring-blue-400 dark:ring-blue-600 dark:hover:ring-blue-500 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 hover:shadow-md"
                    >
                      {showQuestions ? 'Ocultar' : 'Adicionar Perguntas'}
                    </button>
                  </div>

                  {showQuestions && (
                    <div className="space-y-4">
                      {formData.questions?.map((question, index) => (
                        <div
                          key={question.id}
                          className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 border border-gray-200/60 dark:border-gray-700/60 rounded-xl p-5 ring-1 ring-gray-200/50 dark:ring-gray-700/50"
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                              <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                                Pergunta {index + 1}
                              </h4>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(index, 'up')}
                                disabled={index === 0}
                                className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                title="Mover para cima"
                              >
                                <ChevronUpIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveQuestion(index, 'down')}
                                disabled={index === (formData.questions?.length || 0) - 1}
                                className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                title="Mover para baixo"
                              >
                                <ChevronDownIcon className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(index)}
                                className="p-1 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                                title="Remover pergunta"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-4">
                            {/* Question Type */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                                Tipo de Pergunta
                              </label>
                              <div className="relative group/type">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                                  <Squares2X2Icon className="h-4 w-4" />
                                </div>
                                <Select
                                  value={question.type}
                                  onValueChange={(value) => handleQuestionChange(index, 'type', value as NPSQuestionType)}
                                >
                                  <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Object.entries(questionTypeLabels).map(([value, label]) => (
                                      <SelectItem key={value} value={value}>
                                        {label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            {/* Question Text */}
                            <div>
                              <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                                Pergunta *
                              </label>
                              <div className="relative group/question">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                                  <QuestionMarkCircleIcon className="h-4 w-4" />
                                </div>
                                <input
                                  type="text"
                                  value={question.question}
                                  onChange={(e) => handleQuestionChange(index, 'question', e.target.value)}
                                  placeholder="Digite a pergunta..."
                                  className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                                  required
                                />
                              </div>
                            </div>

                            {/* Multiple Choice Options */}
                            {question.type === NPSQuestionType.MULTIPLE_CHOICE && (
                              <div>
                                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                                  Opções
                                </label>
                                <div className="space-y-2">
                                  {question.options?.map((option, optIndex) => (
                                    <div key={optIndex} className="flex items-center gap-2">
                                      <div className="relative flex-1 group/option">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                                          <svg
                                            className="h-4 w-4"
                                            fill="none"
                                            viewBox="0 0 24 24"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            aria-label="Option icon"
                                          >
                                            <title>Option icon</title>
                                            <circle cx="12" cy="12" r="10"></circle>
                                            <path d="M9 12l2 2 4-4"></path>
                                          </svg>
                                        </div>
                                        <input
                                          type="text"
                                          value={option}
                                          onChange={(e) => handleOptionChange(index, optIndex, e.target.value)}
                                          placeholder={`Opção ${optIndex + 1}`}
                                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                                        />
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveOption(index, optIndex)}
                                        className="p-2 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                                      >
                                        <TrashIcon className="h-4 w-4" />
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => handleAddOption(index)}
                                    className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
                                  >
                                    + Adicionar opção
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Required Checkbox */}
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                id={`${uid}-required-${index}`}
                                checked={question.isRequired}
                                onChange={(e) => handleQuestionChange(index, 'isRequired', e.target.checked)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                              />
                              <label htmlFor={`${uid}-required-${index}`} className="text-xs text-gray-700 dark:text-gray-300">
                                Campo obrigatório
                              </label>
                            </div>
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="w-full inline-flex items-center justify-center gap-2 ring-1 transition-all duration-300 focus:outline-none text-sm font-medium rounded-lg py-3 px-4 ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                      >
                        <PlusIcon className="h-5 w-5" />
                        Adicionar Pergunta
                      </button>
                    </div>
                  )}
                </div>

                {/* Error Message */}
                {(createSurveyMutation.isError || updateSurveyMutation.isError) && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                    <p className="text-sm text-red-800 dark:text-red-300">
                      {isEditMode ? 'Erro ao atualizar pesquisa. Tente novamente.' : 'Erro ao criar pesquisa. Tente novamente.'}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => navigate('/nps')}
                    disabled={createSurveyMutation.isPending || updateSurveyMutation.isPending}
                    className="inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg py-3 px-6 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed w-full"
                  >
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-label="Back icon"
                    >
                      <title>Back icon</title>
                      <path d="m15 18-6-6 6-6"></path>
                    </svg>
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={createSurveyMutation.isPending || updateSurveyMutation.isPending}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-3 px-6 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed w-full"
                  >
                    {isEditMode ? (
                      updateSurveyMutation.isPending ? (
                        <div className="flex items-center gap-2">
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                          Salvando Alterações...
                        </div>
                      ) : (
                        <>
                          <PencilIcon className="w-5 h-5" />
                          Salvar Alterações
                        </>
                      )
                    ) : (
                      createSurveyMutation.isPending ? (
                        <div className="flex items-center gap-2">
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                          Criando Pesquisa...
                        </div>
                      ) : (
                        <>
                          <PlusIcon className="w-5 h-5" />
                          Criar Pesquisa
                        </>
                      )
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
