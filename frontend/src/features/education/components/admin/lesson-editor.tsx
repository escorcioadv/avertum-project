import {
  ChevronUpDownIcon,
  EyeIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  VideoCameraIcon,
} from '@heroicons/react/24/outline'
import React, { useEffect, useMemo, useState } from 'react'
import { LoadingSpinner } from '../../../../components/ui/loading-spinner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'

interface Lesson {
  id: string
  courseId: string
  title: string
  description?: string
  videoUrl?: string
  videoType?: 'UPLOADED' | 'YOUTUBE' | 'VIMEO'
  content?: string
  duration?: number
  order: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface Course {
  id: string
  name: string
}

interface LessonEditorProps {
  lessons: Lesson[]
  courses: Course[]
  selectedCourseId?: string
  isLoading: boolean
  onCreateLesson: (lessonData: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  onUpdateLesson: (lessonId: string, lessonData: Partial<Lesson>) => Promise<void>
  onDeleteLesson: (lessonId: string) => Promise<void>
  onUploadVideo?: (file: File, onProgress?: (progress: number) => void) => Promise<string>
  onPreviewLesson?: (lesson: Lesson) => void
}

export const LessonEditor: React.FC<LessonEditorProps> = ({
  lessons,
  courses,
  selectedCourseId,
  isLoading,
  onCreateLesson,
  onUpdateLesson,
  onDeleteLesson,
  onUploadVideo,
  onPreviewLesson,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null)
  const [courseFilter, setCourseFilter] = useState(selectedCourseId || '')
  const [sortBy, setSortBy] = useState<keyof Lesson>('order')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  const filteredAndSortedLessons = useMemo(() => {
    let filtered = lessons

    if (courseFilter) {
      filtered = lessons.filter((lesson) => lesson.courseId === courseFilter)
    }

    return filtered.sort((a, b) => {
      const aVal = a[sortBy]
      const bVal = b[sortBy]

      // Handle undefined values
      if (aVal === undefined && bVal === undefined) return 0
      if (aVal === undefined) return 1
      if (bVal === undefined) return -1

      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0
      }
    })
  }, [lessons, courseFilter, sortBy, sortOrder])

  const handleSort = (field: keyof Lesson) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  const getVideoTypeIcon = (videoType?: string) => {
    switch (videoType) {
      case 'YOUTUBE':
        return '📺'
      case 'VIMEO':
        return '🎬'
      case 'UPLOADED':
        return '📹'
      default:
        return '📄'
    }
  }

