import {
  BuildingOfficeIcon,
  DocumentTextIcon,
  PlusIcon,
  TrashIcon,
  PencilIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline'
import React, { useEffect, useState, useMemo } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { AdminLayout } from '../layouts'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { documentService, fetchTenants } from '../services'
import type { DocumentTemplate } from '../types/document'
import { useAuth } from '../contexts/auth-context'
import { ConfirmationModal } from '../components/ui/confirmation-modal'

interface Tenant {
  id: string
  nome: string
}

export const AdminTemplatesPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, isLoading: authLoading } = useAuth()
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)

  // Modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [templateToDelete, setTemplateToDelete] = useState<DocumentTemplate | null>(null)

  // Check if user is SUPER_ADMIN (for management) or ADMIN/EQUIPE (for filling)
  // Usa useMemo para garantir que seja reativo às mudanças do user
  // IMPORTANTE: Só determina o Layout após o usuário estar carregado
  const Layout = useMemo(() => {
    // Se ainda está carregando auth, retorna null temporariamente
    if (authLoading || !user) {
      return null
    }
    const isSuperAdmin = user.role === 'SUPER_ADMIN' || user.role === 'super_admin'
    console.log('[AdminTemplatesPage] User role:', user.role, 'isSuperAdmin:', isSuperAdmin)
    return isSuperAdmin ? AdminLayout : DashboardLayout
  }, [user, authLoading])

  // Carregar templates e tenants
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setIsLoading(true)

      // Carregar tenants
      const tenantsResponse = await fetchTenants({ page: 1, limit: 1000 })

      // Verificar se tenants existe e é um array antes de fazer map
      if (tenantsResponse?.data?.tenants && Array.isArray(tenantsResponse.data.tenants)) {
        setTenants(tenantsResponse.data.tenants.map(t => ({
          id: t.id,
          nome: t.nome
        })))
      } else {
        setTenants([])
      }

      // Tentar carregar templates da API
      try {
        const templatesResponse = await documentService.listTemplates({}, 1, 1000)

        // Verificar se templates existe e é um array
        if (templatesResponse?.templates && Array.isArray(templatesResponse.templates)) {
          setTemplates(templatesResponse.templates)
        } else {
          setTemplates([])
        }
      } catch (templatesError: any) {
        // Se a API ainda não está implementada, usar lista vazia
        console.warn('API de templates não disponível ainda, usando lista vazia:', templatesError)
        setTemplates([])

        // Não mostrar toast de erro se for 400/404 (API não implementada)
        if (templatesError?.response?.status !== 400 && templatesError?.response?.status !== 404) {
          toast.error('Erro ao carregar templates')
        }
      }
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
      toast.error('Erro ao carregar clínicas')
      setTemplates([])
      setTenants([])
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateTemplate = () => {
    navigate('/documents/templates/new')
  }

  const handleEditTemplate = (template: DocumentTemplate) => {
    navigate(`/documents/templates/${template.id}/edit`)
  }

  const handleFillTemplate = (template: DocumentTemplate) => {
    navigate(`/documents/templates/${template.id}/fill`)
  }

  const handleDeleteTemplate = (template: DocumentTemplate) => {
    setTemplateToDelete(template)
    setIsDeleteModalOpen(true)
  }

  const confirmDelete = async () => {
    if (!templateToDelete) return

    setIsDeleting(true)
    try {
      await documentService.deleteTemplate(templateToDelete.id)
      setTemplates((prev) => prev.filter((t) => t.id !== templateToDelete.id))
      toast.success('Template excluído com sucesso')
      setIsDeleteModalOpen(false)
      setTemplateToDelete(null)
    } catch (error: any) {
      console.error('Erro ao excluir template:', error)

      // Se for 400/404, mostrar mensagem mais amigável
      if (error?.response?.status === 400 || error?.response?.status === 404) {
        toast.error('API de templates ainda não está implementada')
      } else {
        toast.error('Erro ao excluir template')
      }
    } finally {
      setIsDeleting(false)
    }
  }

  const toggleTemplateStatus = async (templateId: string) => {
    const template = templates.find(t => t.id === templateId)
    if (!template) return

    try {
      await documentService.updateTemplate(templateId, {
        isActive: !template.isActive
      })

      setTemplates((prev) =>
        prev.map((t) =>
          t.id === templateId ? { ...t, isActive: !t.isActive } : t
        )
      )
      toast.success('Status atualizado com sucesso')
    } catch (error: any) {
      console.error('Erro ao atualizar status:', error)

      // Se for 400/404, mostrar mensagem mais amigável
      if (error?.response?.status === 400 || error?.response?.status === 404) {
        toast.error('API de templates ainda não está implementada')
      } else {
        toast.error('Erro ao atualizar status')
      }
    }
  }

  const getClinicNames = (clinicIds: string[] = []) => {
    // Verificar se clinicIds é um array válido
    if (!Array.isArray(clinicIds) || clinicIds.length === 0) return 'Todas as clínicas'

    // Verificar se tenants está disponível
    if (!Array.isArray(tenants) || tenants.length === 0) return 'Carregando...'

    const names = clinicIds
      .map((id) => tenants.find((t) => t.id === id)?.nome)
      .filter(Boolean)
      .join(', ')

    return names || 'Todas as clínicas'
  }

  // Se o Layout ainda não foi determinado (auth carregando), mostra loading simples
  if (!Layout || authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // Derivar isSuperAdmin após o Layout estar definido
  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin'

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              {isSuperAdmin ? 'Gestão de Templates' : 'Templates Disponíveis'}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {isSuperAdmin
                ? 'Crie e gerencie templates de documentos para as clínicas'
                : 'Selecione um template para preencher e gerar documento'
              }
            </p>
          </div>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleCreateTemplate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <PlusIcon className="h-5 w-5" />
              Novo Template
            </button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                <DocumentTextIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total de Templates</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {templates.length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-lg">
                <DocumentTextIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Templates Ativos</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {templates.filter((t) => t.isActive).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-100 dark:bg-purple-900/20 rounded-lg">
                <BuildingOfficeIcon className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Clínicas Cadastradas</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {tenants.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Templates List */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
                <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">Carregando templates...</p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Template
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Categoria
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Clínicas com Acesso
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {templates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center">
                      <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                        Nenhum template cadastrado
                      </p>
                    </td>
                  </tr>
                ) : (
                  templates.map((template) => (
                    <tr
                      key={template.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-900/30 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {template.name}
                          </div>
                          {template.description && (
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {template.description}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400">
                          {template.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                          <BuildingOfficeIcon className="h-4 w-4" />
                          <span>{getClinicNames(template.tenantIds)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          onClick={() => toggleTemplateStatus(template.id)}
                          disabled={isDeleting}
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            template.isActive
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/30'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-900/30'
                          }`}
                        >
                          {template.isActive ? 'Ativo' : 'Inativo'}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isSuperAdmin ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleEditTemplate(template)}
                                className="p-2 text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                                title="Editar template completo"
                              >
                                <PencilIcon className="h-5 w-5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(template)}
                                disabled={isDeleting}
                                className="p-2 text-gray-600 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
                                title="Excluir"
                              >
                                <TrashIcon className="h-5 w-5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleFillTemplate(template)}
                              disabled={!template.isActive}
                              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Preencher Template"
                            >
                              <PencilSquareIcon className="h-5 w-5" />
                              Preencher
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false)
          setTemplateToDelete(null)
        }}
        onConfirm={confirmDelete}
        title="Excluir Template?"
        message={
          templateToDelete
            ? `Tem certeza que deseja excluir o template "${templateToDelete.name}"? Esta ação não pode ser desfeita.`
            : 'Tem certeza que deseja excluir este template?'
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="danger"
        isLoading={isDeleting}
      />
    </Layout>
  )
}
