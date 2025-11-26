import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { ComplaintFilters, ComplaintStatus, ComplaintPriority, ComplaintType } from '../types/complaint'

interface ComplaintsState {
  // UI State
  selectedComplaintIds: string[]
  isMultiSelectMode: boolean
  currentView: 'list' | 'kanban' | 'calendar'
  isFilterPanelOpen: boolean

  // Filters & Search
  filters: ComplaintFilters
  searchQuery: string
  dateRange: {
    startDate: string | null
    endDate: string | null
  }

  // Pagination
  currentPage: number
  itemsPerPage: number

  // Sorting
  sortBy: 'createdAt' | 'updatedAt' | 'priority' | 'slaDeadline' | 'protocol'
  sortOrder: 'asc' | 'desc'

  // Actions - UI State
  setSelectedComplaintIds: (ids: string[]) => void
  toggleComplaintSelection: (id: string) => void
  selectAllComplaints: (ids: string[]) => void
  clearSelection: () => void
  setMultiSelectMode: (enabled: boolean) => void
  setCurrentView: (view: 'list' | 'kanban' | 'calendar') => void
  toggleFilterPanel: () => void

  // Actions - Filters & Search
  setFilters: (filters: Partial<ComplaintFilters>) => void
  resetFilters: () => void
  setSearchQuery: (query: string) => void
  setDateRange: (startDate: string | null, endDate: string | null) => void

  // Actions - Pagination
  setCurrentPage: (page: number) => void
  setItemsPerPage: (itemsPerPage: number) => void

  // Actions - Sorting
  setSorting: (sortBy: ComplaintsState['sortBy'], sortOrder: ComplaintsState['sortOrder']) => void

  // Computed values
  hasActiveFilters: () => boolean
  getFilterSummary: () => string
}

const initialFilters: ComplaintFilters = {
  status: undefined,
  priority: undefined,
  type: undefined,
  assigneeId: undefined,
  slaViolated: undefined,
  dateFrom: undefined,
  dateTo: undefined,
}

