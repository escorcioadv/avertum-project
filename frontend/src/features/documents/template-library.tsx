import {
  ArrowDownTrayIcon,
  CalendarIcon,
  ChevronDownIcon,
  DocumentIcon,
  DocumentTextIcon,
  EyeIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  TagIcon,
  PencilSquareIcon,
  QrCodeIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/auth-context'
import { CreateLinkModal, LinkGeneratedModal } from '../../components/documents'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { documentService } from '../../services'
import type { DocumentFilters, DocumentTemplate } from '../../types'

// Status colors based on isActive field
const getStatusColor = (isActive: boolean) =>
  isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'

const getStatusLabel = (isActive: boolean) =>
  isActive ? 'Ativo' : 'Inativo'

export const TemplateLibrary: React.FC = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<DocumentFilters>({})
  const [showFilters, setShowFilters] = useState(false)
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [statusValue, setStatusValue] = useState<string>('')
  const [categoryValue, setCategoryValue] = useState<string>('')
  const [downloadingTemplates, setDownloadingTemplates] = useState<Set<string>>(new Set())
  const [downloadingPDFs, setDownloadingPDFs] = useState<Set<string>>(new Set())

  // Link generation modals
  const [showCreateLinkModal, setShowCreateLinkModal] = useState(false)
  const [showLinkGeneratedModal, setShowLinkGeneratedModal] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null)
  const [generatedLink, setGeneratedLink] = useState<{ url: string; qrCode: string; expiresAt: Date } | null>(null)
  const [creatingLink, setCreatingLink] = useState(false)

  // Check if user is SUPER_ADMIN
  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin'

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    loadTemplates()
    loadCategories()
  }, [filters, currentPage])

  const loadTemplates = async () => {
    try {
      setLoading(true)
      const response = await documentService.listTemplates(filters, currentPage, 12)
      setTemplates(response.templates)
      setTotalPages(response.totalPages)
      setTotal(response.total)
    } catch (error) {
      console.error('Erro ao carregar templates:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadCategories = async () => {
    try {
      const cats = await documentService.getCategories()
      setCategories(cats)
    } catch (error) {
      console.error('Erro ao carregar categorias:', error)
    }
  }

  const handleSearch = (search: string) => {
    setFilters((prev) => ({ ...prev, search }))
    setCurrentPage(1)
  }

  const handleFilterChange = (key: keyof DocumentFilters, value: string | undefined) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setCurrentPage(1)
  }

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplates((prev) =>
      prev.includes(templateId) ? prev.filter((id) => id !== templateId) : [...prev, templateId]
    )
  }

  const handleBulkAction = async (action: 'activate' | 'deactivate' | 'delete') => {
    if (selectedTemplates.length === 0) return

    try {
      await documentService.bulkTemplateAction({
        templateIds: selectedTemplates,
        action,
      })
      setSelectedTemplates([])
      loadTemplates()
    } catch (error) {
      console.error('Erro na ação em lote:', error)
    }
  }

  const handleDownloadWord = async (template: DocumentTemplate) => {
    try {
      // Add template ID to downloading set
      setDownloadingTemplates(prev => new Set(prev).add(template.id))

      // Download Word document
      const blob = await documentService.downloadTemplateWord(template.id)

      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${template.name.replace(/[^a-zA-Z0-9]/g, '_')}_${template.id.substring(0, 8)}.docx`
      document.body.appendChild(link)
      link.click()

      // Cleanup
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Erro ao baixar template em Word:', error)
      // toast.error('Erro ao baixar template')
    } finally {
      // Remove template ID from downloading set
      setDownloadingTemplates(prev => {
        const newSet = new Set(prev)
        newSet.delete(template.id)
        return newSet
      })
    }
  }

  const handleDownloadPDF = (template: DocumentTemplate) => {
    // Open PDF in new tab (will open in browser with print option)
    const url = `/api/documents/templates/${template.id}/download/pdf`
    window.open(url, '_blank')
  }

  const handlePreview = (template: DocumentTemplate) => {
    navigate(`/documents/templates/${template.id}/preview`)
  }

  const handleEdit = (template: DocumentTemplate) => {
    navigate(`/documents/templates/${template.id}/edit`)
  }

  const handleFill = (template: DocumentTemplate) => {
    navigate(`/documents/templates/${template.id}/fill`)
  }

  const handleOpenCreateLinkModal = (template: DocumentTemplate) => {
    setSelectedTemplate(template)
    setShowCreateLinkModal(true)
  }

  const handleCreateLink = async (expiresAt: Date) => {
    if (!selectedTemplate) return

    try {
      setCreatingLink(true)

      const response = await documentService.createLink({
        templateId: selectedTemplate.id,
        name: `Link - ${selectedTemplate.name}`,
        expiresAt: expiresAt.toISOString(),
        maxSubmissions: 999,
        requiresSignature: false,
        settings: {
          allowMultipleSubmissions: true,
          showProgress: true,
          notifyOnSubmission: true,
        },
      })

      setGeneratedLink({
        url: response.publicUrl,
        qrCode: response.qrCode,
        expiresAt: response.link.expiresAt ? new Date(response.link.expiresAt) : expiresAt,
      })

      setShowCreateLinkModal(false)
      setShowLinkGeneratedModal(true)
    } catch (error) {
      console.error('Erro ao gerar link:', error)
      // TODO: Show error toast
    } finally {
      setCreatingLink(false)
    }
  }

  const handleCloseLinkGeneratedModal = () => {
    setShowLinkGeneratedModal(false)
    setSelectedTemplate(null)
    setGeneratedLink(null)
  }

  if (loading && templates.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Search */}
      <div className="relative group/search">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
          <MagnifyingGlassIcon className="h-4 w-4" />
        </div>
        <input
          type="text"
          placeholder="Buscar templates..."
          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
          onChange={(e) => handleSearch(e.target.value)}
        />
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="status-filter"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Status
              </label>
              <div className="relative group/status">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                  <TagIcon className="h-4 w-4" />
                </div>
                <Select
                  value={statusValue || 'all'}
                  onValueChange={(value) => {
                    const newValue = value === 'all' ? '' : value
                    setStatusValue(newValue)
                    handleFilterChange('status', newValue || undefined)
                  }}
                >
                  <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                    <SelectValue placeholder="Todos os status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os status</SelectItem>
                    <SelectItem value="active">Ativo</SelectItem>
                    <SelectItem value="inactive">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label
                htmlFor="category-filter"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Categoria
              </label>
              <div className="relative group/category">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                  <TagIcon className="h-4 w-4" />
                </div>
                <Select
                  value={categoryValue || 'all'}
                  onValueChange={(value) => {
                    const newValue = value === 'all' ? '' : value
                    setCategoryValue(newValue)
                    handleFilterChange('category', newValue || undefined)
                  }}
                >
                  <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                    <SelectValue placeholder="Todas as categorias" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as categorias</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selectedTemplates.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-blue-800">
              {selectedTemplates.length} template(s) selecionado(s)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleBulkAction('activate')}
                className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
              >
                Ativar
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('deactivate')}
                className="px-3 py-1 text-sm bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                Desativar
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('delete')}
                className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {templates.map((template) => (
          <div
            key={template.id}
            className="bg-white rounded-lg border border-gray-200 hover:shadow-md transition-shadow"
          >
            {/* Template Card Header */}
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedTemplates.includes(template.id)}
                    onChange={() => handleSelectTemplate(template.id)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <DocumentIcon className="h-8 w-8 text-blue-600 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-gray-900 truncate">{template.name}</h3>
                    {template.description && (
                      <p className="text-sm text-gray-500 line-clamp-2">{template.description}</p>
                    )}
                  </div>
                </div>

                <span
                  className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(template.isActive ?? true)}`}
                >
                  {getStatusLabel(template.isActive ?? true)}
                </span>
              </div>
            </div>

            {/* Template Info */}
            <div className="p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <TagIcon className="h-4 w-4" />
                <span>{template.category}</span>
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <DocumentIcon className="h-4 w-4" />
                <span>v{template.version}</span>
                <span>•</span>
                <span>{template.fields.length} campo{template.fields.length !== 1 ? 's' : ''}</span>
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600">
                <CalendarIcon className="h-4 w-4" />
                <span>Criado em {new Date(template.createdAt).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric'
                })}</span>
              </div>

              {template.updatedAt && new Date(template.updatedAt).getTime() !== new Date(template.createdAt).getTime() && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <CalendarIcon className="h-4 w-4" />
                  <span>Atualizado em {new Date(template.updatedAt).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}</span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="px-4 pb-4">
              {isSuperAdmin ? (
                // SUPER_ADMIN: Show all management buttons
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadWord(template)}
                    disabled={downloadingTemplates.has(template.id)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm text-green-600 bg-green-50 rounded hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Baixar em Word"
                  >
                    {downloadingTemplates.has(template.id) ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
                        Gerando...
                      </>
                    ) : (
                      <>
                        <ArrowDownTrayIcon className="h-4 w-4" />
                        Word
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadPDF(template)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm text-purple-600 bg-purple-50 rounded hover:bg-purple-100"
                    title="PDF Profissional"
                  >
                    <DocumentTextIcon className="h-4 w-4" />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePreview(template)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm text-gray-700 bg-gray-100 rounded hover:bg-gray-200"
                    title="Visualizar Preview"
                  >
                    <EyeIcon className="h-4 w-4" />
                    Preview
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEdit(template)}
                    className="flex-1 flex items-center justify-center gap-1 px-3 py-2 text-sm text-blue-600 bg-blue-50 rounded hover:bg-blue-100"
                    title="Editar Template"
                  >
                    <PencilIcon className="h-4 w-4" />
                    Editar
                  </button>
                </div>
              ) : (
                // ADMIN/EQUIPE: Show only "Preencher" button
                <button
                  type="button"
                  onClick={() => handleFill(template)}
                  disabled={!template.isActive}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  title={template.isActive ? 'Preencher Template' : 'Template inativo'}
                >
                  <PencilSquareIcon className="h-5 w-5" />
                  Preencher
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {templates.length === 0 && !loading && (
        <div className="text-center py-12">
          <DocumentIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum template encontrado</h3>
          <p className="mt-1 text-sm text-gray-500">
            Comece criando seu primeiro template de documento.
          </p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex flex-1 justify-between sm:hidden">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Anterior
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Próximo
            </button>
          </div>
          <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Mostrando <span className="font-medium">{(currentPage - 1) * 12 + 1}</span> até{' '}
                <span className="font-medium">{Math.min(currentPage * 12, total)}</span> de{' '}
                <span className="font-medium">{total}</span> resultados
              </p>
            </div>
            <div>
              <nav
                className="isolate inline-flex -space-x-px rounded-md shadow-sm"
                aria-label="Pagination"
              >
                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Anterior</span>
                  <ChevronDownIcon className="h-5 w-5 rotate-90" aria-hidden="true" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    type="button"
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${
                      page === currentPage
                        ? 'z-10 bg-blue-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
                        : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50"
                >
                  <span className="sr-only">Próximo</span>
                  <ChevronDownIcon className="h-5 w-5 -rotate-90" aria-hidden="true" />
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {selectedTemplate && (
        <>
          <CreateLinkModal
            isOpen={showCreateLinkModal}
            onClose={() => setShowCreateLinkModal(false)}
            onConfirm={handleCreateLink}
            templateName={selectedTemplate.name}
            loading={creatingLink}
          />

          {generatedLink && (
            <LinkGeneratedModal
              isOpen={showLinkGeneratedModal}
              onClose={handleCloseLinkGeneratedModal}
              link={generatedLink.url}
              qrCode={generatedLink.qrCode}
              expiresAt={generatedLink.expiresAt}
            />
          )}
        </>
      )}
    </div>
  )
}
