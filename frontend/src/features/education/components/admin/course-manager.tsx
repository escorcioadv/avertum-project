import {
  ChevronUpDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline'
import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingSpinner } from '../../../../components/ui/loading-spinner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../../components/ui/select'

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
}

interface CourseFilters {
  search?: string
  type?: 'MICROLEARNING' | 'EDUCATIVO'
  isPublished?: boolean
  isActive?: boolean
}

interface CourseManagerProps {
  courses: Course[]
  isLoading: boolean
  onCreateCourse: (
    courseData: Omit<Course, 'id' | 'createdAt' | 'updatedAt' | 'lessonsCount' | 'enrollmentsCount'>
  ) => Promise<void>
  onUpdateCourse: (courseId: string, courseData: Partial<Course>) => Promise<void>
  onDeleteCourse: (courseId: string) => Promise<void>
  onViewCourse?: (course: Course) => void
}

export const CourseManager: React.FC<CourseManagerProps> = ({
  courses,
  isLoading,
  onCreateCourse: _onCreateCourse,
  onUpdateCourse,
  onDeleteCourse,
  onViewCourse,
}) => {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<CourseFilters>({})
  const [sortBy, setSortBy] = useState<keyof Course>('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  const filteredAndSortedCourses = useMemo(() => {
    const filtered = courses.filter((course) => {
      if (
        filters.search &&
        !course.name.toLowerCase().includes(filters.search.toLowerCase()) &&
        !course.description?.toLowerCase().includes(filters.search.toLowerCase())
      ) {
        return false
      }
      if (filters.type && course.type !== filters.type) return false
      if (filters.isPublished !== undefined && course.isPublished !== filters.isPublished)
        return false
      if (filters.isActive !== undefined && course.isActive !== filters.isActive) return false
      return true
    })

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
  }, [courses, filters, sortBy, sortOrder])

  const handleSort = (field: keyof Course) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'MICROLEARNING':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300'
      case 'EDUCATIVO':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
    }
  }

  const getStatusColor = (isActive: boolean, isPublished: boolean) => {
    if (!isActive) return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
    if (isPublished) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
    return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
  }

  const getStatusText = (isActive: boolean, isPublished: boolean) => {
    if (!isActive) return 'Inativo'
    if (isPublished) return 'Publicado'
    return 'Rascunho'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Gestão de Cursos</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Crie e gerencie cursos educacionais para sua clínica
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/education/new')}
          className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <PlusIcon className="h-4 w-4 mr-2" />
          Novo Curso
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
        {/* Header and Filters */}
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">Gestão de Cursos</h3>
          </div>

          {/* Search and Filters */}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Buscar cursos..."
                value={filters.search || ''}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md leading-5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <Select
              value={filters.type ?? 'all'}
              onValueChange={(value) =>
                setFilters({
                  ...filters,
                  type: value === 'all' ? undefined : (value as 'MICROLEARNING' | 'EDUCATIVO'),
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Todos os tipos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="MICROLEARNING">Microlearning</SelectItem>
                <SelectItem value="EDUCATIVO">Educativo</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={
                filters.isPublished === undefined ? 'all' : filters.isPublished ? 'true' : 'false'
              }
              onValueChange={(value) =>
                setFilters({
                  ...filters,
                  isPublished: value === 'all' ? undefined : value === 'true',
                })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Todos os status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="true">Publicado</SelectItem>
                <SelectItem value="false">Rascunho</SelectItem>
              </SelectContent>
            </Select>

            <button
              type="button"
              onClick={() => setFilters({})}
              className="inline-flex items-center justify-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
            >
              <FunnelIcon className="w-4 h-4 mr-2" />
              Limpar Filtros
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 whitespace-nowrap"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center">
                    Curso
                    <div>
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 whitespace-nowrap"
                  onClick={() => handleSort('type')}
                >
                  <div className="flex items-center">
                    Tipo
                    <div>
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider whitespace-nowrap"
                >
                  Status
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 whitespace-nowrap"
                  onClick={() => handleSort('enrollmentsCount')}
                >
                  <div className="flex items-center">
                    Desempenho
                    <div>
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </div>
                </th>
                <th
                  scope="col"
                  className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 whitespace-nowrap"
                  onClick={() => handleSort('createdAt')}
                >
                  <div className="flex items-center">
                    Criado em
                    <div>
                      <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                    </div>
                  </div>
                </th>
                <th scope="col" className="relative px-6 py-3 whitespace-nowrap">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500 dark:text-gray-400"
                  >
                    Carregando...
                  </td>
                </tr>
              ) : filteredAndSortedCourses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-gray-500 dark:text-gray-400"
                  >
                    Nenhum curso encontrado
                  </td>
                </tr>
              ) : (
                filteredAndSortedCourses.map((course) => (
                  <tr key={course.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {course.name}
                        </div>
                        {course.description && (
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {course.description.length > 50
                              ? `${course.description.substring(0, 50)}...`
                              : course.description}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getTypeColor(course.type)}`}
                      >
                        {course.type === 'MICROLEARNING' ? 'Microlearning' : 'Educativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(course.isActive, course.isPublished)}`}
                      >
                        {getStatusText(course.isActive, course.isPublished)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="space-y-1">
                        <div className="flex items-center text-xs">
                          <span className="w-16">Lições:</span>
                          <span className="text-sm font-medium text-gray-900 dark:text-white ml-2">
                            {course.lessonsCount}
                          </span>
                        </div>
                        <div className="flex items-center text-xs">
                          <span className="w-16">Matrículas:</span>
                          <span className="text-sm font-medium text-gray-900 dark:text-white ml-2">
                            {course.enrollmentsCount}
                          </span>
                        </div>
                        {course.duration && (
                          <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                            <span className="w-16">Duração:</span>
                            <span className="ml-2">{course.duration} min</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {new Date(course.createdAt).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/education/edit/${course.id}`, {
                            state: {
                              courseData: {
                                id: course.id,
                                name: course.name,
                                description: course.description || '',
                                videoUrl: course.videoUrl || '',
                                duration: course.duration,
                                type: course.type,
                                passingScore: course.passingScore,
                                isActive: course.isActive,
                                isPublished: course.isPublished,
                                tags: course.tags || [],
                                objectives: course.objectives || [],
                                tenantIds: course.tenantIds || []
                              }
                            }
                          })}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                          title="Editar curso"
                        >
                          <PencilIcon className="h-5 w-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCourse(course.id)}
                          className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                          title="Excluir curso"
                        >
                          <TrashIcon className="h-5 w-5" />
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
    </div>
  )
}

// Course Modal Component
interface CourseModalProps {
  isOpen: boolean
  course?: Course | null
  onClose: () => void
  onSave: (courseData: Partial<Course>) => Promise<void>
}

const CourseModal: React.FC<CourseModalProps> = ({ isOpen, course, onClose, onSave }) => {
  const uid = React.useId()
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    duration: '',
    type: 'MICROLEARNING' as 'MICROLEARNING' | 'EDUCATIVO',
    passingScore: '80',
    isActive: true,
    isPublished: false,
  })
  const [isLoading, setIsLoading] = useState(false)

  // Update form when course changes
  useEffect(() => {
    if (course) {
      setFormData({
        name: course.name,
        description: course.description || '',
        duration: course.duration?.toString() || '',
        type: course.type,
        passingScore: course.passingScore?.toString() || '80',
        isActive: course.isActive,
        isPublished: course.isPublished,
      })
    } else {
      setFormData({
        name: '',
        description: '',
        duration: '',
        type: 'MICROLEARNING',
        passingScore: '80',
        isActive: true,
        isPublished: false,
      })
    }
  }, [course])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      await onSave({
        name: formData.name,
        description: formData.description || undefined,
        duration: formData.duration ? parseInt(formData.duration) : undefined,
        type: formData.type,
        passingScore: formData.passingScore ? parseInt(formData.passingScore) : undefined,
        isActive: formData.isActive,
        isPublished: formData.isPublished,
      })
    } finally {
      setIsLoading(false)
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

        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
          <form onSubmit={handleSubmit}>
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white mb-4">
                {course ? 'Editar Curso' : 'Novo Curso'}
              </h3>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor={`${uid}-course-name`}
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Nome do Curso *
                  </label>
                  <input
                    id={`${uid}-course-name`}
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-course-description`}
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                  >
                    Descrição
                  </label>
                  <textarea
                    id={`${uid}-course-description`}
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span
                      id={`${uid}-course-type-label`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Tipo
                    </span>
                    <Select
                      value={formData.type}
                      onValueChange={(value) =>
                        setFormData({ ...formData, type: value as 'MICROLEARNING' | 'EDUCATIVO' })
                      }
                    >
                      <SelectTrigger aria-labelledby={`${uid}-course-type-label`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MICROLEARNING">Microlearning</SelectItem>
                        <SelectItem value="EDUCATIVO">Educativo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${uid}-course-duration`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Duração (min)
                    </label>
                    <input
                      id={`${uid}-course-duration`}
                      type="number"
                      min="1"
                      value={formData.duration}
                      onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                      className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>

                {formData.type === 'MICROLEARNING' && (
                  <div>
                    <label
                      htmlFor={`${uid}-course-passing`}
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
                    >
                      Nota Mínima (%)
                    </label>
                    <input
                      id={`${uid}-course-passing`}
                      type="number"
                      min="0"
                      max="100"
                      value={formData.passingScore}
                      onChange={(e) => setFormData({ ...formData, passingScore: e.target.value })}
                      className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                )}

                <div className="flex items-center space-x-6">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Ativo</span>
                  </label>

                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.isPublished}
                      onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                      className="rounded border-gray-300 text-blue-600 shadow-sm focus:border-blue-500 focus:ring-blue-500"
                    />
                    <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Publicado</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">Salvando...</span>
                  </>
                ) : course ? (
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

export default CourseManager
