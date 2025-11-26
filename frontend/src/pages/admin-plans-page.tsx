import type React from 'react'
import { useState, useEffect } from 'react'
import { PlansConfiguration } from '../features/admin/components/plans-configuration'
import { AdminLayout } from '../layouts'
import type { Plan } from '../types/admin'
import * as adminService from '../services/admin'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import toast from 'react-hot-toast'

export const AdminPlansPage: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [planToDelete, setPlanToDelete] = useState<Plan | null>(null)

  // Fetch plans on mount
  useEffect(() => {
    const loadPlans = async () => {
      try {
        setLoading(true)
        setError(null)
        const response = await adminService.fetchPlans()

        // Mapear dados da API para o formato esperado pelo componente
        const mappedPlans = response.data.map((plan: any) => ({
          ...plan,
          // API já retorna 'price' corretamente via spread operator
          isActive: plan.active, // Mapear active para isActive
          limits: {
            users: plan.maxUsers,
            complaints: plan.maxComplaints,
            documents: plan.maxDocuments,
            storage: plan.maxStorageGB,
          }
        }))

        setPlans(mappedPlans)
      } catch (err) {
        console.error('Failed to fetch plans:', err)
        setError('Falha ao carregar os planos. Tente novamente.')
      } finally {
        setLoading(false)
      }
    }

    loadPlans()
  }, [])

  const handleCreatePlan = async (planData: Omit<Plan, 'id' | 'createdAt' | 'updatedAt'>) => {
    try {
      const createData: adminService.CreatePlanRequest = {
        name: planData.name,
        displayName: planData.displayName,
        description: planData.description,
        price: planData.price,
        billingCycle: planData.billingCycle,
        currency: planData.currency,
        maxUsers: planData.maxUsers,
        maxComplaints: planData.maxComplaints,
        maxDocuments: planData.maxDocuments,
        maxNpsSurveys: planData.maxNpsSurveys,
        maxStorageGB: planData.maxStorageGB,
        maxWhatsappSends: planData.maxWhatsappSends,
        maxActiveCourses: planData.maxActiveCourses,
        features: planData.features || [],
        trialDays: planData.trialDays,
        popular: planData.popular,
        enterprise: planData.enterprise,
        active: planData.active,
      }

      const response = await adminService.createPlan(createData)

      // Mapear resposta da API para o formato do componente
      const mappedPlan = {
        ...response.data.plan,
        price: response.data.plan.price,
        billingCycle: response.data.plan.billingCycle || 'MONTHLY',
        isActive: response.data.plan.active,
        limits: {
          users: response.data.plan.maxUsers,
          complaints: response.data.plan.maxComplaints,
          documents: response.data.plan.maxDocuments,
          storage: response.data.plan.maxStorageGB,
        }
      }

      setPlans((prev) => [...prev, mappedPlan as Plan])
      toast.success('Plano criado com sucesso')
    } catch (err) {
      console.error('Failed to create plan:', err)
      toast.error('Falha ao criar plano. Tente novamente.')
    }
  }

  const handleUpdatePlan = async (id: string, planData: Partial<Plan>) => {
    try {
      const updateData: adminService.UpdatePlanRequest = {
        displayName: planData.displayName,
        description: planData.description,
        price: planData.price,
        billingCycle: planData.billingCycle,
        currency: planData.currency,
        maxUsers: planData.maxUsers,
        maxComplaints: planData.maxComplaints,
        maxDocuments: planData.maxDocuments,
        maxNpsSurveys: planData.maxNpsSurveys,
        maxStorageGB: planData.maxStorageGB,
        maxWhatsappSends: planData.maxWhatsappSends,
        maxActiveCourses: planData.maxActiveCourses,
        features: planData.features,
        trialDays: planData.trialDays,
        popular: planData.popular,
        enterprise: planData.enterprise,
        active: planData.active,
      }

      const response = await adminService.updatePlan(id, updateData)

      // Mapear resposta da API para o formato do componente
      const mappedPlan = {
        ...response.data.plan,
        price: response.data.plan.price,
        billingCycle: response.data.plan.billingCycle || 'MONTHLY',
        isActive: response.data.plan.active,
        limits: {
          users: response.data.plan.maxUsers,
          complaints: response.data.plan.maxComplaints,
          documents: response.data.plan.maxDocuments,
          storage: response.data.plan.maxStorageGB,
        }
      }

      setPlans((prev) =>
        prev.map((plan) => (plan.id === id ? mappedPlan as Plan : plan))
      )
      toast.success('Plano atualizado com sucesso')
    } catch (err) {
      console.error('Failed to update plan:', err)
      toast.error('Falha ao atualizar plano. Tente novamente.')
    }
  }

  const handleDeletePlan = async (id: string) => {
    const plan = plans.find((p) => p.id === id)
    if (plan) {
      setPlanToDelete(plan)
      setDeleteDialogOpen(true)
    }
  }

  const confirmDeletePlan = async () => {
    if (!planToDelete) return

    try {
      await adminService.deletePlan(planToDelete.id)
      setPlans((prev) => prev.filter((plan) => plan.id !== planToDelete.id))
      toast.success('Plano excluído com sucesso')
      setDeleteDialogOpen(false)
      setPlanToDelete(null)
    } catch (err) {
      console.error('Failed to delete plan:', err)
      toast.error('Falha ao excluir plano. Tente novamente.')
    }
  }

  const cancelDelete = () => {
    setDeleteDialogOpen(false)
    setPlanToDelete(null)
  }

  const handleTogglePlanStatus = async (id: string, active: boolean) => {
    try {
      const response = await adminService.togglePlanStatus(id, active)

      // Mapear resposta da API para o formato do componente
      const mappedPlan = {
        ...response.data.plan,
        price: response.data.plan.price,
        billingCycle: response.data.plan.billingCycle || 'MONTHLY',
        isActive: response.data.plan.active,
        limits: {
          users: response.data.plan.maxUsers,
          complaints: response.data.plan.maxComplaints,
          documents: response.data.plan.maxDocuments,
          storage: response.data.plan.maxStorageGB,
        }
      }

      setPlans((prev) =>
        prev.map((plan) => (plan.id === id ? mappedPlan as Plan : plan))
      )
      toast.success('Status do plano alterado com sucesso')
    } catch (err) {
      console.error('Failed to toggle plan status:', err)
      toast.error('Falha ao alterar status do plano. Tente novamente.')
    }
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </AdminLayout>
    )
  }

  if (error) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Recarregar
            </button>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <PlansConfiguration
        plans={plans}
        onCreatePlan={handleCreatePlan}
        onUpdatePlan={handleUpdatePlan}
        onDeletePlan={handleDeletePlan}
        onTogglePlanStatus={handleTogglePlanStatus}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <ExclamationTriangleIcon className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <DialogTitle>Excluir Plano</DialogTitle>
            </div>
            <DialogDescription>
              Tem certeza que deseja excluir o plano <strong className="font-semibold text-gray-900 dark:text-white">{planToDelete?.displayName}</strong>?
              <br />
              <br />
              Esta ação não pode ser desfeita e todas as clínicas associadas a este plano serão afetadas.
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
              onClick={confirmDeletePlan}
              className="px-4 py-2 text-sm font-medium rounded-lg text-white bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all"
            >
              Excluir Plano
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  )
}
