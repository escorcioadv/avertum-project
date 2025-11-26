import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { DocumentFilters } from '../types/document'

interface DocumentsState {
  // UI State
  selectedTemplateIds: string[]
  selectedLinkIds: string[]
  selectedSubmissionIds: string[]
  isMultiSelectMode: boolean
  currentView: 'templates' | 'links' | 'submissions'
  currentTemplateView: 'grid' | 'list'
  isFilterPanelOpen: boolean

  // Filters & Search
  filters: DocumentFilters
  searchQuery: string
  selectedCategory: string | null
  dateRange: {
    startDate: string | null
    endDate: string | null
  }

  // Pagination - Templates
  templatesCurrentPage: number
  templatesItemsPerPage: number

  // Pagination - Links
  linksCurrentPage: number
  linksItemsPerPage: number

  // Pagination - Submissions
  submissionsCurrentPage: number
  submissionsItemsPerPage: number

  // Sorting
  sortBy: 'createdAt' | 'updatedAt' | 'name' | 'status' | 'expiresAt'
  sortOrder: 'asc' | 'desc'

  // Template specific
  showTemplatePreview: boolean
  selectedTemplateForPreview: string | null

  // Link specific
  showLinkQRCode: boolean
  selectedLinkForQR: string | null

  // Form state
  isCreatingTemplate: boolean
  isCreatingLink: boolean
  formData: Record<string, any>

  // Actions - UI State
  setSelectedTemplateIds: (ids: string[]) => void
  setSelectedLinkIds: (ids: string[]) => void
  setSelectedSubmissionIds: (ids: string[]) => void
  toggleTemplateSelection: (id: string) => void
  toggleLinkSelection: (id: string) => void
  toggleSubmissionSelection: (id: string) => void
  clearAllSelections: () => void
  setMultiSelectMode: (enabled: boolean) => void
  setCurrentView: (view: 'templates' | 'links' | 'submissions') => void
  setCurrentTemplateView: (view: 'grid' | 'list') => void
  toggleFilterPanel: () => void

  // Actions - Filters & Search
  setFilters: (filters: Partial<DocumentFilters>) => void
  resetFilters: () => void
  setSearchQuery: (query: string) => void
  setSelectedCategory: (category: string | null) => void
  setDateRange: (startDate: string | null, endDate: string | null) => void

  // Actions - Pagination
  setTemplatesCurrentPage: (page: number) => void
  setTemplatesItemsPerPage: (itemsPerPage: number) => void
  setLinksCurrentPage: (page: number) => void
  setLinksItemsPerPage: (itemsPerPage: number) => void
  setSubmissionsCurrentPage: (page: number) => void
  setSubmissionsItemsPerPage: (itemsPerPage: number) => void

  // Actions - Sorting
  setSorting: (sortBy: DocumentsState['sortBy'], sortOrder: DocumentsState['sortOrder']) => void

  // Actions - Template specific
  setShowTemplatePreview: (show: boolean) => void
  setSelectedTemplateForPreview: (templateId: string | null) => void

  // Actions - Link specific
  setShowLinkQRCode: (show: boolean) => void
  setSelectedLinkForQR: (linkId: string | null) => void

  // Actions - Form state
  setIsCreatingTemplate: (creating: boolean) => void
  setIsCreatingLink: (creating: boolean) => void
  setFormData: (data: Record<string, any>) => void
  updateFormField: (field: string, value: any) => void
  resetFormData: () => void

  // Computed values
  hasActiveFilters: () => boolean
  getFilterSummary: () => string
  getCurrentPageForView: () => number
  getItemsPerPageForView: () => number
}

const initialFilters: DocumentFilters = {
  status: undefined,
  category: undefined,
  dateFrom: undefined,
  dateTo: undefined,
}

