// Export all store/state management here

// Auth store - replaces AuthContext
export { useAuthStore, useAuth } from './auth-store'

// Complaints store - UI state management for complaints
export {
  useComplaintsStore,
  useComplaintsSelection,
  useComplaintsFilters,
  useComplaintsPagination,
  useComplaintsSorting,
  useComplaintsView,
} from './complaints-store'

// Documents store - UI state management for documents
export {
  useDocumentsStore,
  useDocumentsSelection,
  useDocumentsFilters,
  useDocumentsView,
  useDocumentsPagination,
  useDocumentsSorting,
  useDocumentsPreview,
  useDocumentsQRCode,
  useDocumentsForm,
} from './documents-store'
