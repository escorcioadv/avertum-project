import { FunnelIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useCourseCategories, useCourseInstructors } from '../hooks/use-courses'
import type { CourseCatalogViewMode, CourseFilters as CourseFiltersType } from '../types'

interface CourseFiltersProps {
  filters: CourseFiltersType
  onFiltersChange: (filters: CourseFiltersType) => void
  viewMode: CourseCatalogViewMode
  onViewModeChange: (viewMode: CourseCatalogViewMode) => void
  resultsCount?: number
}

const levelOptions = [
  { value: 'beginner', label: 'Iniciante' },
  { value: 'intermediate', label: 'Intermediário' },
  { value: 'advanced', label: 'Avançado' },
]

const sortOptions = [
  { value: 'title', label: 'Título' },
  { value: 'duration', label: 'Duração' },
  { value: 'level', label: 'Nível' },
  { value: 'createdAt', label: 'Mais Recentes' },
]

export const CourseFilters: React.FC<CourseFiltersProps> = ({
  filters,
  onFiltersChange,
  viewMode,
  onViewModeChange,
  resultsCount,
}) => {
  const { data: categoriesData, isLoading: categoriesLoading } = useCourseCategories()
  const { data: instructorsData, isLoading: instructorsLoading } = useCourseInstructors()

  // Ensure we always have arrays, even when data is loading or failed
  const categories = Array.isArray(categoriesData) ? categoriesData : []
  const instructors = Array.isArray(instructorsData) ? instructorsData : []

  const handleSearchChange = (search: string) => {
    onFiltersChange({ ...filters, search: search || undefined })
  }

  const handleCategoryChange = (category: string) => {
    onFiltersChange({
      ...filters,
      category: category === 'all' ? undefined : category,
    })
  }

  const handleLevelChange = (level: string) => {
    onFiltersChange({
      ...filters,
      level: level === 'all' ? undefined : level,
    })
  }

  const handleInstructorChange = (instructor: string) => {
    onFiltersChange({
      ...filters,
      instructor: instructor === 'all' ? undefined : instructor,
    })
  }

  const handleDurationChange = (min?: number, max?: number) => {
    onFiltersChange({
      ...filters,
      duration: min || max ? { min, max } : undefined,
    })
  }

  const handleSortChange = (sortBy: string, sortOrder: 'asc' | 'desc') => {
    onViewModeChange({
      ...viewMode,
      sortBy: sortBy as 'title' | 'duration' | 'level' | 'createdAt',
      sortOrder,
    })
  }

  const clearFilters = () => {
    onFiltersChange({})
  }

  const hasActiveFilters = Object.keys(filters).some((key) => {
    const value = filters[key as keyof CourseFiltersType]
    return value !== undefined && value !== ''
  })

  return (
    <div className="bg-white border-b border-gray-200 p-4 space-y-4">
      {/* Search and View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 max-w-md">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <input
              type="text"
              placeholder="Buscar cursos..."
              value={filters.search || ''}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* View Mode Toggle */}
          <div className="flex rounded-lg border border-gray-300 overflow-hidden">
            <button
              type="button"
              onClick={() => onViewModeChange({ ...viewMode, view: 'grid' })}
              className={`px-3 py-2 text-sm font-medium ${
                viewMode.view === 'grid'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <svg
                className="h-4 w-4"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-label="Visualização em grade"
              >
                <title>Visualização em grade</title>
                <path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange({ ...viewMode, view: 'list' })}
              className={`px-3 py-2 text-sm font-medium ${
                viewMode.view === 'list'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <svg
                className="h-4 w-4"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-label="Visualização em lista"
              >
                <title>Visualização em lista</title>
                <path
                  fillRule="evenodd"
                  d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          {/* Filter Toggle */}
          <button
            type="button"
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <FunnelIcon className="h-4 w-4 mr-2" />
            Filtros
            {hasActiveFilters && (
              <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Ativo
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Category Filter */}
        <div>
          <label htmlFor="category-filter" className="block text-sm font-medium text-gray-700 mb-1">
            Categoria
          </label>
          <select
            id="category-filter"
            value={filters.category || 'all'}
            onChange={(e) => handleCategoryChange(e.target.value)}
            disabled={categoriesLoading}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm disabled:bg-gray-100"
          >
            <option value="all">
              {categoriesLoading ? 'Carregando...' : 'Todas'}
            </option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {/* Level Filter */}
        <div>
          <label htmlFor="level-filter" className="block text-sm font-medium text-gray-700 mb-1">
            Nível
          </label>
          <select
            id="level-filter"
            value={filters.level || 'all'}
            onChange={(e) => handleLevelChange(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          >
            <option value="all">Todos</option>
            {levelOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Instructor Filter */}
        <div>
          <label
            htmlFor="instructor-filter"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Instrutor
          </label>
          <select
            id="instructor-filter"
            value={filters.instructor || 'all'}
            onChange={(e) => handleInstructorChange(e.target.value)}
            disabled={instructorsLoading}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm disabled:bg-gray-100"
          >
            <option value="all">
              {instructorsLoading ? 'Carregando...' : 'Todos'}
            </option>
            {instructors.map((instructor) => (
              <option key={instructor} value={instructor}>
                {instructor}
              </option>
            ))}
          </select>
        </div>

        {/* Duration Filter */}
        <div>
          <label
            htmlFor="duration-min-filter"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Duração (minutos)
          </label>
          <div className="flex space-x-2">
            <input
              id="duration-min-filter"
              type="number"
              placeholder="Min"
              value={(typeof filters.duration === 'object' && filters.duration?.min) || ''}
              onChange={(e) =>
                handleDurationChange(
                  e.target.value ? parseInt(e.target.value, 10) : undefined,
                  typeof filters.duration === 'object' ? filters.duration?.max : undefined
                )
              }
              className="w-full px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
            <input
              type="number"
              placeholder="Max"
              value={(typeof filters.duration === 'object' && filters.duration?.max) || ''}
              onChange={(e) =>
                handleDurationChange(
                  typeof filters.duration === 'object' ? filters.duration?.min : undefined,
                  e.target.value ? parseInt(e.target.value, 10) : undefined
                )
              }
              className="w-full px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            />
          </div>
        </div>

        {/* Sort */}
        <div>
          <label htmlFor="sort-filter" className="block text-sm font-medium text-gray-700 mb-1">
            Ordenar por
          </label>
          <div className="flex space-x-2">
            <select
              id="sort-filter"
              value={viewMode.sortBy}
              onChange={(e) => handleSortChange(e.target.value, viewMode.sortOrder)}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                handleSortChange(viewMode.sortBy, viewMode.sortOrder === 'asc' ? 'desc' : 'asc')
              }
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              {viewMode.sortOrder === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>
      </div>

      {/* Active Filters and Results */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium text-red-700 bg-red-100 hover:bg-red-200"
            >
              <XMarkIcon className="h-4 w-4 mr-1" />
              Limpar Filtros
            </button>
          )}
        </div>

        {resultsCount !== undefined && (
          <span className="text-sm text-gray-600">
            {resultsCount} curso{resultsCount !== 1 ? 's' : ''} encontrado
            {resultsCount !== 1 ? 's' : ''}
          </span>
        )}
      </div>
    </div>
  )
}