export const useDocumentsStore = create<DocumentsState>()(
  devtools(
    (set, get) => ({
      // Initial state
      selectedTemplateIds: [],
      selectedLinkIds: [],
      selectedSubmissionIds: [],
      isMultiSelectMode: false,
      currentView: 'templates',
      currentTemplateView: 'grid',
      isFilterPanelOpen: false,

      filters: initialFilters,
      searchQuery: '',
      selectedCategory: null,
      dateRange: {
        startDate: null,
        endDate: null,
      },

      templatesCurrentPage: 1,
      templatesItemsPerPage: 12,
      linksCurrentPage: 1,
      linksItemsPerPage: 20,
      submissionsCurrentPage: 1,
      submissionsItemsPerPage: 20,

      sortBy: 'createdAt',
      sortOrder: 'desc',

      showTemplatePreview: false,
      selectedTemplateForPreview: null,
      showLinkQRCode: false,
      selectedLinkForQR: null,

      isCreatingTemplate: false,
      isCreatingLink: false,
      formData: {},

      // UI State Actions
      setSelectedTemplateIds: (ids) =>
        set({ selectedTemplateIds: ids }, false, 'setSelectedTemplateIds'),

      setSelectedLinkIds: (ids) =>
        set({ selectedLinkIds: ids }, false, 'setSelectedLinkIds'),

      setSelectedSubmissionIds: (ids) =>
        set({ selectedSubmissionIds: ids }, false, 'setSelectedSubmissionIds'),

      toggleTemplateSelection: (id) =>
        set((state) => {
          const isSelected = state.selectedTemplateIds.includes(id)
          const newSelection = isSelected
            ? state.selectedTemplateIds.filter((selectedId) => selectedId !== id)
            : [...state.selectedTemplateIds, id]

          return {
            selectedTemplateIds: newSelection,
            isMultiSelectMode: newSelection.length > 0,
          }
        }, false, 'toggleTemplateSelection'),

      toggleLinkSelection: (id) =>
        set((state) => {
          const isSelected = state.selectedLinkIds.includes(id)
          const newSelection = isSelected
            ? state.selectedLinkIds.filter((selectedId) => selectedId !== id)
            : [...state.selectedLinkIds, id]

          return {
            selectedLinkIds: newSelection,
            isMultiSelectMode: newSelection.length > 0,
          }
        }, false, 'toggleLinkSelection'),

      toggleSubmissionSelection: (id) =>
        set((state) => {
          const isSelected = state.selectedSubmissionIds.includes(id)
          const newSelection = isSelected
            ? state.selectedSubmissionIds.filter((selectedId) => selectedId !== id)
            : [...state.selectedSubmissionIds, id]

          return {
            selectedSubmissionIds: newSelection,
            isMultiSelectMode: newSelection.length > 0,
          }
        }, false, 'toggleSubmissionSelection'),

      clearAllSelections: () =>
        set({
          selectedTemplateIds: [],
          selectedLinkIds: [],
          selectedSubmissionIds: [],
          isMultiSelectMode: false,
        }, false, 'clearAllSelections'),

      setMultiSelectMode: (enabled) =>
        set((state) => ({
          isMultiSelectMode: enabled,
          selectedTemplateIds: enabled ? state.selectedTemplateIds : [],
          selectedLinkIds: enabled ? state.selectedLinkIds : [],
          selectedSubmissionIds: enabled ? state.selectedSubmissionIds : [],
        }), false, 'setMultiSelectMode'),

      setCurrentView: (view) =>
        set({ currentView: view }, false, 'setCurrentView'),

      setCurrentTemplateView: (view) =>
        set({ currentTemplateView: view }, false, 'setCurrentTemplateView'),

      toggleFilterPanel: () =>
        set((state) => ({
          isFilterPanelOpen: !state.isFilterPanelOpen,
        }), false, 'toggleFilterPanel'),

      // Filters & Search Actions
      setFilters: (newFilters) =>
        set((state) => {
          const updatedFilters = { ...state.filters, ...newFilters }
          return {
            filters: updatedFilters,
            templatesCurrentPage: 1,
            linksCurrentPage: 1,
            submissionsCurrentPage: 1,
          }
        }, false, 'setFilters'),

      resetFilters: () =>
        set({
          filters: initialFilters,
          searchQuery: '',
          selectedCategory: null,
          dateRange: { startDate: null, endDate: null },
          templatesCurrentPage: 1,
          linksCurrentPage: 1,
          submissionsCurrentPage: 1,
        }, false, 'resetFilters'),

      setSearchQuery: (query) =>
        set({
          searchQuery: query,
          templatesCurrentPage: 1,
          linksCurrentPage: 1,
          submissionsCurrentPage: 1,
        }, false, 'setSearchQuery'),

      setSelectedCategory: (category) =>
        set((state) => ({
          selectedCategory: category,
          filters: { ...state.filters, category: category ?? undefined },
          templatesCurrentPage: 1,
        }), false, 'setSelectedCategory'),

      setDateRange: (startDate, endDate) =>
        set((state) => ({
          dateRange: { startDate, endDate },
          filters: {
            ...state.filters,
            dateFrom: startDate || undefined,
            dateTo: endDate || undefined,
          },
          templatesCurrentPage: 1,
          linksCurrentPage: 1,
          submissionsCurrentPage: 1,
        }), false, 'setDateRange'),

      // Pagination Actions
      setTemplatesCurrentPage: (page) =>
        set({ templatesCurrentPage: page }, false, 'setTemplatesCurrentPage'),

      setTemplatesItemsPerPage: (itemsPerPage) =>
        set({
          templatesItemsPerPage: itemsPerPage,
          templatesCurrentPage: 1,
        }, false, 'setTemplatesItemsPerPage'),

      setLinksCurrentPage: (page) =>
        set({ linksCurrentPage: page }, false, 'setLinksCurrentPage'),

      setLinksItemsPerPage: (itemsPerPage) =>
        set({
          linksItemsPerPage: itemsPerPage,
          linksCurrentPage: 1,
        }, false, 'setLinksItemsPerPage'),

      setSubmissionsCurrentPage: (page) =>
        set({ submissionsCurrentPage: page }, false, 'setSubmissionsCurrentPage'),

      setSubmissionsItemsPerPage: (itemsPerPage) =>
        set({
          submissionsItemsPerPage: itemsPerPage,
          submissionsCurrentPage: 1,
        }, false, 'setSubmissionsItemsPerPage'),

      // Sorting Actions
      setSorting: (sortBy, sortOrder) =>
        set({
          sortBy,
          sortOrder,
          templatesCurrentPage: 1,
          linksCurrentPage: 1,
          submissionsCurrentPage: 1,
        }, false, 'setSorting'),

      // Template specific actions
      setShowTemplatePreview: (show) =>
        set({ showTemplatePreview: show }, false, 'setShowTemplatePreview'),

      setSelectedTemplateForPreview: (templateId) =>
        set({
          selectedTemplateForPreview: templateId,
          showTemplatePreview: !!templateId,
        }, false, 'setSelectedTemplateForPreview'),

      // Link specific actions
      setShowLinkQRCode: (show) =>
        set({ showLinkQRCode: show }, false, 'setShowLinkQRCode'),

      setSelectedLinkForQR: (linkId) =>
        set({
          selectedLinkForQR: linkId,
          showLinkQRCode: !!linkId,
        }, false, 'setSelectedLinkForQR'),

      // Form state actions
      setIsCreatingTemplate: (creating) =>
        set({ isCreatingTemplate: creating }, false, 'setIsCreatingTemplate'),

      setIsCreatingLink: (creating) =>
        set({ isCreatingLink: creating }, false, 'setIsCreatingLink'),

      setFormData: (data) =>
        set({ formData: data }, false, 'setFormData'),

      updateFormField: (field, value) =>
        set((state) => ({
          formData: { ...state.formData, [field]: value },
        }), false, 'updateFormField'),

      resetFormData: () =>
        set({ formData: {} }, false, 'resetFormData'),

      // Computed values
      hasActiveFilters: () => {
        const state = get()
        const { filters, searchQuery, selectedCategory, dateRange } = state

        return (
          !!searchQuery ||
          !!selectedCategory ||
          !!dateRange.startDate ||
          !!dateRange.endDate ||
          Object.values(filters).some((value) => value !== undefined && value !== null)
        )
      },

      getFilterSummary: () => {
        const state = get()
        const { filters, searchQuery, selectedCategory } = state
        const activeFilters: string[] = []

        if (searchQuery) {
          activeFilters.push(`Busca: "${searchQuery}"`)
        }

        if (selectedCategory) {
          activeFilters.push(`Categoria: ${selectedCategory}`)
        }

        if (filters.status) {
          activeFilters.push(`Status: ${filters.status}`)
        }

        return activeFilters.length > 0
          ? `Filtros ativos: ${activeFilters.join(', ')}`
          : 'Nenhum filtro ativo'
      },

      getCurrentPageForView: () => {
        const state = get()
        switch (state.currentView) {
          case 'templates':
            return state.templatesCurrentPage
          case 'links':
            return state.linksCurrentPage
          case 'submissions':
            return state.submissionsCurrentPage
          default:
            return 1
        }
      },

      getItemsPerPageForView: () => {
        const state = get()
        switch (state.currentView) {
          case 'templates':
            return state.templatesItemsPerPage
          case 'links':
            return state.linksItemsPerPage
          case 'submissions':
            return state.submissionsItemsPerPage
          default:
            return 20
        }
      },
    }),
    {
      name: 'documents-store',
    }
  )
)

