import {
  ChevronUpDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  TrashIcon,
  LockOpenIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui/select'
import { Badge } from '../../../components/ui/badge'
import { WhatsAppIcon } from '../../../components/icons/whatsapp-icon'
import type { TenantFilters, TenantStats } from '../../../types/admin'
import { formatPhone, cleanPhone, formatAddress, formatDate } from '../../../utils/format-helpers'

interface TenantsTableProps {
  tenants: TenantStats[]
  isLoading: boolean
  onEdit: (tenant: TenantStats) => void
  onToggleStatus: (tenantId: string, status: 'active' | 'inactive' | 'suspended' | 'pending') => void
  onDelete: (tenantId: string) => void
  onManualAccess: (tenant: TenantStats) => void
}

export const TenantsTable: React.FC<TenantsTableProps> = ({
  tenants,
  isLoading,
  onEdit,
  onToggleStatus,
  onDelete,
  onManualAccess,
}) => {
  const [filters, setFilters] = useState<TenantFilters>({})
  const [sortBy, setSortBy] = useState<keyof TenantStats>('name')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  const filteredAndSortedTenants = useMemo(() => {
    const filtered = tenants.filter((tenant) => {
      if (filters.search) {
        const searchLower = filters.search.toLowerCase()
        const matchesName = tenant.name.toLowerCase().includes(searchLower)
        const matchesDomain = tenant.domain.toLowerCase().includes(searchLower)
        const matchesEmail = tenant.email?.toLowerCase().includes(searchLower)
        const matchesPhone = tenant.phone?.replace(/\D/g, '').includes(filters.search.replace(/\D/g, ''))

        if (!matchesName && !matchesDomain && !matchesEmail && !matchesPhone) {
          return false
        }
      }
      if (filters.plan && tenant.plan.name !== filters.plan) return false
      if (filters.status && tenant.status !== filters.status) return false
      if (filters.dateFrom && new Date(tenant.createdAt) < new Date(filters.dateFrom)) return false
      if (filters.dateTo && new Date(tenant.createdAt) > new Date(filters.dateTo)) return false
      return true
    })

    return filtered.sort((a, b) => {
      let aVal: number | string
      let bVal: number | string

      // Handle nested properties
      if (sortBy === 'currentUsage') {
        // Sort by total usage percentage (users + storage + documents)
        const aUsage = (a.currentUsage.users / a.plan.limits.users) +
          (a.currentUsage.storage / a.plan.limits.storage) +
          (a.currentUsage.documents / a.plan.limits.documents)
        const bUsage = (b.currentUsage.users / b.plan.limits.users) +
          (b.currentUsage.storage / b.plan.limits.storage) +
          (b.currentUsage.documents / b.plan.limits.documents)
        aVal = aUsage
        bVal = bUsage
      } else {
        aVal = a[sortBy] as number | string
        bVal = b[sortBy] as number | string
      }

      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0
      }
    })
  }, [tenants, filters, sortBy, sortOrder])

  const handleSort = (field: keyof TenantStats) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  const handleWhatsApp = (tenant: TenantStats) => {
    if (!tenant.phone) return

    const phone = cleanPhone(tenant.phone)
    const message = encodeURIComponent(`Olá, ${tenant.name}!`)
    const whatsappUrl = `https://wa.me/55${phone}?text=${message}`

    window.open(whatsappUrl, '_blank', 'noopener,noreferrer')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
      case 'inactive':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
      case 'suspended':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
    }
  }

  const getPlanColor = (plan: string) => {
    switch (plan.toLowerCase()) {
      case 'basic':
        return 'bg-blue-100 text-blue-800'
      case 'pro':
        return 'bg-purple-100 text-purple-800'
      case 'enterprise':
        return 'bg-yellow-100 text-yellow-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getUsagePercentage = (current: number, limit: number) => {
    return Math.min((current / limit) * 100, 100)
  }

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500'
    if (percentage >= 75) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
      {/* Header and Filters */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">Gestão de Clínicas</h3>
        </div>

        {/* Search and Filters */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <input
              type="text"
              placeholder="Buscar por nome, email ou telefone..."
              value={filters.search || ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md leading-5 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <Select
            value={filters.plan ?? 'all'}
            onValueChange={(value) =>
              setFilters((prev) => ({ ...prev, plan: value === 'all' ? undefined : value }))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Todos os planos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os planos</SelectItem>
              <SelectItem value="basic">Básico</SelectItem>
              <SelectItem value="pro">Pro</SelectItem>
              <SelectItem value="enterprise">Enterprise</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.status ?? 'all'}
            onValueChange={(value) =>
              setFilters((prev) => ({
                ...prev,
                status: value === 'all' ? undefined : (value as 'active' | 'inactive' | 'suspended' | 'pending'),
              }))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Todos os status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="active">Ativo</SelectItem>
              <SelectItem value="pending">Pagamento Pendente</SelectItem>
              <SelectItem value="inactive">Inativo</SelectItem>
              <SelectItem value="suspended">Suspenso</SelectItem>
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
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                onClick={() => handleSort('name')}
              >
                <div className="flex items-center">
                  Clínica
                  <div>
                    <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                  </div>
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
              >
                Contato
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
              >
                Endereço
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                onClick={() => handleSort('status')}
              >
                <div className="flex items-center">
                  Status
                  <div>
                    <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                  </div>
                </div>
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
              >
                Acesso
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
              >
                Plano
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600"
                onClick={() => handleSort('createdAt')}
              >
                <div className="flex items-center">
                  Cadastro
                  <div>
                    <ChevronUpDownIcon className="ml-1 h-4 w-4" />
                  </div>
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
                <td colSpan={8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  Carregando...
                </td>
              </tr>
            ) : filteredAndSortedTenants.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  Nenhuma clínica encontrada
                </td>
              </tr>
            ) : (
              filteredAndSortedTenants.map((tenant) => (
                <tr key={tenant.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                  {/* Clínica */}
                  <td className="px-6 py-4">
                    <div className="min-w-[150px]">
                      <div className="text-sm font-medium text-gray-900 dark:text-white">
                        {tenant.name}
                      </div>
                    </div>
                  </td>

                  {/* Contato */}
                  <td className="px-6 py-4">
                    <div className="min-w-[180px]">
                      <div className="text-sm text-gray-900 dark:text-white">
                        {tenant.email || '-'}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {formatPhone(tenant.phone)}
                        </div>
                        {tenant.phone && (
                          <button
                            type="button"
                            onClick={() => handleWhatsApp(tenant)}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-[#25D366] hover:bg-[#20BA5A] text-white rounded text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#25D366]"
                            aria-label={`Abrir conversa no WhatsApp com ${tenant.name}`}
                            title="Abrir conversa no WhatsApp"
                          >
                            <WhatsAppIcon className="h-3 w-3" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Endereço */}
                  <td className="px-6 py-4">
                    <div className="min-w-[200px] text-sm text-gray-900 dark:text-white">
                      {formatAddress(tenant.address)}
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(tenant.status)}`}
                    >
                      {tenant.status === 'active'
                        ? 'Ativo'
                        : tenant.status === 'pending'
                          ? 'Pagamento Pendente'
                          : tenant.status === 'inactive'
                            ? 'Inativo'
                            : 'Suspenso'}
                    </span>
                  </td>

                  {/* Acesso Manual */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    {tenant.manualAccessGranted ? (
                      <Badge variant="warning" className="inline-flex items-center gap-1">
                        <LockOpenIcon className="w-3 h-3" />
                        Liberado
                      </Badge>
                    ) : (
                      <Badge variant="default">Normal</Badge>
                    )}
                  </td>

                  {/* Plano */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getPlanColor(tenant.plan.name)}`}
                    >
                      {tenant.plan.name.charAt(0).toUpperCase() + tenant.plan.name.slice(1)}
                    </span>
                  </td>

                  {/* Cadastro */}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 dark:text-white">
                      {formatDate(tenant.createdAt)}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(tenant.createdAt, true)}
                    </div>
                  </td>

                  {/* Ações */}
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        type="button"
                        onClick={() => onEdit(tenant)}
                        className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 p-1 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                        aria-label="Editar clínica"
                        title="Editar"
                      >
                        <PencilIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleStatus(
                            tenant.id,
                            tenant.status === 'active' ? 'suspended' : 'active'
                          )
                        }
                        className="text-yellow-600 hover:text-yellow-900 dark:text-yellow-400 dark:hover:text-yellow-300 p-1 rounded hover:bg-yellow-50 dark:hover:bg-yellow-900/20 transition-colors"
                        aria-label={tenant.status === 'active' ? 'Suspender clínica' : 'Reativar clínica'}
                        title={tenant.status === 'active' ? 'Suspender' : 'Reativar'}
                      >
                        {tenant.status === 'active' ? (
                          <PauseIcon className="h-4 w-4" />
                        ) : (
                          <PlayIcon className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onManualAccess(tenant)}
                        className="text-orange-600 hover:text-orange-900 dark:text-orange-400 dark:hover:text-orange-300 p-1 rounded hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
                        aria-label={tenant.manualAccessGranted ? 'Revogar acesso manual' : 'Liberar acesso manual'}
                        title={tenant.manualAccessGranted ? 'Revogar Acesso' : 'Liberar Acesso'}
                      >
                        {tenant.manualAccessGranted ? (
                          <LockOpenIcon className="h-4 w-4" />
                        ) : (
                          <LockClosedIcon className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tenant.id)}
                        className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        aria-label="Excluir clínica"
                        title="Excluir"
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
  )
}
