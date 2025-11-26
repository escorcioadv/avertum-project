import {
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ClipboardDocumentIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  QrCodeIcon,
  TrashIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { AlertDialog } from '../../components/ui/alert-dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { documentService } from '../../services'
import { type DocumentFilters, type DocumentLink, DocumentLinkStatus } from '../../types'
import { LinkEditor } from './link-editor'

interface LinkManagerProps {
  onEditLink?: (link: DocumentLink) => void
  onCreateNew?: () => void
}

const statusColors = {
  [DocumentLinkStatus.ACTIVE]: 'bg-green-100 text-green-800',
  [DocumentLinkStatus.EXPIRED]: 'bg-red-100 text-red-800',
  [DocumentLinkStatus.COMPLETED]: 'bg-blue-100 text-blue-800',
  [DocumentLinkStatus.CANCELLED]: 'bg-gray-100 text-gray-800',
}

const statusLabels = {
  [DocumentLinkStatus.ACTIVE]: 'Ativo',
  [DocumentLinkStatus.EXPIRED]: 'Expirado',
  [DocumentLinkStatus.COMPLETED]: 'Concluído',
  [DocumentLinkStatus.CANCELLED]: 'Cancelado',
}

export const LinkManager: React.FC<LinkManagerProps> = ({ onEditLink, onCreateNew }) => {
  const [links, setLinks] = useState<DocumentLink[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<DocumentFilters>({})
  const [selectedLinks, setSelectedLinks] = useState<string[]>([])
  const [showQRCode, setShowQRCode] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState<string | null>(null)
  const [showReminderConfig, setShowReminderConfig] = useState<DocumentLink | null>(null)
  const [reminderDays, setReminderDays] = useState<number[]>([])
  const [savingReminders, setSavingReminders] = useState(false)
  const [statusValue, setStatusValue] = useState<string>('')

  // Estados para AlertDialog
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [linkToDelete, setLinkToDelete] = useState<string | null>(null)
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Estado para edição
  const [editingLink, setEditingLink] = useState<DocumentLink | null>(null)

  // Pagination
  const [currentPage, _setCurrentPage] = useState(1)
  const [_totalPages, setTotalPages] = useState(1)
  const [_total, setTotal] = useState(0)

  useEffect(() => {
    loadLinks()
  }, [filters, currentPage])

  const loadLinks = async () => {
    try {
      setLoading(true)
      const response = await documentService.listLinks(filters, currentPage, 10)
      setLinks(response.links)
      setTotalPages(response.totalPages)
      setTotal(response.total)
    } catch (error) {
      console.error('Erro ao carregar links:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCopyLink = async (link: DocumentLink) => {
    try {
      await navigator.clipboard.writeText(link.publicUrl)
      setCopiedLink(link.id)
      setTimeout(() => setCopiedLink(null), 2000)
      toast.success('Link copiado para a área de transferência!')
    } catch (error) {
      console.error('Erro ao copiar link:', error)
      toast.error('Erro ao copiar link. Verifique as permissões do navegador.')
    }
  }

  const handleGenerateQRCode = async (linkId: string) => {
    try {
      const result = await documentService.generateQRCode(linkId)
      setShowQRCode(result.qrCodeUrl)
    } catch (error) {
      console.error('Erro ao gerar QR Code:', error)
    }
  }

  const handleDeleteLink = (linkId: string) => {
    setLinkToDelete(linkId)
    setDeleteDialogOpen(true)
  }

  const confirmDeleteLink = async () => {
    if (!linkToDelete) return

    try {
      setDeleting(true)
      await documentService.deleteLink(linkToDelete)
      toast.success('Link excluído com sucesso!')
      loadLinks()
      setDeleteDialogOpen(false)
      setLinkToDelete(null)
    } catch (error) {
      console.error('Erro ao excluir link:', error)
      toast.error('Erro ao excluir link')
    } finally {
      setDeleting(false)
    }
  }

  const handleConfigureReminders = (link: DocumentLink) => {
    setShowReminderConfig(link)
    setReminderDays([...link.reminderDays])
  }

  const handleSaveReminderConfig = async () => {
    if (!showReminderConfig) return

    try {
      setSavingReminders(true)
      await documentService.updateReminderConfiguration(showReminderConfig.id, reminderDays)

      // Atualizar o link na lista local
      setLinks(prevLinks =>
        prevLinks.map(link =>
          link.id === showReminderConfig.id
            ? { ...link, reminderDays: [...reminderDays] }
            : link
        )
      )

      setShowReminderConfig(null)
      setReminderDays([])
    } catch (error) {
      console.error('Erro ao salvar configuração de lembretes:', error)
    } finally {
      setSavingReminders(false)
    }
  }

  const handleToggleReminderDay = (day: number) => {
    setReminderDays(prev => {
      if (prev.includes(day)) {
        return prev.filter(d => d !== day)
      } else {
        return [...prev, day].sort((a, b) => a - b)
      }
    })
  }

  const isLinkPendingFill = (link: DocumentLink) => {
    return link.status === DocumentLinkStatus.ACTIVE && link.currentSubmissions === 0
  }

  const getDaysSinceCreated = (createdAt: string) => {
    const created = new Date(createdAt)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - created.getTime())
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  }

  const getUrgencyLevel = (link: DocumentLink) => {
    if (!isLinkPendingFill(link)) return null

    const days = getDaysSinceCreated(link.createdAt)
    if (days <= 2) return { level: 'baixa', color: 'bg-green-100 text-green-800' }
    if (days <= 5) return { level: 'média', color: 'bg-yellow-100 text-yellow-800' }
    if (days <= 7) return { level: 'alta', color: 'bg-orange-100 text-orange-800' }
    return { level: 'urgente', color: 'bg-red-100 text-red-800' }
  }

  const handleBulkAction = async (action: 'activate' | 'expire' | 'delete') => {
    if (selectedLinks.length === 0) return

    if (action === 'delete') {
      setBulkDeleteDialogOpen(true)
      return
    }

    try {
      await documentService.bulkLinkAction({
        linkIds: selectedLinks,
        action,
      })
      toast.success(`${selectedLinks.length} link(s) atualizado(s) com sucesso!`)
      setSelectedLinks([])
      loadLinks()
    } catch (error) {
      console.error('Erro na ação em lote:', error)
      toast.error('Erro ao realizar ação em lote')
    }
  }

  const confirmBulkDelete = async () => {
    try {
      setDeleting(true)
      await documentService.bulkLinkAction({
        linkIds: selectedLinks,
        action: 'delete',
      })
      toast.success(`${selectedLinks.length} link(s) excluído(s) com sucesso!`)
      setSelectedLinks([])
      loadLinks()
      setBulkDeleteDialogOpen(false)
    } catch (error) {
      console.error('Erro na exclusão em lote:', error)
      toast.error('Erro ao excluir links')
    } finally {
      setDeleting(false)
    }
  }

  const isExpired = (expiresAt?: string) => {
    if (!expiresAt) return false
    return new Date(expiresAt) < new Date()
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  if (loading && links.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Links de Documentos</h2>
          <p className="text-gray-600">Gerencie e compartilhe links para preenchimento</p>
        </div>

        {onCreateNew && (
          <button
            type="button"
            onClick={onCreateNew}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <LinkIcon className="h-4 w-4" />
            Criar Novo Link
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="filter-status" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <div className="relative group/status">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                <CheckIcon className="h-4 w-4" />
              </div>
              <Select
                value={statusValue || 'all'}
                onValueChange={(value) => {
                  const newValue = value === 'all' ? '' : value
                  setStatusValue(newValue)
                  setFilters((prev) => ({ ...prev, status: (newValue || undefined) as DocumentLinkStatus | undefined }))
                }}
              >
                <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                  <SelectValue placeholder="Todos os status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value={DocumentLinkStatus.ACTIVE}>Ativo</SelectItem>
                  <SelectItem value={DocumentLinkStatus.EXPIRED}>Expirado</SelectItem>
                  <SelectItem value={DocumentLinkStatus.COMPLETED}>Concluído</SelectItem>
                  <SelectItem value={DocumentLinkStatus.CANCELLED}>Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label htmlFor="filter-search" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Buscar
            </label>
            <div className="relative group/search">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                <MagnifyingGlassIcon className="h-4 w-4" />
              </div>
              <input
                id="filter-search"
                type="text"
                placeholder="Nome do link ou template..."
                className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, search: e.target.value || undefined }))
                }
              />
            </div>
          </div>

          <div>
            <label htmlFor="creation-date" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Data de criação
            </label>
            <div className="relative group/date">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                <CalendarIcon className="h-4 w-4" />
              </div>
              <input
                id="creation-date"
                type="date"
                className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, dateFrom: e.target.value || undefined }))
                }
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedLinks.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-blue-800">{selectedLinks.length} link(s) selecionado(s)</span>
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
                onClick={() => handleBulkAction('expire')}
                className="px-3 py-1 text-sm bg-orange-600 text-white rounded hover:bg-orange-700"
              >
                Expirar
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

      {/* Links List */}
      <div className="bg-white rounded-lg border overflow-hidden">
        {links.map((link) => (
          <div key={link.id} className="border-b border-gray-200 last:border-b-0">
            <div className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  <input
                    type="checkbox"
                    checked={selectedLinks.includes(link.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedLinks((prev) => [...prev, link.id])
                      } else {
                        setSelectedLinks((prev) => prev.filter((id) => id !== link.id))
                      }
                    }}
                    className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-medium text-gray-900 truncate">{link.name}</h3>
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${statusColors[link.status]}`}
                      >
                        {statusLabels[link.status]}
                      </span>
                      {isExpired(link.expiresAt) && (
                        <ExclamationTriangleIcon
                          className="h-5 w-5 text-orange-500"
                          title="Link expirado"
                        />
                      )}
                      {(() => {
                        const urgency = getUrgencyLevel(link)
                        return urgency && (
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${urgency.color}`}
                            title={`Urgência ${urgency.level} - ${getDaysSinceCreated(link.createdAt)} dias sem preenchimento`}
                          >
                            {urgency.level}
                          </span>
                        )
                      })()}
                    </div>

                    {link.description && <p className="text-gray-600 mb-3">{link.description}</p>}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-2">
                        <DocumentTextIcon className="h-4 w-4" />
                        <span>{link.template.name}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <UsersIcon className="h-4 w-4" />
                        <span>
                          {link.currentSubmissions}
                          {link.maxSubmissions ? `/${link.maxSubmissions}` : ''} submissões
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <CalendarIcon className="h-4 w-4" />
                        <span>Criado em {formatDate(link.createdAt)}</span>
                      </div>

                      {link.expiresAt && (
                        <div className="flex items-center gap-2">
                          <ClockIcon className="h-4 w-4" />
                          <span>Expira em {formatDate(link.expiresAt)}</span>
                        </div>
                      )}

                      {/* Informações de Lembrete */}
                      {isLinkPendingFill(link) && (
                        <div className="flex items-center gap-2">
                          <BellIcon className="h-4 w-4" />
                          <span>
                            {link.remindersSent > 0
                              ? `${link.remindersSent} lembrete(s) enviado(s)`
                              : 'Nenhum lembrete enviado'
                            }
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Seção de Lembretes para links pendentes */}
                    {isLinkPendingFill(link) && (
                      <div className="mt-3 p-3 bg-purple-50 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-medium text-purple-900">
                            Configuração de Lembretes
                          </p>
                          <button
                            type="button"
                            onClick={() => handleConfigureReminders(link)}
                            className="text-xs text-purple-600 hover:text-purple-800"
                          >
                            Configurar
                          </button>
                        </div>

                        <div className="text-sm text-purple-700">
                          {link.reminderDays.length > 0 ? (
                            <span>
                              Lembretes configurados para os dias: {link.reminderDays.join(', ')}
                            </span>
                          ) : (
                            <span className="text-purple-600">
                              Lembretes automáticos não configurados
                            </span>
                          )}
                        </div>

                        {link.lastReminderAt && (
                          <div className="text-xs text-purple-600 mt-1">
                            Último lembrete: {formatDate(link.lastReminderAt)}
                          </div>
                        )}
                      </div>
                    )}

                    {link.requiresSignature && link.signatories && link.signatories.length > 0 && (
                      <div className="mt-3 p-3 bg-blue-50 rounded-md">
                        <p className="text-sm font-medium text-blue-900 mb-2">
                          Assinatura Digital Requerida
                        </p>
                        <div className="space-y-1">
                          {link.signatories.map((signatory, _index) => (
                            <div
                              key={signatory.id || `${signatory.name}-${signatory.email}`}
                              className="flex items-center gap-2 text-sm"
                            >
                              <span className="text-blue-700">{signatory.name}</span>
                              <span className="text-blue-600">({signatory.email})</span>
                              <span
                                className={`px-2 py-0.5 text-xs rounded-full ${
                                  signatory.status === 'SIGNED'
                                    ? 'bg-green-100 text-green-800'
                                    : signatory.status === 'DECLINED'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-yellow-100 text-yellow-800'
                                }`}
                              >
                                {signatory.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 ml-4">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(link)}
                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                    title="Copiar link"
                  >
                    {copiedLink === link.id ? (
                      <CheckIcon className="h-4 w-4 text-green-600" />
                    ) : (
                      <ClipboardDocumentIcon className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGenerateQRCode(link.id)}
                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                    title="Gerar QR Code"
                  >
                    <QrCodeIcon className="h-4 w-4" />
                  </button>

                  {isLinkPendingFill(link) && (
                    <button
                      type="button"
                      onClick={() => handleConfigureReminders(link)}
                      className="p-2 text-gray-600 hover:text-purple-600 hover:bg-purple-50 rounded"
                      title="Configurar lembretes"
                    >
                      <BellIcon className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => window.open(link.publicUrl, '_blank')}
                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                    title="Visualizar formulário"
                  >
                    <EyeIcon className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingLink(link)}
                    className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                    title="Editar link"
                  >
                    <PencilIcon className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteLink(link.id)}
                    className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
                    title="Excluir link"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Link URL */}
              <div className="mt-4 p-3 bg-gray-50 rounded-md">
                <div className="flex items-center gap-2">
                  <LinkIcon className="h-4 w-4 text-gray-500" />
                  <code className="text-sm text-gray-700 flex-1 truncate">{link.publicUrl}</code>
                  <button
                    type="button"
                    onClick={() => handleCopyLink(link)}
                    className="text-blue-600 hover:text-blue-800 text-sm"
                  >
                    {copiedLink === link.id ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {links.length === 0 && !loading && (
        <div className="text-center py-12">
          <LinkIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum link encontrado</h3>
          <p className="mt-1 text-sm text-gray-500">
            Comece criando seu primeiro link de documento.
          </p>
        </div>
      )}

      {/* Reminder Configuration Modal */}
      {showReminderConfig && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium">Configurar Lembretes</h3>
              <button
                type="button"
                onClick={() => {
                  setShowReminderConfig(null)
                  setReminderDays([])
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-3">
                <strong>{showReminderConfig.name}</strong>
                <br />
                Criado há {getDaysSinceCreated(showReminderConfig.createdAt)} dias
              </p>

              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-4">
                <div className="flex">
                  <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400 mr-2 mt-0.5" />
                  <div className="text-sm text-yellow-700">
                    <p className="font-medium">Como funciona:</p>
                    <p>
                      Os lembretes serão enviados automaticamente para os administradores
                      da clínica nos dias selecionados após a criação do link, caso o
                      formulário ainda não tenha sido preenchido.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Enviar lembretes nos dias:
              </label>

              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 5, 7, 10, 14, 21, 30].map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => handleToggleReminderDay(day)}
                    className={`px-3 py-2 text-sm rounded-md border ${
                      reminderDays.includes(day)
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {day} dia{day !== 1 ? 's' : ''}
                  </button>
                ))}
              </div>

              {reminderDays.length > 0 && (
                <div className="mt-3 p-2 bg-purple-50 rounded-md">
                  <p className="text-sm text-purple-700">
                    <strong>Selecionados:</strong> {reminderDays.join(', ')} dias após criação
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowReminderConfig(null)
                  setReminderDays([])
                }}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveReminderConfig}
                disabled={savingReminders}
                className="px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700 disabled:opacity-50"
              >
                {savingReminders ? 'Salvando...' : 'Salvar Configuração'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Code Modal */}
      {showQRCode && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg max-w-sm w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium">QR Code do Link</h3>
              <button
                type="button"
                onClick={() => setShowQRCode(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>
            <div className="text-center">
              <img src={showQRCode} alt="QR Code" className="mx-auto mb-4" />
              <p className="text-sm text-gray-600">
                Escaneie este código para acessar o formulário
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Excluir Link"
        description="Tem certeza que deseja excluir este link? Esta ação não pode ser desfeita."
        variant="danger"
        confirmText="Excluir"
        onConfirm={confirmDeleteLink}
        loading={deleting}
      />

      {/* Bulk Delete Confirmation Dialog */}
      <AlertDialog
        open={bulkDeleteDialogOpen}
        onOpenChange={setBulkDeleteDialogOpen}
        title="Excluir Links Selecionados"
        description={`Tem certeza que deseja excluir ${selectedLinks.length} link(s) selecionado(s)? Esta ação não pode ser desfeita.`}
        variant="danger"
        confirmText="Excluir Todos"
        onConfirm={confirmBulkDelete}
        loading={deleting}
      />

      {/* Edit Link Modal */}
      {editingLink && (
        <LinkEditor
          link={editingLink}
          onClose={() => setEditingLink(null)}
          onSuccess={() => {
            setEditingLink(null)
            loadLinks()
            toast.success('Link atualizado com sucesso!')
          }}
        />
      )}
    </div>
  )
}