// Selector hooks for optimized re-renders
export const useDocumentsSelection = () => {
  return useDocumentsStore((state) => ({
    selectedTemplateIds: state.selectedTemplateIds,
    selectedLinkIds: state.selectedLinkIds,
    selectedSubmissionIds: state.selectedSubmissionIds,
    isMultiSelectMode: state.isMultiSelectMode,
    toggleTemplateSelection: state.toggleTemplateSelection,
    toggleLinkSelection: state.toggleLinkSelection,
    toggleSubmissionSelection: state.toggleSubmissionSelection,
    clearAllSelections: state.clearAllSelections,
    setMultiSelectMode: state.setMultiSelectMode,
  }))
}

export const useDocumentsFilters = () => {
  return useDocumentsStore((state) => ({
    filters: state.filters,
    searchQuery: state.searchQuery,
    selectedCategory: state.selectedCategory,
    dateRange: state.dateRange,
    hasActiveFilters: state.hasActiveFilters(),
    setFilters: state.setFilters,
    resetFilters: state.resetFilters,
    setSearchQuery: state.setSearchQuery,
    setSelectedCategory: state.setSelectedCategory,
    setDateRange: state.setDateRange,
    getFilterSummary: state.getFilterSummary,
  }))
}

export const useDocumentsView = () => {
  return useDocumentsStore((state) => ({
    currentView: state.currentView,
    currentTemplateView: state.currentTemplateView,
    isFilterPanelOpen: state.isFilterPanelOpen,
    setCurrentView: state.setCurrentView,
    setCurrentTemplateView: state.setCurrentTemplateView,
    toggleFilterPanel: state.toggleFilterPanel,
  }))
}

