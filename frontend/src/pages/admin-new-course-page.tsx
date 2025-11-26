import type React from 'react'
import { useEffect, useId, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  AcademicCapIcon,
  DocumentTextIcon,
  BookOpenIcon,
  ClockIcon,
  ChartBarIcon,
  TagIcon,
  CheckIcon,
  PlusIcon,
  XMarkIcon,
  VideoCameraIcon,
  BuildingOfficeIcon,
} from '@heroicons/react/24/outline'
import { LightBulbIcon } from '@heroicons/react/24/solid'
import { AdminLayout } from '../layouts'
import { tenantApi } from '../services/tenant-api'
import { educationApi } from '../services/education-api'

interface Course {
  id: string
  name: string
  description?: string
  duration?: number
  type: 'MICROLEARNING' | 'EDUCATIVO'
  isActive: boolean
  isPublished: boolean
  passingScore?: number
  lessonsCount: number
  enrollmentsCount: number
  createdAt: string
  updatedAt: string
  videoUrl?: string
  tags?: string[]
  objectives?: string[]
  tenantIds?: string[]
  tenants?: Array<{ id: string; name: string }>
}

// Duration formatter function
const formatDuration = (minutes: number): string => {
  if (minutes < 60) {
    return `${minutes}min`
  }
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (remainingMinutes === 0) {
    return `${hours}h`
  }
  return `${hours}h ${remainingMinutes}min`
}