export const useComplaintsStore = create<ComplaintsState>()(
  devtools(
    (set, get) => ({
      // Initial state
      selectedComplaintIds: [],
      isMultiSelectMode: false,
      currentView: 'list',
      isFilterPanelOpen: false,

      filters: initialFilters,
      searchQuery: '',
      dateRange: {
        startDate: null,
        endDate: null,
      },

      currentPage: 1,
      itemsPerPage: 20,

      sortBy: 'createdAt',
      sortOrder: 'desc',

      // UI State Actions
      setSelectedComplaintIds: (ids) =>
        set({ selectedComplaintIds: ids }, false, 'setSelectedComplaintIds'),

      toggleComplaintSelection: (id) =>
        set((state) => {
          const isSelected = state.selectedComplaintIds.includes(id)
          const newSelection = isSelected
            ? state.selectedComplaintIds.filter((selectedId) => selectedId !== id)
            : [...state.selectedComplaintIds, id]

          return {
            selectedComplaintIds: newSelection,
            isMultiSelectMode: newSelection.length > 0,
          }
        }, false, 'toggleComplaintSelection'),

      selectAllComplaints: (ids) =>
        set({
          selectedComplaintIds: ids,
          isMultiSelectMode: ids.length > 0,
        }, false, 'selectAllComplaints'),

      clearSelection: () =>
        set({
          selectedComplaintIds: [],
          isMultiSelectMode: false,
        }, false, 'clearSelection'),

      setMultiSelectMode: (enabled) =>
        set((state) => ({
          isMultiSelectMode: enabled,
          selectedComplaintIds: enabled ? state.selectedComplaintIds : [],
        }), false, 'setMultiSelectMode'),

      setCurrentView: (view) =>
        set({ currentView: view }, false, 'setCurrentView'),

      toggleFilterPanel: () =>
        set((state) => ({
          isFilterPanelOpen: !state.isFilterPanelOpen,
        }), false, 'toggleFilterPanel'),

      // Filters & Search Actions
      setFilters: (newFilters) =>
        set((state) => ({
          filters: { ...state.filters, ...newFilters },
          currentPage: 1, // Reset to first page when filters change
        }), false, 'setFilters'),

      resetFilters: () =>
        set({
          filters: initialFilters,
          searchQuery: '',
          dateRange: { startDate: null, endDate: null },
          currentPage: 1,
        }, false, 'resetFilters'),

      setSearchQuery: (query) =>
        set({
          searchQuery: query,
          currentPage: 1, // Reset to first page when search changes
        }, false, 'setSearchQuery'),

      setDateRange: (startDate, endDate) =>
        set((state) => ({
          dateRange: { startDate, endDate },
          filters: {
            ...state.filters,
            createdAfter: startDate || undefined,
            createdBefore: endDate || undefined,
          },
          currentPage: 1,
        }), false, 'setDateRange'),

      // Pagination Actions
      setCurrentPage: (page) =>
        set({ currentPage: page }, false, 'setCurrentPage'),

      setItemsPerPage: (itemsPerPage) =>
        set({
          itemsPerPage,
          currentPage: 1, // Reset to first page when page size changes
        }, false, 'setItemsPerPage'),

      // Sorting Actions
      setSorting: (sortBy, sortOrder) =>
        set({
          sortBy,
          sortOrder,
          currentPage: 1, // Reset to first page when sorting changes
        }, false, 'setSorting'),

      // Computed values
      hasActiveFilters: () => {
        const state = get()
        const { filters, searchQuery, dateRange } = state

        return (
          !!searchQuery ||
          !!dateRange.startDate ||
          !!dateRange.endDate ||
          Object.values(filters).some((value) => value !== undefined && value !== null)
        )
      },

      getFilterSummary: () => {
        const state = get()
        const { filters, searchQuery } = state
        const activeFilters: string[] = []

        if (searchQuery) {
          activeFilters.push(`Busca: "${searchQuery}"`)
        }

        if (filters.status) {
          activeFilters.push(`Status: ${filters.status}`)
        }

        if (filters.priority) {
          activeFilters.push(`Prioridade: ${filters.priority}`)
        }

        if (filters.type) {
          activeFilters.push(`Tipo: ${filters.type}`)
        }

        if (filters.slaViolated !== undefined) {
          activeFilters.push(`SLA: ${filters.slaViolated ? 'Violado' : 'Em dia'}`)
        }

        return activeFilters.length > 0
          ? `Filtros ativos: ${activeFilters.join(', ')}`
          : 'Nenhum filtro ativo'
      },
    }),
    {
      name: 'complaints-store',
    }
  )
)

// Selector hooks for optimized re-renders
export const useComplaintsSelection = () => {
  return useComplaintsStore((state) => ({
    selectedComplaintIds: state.selectedComplaintIds,
    isMultiSelectMode: state.isMultiSelectMode,
    toggleComplaintSelection: state.toggleComplaintSelection,
    selectAllComplaints: state.selectAllComplaints,
    clearSelection: state.clearSelection,
    setMultiSelectMode: state.setMultiSelectMode,
  }))
}

export const useComplaintsFilters = () => {
  return useComplaintsStore((state) => ({
    filters: state.filters,
    searchQuery: state.searchQuery,
    dateRange: state.dateRange,
    hasActiveFilters: state.hasActiveFilters(),
    setFilters: state.setFilters,
    resetFilters: state.resetFilters,
    setSearchQuery: state.setSearchQuery,
    setDateRange: state.setDateRange,
    getFilterSummary: state.getFilterSummary,
  }))
}

export const useComplaintsPagination = () => {
  return useComplaintsStore((state) => ({
    currentPage: state.currentPage,
    itemsPerPage: state.itemsPerPage,
    setCurrentPage: state.setCurrentPage,
    setItemsPerPage: state.setItemsPerPage,
  }))
}

export const useComplaintsSorting = () => {
  return useComplaintsStore((state) => ({
    sortBy: state.sortBy,
    sortOrder: state.sortOrder,
    setSorting: state.setSorting,
  }))
}

export const useComplaintsView = () => {
  return useComplaintsStore((state) => ({
    currentView: state.currentView,
    isFilterPanelOpen: state.isFilterPanelOpen,
    setCurrentView: state.setCurrentView,
    toggleFilterPanel: state.toggleFilterPanel,
  }))
}