export const useDocumentsPagination = () => {
  return useDocumentsStore((state) => ({
    getCurrentPageForView: state.getCurrentPageForView,
    getItemsPerPageForView: state.getItemsPerPageForView,
    setTemplatesCurrentPage: state.setTemplatesCurrentPage,
    setLinksCurrentPage: state.setLinksCurrentPage,
    setSubmissionsCurrentPage: state.setSubmissionsCurrentPage,
    setTemplatesItemsPerPage: state.setTemplatesItemsPerPage,
    setLinksItemsPerPage: state.setLinksItemsPerPage,
    setSubmissionsItemsPerPage: state.setSubmissionsItemsPerPage,
  }))
}

export const useDocumentsSorting = () => {
  return useDocumentsStore((state) => ({
    sortBy: state.sortBy,
    sortOrder: state.sortOrder,
    setSorting: state.setSorting,
  }))
}

export const useDocumentsPreview = () => {
  return useDocumentsStore((state) => ({
    showTemplatePreview: state.showTemplatePreview,
    selectedTemplateForPreview: state.selectedTemplateForPreview,
    setShowTemplatePreview: state.setShowTemplatePreview,
    setSelectedTemplateForPreview: state.setSelectedTemplateForPreview,
  }))
}

export const useDocumentsQRCode = () => {
  return useDocumentsStore((state) => ({
    showLinkQRCode: state.showLinkQRCode,
    selectedLinkForQR: state.selectedLinkForQR,
    setShowLinkQRCode: state.setShowLinkQRCode,
    setSelectedLinkForQR: state.setSelectedLinkForQR,
  }))
}

export const useDocumentsForm = () => {
  return useDocumentsStore((state) => ({
    isCreatingTemplate: state.isCreatingTemplate,
    isCreatingLink: state.isCreatingLink,
    formData: state.formData,
    setIsCreatingTemplate: state.setIsCreatingTemplate,
    setIsCreatingLink: state.setIsCreatingLink,
    setFormData: state.setFormData,
    updateFormField: state.updateFormField,
    resetFormData: state.resetFormData,
  }))
}