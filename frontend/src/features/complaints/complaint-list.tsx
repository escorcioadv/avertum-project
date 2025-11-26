import { Dialog, Menu, Transition } from '@headlessui/react'
import {
  ArrowsUpDownIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  CalendarIcon,
  DocumentTextIcon,
  EllipsisVerticalIcon,
  PaperClipIcon,
  PencilIcon,
  TableCellsIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { CheckIcon, ClockIcon, ExclamationTriangleIcon } from '@heroicons/react/24/solid'
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react'
import type React from 'react'
import { Fragment, useState, useMemo } from 'react'

import { LoadingSpinner } from '../../components/ui/loading-spinner'
import { TableRowSkeleton } from '../../components/ui/skeleton'
import { SimpleTooltip } from '../../components/ui/tooltip'
import { WhatsAppButton } from '../../components/ui/whatsapp-button'
import { useComplaints } from '../../hooks/use-complaints'
import { useComplaintUpdates } from '../../hooks/use-complaint-updates'
import { useUnreadCounts } from '../../hooks/use-unread-counts'
import {
  type Complaint,
  type ComplaintFilters,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintType,
} from '../../types/complaint'
import { formatPhone } from '../../utils/formatters'
import { BulkAssignModal } from './bulk-assign-modal'
import { BulkPriorityModal } from './bulk-priority-modal'
import { BulkStatusModal } from './bulk-status-modal'
import { ChatButton } from './chat-button'
import { ComplaintFilters as ComplaintFiltersComponent } from './complaint-filters'
import { EditComplaintModal } from './edit-complaint-modal'

interface ComplaintListProps {
  // No props needed - expandable rows handled internally
}

type SortField = 'protocol' | 'patientName' | 'type' | 'status' | 'priority' | 'createdAt'
type SortOrder = 'asc' | 'desc'

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

const getPriorityBadge = (priority: ComplaintPriority) => {
  const baseClasses = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium'

  switch (priority) {
    case ComplaintPriority.URGENTE:
      return `${baseClasses} bg-red-100 text-red-800`
    case ComplaintPriority.ALTA:
      return `${baseClasses} bg-orange-100 text-orange-800`
    case ComplaintPriority.MEDIA:
      return `${baseClasses} bg-yellow-100 text-yellow-800`
    case ComplaintPriority.BAIXA:
      return `${baseClasses} bg-green-100 text-green-800`
    default:
      return `${baseClasses} bg-gray-100 text-gray-800`
  }
}

const getStatusBadge = (status: ComplaintStatus) => {
  const baseClasses = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium'

  switch (status) {
    case ComplaintStatus.ABERTA:
      return `${baseClasses} bg-blue-100 text-blue-800`
    case ComplaintStatus.EM_ANALISE:
      return `${baseClasses} bg-yellow-100 text-yellow-800`
    case ComplaintStatus.RESOLVIDA:
      return `${baseClasses} bg-green-100 text-green-800`
    case ComplaintStatus.ENCERRADA:
      return `${baseClasses} bg-gray-100 text-gray-800`
    default:
      return `${baseClasses} bg-gray-100 text-gray-800`
  }
}

const getTypeLabel = (type: ComplaintType) => {
  switch (type) {
    case ComplaintType.ATENDIMENTO:
      return 'Atendimento'
    case ComplaintType.FINANCEIRO:
      return 'Financeiro'
    case ComplaintType.TRATAMENTO:
      return 'Tratamento'
    case ComplaintType.ESTRUTURA:
      return 'Estrutura'
    case ComplaintType.GERAL:
      return 'Geral'
    default:
      return type
  }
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

export const ComplaintList: React.FC<ComplaintListProps> = () => {
  // WebSocket para atualizações em tempo real
  useComplaintUpdates()

  const [filters, setFilters] = useState<ComplaintFilters>({})
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [selectedComplaints, setSelectedComplaints] = useState<string[]>([])
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc')
  const [expandedRowIds, setExpandedRowIds] = useState<string[]>([])

  // Modal states
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false)
  const [showBulkStatusModal, setShowBulkStatusModal] = useState(false)
  const [showBulkPriorityModal, setShowBulkPriorityModal] = useState(false)
  const [editingComplaint, setEditingComplaint] = useState<Complaint | null>(null)
  const [showPhoneAlert, setShowPhoneAlert] = useState(false)

  const { data, isLoading, error } = useComplaints(filters, page, limit)
  const { counts, getCount } = useUnreadCounts()

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortOrder('asc')
    }
  }

  const sortedComplaints = useMemo(() => {
    if (!data?.complaints || !sortField) return data?.complaints || []

    return [...data.complaints].sort((a, b) => {
      let aValue: string | number = a[sortField] || ''
      let bValue: string | number = b[sortField] || ''

      if (sortField === 'createdAt') {
        aValue = new Date(aValue).getTime()
        bValue = new Date(bValue).getTime()
      } else if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase()
        bValue = (bValue as string).toLowerCase()
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1
      return 0
    })
  }, [data?.complaints, sortField, sortOrder])

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return (
        <div className="ml-1">
          <ArrowsUpDownIcon className="h-4 w-4 text-gray-400" />
        </div>
      )
    }
    return sortOrder === 'asc' ? (
      <div className="ml-1">
        <ArrowUpIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
      </div>
    ) : (
      <div className="ml-1">
        <ArrowDownIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
      </div>
    )
  }

  const handleFilterChange = (newFilters: ComplaintFilters) => {
    setFilters(newFilters)
    setPage(1) // Reset to first page when filters change
  }

  const handleResetFilters = () => {
    setFilters({})
    setPage(1)
  }

  const handleSelectComplaint = (complaintId: string) => {
    setSelectedComplaints((prev) =>
      prev.includes(complaintId) ? prev.filter((id) => id !== complaintId) : [...prev, complaintId]
    )
  }

  const handleSelectAll = () => {
    if (!sortedComplaints?.length) {
      return
    }

    const allSelected = sortedComplaints.every((complaint) =>
      selectedComplaints.includes(complaint.id)
    )

    if (allSelected) {
      setSelectedComplaints([])
    } else {
      setSelectedComplaints(sortedComplaints.map((complaint) => complaint.id))
    }
  }

  const isAllSelected =
    !!sortedComplaints?.length &&
    sortedComplaints.every((complaint) => selectedComplaints.includes(complaint.id))

  const isPartiallySelected = selectedComplaints.length > 0 && !isAllSelected

  const handleBulkActionSuccess = () => {
    setSelectedComplaints([])
  }

  const handleEditSuccess = () => {
    setEditingComplaint(null)
  }

  const handleToggleRow = (complaintId: string) => {
    setExpandedRowIds((prev) =>
      prev.includes(complaintId) ? prev.filter((id) => id !== complaintId) : [...prev, complaintId]
    )
  }

  if (error) {
    const errorResponse = (error as any)?.response
    return (
      <div className="p-6 text-center">
        <div className="text-red-600 dark:text-red-400 mb-2">
          Erro ao carregar reclamações
        </div>
        <div className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          {errorResponse?.status === 401
            ? 'Sua sessão expirou. Por favor, faça login novamente.'
            : error?.message || 'Ocorreu um erro ao buscar as reclamações.'}
        </div>
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => window.location.reload()}
            className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300"
          >
            Tentar novamente
          </button>
          {errorResponse?.status === 401 && (
            <button
              onClick={() => window.location.href = '/login'}
              className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300"
            >
              Fazer login
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-auto overflow-x-hidden">
      <div className="group relative w-full p-4 sm:p-6 lg:p-8">
        {/* Card */}
        <div className="relative overflow-hidden ring-1 transition-all duration-300 ease-out rounded-2xl shadow-sm ring-gray-200 dark:ring-gray-700 bg-white dark:bg-gray-800">
          <div className="relative p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                <span>Reclamações / Lista</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                    <TableCellsIcon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Lista de Reclamações
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Visualize e gerencie todas as reclamações em formato de lista
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="mb-6">
              <ComplaintFiltersComponent
                filters={filters}
                onFiltersChange={handleFilterChange}
                onReset={handleResetFilters}
                isLoading={isLoading}
              />
            </div>

            {/* Bulk Actions */}
            {selectedComplaints.length > 0 && (
              <div className="mb-6 bg-blue-50/50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-700 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                      {selectedComplaints.length} reclamação(ões) selecionada(s)
                    </span>

                    <div className="flex space-x-2">
                      <SimpleTooltip text="Atribuir responsável às reclamações selecionadas">
                        <button
                          type="button"
                          onClick={() => setShowBulkAssignModal(true)}
                          className="inline-flex items-center px-3 py-1.5 border border-blue-300 dark:border-blue-600 text-sm font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
                          aria-label="Atribuir responsável em lote"
                        >
                          Atribuir
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip text="Alterar status das reclamações selecionadas">
                        <button
                          type="button"
                          onClick={() => setShowBulkStatusModal(true)}
                          className="inline-flex items-center px-3 py-1.5 border border-blue-300 dark:border-blue-600 text-sm font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
                          aria-label="Alterar status em lote"
                        >
                          Alterar Status
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip text="Alterar prioridade das reclamações selecionadas">
                        <button
                          type="button"
                          onClick={() => setShowBulkPriorityModal(true)}
                          className="inline-flex items-center px-3 py-1.5 border border-blue-300 dark:border-blue-600 text-sm font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-white dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"
                          aria-label="Alterar prioridade em lote"
                        >
                          Alterar Prioridade
                        </button>
                      </SimpleTooltip>
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedComplaints([])}
                    className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {/* Table */}
            <div className="bg-gray-50/50 dark:bg-gray-900/20 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 overflow-hidden">
              <div className="overflow-hidden">
                <div className="inline-block min-w-full align-middle">
                  <table className="w-full divide-y divide-gray-200 dark:divide-gray-700">
                    {/* Table Header */}
                    <thead className="bg-gray-50/50 dark:bg-gray-900/50">
                      <tr>
                        <th className="px-4 py-3 text-left">
                          <input
                            type="checkbox"
                            checked={isAllSelected}
                            ref={(input) => {
                              if (input) input.indeterminate = isPartiallySelected
                            }}
                            onChange={handleSelectAll}
                            className="h-4 w-4 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                          />
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('protocol')}
                        >
                          <div className="flex items-center">
                            Protocolo
                            <SortIcon field="protocol" />
                          </div>
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('patientName')}
                        >
                          <div className="flex items-center">
                            Paciente
                            <SortIcon field="patientName" />
                          </div>
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('type')}
                        >
                          <div className="flex items-center">
                            Tipo
                            <SortIcon field="type" />
                          </div>
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('status')}
                        >
                          <div className="flex items-center">
                            Status
                            <SortIcon field="status" />
                          </div>
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('priority')}
                        >
                          <div className="flex items-center">
                            Prioridade
                            <SortIcon field="priority" />
                          </div>
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          SLA
                        </th>
                        <th
                          className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                          onClick={() => handleSort('createdAt')}
                        >
                          <div className="flex items-center">
                            Criado em
                            <SortIcon field="createdAt" />
                          </div>
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Telefone
                        </th>
                        <th className="relative px-4 py-3">
                          <span className="sr-only">Ações</span>
                        </th>
                      </tr>
                    </thead>

                    {/* Table Body */}
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {isLoading ? (
                        <>
                          {Array.from({ length: 5 }).map((_, i) => (
                            <TableRowSkeleton key={i} />
                          ))}
                        </>
                      ) : sortedComplaints?.length === 0 ? (
                        <tr>
                          <td
                            colSpan={9}
                            className="text-center py-12 text-gray-500 dark:text-gray-400"
                          >
                            Nenhuma reclamação encontrada
                          </td>
                        </tr>
                      ) : (
                        sortedComplaints?.map((complaint) => (
                          <Fragment key={complaint.id}>
                            {/* Main Row */}
                            <tr
                              className={classNames(
                                'hover:bg-gray-50/50 dark:hover:bg-gray-900/30 transition-colors',
                                selectedComplaints.includes(complaint.id)
                                  ? 'bg-blue-50/50 dark:bg-blue-900/20'
                                  : '',
                                expandedRowIds.includes(complaint.id)
                                  ? 'border-b-0'
                                  : ''
                              )}
                            >
                            <td className="px-4 py-3 whitespace-nowrap">
                              <input
                                type="checkbox"
                                checked={selectedComplaints.includes(complaint.id)}
                                onChange={(e) => {
                                  e.stopPropagation()
                                  handleSelectComplaint(complaint.id)
                                }}
                                className="h-4 w-4 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800"
                              />
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {complaint.protocol}
                              </div>
                            </td>

                            <td className="px-4 py-3">
                              <div className="text-sm text-gray-900 dark:text-white truncate max-w-[180px]">
                                {complaint.patientName}
                              </div>
                              {complaint.patientEmail && (
                                <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[180px]">
                                  {complaint.patientEmail}
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-sm text-gray-900 dark:text-white">
                                {getTypeLabel(complaint.type)}
                              </span>
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={getStatusBadge(complaint.status)}>
                                {complaint.status.replace('_', ' ')}
                              </span>
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={getPriorityBadge(complaint.priority)}>
                                {complaint.priority}
                              </span>
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              {(() => {
                                // Calcular status SLA em tempo real
                                const isViolated = complaint.slaDeadline
                                  ? new Date() >= new Date(complaint.slaDeadline)
                                  : false

                                if (isViolated) {
                                  return (
                                    <div className="flex items-center text-red-600 dark:text-red-400">
                                      <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                                      <span className="text-xs">Violado</span>
                                    </div>
                                  )
                                }

                                if (complaint.slaDeadline) {
                                  return (
                                    <div className="flex items-center text-green-600 dark:text-green-400">
                                      <ClockIcon className="h-4 w-4 mr-1" />
                                      <span className="text-xs">OK</span>
                                    </div>
                                  )
                                }

                                return <span className="text-xs text-gray-500 dark:text-gray-400">-</span>
                              })()}
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center text-gray-500 dark:text-gray-400">
                                <CalendarIcon className="h-4 w-4 mr-1" />
                                <span className="text-xs">{formatDate(complaint.createdAt)}</span>
                              </div>
                            </td>

                            {/* Phone + WhatsApp Column */}
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-900 dark:text-white">
                                  {complaint.patientPhone
                                    ? formatPhone(complaint.patientPhone)
                                    : '-'
                                  }
                                </span>
                                <WhatsAppButton
                                  phone={complaint.patientPhone || ''}
                                  message={`Olá! Em relação à reclamação ${complaint.protocol}...`}
                                  size="sm"
                                  label=""
                                  onMissingPhone={() => setShowPhoneAlert(true)}
                                />
                              </div>
                            </td>

                            <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                              <div className="flex items-center justify-end gap-2">
                                <ChatButton
                                  complaintId={complaint.id}
                                  complaintProtocol={complaint.protocol}
                                  patientName={complaint.patientName}
                                  unreadCount={getCount(complaint.id)}
                                />
                                <Menu as="div" className="relative inline-block text-left">
                                  <Menu.Button
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex items-center text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400 transition-colors"
                                  >
                                    <EllipsisVerticalIcon className="h-5 w-5" />
                                  </Menu.Button>

                                <Transition
                                  as={Fragment}
                                  enter="transition ease-out duration-100"
                                  enterFrom="transform opacity-0 scale-95"
                                  enterTo="transform opacity-100 scale-100"
                                  leave="transition ease-in duration-75"
                                  leaveFrom="transform opacity-100 scale-100"
                                  leaveTo="transform opacity-0 scale-95"
                                >
                                  <Menu.Items className="origin-top-right absolute right-0 mt-2 w-48 rounded-lg shadow-lg bg-white dark:bg-gray-800 ring-1 ring-black/5 dark:ring-white/10 focus:outline-none z-50">
                                    <div className="py-1">
                                      <Menu.Item>
                                        {({ active }) => (
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation()
                                              setEditingComplaint(complaint)
                                            }}
                                            className={classNames(
                                              active
                                                ? 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                                                : 'text-gray-700 dark:text-gray-300',
                                              'group flex items-center px-4 py-2 text-sm w-full text-left transition-colors'
                                            )}
                                          >
                                            <PencilIcon className="mr-3 h-4 w-4" />
                                            Editar
                                          </button>
                                        )}
                                      </Menu.Item>
                                    </div>
                                  </Menu.Items>
                                </Transition>
                                </Menu>
                              </div>
                            </td>
                          </tr>

                          {/* Expanded Row */}
                          {expandedRowIds.includes(complaint.id) && (
                            <tr className="bg-gray-50/50 dark:bg-gray-900/30">
                              <td colSpan={10} className="px-4 py-4">
                                <div className="space-y-4">
                                  {/* Description */}
                                  <div>
                                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1.5">
                                      <DocumentTextIcon className="h-4 w-4" />
                                      Descrição Completa
                                    </h4>
                                    <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap pl-5">
                                      {complaint.description}
                                    </p>
                                  </div>

                                  {/* Timeline Preview */}
                                  {complaint.actions && complaint.actions.length > 0 && (
                                    <div>
                                      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1.5">
                                        <ClockIcon className="h-4 w-4" />
                                        Últimas Ações ({Math.min(3, complaint.actions.length)})
                                      </h4>
                                      <div className="space-y-2 pl-5">
                                        {complaint.actions.slice(0, 3).map((action) => (
                                          <div key={action.id} className="flex items-start gap-2 text-sm">
                                            <span className="text-gray-400 dark:text-gray-500">•</span>
                                            <div className="flex-1">
                                              <span className="text-gray-600 dark:text-gray-400">
                                                {new Date(action.createdAt).toLocaleDateString('pt-BR', {
                                                  day: '2-digit',
                                                  month: '2-digit',
                                                  year: 'numeric',
                                                })}
                                              </span>
                                              <span className="text-gray-500 dark:text-gray-500 mx-1.5">-</span>
                                              <span className="text-gray-700 dark:text-gray-300">
                                                {action.message || action.type.replace('_', ' ')}
                                              </span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Attachments */}
                                  {complaint.attachments && complaint.attachments.length > 0 && (
                                    <div>
                                      <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-1.5">
                                        <PaperClipIcon className="h-4 w-4" />
                                        Anexos ({complaint.attachments.length})
                                      </h4>
                                      <div className="space-y-1.5 pl-5">
                                        {complaint.attachments.map((attachment) => (
                                          <div key={attachment.id} className="flex items-center gap-2 text-sm">
                                            <PaperClipIcon className="h-3.5 w-3.5 text-gray-400 dark:text-gray-500" />
                                            <span className="text-gray-700 dark:text-gray-300 truncate flex-1">
                                              {attachment.originalName}
                                            </span>
                                            <span className="text-gray-500 dark:text-gray-400">
                                              ({(attachment.size / 1024).toFixed(1)} KB)
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Additional Info */}
                                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-gray-200 dark:border-gray-700">
                                    {complaint.assigneeName && (
                                      <div>
                                        <span className="text-xs text-gray-500 dark:text-gray-400">Responsável:</span>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 font-medium mt-0.5">
                                          {complaint.assigneeName}
                                        </p>
                                      </div>
                                    )}
                                    {complaint.slaDeadline && (
                                      <div>
                                        <span className="text-xs text-gray-500 dark:text-gray-400">Prazo SLA:</span>
                                        <p className={`text-sm font-medium mt-0.5 ${
                                          new Date() >= new Date(complaint.slaDeadline)
                                            ? 'text-red-600 dark:text-red-400'
                                            : 'text-green-600 dark:text-green-400'
                                        }`}>
                                          {new Date(complaint.slaDeadline).toLocaleDateString('pt-BR', {
                                            day: '2-digit',
                                            month: '2-digit',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                          })}
                                        </p>
                                      </div>
                                    )}
                                    <div>
                                      <span className="text-xs text-gray-500 dark:text-gray-400">Tempo em aberto:</span>
                                      <p className="text-sm text-gray-700 dark:text-gray-300 font-medium mt-0.5">
                                        {Math.floor(
                                          (Date.now() - new Date(complaint.createdAt).getTime()) / (1000 * 60 * 60 * 24)
                                        )}{' '}
                                        dias
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Pagination */}
            {data && data.totalPages > 1 && (
              <div className="mt-6 bg-gray-50/50 dark:bg-gray-900/20 rounded-lg ring-1 ring-gray-200 dark:ring-gray-700 px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-700 dark:text-gray-300">
                    Mostrando <span className="font-medium">{data.total === 0 ? 0 : (page - 1) * limit + 1}</span> a{' '}
                    <span className="font-medium">{Math.min(page * limit, data.total)}</span> de{' '}
                    <span className="font-medium">{data.total}</span> resultados
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      type="button"
                      onClick={() => setPage(1)}
                      disabled={page === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Primeira página"
                    >
                      <ChevronsLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(page => Math.max(1, page - 1))}
                      disabled={!data.hasPrev}
                      className="relative inline-flex items-center px-2 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Página anterior"
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(page => Math.min(data.totalPages, page + 1))}
                      disabled={!data.hasNext}
                      className="relative inline-flex items-center px-2 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Próxima página"
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(data.totalPages)}
                      disabled={page === data.totalPages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label="Última página"
                    >
                      <ChevronsRight className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </nav>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Actions Modals */}
      <BulkAssignModal
        isOpen={showBulkAssignModal}
        onClose={() => setShowBulkAssignModal(false)}
        selectedIds={selectedComplaints}
        onSuccess={handleBulkActionSuccess}
      />

      <BulkStatusModal
        isOpen={showBulkStatusModal}
        onClose={() => setShowBulkStatusModal(false)}
        selectedIds={selectedComplaints}
        onSuccess={handleBulkActionSuccess}
      />

      <BulkPriorityModal
        isOpen={showBulkPriorityModal}
        onClose={() => setShowBulkPriorityModal(false)}
        selectedIds={selectedComplaints}
        onSuccess={handleBulkActionSuccess}
      />

      {/* Edit Modal */}
      {editingComplaint && (
        <EditComplaintModal
          isOpen={true}
          onClose={() => setEditingComplaint(null)}
          complaint={editingComplaint}
          onSuccess={handleEditSuccess}
        />
      )}

      {/* Phone Alert Modal */}
      <Transition appear show={showPhoneAlert} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setShowPhoneAlert(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                  <div className="flex items-center justify-between mb-4">
                    <Dialog.Title
                      as="h3"
                      className="text-lg font-medium leading-6 text-gray-900 dark:text-white flex items-center gap-2"
                    >
                      <ExclamationTriangleIcon className="h-6 w-6 text-yellow-500" />
                      Telefone não cadastrado
                    </Dialog.Title>
                    <button
                      type="button"
                      onClick={() => setShowPhoneAlert(false)}
                      className="rounded-lg p-1 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                    >
                      <XMarkIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                    </button>
                  </div>

                  <div className="mt-2">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Este paciente não possui telefone cadastrado.
                    </p>
                  </div>

                  <div className="mt-6">
                    <button
                      type="button"
                      className="w-full inline-flex justify-center rounded-lg border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 transition-colors"
                      onClick={() => setShowPhoneAlert(false)}
                    >
                      OK
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  )
}