  const getVideoTypeColor = (videoType?: string) => {
    switch (videoType) {
      case 'YOUTUBE':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
      case 'VIMEO':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
      case 'UPLOADED':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
    }
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '-'
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const getCourseName = (courseId: string) => {
    return courses.find((c) => c.id === courseId)?.name || 'Curso não encontrado'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Editor de Lições</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Crie e gerencie lições de vídeo e conteúdo textual
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Select
            value={courseFilter || 'all'}
            onValueChange={(v) => setCourseFilter(v === 'all' ? '' : v)}
          >
            <SelectTrigger className="text-sm">
              <SelectValue placeholder="Todos os cursos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os cursos</SelectItem>
              {courses.map((course) => (
                <SelectItem key={course.id} value={course.id}>
                  {course.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            disabled={!courseFilter}
            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Nova Lição
          </button>
        </div>
      </div>

      {!courseFilter && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                Selecione um curso
              </h3>
              <div className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
                Escolha um curso acima para visualizar e gerenciar suas lições.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {courseFilter && (
        <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                    onClick={() => handleSort('order')}
                  >
                    <div className="flex items-center">
                      Ordem
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                    onClick={() => handleSort('title')}
                  >
                    <div className="flex items-center">
                      Título
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                  >
                    Tipo de Vídeo
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                    onClick={() => handleSort('duration')}
                  >
                    <div className="flex items-center">
                      Duração
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                    onClick={() => handleSort('createdAt')}
                  >
                    <div className="flex items-center">
                      Criado em
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </th>
                  <th scope="col" className="relative px-6 py-3">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <LoadingSpinner size="lg" />
                    </td>
                  </tr>
                ) : filteredAndSortedLessons.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <VideoCameraIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                        Nenhuma lição encontrada
                      </h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        Comece criando a primeira lição deste curso.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedLessons.map((lesson) => (
                    <tr key={lesson.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        #{lesson.order}
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {lesson.title}
                          </div>
                          {lesson.description && (
                            <div className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">
                              {lesson.description}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {lesson.videoUrl ? (
                          <span
                            className={`inline-flex items-center px-2 py-1 text-xs font-semibold rounded-full ${getVideoTypeColor(lesson.videoType)}`}
                          >
                            <span className="mr-1">{getVideoTypeIcon(lesson.videoType)}</span>
                            {lesson.videoType || 'Uploaded'}
                          </span>
                        ) : (
                          <span className="text-gray-400 text-sm">Sem vídeo</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        {formatDuration(lesson.duration)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${lesson.isActive
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                            }`}
                        >
                          {lesson.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {new Date(lesson.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          {onPreviewLesson && lesson.videoUrl && (
                            <button
                              type="button"
                              onClick={() => onPreviewLesson(lesson)}
                              className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                            >
                              <PlayIcon className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingLesson(lesson)}
                            className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLesson(lesson.id)}
                            className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <LessonModal
        isOpen={showCreateModal || editingLesson !== null}
        lesson={editingLesson}
        courseId={courseFilter}
        onClose={() => {
          setShowCreateModal(false)
          setEditingLesson(null)
        }}
        onSave={async (lessonData) => {
          if (editingLesson) {
            await onUpdateLesson(editingLesson.id, lessonData)
          } else {
            await onCreateLesson({ ...lessonData, courseId: courseFilter } as any)
          }
          setShowCreateModal(false)
          setEditingLesson(null)
        }}
        onUploadVideo={onUploadVideo}
      />
    </div>
  )
}

// Lesson Modal Component
interface LessonModalProps {
  isOpen: boolean
  lesson?: Lesson | null
  courseId: string
  onClose: () => void
  onSave: (lessonData: Partial<Lesson>) => Promise<void>
  onUploadVideo?: (file: File, onProgress?: (progress: number) => void) => Promise<string>
}

const LessonModal: React.FC<LessonModalProps> = ({
  isOpen,
  lesson,
  courseId,
  onClose,
  onSave,
  onUploadVideo,
}) => {
  const uid = React.useId()
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    content: '',
    duration: '',
    order: '1',
    videoUrl: '',
    videoType: 'UPLOADED' as 'UPLOADED' | 'YOUTUBE' | 'VIMEO',
    isActive: true,
  })
  const [isLoading, setIsLoading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)

  // Update form when lesson changes
  useEffect(() => {
    if (lesson) {
      setFormData({
        title: lesson.title,
        description: lesson.description || '',
        content: lesson.content || '',
        duration: lesson.duration?.toString() || '',
        order: lesson.order.toString(),
        videoUrl: lesson.videoUrl || '',
        videoType: lesson.videoType || 'UPLOADED',
        isActive: lesson.isActive,
      })
    } else {
      setFormData({
        title: '',
        description: '',
        content: '',
        duration: '',
        order: '1',
        videoUrl: '',
        videoType: 'UPLOADED',
        isActive: true,
      })
    }
    setVideoFile(null)
    setUploadProgress(null)
  }, [lesson])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setVideoFile(file)
      setFormData({ ...formData, videoType: 'UPLOADED' })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      let videoUrl = formData.videoUrl

      // Upload video file if provided
      if (videoFile && onUploadVideo) {
        videoUrl = await onUploadVideo(videoFile, setUploadProgress)
      }

      await onSave({
        title: formData.title,
        description: formData.description || undefined,
        content: formData.content || undefined,
        duration: formData.duration ? parseInt(formData.duration) : undefined,
        order: parseInt(formData.order),
        videoUrl: videoUrl || undefined,
        videoType: formData.videoType,
        isActive: formData.isActive,
      })
    } finally {
      setIsLoading(false)
      setUploadProgress(null)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <button
          type="button"
          aria-label="Fechar"
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={onClose}
        />

        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
          <form onSubmit={handleSubmit}>
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white mb-4">
                {lesson ? 'Editar Lição' : 'Nova Lição'}
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor={`${uid}-lesson-title`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Título da Lição *
                    </label>
                    <input
                      id={`${uid}-lesson-title`}
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${uid}-lesson-order`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Ordem *
                    </label>
                    <input
                      id={`${uid}-lesson-order`}
                      type="number"
                      min="1"
                      required
                      value={formData.order}
                      onChange={(e) => setFormData({ ...formData, order: e.target.value })}
                      className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-lesson-description`}
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Descrição
                  </label>
                  <textarea
                    id={`${uid}-lesson-description`}
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                {/* Video Section */}
                <div className="border border-gray-200 dark:border-gray-600 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
                    Configuração de Vídeo
                  </h4>

                  <div className="space-y-3">
                    <div>
                      <span
                        id={`${uid}-video-type-label`}
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                      >
                        Tipo de Vídeo
                      </span>
                      <Select
                        value={formData.videoType}
                        onValueChange={(value) =>
                          setFormData({
                            ...formData,
                            videoType: value as 'UPLOADED' | 'YOUTUBE' | 'VIMEO',
                            videoUrl: value !== 'UPLOADED' ? formData.videoUrl : '',
                          })
                        }
                      >
                        <SelectTrigger aria-labelledby={`${uid}-video-type-label`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="UPLOADED">Upload Direto</SelectItem>
                          <SelectItem value="YOUTUBE">YouTube</SelectItem>
                          <SelectItem value="VIMEO">Vimeo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {formData.videoType === 'UPLOADED' ? (
                      <div>
                        <label
                          htmlFor={`${uid}-lesson-file`}
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                        >
                          Arquivo de Vídeo
                        </label>
                        <div className="flex items-center space-x-3">
                          <input
                            id={`${uid}-lesson-file`}
                            type="file"
                            accept="video/*"
                            onChange={handleFileChange}
                            className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                          />
                          {videoFile && (
                            <span className="text-sm text-green-600 dark:text-green-400">
                              {videoFile.name}
                            </span>
                          )}
                        </div>
                        {uploadProgress !== null && (
                          <div className="mt-2">
                            <div className="bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${uploadProgress}%` }}
                              />
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                              Upload: {uploadProgress}%
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <label
                          htmlFor={`${uid}-lesson-video-url`}
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                        >
                          URL do Vídeo
                        </label>
                        <input
                          id={`${uid}-lesson-video-url`}
                          type="url"
                          placeholder={`https://${formData.videoType === 'YOUTUBE' ? 'youtube.com/watch?v=' : 'vimeo.com/'}...`}
                          value={formData.videoUrl}
                          onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                          className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor={`${uid}-lesson-duration`}
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                      >
                        Duração (segundos)
                      </label>
                      <input
                        id={`${uid}-lesson-duration`}
                        type="number"
                        min="1"
                        value={formData.duration}
                        onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                        className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-lesson-content`}
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Conteúdo Textual
                  </label>
                  <textarea
                    id={`${uid}-lesson-content`}
                    rows={4}
                    placeholder="Adicione conteúdo textual adicional, transcrições, etc."
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                <div>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                      Lição ativa
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="submit"
                disabled={isLoading || uploadProgress !== null}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
              >
                {isLoading || uploadProgress !== null ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">
                      {uploadProgress !== null ? `Enviando ${uploadProgress}%` : 'Salvando...'}
                    </span>
                  </>
                ) : lesson ? (
                  'Atualizar'
                ) : (
                  'Criar'
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-700 text-base font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