export const AdminNewCoursePage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)

  // Generate unique IDs for form elements
  const nameId = useId()
  const descriptionId = useId()
  const durationId = useId()
  const typeId = useId()
  const passingScoreId = useId()
  const videoUrlId = useId()
  const tenantSelectId = useId()

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration: '',
    type: 'MICROLEARNING' as 'MICROLEARNING' | 'EDUCATIVO',
    passingScore: '80',
    videoUrl: '',
    selectedTenants: [] as string[],
    isActive: true,
    isPublished: false,
    tags: [''],
    objectives: [''],
  })

  const [availableTenants, setAvailableTenants] = useState<{ id: string; name: string }[]>([])
  const [isLoadingTenants, setIsLoadingTenants] = useState(true)
  const [isLoadingCourse, setIsLoadingCourse] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load tenants on component mount
  useEffect(() => {
    loadTenants()
  }, [])

  // Load course data when in edit mode
  useEffect(() => {
    if (!isEditMode || !id) return

    // Define tipo para location.state
    const state = location.state as { courseData?: {
      id: string
      name: string
      description?: string
      videoUrl?: string
      duration?: number
      type: string
      passingScore?: number
      isActive: boolean
      isPublished: boolean
      tags?: string[]
      objectives?: string[]
      tenantIds?: string[]
    } } | null

    // Priority 1: location.state (instant load)
    if (state?.courseData) {
      console.log('✅ Loading from location.state (instant)', state.courseData)
      setFormData({
        name: state.courseData.name,
        description: state.courseData.description || '',
        duration: state.courseData.duration?.toString() || '',
        type: state.courseData.type as any,
        passingScore: state.courseData.passingScore?.toString() || '80',
        videoUrl: state.courseData.videoUrl || '',
        selectedTenants: state.courseData.tenantIds || [],
        isActive: state.courseData.isActive,
        isPublished: state.courseData.isPublished,
        tags: state.courseData.tags && state.courseData.tags.length > 0 ? state.courseData.tags : [''],
        objectives: state.courseData.objectives && state.courseData.objectives.length > 0 ? state.courseData.objectives : [''],
      })
      return
    }

    // Fallback: API GET (for refresh, direct navigation)
    console.log('⚠️ location.state empty, loading from API (fallback)')
    loadCourse(id)
  }, [id, isEditMode, location.state])

  const loadTenants = async () => {
    setIsLoadingTenants(true)
    try {
      const tenants = await tenantApi.listActiveTenants()
      console.log('📍 Tenants carregados:', tenants)
      setAvailableTenants(tenants)
    } catch (error) {
      console.error('Error loading tenants:', error)
      toast.error('Erro ao carregar clínicas')
    } finally {
      setIsLoadingTenants(false)
    }
  }

  const loadCourse = async (courseId: string) => {
    setIsLoadingCourse(true)
    try {
      const course = await educationApi.getCourse(courseId, true) // includeDetails=true

      console.log('📍 Curso carregado para edição:', course)

      // Preencher TODOS os campos do formulário
      setFormData({
        name: course.name,
        description: course.description || '',
        duration: course.duration?.toString() || '',
        type: course.type,
        passingScore: course.passingScore?.toString() || '80',

        // ✅ CORRIGIDO: Mapear videoUrl do backend
        videoUrl: course.videoUrl || '',

        // ✅ CORRIGIDO: Mapear tenantIds do backend (courseAccess)
        selectedTenants: course.tenantIds || [],

        isActive: course.isActive,
        isPublished: course.isPublished,

        // ✅ CORRIGIDO: Mapear tags do backend (com fallback para array vazio com string vazia)
        tags: course.tags && course.tags.length > 0 ? course.tags : [''],

        // ✅ CORRIGIDO: Mapear objectives do backend (com fallback para array vazio com string vazia)
        objectives: course.objectives && course.objectives.length > 0 ? course.objectives : [''],
      })
    } catch (error) {
      console.error('Erro ao carregar curso:', error)
      toast.error('Erro ao carregar curso')
      navigate('/admin/education')
    } finally {
      setIsLoadingCourse(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const cleanTags = formData.tags.filter((tag) => tag.trim() !== '')
      const cleanObjectives = formData.objectives.filter((obj) => obj.trim() !== '')

      // Validation
      if (cleanObjectives.length === 0) {
        toast.error('Adicione pelo menos um objetivo de aprendizagem')
        setIsSubmitting(false)
        return
      }

      const courseData = {
        name: formData.name,
        description: formData.description || undefined,
        duration: formData.duration ? parseInt(formData.duration) : undefined,
        type: formData.type,
        passingScore: formData.passingScore ? parseInt(formData.passingScore) : undefined,
        isPublished: formData.isPublished,
        isActive: formData.isActive,
        videoUrl: formData.videoUrl || undefined,      // ✅ CORRIGIDO: Enviar videoUrl
        tags: cleanTags,                               // ✅ CORRIGIDO: Enviar tags
        objectives: cleanObjectives,                   // ✅ CORRIGIDO: Enviar objectives
        tenantIds: formData.selectedTenants,           // ✅ CORRIGIDO: Enviar tenantIds
      }

      if (isEditMode && id) {
        // EDITAR curso existente
        console.log('Atualizando curso:', { id, ...courseData })
        await educationApi.updateCourse(id, courseData)
        toast.success('Curso atualizado com sucesso!')
      } else {
        // CRIAR novo curso
        console.log('Criando curso:', courseData)
        await educationApi.createCourse(courseData)
        toast.success('Curso criado com sucesso!')
      }

      // Redirecionar de volta para a página de educação com reload flag
      navigate('/admin/education', { state: { reload: true } })
    } catch (error) {
      console.error(isEditMode ? 'Erro ao atualizar curso:' : 'Erro ao criar curso:', error)
      toast.error(isEditMode ? 'Erro ao atualizar curso. Tente novamente.' : 'Erro ao criar curso. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const addTag = () => {
    setFormData((prev) => ({
      ...prev,
      tags: [...prev.tags, ''],
    }))
  }

  const removeTag = (index: number) => {
    if (formData.tags.length > 1) {
      setFormData((prev) => ({
        ...prev,
        tags: prev.tags.filter((_, i) => i !== index),
      }))
    }
  }

  const updateTag = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.map((tag, i) => (i === index ? value : tag)),
    }))
  }

  const addObjective = () => {
    setFormData((prev) => ({
      ...prev,
      objectives: [...prev.objectives, ''],
    }))
  }

  const removeObjective = (index: number) => {
    if (formData.objectives.length > 1) {
      setFormData((prev) => ({
        ...prev,
        objectives: prev.objectives.filter((_, i) => i !== index),
      }))
    }
  }

  const updateObjective = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      objectives: prev.objectives.map((obj, i) => (i === index ? value : obj)),
    }))
  }

  const toggleTenant = (tenantId: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedTenants: prev.selectedTenants.includes(tenantId)
        ? prev.selectedTenants.filter((id) => id !== tenantId)
        : [...prev.selectedTenants, tenantId],
    }))
  }

  const selectAllTenants = () => {
    setFormData((prev) => ({
      ...prev,
      selectedTenants: availableTenants.map((t) => t.id),
    }))
  }

  const deselectAllTenants = () => {
    setFormData((prev) => ({
      ...prev,
      selectedTenants: [],
    }))
  }

  const handleCancel = () => {
    navigate('/admin/education')
  }

  const getTypeDescription = () => {
    switch (formData.type) {
      case 'MICROLEARNING':
        return 'Cursos rápidos e focados, ideais para aprendizado ágil (até 60 minutos)'
      case 'EDUCATIVO':
        return 'Cursos completos e detalhados para formação aprofundada'
      default:
        return ''
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form - 2 columns */}
          <div className="lg:col-span-2">
              <section className="relative w-full">
          <div className="group relative w-full h-full">
            {/* Rotating blur background */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-900/20"></div>
              <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-900/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
            </div>

            {/* Border gradient */}
            <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 dark:from-blue-800/40 via-blue-300/40 dark:via-blue-700/30 to-indigo-300/60 dark:to-indigo-800/40"></div>

            {/* Card */}
            <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-800/30 hover:ring-blue-300/60 dark:hover:ring-blue-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-8 lg:p-12 flex flex-col h-full">
                {/* Header */}
                <div className="mb-8">
                  <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    <span>Administração / Educação</span>
                  </div>
                  <h2 className="text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                    {isEditMode ? 'Editar Curso' : 'Novo Curso'}
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                    {isEditMode ? 'Atualize as informações do curso' : 'Crie um novo curso educacional para capacitar sua equipe'}
                  </p>
                </div>

                {/* Loading spinner */}
                {isLoadingCourse ? (
                  <div className="flex items-center justify-center min-h-96">
                    <div className="flex flex-col items-center gap-4">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Carregando curso...</p>
                    </div>
                  </div>
                ) : (
                  /* Form */
                  <form onSubmit={handleSubmit} className="space-y-8">
                  {/* Basic Information Section */}
                  <div className="space-y-5">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Informações Básicas
                    </h3>

                    {/* Course Name */}
                    <div>
                      <label
                        htmlFor={nameId}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Nome do Curso *
                      </label>
                      <div className="relative group/name">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                          <AcademicCapIcon className="h-4 w-4" />
                        </div>
                        <input
                          id={nameId}
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                          placeholder="ex: Fundamentos da Advocacia Digital"
                          required
                        />
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label
                        htmlFor={descriptionId}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Descrição
                      </label>
                      <div className="relative group/description">
                        <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                          <DocumentTextIcon className="h-4 w-4" />
                        </div>
                        <textarea
                          id={descriptionId}
                          value={formData.description}
                          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                          rows={4}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                          placeholder="Descreva o conteúdo, público-alvo e benefícios do curso..."
                        />
                      </div>
                    </div>

                    {/* Video URL */}
                    <div>
                      <label
                        htmlFor={videoUrlId}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        URL do Vídeo
                      </label>
                      <div className="relative group/video">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                          <VideoCameraIcon className="h-4 w-4" />
                        </div>
                        <input
                          id={videoUrlId}
                          type="url"
                          value={formData.videoUrl}
                          onChange={(e) => setFormData((prev) => ({ ...prev, videoUrl: e.target.value }))}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                          placeholder="https://www.youtube.com/watch?v=... ou https://vimeo.com/..."
                        />
                      </div>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        URL do vídeo principal do curso (YouTube, Vimeo, etc.)
                      </p>
                    </div>
                  </div>

                  {/* Course Configuration */}
                  <div className="space-y-5">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Configurações do Curso
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Course Type */}
                      <div>
                        <label
                          htmlFor={typeId}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Tipo de Curso *
                        </label>
                        <div className="relative group/type">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <BookOpenIcon className="h-4 w-4" />
                          </div>
                          <select
                            id={typeId}
                            value={formData.type}
                            onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as any }))}
                            className="w-full rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                          >
                            <option value="MICROLEARNING">Microlearning</option>
                            <option value="EDUCATIVO">Educativo</option>
                          </select>
                        </div>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {getTypeDescription()}
                        </p>
                      </div>

                      {/* Duration */}
                      <div>
                        <label
                          htmlFor={durationId}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Duração Estimada (minutos)
                        </label>
                        <div className="relative group/duration">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <ClockIcon className="h-4 w-4" />
                          </div>
                          <input
                            id={durationId}
                            type="number"
                            min="1"
                            max="999"
                            value={formData.duration}
                            onChange={(e) => setFormData((prev) => ({ ...prev, duration: e.target.value }))}
                            className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            placeholder="30"
                          />
                        </div>
                        {formData.duration && (
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Formatado: {formatDuration(parseInt(formData.duration))}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Passing Score (conditional) */}
                    {formData.type === 'MICROLEARNING' && (
                      <div>
                        <label
                          htmlFor={passingScoreId}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Nota Mínima para Aprovação (%)
                        </label>
                        <div className="relative group/score">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <ChartBarIcon className="h-4 w-4" />
                          </div>
                          <input
                            id={passingScoreId}
                            type="number"
                            min="0"
                            max="100"
                            value={formData.passingScore}
                            onChange={(e) => setFormData((prev) => ({ ...prev, passingScore: e.target.value }))}
                            className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            placeholder="80"
                          />
                        </div>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          Percentual mínimo para o aluno ser aprovado no curso
                        </p>
                      </div>
                    )}

                    {/* Status toggles */}
                    <div className="flex items-center space-x-8 pt-4 border-t border-gray-200 dark:border-gray-700">
                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.isActive}
                          onChange={(e) => setFormData((prev) => ({ ...prev, isActive: e.target.checked }))}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 cursor-pointer"
                        />
                        <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Curso Ativo
                        </span>
                      </label>

                      <label className="flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.isPublished}
                          onChange={(e) => setFormData((prev) => ({ ...prev, isPublished: e.target.checked }))}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 cursor-pointer"
                        />
                        <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                          Publicar Imediatamente
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Tags Section */}
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <TagIcon className="h-5 w-5 text-blue-500" />
                        Tags e Categorias
                      </h3>
                      <button
                        type="button"
                        onClick={addTag}
                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                      >
                        <PlusIcon className="w-3 h-3 mr-1" />
                        Adicionar Tag
                      </button>
                    </div>

                    <div className="space-y-3">
                      {formData.tags.map((tag, index) => (
                        <div key={`tag-${index}`} className="flex items-center space-x-3">
                          <div className="relative flex-1 group/tag">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <TagIcon className="h-4 w-4" />
                            </div>
                            <input
                              type="text"
                              value={tag}
                              onChange={(e) => updateTag(index, e.target.value)}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                              placeholder="ex: direito-digital, compliance, gestão"
                            />
                          </div>
                          {formData.tags.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeTag(index)}
                              className="flex-shrink-0 p-2 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            >
                              <XMarkIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Learning Objectives */}
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <LightBulbIcon className="h-5 w-5 text-yellow-500" />
                        Objetivos de Aprendizagem
                      </h3>
                      <button
                        type="button"
                        onClick={addObjective}
                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/30 hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors"
                      >
                        <PlusIcon className="w-3 h-3 mr-1" />
                        Adicionar Objetivo
                      </button>
                    </div>

                    <div className="space-y-3">
                      {formData.objectives.map((objective, index) => (
                        <div key={`objective-${index}`} className="flex items-start space-x-3">
                          <div className="flex-shrink-0 mt-2">
                            <CheckIcon className="w-4 h-4 text-green-500" />
                          </div>
                          <div className="relative flex-1 group/objective">
                            <div className="absolute top-2.5 left-0 pl-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                              <LightBulbIcon className="h-4 w-4" />
                            </div>
                            <textarea
                              value={objective}
                              onChange={(e) => updateObjective(index, e.target.value)}
                              rows={2}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                              placeholder="ex: Compreender os fundamentos do direito digital aplicado à advocacia"
                            />
                          </div>
                          {formData.objectives.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeObjective(index)}
                              className="flex-shrink-0 p-2 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors mt-1"
                            >
                              <XMarkIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tenant Selection */}
                  <div className="space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <BuildingOfficeIcon className="h-5 w-5 text-indigo-500" />
                        Clínicas com Acesso
                      </h3>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={selectAllTenants}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-green-700 dark:text-green-300 bg-green-100 dark:bg-green-900/30 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors"
                        >
                          Selecionar Todas
                        </button>
                        <button
                          type="button"
                          onClick={deselectAllTenants}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                        >
                          Limpar Seleção
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Selecione as clínicas que terão acesso a este curso. Se nenhuma for selecionada, o curso ficará disponível para todas.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {isLoadingTenants ? (
                        <div className="col-span-2 flex items-center justify-center py-8">
                          <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 dark:border-blue-400"></div>
                          <span className="ml-3 text-sm text-gray-600 dark:text-gray-400">
                            Carregando clínicas...
                          </span>
                        </div>
                      ) : availableTenants.length === 0 ? (
                        <div className="col-span-2 text-center py-8">
                          <BuildingOfficeIcon className="h-12 w-12 mx-auto text-gray-400 dark:text-gray-600 mb-3" />
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Nenhuma clínica ativa encontrada
                          </p>
                        </div>
                      ) : (
                        availableTenants.map((tenant) => (
                          <label
                            key={tenant.id}
                            className={`flex items-center p-4 rounded-lg border-2 cursor-pointer transition-all ${
                              formData.selectedTenants.includes(tenant.id)
                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-blue-300 dark:hover:border-blue-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={formData.selectedTenants.includes(tenant.id)}
                              onChange={() => toggleTenant(tenant.id)}
                              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600 cursor-pointer"
                            />
                            <div className="ml-3 flex-1">
                              <div className="flex items-center gap-2">
                                <BuildingOfficeIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                                <span className="text-sm font-medium text-gray-900 dark:text-white">
                                  {tenant.name}
                                </span>
                              </div>
                            </div>
                            {formData.selectedTenants.includes(tenant.id) && (
                              <CheckIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            )}
                          </label>
                        ))
                      )}
                    </div>

                    {formData.selectedTenants.length > 0 && (
                      <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                        <CheckIcon className="h-4 w-4 text-green-500" />
                        <span>
                          {formData.selectedTenants.length} {formData.selectedTenants.length === 1 ? 'clínica selecionada' : 'clínicas selecionadas'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end space-x-4 pt-8">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={isSubmitting || isLoadingCourse}
                      className="px-6 py-2.5 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 ring-1 ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isLoadingCourse}
                      className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg px-6 py-2.5 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          {isEditMode ? 'Atualizando...' : 'Criando...'}
                        </>
                      ) : (
                        <>
                          <AcademicCapIcon className="w-4 h-4" />
                          {isEditMode ? 'Atualizar Curso' : 'Criar Curso'}
                        </>
                      )}
                    </button>
                  </div>
                </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Preview Sidebar - 1 column */}
      <div className="lg:col-span-1">
        <div className="sticky top-8">
          <section className="relative w-full">
            <div className="group relative w-full h-full">
              {/* Rotating blur background */}
              <div className="absolute inset-0 rounded-2xl overflow-hidden">
                <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-900/20" />
                <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-900/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]" />
              </div>

              {/* Border gradient */}
              <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 dark:from-blue-800/40 via-blue-300/40 dark:via-blue-700/30 to-indigo-300/60 dark:to-indigo-800/40" />

              {/* Card */}
              <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-800/30 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
                <div className="relative p-6 flex flex-col h-full">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Pré-visualização
                  </h3>

                  <div className="space-y-4">
                    {/* Course card preview */}
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-900/50 dark:to-gray-800/50 rounded-lg p-4 ring-1 ring-blue-200/50 dark:ring-blue-800/30">
                      <div className="flex items-start justify-between mb-3">
                        <h4 className="font-medium text-gray-900 dark:text-white text-sm">
                          {formData.name || 'Nome do Curso'}
                        </h4>
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          formData.type === 'MICROLEARNING'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                            : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                        }`}>
                          {formData.type === 'MICROLEARNING' ? 'Micro' : 'Educativo'}
                        </span>
                      </div>

                      {formData.description && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-3 line-clamp-3">
                          {formData.description}
                        </p>
                      )}

                      <div className="flex items-center justify-between text-xs mb-3">
                        <div className="flex items-center text-gray-600 dark:text-gray-400">
                          <ClockIcon className="w-3 h-3 mr-1" />
                          {formData.duration ? formatDuration(parseInt(formData.duration, 10)) : 'Não definida'}
                        </div>
                        <div className="flex items-center space-x-2">
                          {!formData.isActive && (
                            <span className="text-red-500">Inativo</span>
                          )}
                          {formData.isActive && !formData.isPublished && (
                            <span className="text-yellow-500">Rascunho</span>
                          )}
                          {formData.isActive && formData.isPublished && (
                            <span className="text-green-500">Publicado</span>
                          )}
                        </div>
                      </div>

                      {formData.type === 'MICROLEARNING' && formData.passingScore && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center mb-3">
                          <ChartBarIcon className="w-3 h-3 mr-1" />
                          Nota mínima: {formData.passingScore}%
                        </div>
                      )}

                      {formData.videoUrl && (
                        <div className="text-xs text-gray-600 dark:text-gray-400 flex items-center">
                          <VideoCameraIcon className="w-3 h-3 mr-1" />
                          <a
                            href={formData.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 dark:text-blue-400 hover:underline truncate"
                          >
                            Vídeo anexado
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Tags preview */}
                    {formData.tags.some(tag => tag.trim()) && (
                      <div>
                        <h5 className="text-xs font-medium text-gray-900 dark:text-white mb-2">
                          Tags
                        </h5>
                        <div className="flex flex-wrap gap-2">
                          {formData.tags
                            .filter(tag => tag.trim())
                            .map((tag, index) => (
                              <span
                                key={`preview-tag-${index}`}
                                className="inline-flex px-2 py-1 text-xs bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded"
                              >
                                {tag}
                              </span>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Objectives preview */}
                    {formData.objectives.some(obj => obj.trim()) && (
                      <div>
                        <h5 className="text-xs font-medium text-gray-900 dark:text-white mb-2">
                          Objetivos
                        </h5>
                        <ul className="space-y-1">
                          {formData.objectives
                            .filter(obj => obj.trim())
                            .map((objective, index) => (
                              <li key={`preview-obj-${index}`} className="flex items-start text-xs text-gray-600 dark:text-gray-400">
                                <CheckIcon className="w-3 h-3 text-green-500 mr-1 mt-0.5 flex-shrink-0" />
                                <span className="line-clamp-2">{objective}</span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}

                    {/* Tenants preview */}
                    {formData.selectedTenants.length > 0 && (
                      <div>
                        <h5 className="text-xs font-medium text-gray-900 dark:text-white mb-2">
                          Clínicas com Acesso
                        </h5>
                        <div className="space-y-1">
                          {formData.selectedTenants.map((tenantId) => {
                            const tenant = availableTenants.find((t) => t.id === tenantId)
                            console.log('🔍 Preview - tenantId:', tenantId, 'tenant found:', tenant, 'availableTenants:', availableTenants)
                            return tenant ? (
                              <div key={tenantId} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                                <BuildingOfficeIcon className="w-3 h-3 text-indigo-500" />
                                <span>{tenant.name}</span>
                              </div>
                            ) : (
                              <div key={tenantId} className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
                                <BuildingOfficeIcon className="w-3 h-3 text-red-500" />
                                <span>Clínica não encontrada (ID: {tenantId})</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
      </div>
    </AdminLayout>
  )
}
