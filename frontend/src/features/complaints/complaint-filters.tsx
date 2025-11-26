import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline'
import React, { useEffect, useState } from 'react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { useTeamMembers } from '../../hooks/use-users'
import {
  ComplaintPriority,
  ComplaintStatus,
  ComplaintType,
  type ComplaintFilters as FiltersType,
} from '../../types'

interface ComplaintFiltersProps {
  filters: FiltersType
  onFiltersChange: (filters: FiltersType) => void
  onReset: () => void
  isLoading?: boolean
}

export const ComplaintFilters: React.FC<ComplaintFiltersProps> = ({
  filters,
  onFiltersChange,
  onReset,
  isLoading = false,
}) => {
  const { data: teamMembers } = useTeamMembers()

  const [searchInput, setSearchInput] = useState<string>(filters.search || '')

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        onFiltersChange({ ...filters, search: searchInput || undefined })
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchInput])

  // Sincroniza valores quando filters mudar externamente
  useEffect(() => {
    if (filters.search !== searchInput) {
      setSearchInput(filters.search || '')
    }
  }, [filters.search])

  const hasActiveFilters = Object.values(filters).some((value) => value !== undefined && value !== '')

  const handleReset = () => {
    setSearchInput('')
    onReset()
  }

  const handlePriorityChange = (value: string) => {
    const newValue = value === 'all' ? undefined : (value as ComplaintPriority)
    onFiltersChange({ ...filters, priority: newValue })
  }

  const handleStatusChange = (value: string) => {
    const newValue = value === 'all' ? undefined : (value as ComplaintStatus)
    onFiltersChange({ ...filters, status: newValue })
  }

  const handleTypeChange = (value: string) => {
    const newValue = value === 'all' ? undefined : (value as ComplaintType)
    onFiltersChange({ ...filters, type: newValue })
  }

  const handleAssigneeChange = (value: string) => {
    const newValue = value === 'all' ? undefined : value
    onFiltersChange({ ...filters, assigneeId: newValue })
  }

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
      {/* Layout em linha única - Busca + Filtros */}
      <div className="flex items-center gap-3 p-4 flex-wrap">
        {/* Campo de Busca - flex-1 para ocupar espaço disponível */}
        <div className="flex-1 min-w-[240px] relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            placeholder="Buscar por protocolo, paciente, descrição..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 hover:border-gray-400 dark:hover:border-gray-500"
            aria-label="Buscar reclamações"
          />
        </div>

        {/* Select Prioridade */}
        <Select value={filters.priority || 'all'} onValueChange={handlePriorityChange}>
          <SelectTrigger className="w-[140px] h-10 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-gray-400 dark:hover:border-gray-500 transition-colors">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value={ComplaintPriority.URGENTE}>⚠ Urgente</SelectItem>
            <SelectItem value={ComplaintPriority.ALTA}>🔴 Alta</SelectItem>
            <SelectItem value={ComplaintPriority.MEDIA}>🟡 Média</SelectItem>
            <SelectItem value={ComplaintPriority.BAIXA}>🟢 Baixa</SelectItem>
          </SelectContent>
        </Select>

        {/* Select Status */}
        <Select value={filters.status || 'all'} onValueChange={handleStatusChange}>
          <SelectTrigger className="w-[140px] h-10 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-gray-400 dark:hover:border-gray-500 transition-colors">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value={ComplaintStatus.ABERTA}>Aberta</SelectItem>
            <SelectItem value={ComplaintStatus.EM_ANALISE}>Em Análise</SelectItem>
            <SelectItem value={ComplaintStatus.RESOLVIDA}>Resolvida</SelectItem>
            <SelectItem value={ComplaintStatus.ENCERRADA}>Encerrada</SelectItem>
          </SelectContent>
        </Select>

        {/* Select Tipo */}
        <Select value={filters.type || 'all'} onValueChange={handleTypeChange}>
          <SelectTrigger className="w-[140px] h-10 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-gray-400 dark:hover:border-gray-500 transition-colors">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value={ComplaintType.ATENDIMENTO}>Atendimento</SelectItem>
            <SelectItem value={ComplaintType.FINANCEIRO}>Financeiro</SelectItem>
            <SelectItem value={ComplaintType.TRATAMENTO}>Tratamento</SelectItem>
            <SelectItem value={ComplaintType.ESTRUTURA}>Estrutura</SelectItem>
            <SelectItem value={ComplaintType.GERAL}>Geral</SelectItem>
          </SelectContent>
        </Select>

        {/* Select Responsável */}
        <Select value={filters.assigneeId || 'all'} onValueChange={handleAssigneeChange}>
          <SelectTrigger className="w-[160px] h-10 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 hover:border-gray-400 dark:hover:border-gray-500 transition-colors">
            <SelectValue placeholder="Responsável" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {teamMembers?.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Botão Limpar Filtros */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 h-10 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 whitespace-nowrap"
            aria-label="Limpar filtros"
          >
            <XMarkIcon className="h-4 w-4" />
            <span>Limpar</span>
          </button>
        )}
      </div>
    </div>
  )
}
