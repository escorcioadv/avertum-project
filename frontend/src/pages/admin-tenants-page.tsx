import { PlusIcon, ExclamationTriangleIcon, PauseCircleIcon } from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { TenantsTable } from '../features/admin/components/tenants-table'
import { TenantEditModal } from '../features/admin/components/tenant-edit-modal'
import { ManualAccessModal } from '../features/admin/components/manual-access-modal'
import { AdminLayout } from '../layouts/admin-layout'
import type { TenantStats, Plan } from '../types/admin'
import {
  fetchTenants,
  deleteTenant,
  suspendTenant,
  reactivateTenant,
  fetchPlans,
  updateTenant,
  type TenantData,
  type PlanData,
} from '../services/admin'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'

// Função auxiliar para converter TenantData em TenantStats
function convertToTenantStats(tenant: TenantData, plansMap: Map<string, PlanData>): TenantStats {
  const planData = plansMap.get(tenant.plano)
  // Mapear status da API para status do frontend
  let status: 'active' | 'inactive' | 'suspended' | 'pending' = 'inactive'
  if (tenant.status === 'trial') {
    status = 'pending' // Trial aguardando confirmação de pagamento
  } else if (tenant.status === 'active') {
    status = 'active'
  } else if (tenant.status === 'suspended') {
    status = 'suspended'
  } else if (tenant.status === 'cancelled') {
    status = 'inactive'
  }

  return {
    id: tenant.id,
    name: tenant.nome,
    domain: `${tenant.nome.toLowerCase().replace(/\s+/g, '-')}.juridico.app`,
    status,
    plan: {
      id: planData?.id || tenant.id,
      name: planData?.displayName || tenant.plano,
      price: planData?.monthlyPrice || 0,
      limits: {
        users: tenant.limites?.usuarios || 0,
        complaints: tenant.limites?.reclamacoes_mes || 0,
        storage: tenant.limites?.armazenamento_gb || 0,
        documents: tenant.limites?.documentos_mes || 0,
      },
    },
    currentUsage: {
      users: 0, // Será obtido quando necessário
      complaints: 0,
      storage: 0,
      documents: 0,
    },
    lastActivity: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    revenue: planData?.monthlyPrice || 0,
  }
}

function AdminTenantsPage() {
  const [tenants, setTenants] = useState<TenantStats[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [plans, setPlans] = useState<Plan[]>([])
  const navigate = useNavigate()
  const location = useLocation() as { state?: { newTenant?: TenantStats } }

  // Modal states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [suspendDialogOpen, setSuspendDialogOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [manualAccessModalOpen, setManualAccessModalOpen] = useState(false)
  const [tenantToDelete, setTenantToDelete] = useState<TenantStats | null>(null)
  const [tenantToSuspend, setTenantToSuspend] = useState<TenantStats | null>(null)
  const [tenantToEdit, setTenantToEdit] = useState<TenantStats | null>(null)
  const [tenantForManualAccess, setTenantForManualAccess] = useState<TenantStats | null>(null)
  const [suspendReason, setSuspendReason] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // Carregar tenants da API
  useEffect(() => {
    loadTenants()
  }, [])

  useEffect(() => {
    if (location.state?.newTenant) {
      setTenants((prev) => [location.state!.newTenant!, ...prev])
      // Limpa o state para evitar duplicação ao recarregar
      window.history.replaceState({}, document.title)
    }
  }, [location.state])

  const loadTenants = async () => {
    try {
      setIsLoading(true)

      // Buscar planos primeiro
      const plansResponse = await fetchPlans()
      const plansMap = new Map<string, PlanData>()
      plansResponse.data.forEach(plan => {
        plansMap.set(plan.name, plan)
      })

      // Converter PlanData para Plan (formato esperado pelo modal)
      const convertedPlans: Plan[] = plansResponse.data.map(planData => ({
        id: planData.id,
        name: planData.name, // Use lowercase enum value (basic, premium, etc)
        displayName: planData.displayName, // Keep display name for UI
        price: planData.price || planData.monthlyPrice || 0,
        billingCycle: (planData.billingCycle || 'MONTHLY') as 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'YEARLY',
        monthlyPrice: planData.monthlyPrice,
        yearlyPrice: planData.yearlyPrice || planData.monthlyPrice * 10,
        limits: {
          users: planData.maxUsers,
          complaints: planData.maxComplaints,
          documents: planData.maxDocuments,
          storage: planData.maxStorageGB,
        },
      }))
      setPlans(convertedPlans)

      // Buscar tenants e mapear com os planos corretos
      const response = await fetchTenants({ page: 1, limit: 100 })
      console.log('[admin-tenants-page] API response:', response)
      console.log('[admin-tenants-page] response.data:', response.data)

      // A API retorna { success, data: { tenants: [...], pagination: {...} } }
      const responseData = response.data
      const tenantsArray = responseData?.tenants || []

      console.log('[admin-tenants-page] Tenants array:', tenantsArray)
      console.log('[admin-tenants-page] Tenants count:', tenantsArray.length)
      console.log('[admin-tenants-page] Pagination:', responseData?.pagination)

      if (tenantsArray.length === 0) {
        console.warn('[admin-tenants-page] No tenants found!')
        setTenants([])
        return
      }

      // Converter para o formato esperado
      const convertedTenants = tenantsArray.map((tenant: any) => {
        console.log('[admin-tenants-page] Processing tenant:', tenant.id, tenant.name)

        // Mapear campos do banco (inglês) para TenantData (português)
        const mappedTenant: TenantData = {
          id: tenant.id,
          nome: tenant.name || '',
          cnpj: tenant.cnpj || '',
          email_admin: tenant.emailAdmin || tenant.email || '',
          email: tenant.email || '',
          emailAdmin: tenant.emailAdmin || tenant.email || '',
          telefone: tenant.phone || '',
          endereco: tenant.address || {},
          plano: tenant.plan || 'basic',
          status: (tenant.status?.toLowerCase() || 'active') as 'active' | 'suspended' | 'cancelled' | 'trial',
          limites: tenant.planLimits || {
            usuarios: 0,
            reclamacoes_mes: 0,
            documentos_mes: 0,
            nps_mes: 0,
            armazenamento_gb: 0,
            whatsapp_envios: 0,
            cursos_ativos: 0
          },
          data_trial_fim: tenant.trialEndDate || tenant.trialEndsAt,
        }

        // Converter para TenantStats e adicionar campos extras
        const tenantStats = convertToTenantStats(mappedTenant, plansMap)

        // Adicionar campos extras que não estão no convertToTenantStats
        return {
          ...tenantStats,
          email: tenant.emailAdmin || tenant.email || '',
          phone: tenant.phone || '',
          address: tenant.address ? {
            street: tenant.address.rua || tenant.address.street,
            number: tenant.address.numero || tenant.address.number,
            complement: tenant.address.complemento || tenant.address.complement,
            neighborhood: tenant.address.bairro || tenant.address.neighborhood,
            city: tenant.address.cidade || tenant.address.city,
            state: tenant.address.estado || tenant.address.state,
            zipCode: tenant.address.cep || tenant.address.zipCode,
          } : undefined,
          userCount: tenant.userCount || tenant._count?.users || 0,
          createdAt: tenant.createdAt || new Date().toISOString(),
          // Campos de liberação manual de acesso
          manualAccessGranted: tenant.manualAccessGranted ?? false,
          manualAccessGrantedBy: tenant.manualAccessGrantedBy ?? null,
          manualAccessGrantedAt: tenant.manualAccessGrantedAt ?? null,
          manualAccessReason: tenant.manualAccessReason ?? null,
          manualAccessGrantor: tenant.manualAccessGrantor ?? undefined,
          billingEnabled: tenant.billingEnabled ?? true,
        }
      })

      console.log('[admin-tenants-page] Converted tenants:', convertedTenants)
      console.log('[admin-tenants-page] Setting tenants state with', convertedTenants.length, 'items')

      setTenants(convertedTenants)
    } catch (error) {
      console.error('Erro ao carregar tenants:', error)
      toast.error('Erro ao carregar clínicas')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEdit = async (tenant: TenantStats) => {
    try {
      // Buscar dados completos do tenant da API
      const response = await fetchTenants({ page: 1, limit: 100 })
      const tenantsArray = response.data?.tenants || []
      const fullTenant = tenantsArray.find(t => t.id === tenant.id)

      if (fullTenant) {
        // Enriquecer TenantStats com dados completos
        const enrichedTenant: TenantStats & { fullData?: any } = {
          ...tenant,
          fullData: fullTenant
        }
        setTenantToEdit(enrichedTenant)
      } else {
        setTenantToEdit(tenant)
      }

      setEditModalOpen(true)
    } catch (error) {
      console.error('Erro ao carregar dados do tenant:', error)
      setTenantToEdit(tenant)
      setEditModalOpen(true)
    }
  }

  const handleSaveEdit = async (formData: any) => {
    if (!tenantToEdit) return

    try {
      setIsSaving(true)

      // Remover formatação de CNPJ, telefone e CEP
      const cleanCNPJ = formData.cnpj?.replace(/\D/g, '') || ''
      const cleanPhone = formData.phone?.replace(/\D/g, '') || ''
      const cleanZipCode = formData.address?.zipCode?.replace(/\D/g, '') || ''

      // Converter plan para lowercase (backend espera: basic, standard, premium, enterprise)
      const planValue = formData.plan?.toLowerCase().trim() || undefined

      // Converter trialEndDate de YYYY-MM-DD para ISO 8601 date-time
      let trialEndDateISO: string | undefined
      if (formData.trialEndDate) {
        try {
          const date = new Date(formData.trialEndDate)
          if (!isNaN(date.getTime())) {
            trialEndDateISO = date.toISOString()
          }
        } catch (e) {
          console.error('Error converting trial date:', e)
        }
      }

      // Preparar dados para a API
      const updateData = {
        name: formData.name?.trim(),
        email: formData.email?.trim(),
        emailAdmin: formData.emailAdmin?.trim(),
        phone: cleanPhone,
        cnpj: cleanCNPJ,
        address: {
          ...formData.address,
          zipCode: cleanZipCode,
        },
        plan: planValue,
        status: formData.status,
        trialEndDate: trialEndDateISO,
      }

      console.log('[DEBUG] Sending update data:', JSON.stringify(updateData, null, 2))
      console.log('[DEBUG] Tenant ID:', tenantToEdit.id)
      console.log('[DEBUG] CNPJ length:', cleanCNPJ.length)
      console.log('[DEBUG] Plan value:', planValue)
      console.log('[DEBUG] Trial date ISO:', trialEndDateISO)

      await updateTenant(tenantToEdit.id, updateData)
      toast.success('Clínica atualizada com sucesso')

      // Fechar modal
      setEditModalOpen(false)
      setTenantToEdit(null)

      // Recarregar lista para garantir sincronização
      await loadTenants()
    } catch (error) {
      console.error('Erro ao atualizar tenant:', error)
      toast.error('Erro ao atualizar clínica')
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleStatus = async (
    tenantId: string,
    status: 'active' | 'inactive' | 'suspended' | 'pending'
  ) => {
    try {
      if (status === 'suspended') {
        const tenant = tenants.find(t => t.id === tenantId)
        if (tenant) {
          setTenantToSuspend(tenant)
          setSuspendDialogOpen(true)
        }
      } else if (status === 'active') {
        await reactivateTenant(tenantId)
        toast.success('Clínica reativada com sucesso')

        // Atualiza a lista local
        setTenants((prev) =>
          prev.map((tenant) => (tenant.id === tenantId ? { ...tenant, status } : tenant))
        )
      }
    } catch (error) {
      console.error('Erro ao alterar status:', error)
      toast.error('Erro ao alterar status da clínica')
    }
  }

  const confirmSuspend = async () => {
    if (!tenantToSuspend || !suspendReason.trim()) {
      toast.error('Por favor, informe o motivo da suspensão')
      return
    }

    try {
      await suspendTenant(tenantToSuspend.id, suspendReason)
      toast.success('Clínica suspensa com sucesso')

      // Atualiza a lista local
      setTenants((prev) =>
        prev.map((tenant) => (tenant.id === tenantToSuspend.id ? { ...tenant, status: 'suspended' as const } : tenant))
      )

      setSuspendDialogOpen(false)
      setTenantToSuspend(null)
      setSuspendReason('')
    } catch (error) {
      console.error('Erro ao suspender clínica:', error)
      toast.error('Erro ao suspender clínica')
    }
  }

  const cancelSuspend = () => {
    setSuspendDialogOpen(false)
    setTenantToSuspend(null)
    setSuspendReason('')
  }

  const handleDelete = async (tenantId: string) => {
    const tenant = tenants.find(t => t.id === tenantId)
    if (tenant) {
      setTenantToDelete(tenant)
      setDeleteDialogOpen(true)
    }
  }

  const confirmDelete = async () => {
    if (!tenantToDelete) return

    try {
      await deleteTenant(tenantToDelete.id)
      setTenants((prev) => prev.filter((tenant) => tenant.id !== tenantToDelete.id))
      toast.success('Clínica excluída com sucesso')
      setDeleteDialogOpen(false)
      setTenantToDelete(null)
    } catch (error) {
      console.error('Erro ao excluir tenant:', error)
      toast.error('Erro ao excluir clínica')
    }
  }

  const cancelDelete = () => {
    setDeleteDialogOpen(false)
    setTenantToDelete(null)
  }

  const handleCreateTenant = () => {
    navigate('/admin/tenants/new')
  }

  const handleManualAccess = (tenant: TenantStats) => {
    setTenantForManualAccess(tenant)
    setManualAccessModalOpen(true)
  }

  const handleManualAccessSuccess = async () => {
    await loadTenants()
    setManualAccessModalOpen(false)
    setTenantForManualAccess(null)
  }

  // Criação é feita na página dedicada /admin/tenants/new

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header with action button */}
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Clínicas do Sistema
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Gerencie todas as clínicas cadastradas na plataforma
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateTenant}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <PlusIcon className="w-4 h-4 mr-2" />
            Nova Clínica
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-500 rounded-md flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {tenants.filter((t) => t.status === 'active').length}
                    </span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Clínicas Ativas
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {tenants.filter((t) => t.status === 'active').length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-yellow-500 rounded-md flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">
                      {tenants.filter((t) => t.status === 'pending').length}
                    </span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Pagamentos Pendentes
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {tenants.filter((t) => t.status === 'pending').length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-purple-500 rounded-md flex items-center justify-center">
                    <span className="text-white font-semibold text-sm">R$</span>
                  </div>
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Receita Mensal
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      R${' '}
                      {tenants
                        .reduce((acc, t) => acc + t.revenue, 0)
                        .toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tenants Table */}
        <TenantsTable
          tenants={tenants}
          isLoading={isLoading}
          onEdit={handleEdit}
          onToggleStatus={handleToggleStatus}
          onDelete={handleDelete}
          onManualAccess={handleManualAccess}
        />

        {/* Modal removido: criação ocorre em /admin/tenants/new */}
      </div>

      {/* Suspend Confirmation Dialog */}
      <Dialog open={suspendDialogOpen} onOpenChange={setSuspendDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                <PauseCircleIcon className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
              <DialogTitle>Suspender Clínica</DialogTitle>
            </div>
            <DialogDescription>
              Tem certeza que deseja suspender a clínica <strong className="font-semibold text-gray-900 dark:text-white">{tenantToSuspend?.name}</strong>?
              <br />
              <br />
              A clínica ficará temporariamente inativa até ser reativada.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 pb-4">
            <label htmlFor="suspend-reason" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Motivo da suspensão *
            </label>
            <textarea
              id="suspend-reason"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-yellow-500 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
              placeholder="Descreva o motivo da suspensão..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={cancelSuspend}
              className="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 ring-1 ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmSuspend}
              className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-yellow-600 hover:bg-yellow-700 dark:bg-yellow-700 dark:hover:bg-yellow-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 transition-all"
            >
              Suspender Clínica
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <ExclamationTriangleIcon className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <DialogTitle>Excluir Clínica</DialogTitle>
            </div>
            <DialogDescription>
              Tem certeza que deseja excluir a clínica <strong className="font-semibold text-gray-900 dark:text-white">{tenantToDelete?.name}</strong>?
              <br />
              <br />
              Esta ação não pode ser desfeita e todos os dados da clínica, incluindo usuários, reclamações e documentos, serão permanentemente removidos.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={cancelDelete}
              className="px-4 py-2 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 ring-1 ring-gray-300 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
            >
              Excluir Clínica
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Tenant Modal */}
      <TenantEditModal
        isOpen={editModalOpen}
        tenant={tenantToEdit}
        plans={plans}
        onClose={() => {
          setEditModalOpen(false)
          setTenantToEdit(null)
        }}
        onSave={handleSaveEdit}
        isLoading={isSaving}
      />

      {/* Manual Access Modal */}
      <ManualAccessModal
        isOpen={manualAccessModalOpen}
        onClose={() => {
          setManualAccessModalOpen(false)
          setTenantForManualAccess(null)
        }}
        tenant={tenantForManualAccess as any}
        onSuccess={handleManualAccessSuccess}
      />
    </AdminLayout>
  )
}

export default AdminTenantsPage
export { AdminTenantsPage }
