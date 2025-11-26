import { DocumentTextIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline'
import { ChevronRightIcon } from '@heroicons/react/24/solid'
import type React from 'react'
import { useEffect, useId, useState } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate, useParams } from 'react-router-dom'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui'
import { RichTextEditor } from '../components/ui/rich-text-editor'
import { useAuth } from '../contexts/auth-context'
import { AdminLayout } from '../layouts/admin-layout'
import { documentService, fetchTenants } from '../services'
import type { DocumentFieldType } from '../types/document'

interface TemplateFormData {
  name: string
  description: string
  category: string
  content: string
  tenantIds: string[]
  fields: Array<{
    id?: string
    name: string
    type: DocumentFieldType
    label: string
    required: boolean
    placeholder?: string
    position?: { x: number; y: number }
  }>
}

interface Tenant {
  id: string
  nome: string
  status: string
}

const categories = [
  { value: 'contratos', label: 'Contratos' },
  { value: 'procuracoes', label: 'Procurações' },
  { value: 'peticoes', label: 'Petições' },
  { value: 'acordos', label: 'Acordos' },
  { value: 'notificacoes', label: 'Notificações' },
  { value: 'outros', label: 'Outros' },
]

export const TemplateEditPage: React.FC = () => {
  const navigate = useNavigate()
  const { templateId } = useParams<{ templateId: string }>()
  const { user } = useAuth()
  const uid = useId()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadingTenants, setLoadingTenants] = useState(false)
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [formData, setFormData] = useState<TemplateFormData>({
    name: '',
    description: '',
    category: '',
    content: '',
    tenantIds: [],
    fields: [],
  })

  const [newField, setNewField] = useState<{
    name: string
    type: DocumentFieldType
    required: boolean
    placeholder: string
  }>({
    name: '',
    type: 'TEXT' as DocumentFieldType,
    required: false,
    placeholder: '',
  })

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin'

  // Carregar template existente
  useEffect(() => {
    const loadTemplate = async () => {
      if (!templateId) return

      try {
        setLoading(true)
        const response = await documentService.getTemplate(templateId)

        if (!response || !response.template) {
          toast.error('Template não encontrado')
          navigate('/admin/templates')
          return
        }

        const templateData = response.template

        // DEBUG: Verificar se content e tenantIds estão vindo
        console.log('🔍 Template carregado:', {
          id: templateData.id,
          name: templateData.name,
          hasContent: !!templateData.content,
          contentLength: templateData.content?.length || 0,
          tenantIds: templateData.tenantIds,
          tenantsCount: templateData.tenants?.length || 0,
          fields: templateData.fields?.length || 0,
        })

        // Preencher todos os campos (INCLUINDO content e tenantIds)
        setFormData({
          name: templateData.name,
          description: templateData.description || '',
          category: templateData.category,
          content: templateData.content || '', // ✅ Deve funcionar agora
          tenantIds: templateData.tenantIds || [], // ✅ Deve funcionar agora
          fields: templateData.fields || [],
        })
      } catch (error) {
        console.error('Erro ao carregar template:', error)
        toast.error('Erro ao carregar template')
        navigate('/admin/templates')
      } finally {
        setLoading(false)
      }
    }

    loadTemplate()
  }, [templateId, navigate])

  // Carregar lista de clínicas (apenas para super admin)
  useEffect(() => {
    if (isSuperAdmin) {
      loadTenants()
    }
  }, [isSuperAdmin])

  const loadTenants = async () => {
    try {
      setLoadingTenants(true)
      const response = await fetchTenants({ page: 1, limit: 1000, status: 'active' })
      console.log('[template-edit-page] API response:', response)

      // A API retorna um array direto em response.data, não response.data.tenants
      const tenantsArray = Array.isArray(response.data) ? response.data : []
      console.log('[template-edit-page] Tenants array:', tenantsArray)

      // Mapear campos do banco (inglês) para o formato esperado (português)
      setTenants(tenantsArray.map(t => ({
        id: t.id,
        nome: t.name || '',  // API retorna "name", não "nome"
        status: t.status || ''  // API retorna "status" em inglês
      })))
    } catch (error) {
      console.error('Erro ao carregar clínicas:', error)
      toast.error('Erro ao carregar lista de clínicas')
    } finally {
      setLoadingTenants(false)
    }
  }

  // Marcar mudanças não salvas
  useEffect(() => {
    if (!loading) {
      setHasUnsavedChanges(true)
    }
  }, [formData.name, formData.description, formData.category, formData.content, formData.fields, formData.tenantIds])

  const handleBack = () => {
    if (hasUnsavedChanges) {
      if (window.confirm('Você tem alterações não salvas. Deseja sair mesmo assim?')) {
        navigate('/admin/templates')
      }
    } else {
      navigate('/admin/templates')
    }
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleToggleTenant = (tenantId: string) => {
    setFormData((prev) => ({
      ...prev,
      tenantIds: prev.tenantIds.includes(tenantId)
        ? prev.tenantIds.filter(id => id !== tenantId)
        : [...prev.tenantIds, tenantId]
    }))
  }

  const handleSelectAllTenants = () => {
    if (formData.tenantIds.length === tenants.length) {
      setFormData((prev) => ({ ...prev, tenantIds: [] }))
    } else {
      setFormData((prev) => ({ ...prev, tenantIds: tenants.map(t => t.id) }))
    }
  }

  const handleAddField = () => {
    if (!newField.name) {
      toast.error('Nome do campo é obrigatório')
      return
    }

    // Generate label from name automatically (e.g., "nome_cliente" -> "Nome Cliente")
    const label = newField.name
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')

    setFormData({
      ...formData,
      fields: [...formData.fields, { ...newField, label }],
    })

    setNewField({
      name: '',
      type: 'TEXT' as DocumentFieldType,
      required: false,
      placeholder: '',
    })

    toast.success('Campo adicionado')
  }

  const handleRemoveField = (index: number) => {
    setFormData({
      ...formData,
      fields: formData.fields.filter((_, i) => i !== index),
    })
    toast.success('Campo removido')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name || !formData.category) {
      toast.error('Nome e categoria são obrigatórios')
      return
    }

    if (isSuperAdmin && formData.tenantIds.length === 0) {
      toast.error('Selecione pelo menos uma clínica para ter acesso ao template')
      return
    }

    setSaving(true)
    try {
      // Atualizar template via API - garantir que fields tenham id e position
      const templateData = {
        name: formData.name,
        description: formData.description || undefined,
        category: formData.category,
        content: formData.content,
        fields: formData.fields.map((field, index) => ({
          ...field,
          id: field.id || crypto.randomUUID(),
          position: field.position || { x: 0, y: index * 50 },
        })),
        tenantIds: formData.tenantIds.length > 0 ? formData.tenantIds : undefined,
      }

      console.log('Updating template:', templateData)

      await documentService.updateTemplate(templateId!, templateData)

      toast.success('Template atualizado com sucesso!')
      setHasUnsavedChanges(false)

      // Navegar para a página de listagem
      navigate('/admin/templates')
    } catch (error: any) {
      console.error('Erro ao atualizar template:', error)

      // Tratamento de erro mais específico
      if (error?.response?.status === 400) {
        const errorMessage = error?.response?.data?.message || 'Dados inválidos'
        toast.error(errorMessage)
      } else if (error?.response?.status === 404) {
        toast.error('Template não encontrado.')
      } else if (error?.response?.status === 500) {
        toast.error('Erro interno do servidor. Verifique os logs do backend.')
      } else {
        toast.error('Erro ao atualizar template. Tente novamente.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="max-w-4xl mx-auto pt-8">
          <div className="flex items-center justify-center min-h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto pt-8">
        {/* Breadcrumb */}
        <nav className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-6" aria-label="Breadcrumb">
          <button
            type="button"
            onClick={() => navigate('/admin/templates')}
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            Templates
          </button>
          <ChevronRightIcon className="h-4 w-4 mx-2" />
          <span className="text-gray-900 dark:text-white font-medium">Editar Template</span>
        </nav>

        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="relative p-8 flex flex-col h-full">
              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Informações Básicas
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor={`${uid}-name`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Nome do Template *
                    </label>
                    <div className="relative group/name">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Document icon"
                        >
                          <title>Document icon</title>
                          <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"></path>
                        </svg>
                      </div>
                      <input
                        type="text"
                        id={`${uid}-name`}
                        required
                        value={formData.name}
                        onChange={(e) => handleInputChange('name', e.target.value)}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Ex: Contrato de Prestação de Serviços"
                        maxLength={100}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`${uid}-category`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Categoria *
                    </label>
                    <div className="relative group/category">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Folder icon"
                        >
                          <title>Folder icon</title>
                          <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z"></path>
                        </svg>
                      </div>
                      <Select
                        value={formData.category}
                        onValueChange={(value) => handleInputChange('category', value)}
                      >
                        <SelectTrigger
                          id={`${uid}-category`}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        >
                          <SelectValue placeholder="Selecione uma categoria" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map((category) => (
                            <SelectItem key={category.value} value={category.value}>
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`${uid}-description`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Descrição
                    </label>
                    <div className="relative group/description">
                      <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Text icon"
                        >
                          <title>Text icon</title>
                          <path d="M4 6h16M4 12h16M4 18h7"></path>
                        </svg>
                      </div>
                      <textarea
                        id={`${uid}-description`}
                        rows={3}
                        value={formData.description}
                        onChange={(e) => handleInputChange('description', e.target.value)}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Descreva o template..."
                      />
                    </div>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                      Conteúdo do Template
                    </h2>
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`${uid}-content`}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Conteúdo *
                    </label>
                    <RichTextEditor
                      value={formData.content}
                      onChange={(value) => handleInputChange('content', value)}
                      placeholder="Digite o conteúdo do template aqui... Use {{campo}} para criar campos dinâmicos"
                    />
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      💡 Dica: Use {"{{nome_do_campo}}"} para inserir campos dinâmicos no template. Você pode formatá-los com as ferramentas acima.
                    </p>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                      Campos Dinâmicos
                    </h2>
                  </div>

                  {/* Lista de campos adicionados */}
                  {formData.fields.length > 0 && (
                    <div className="md:col-span-2 mb-4 space-y-2">
                      {formData.fields.map((field, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg ring-1 ring-gray-200 dark:ring-gray-600"
                        >
                          <div className="flex items-center gap-4">
                            <DocumentTextIcon className="h-5 w-5 text-gray-400" />
                            <div>
                              <div className="text-sm font-medium text-gray-900 dark:text-white">
                                {field.name}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                Tipo: {field.type} • {field.required ? 'Obrigatório' : 'Opcional'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveField(index)}
                            title="Remover campo"
                            className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          >
                            <TrashIcon className="h-5 w-5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Formulário para adicionar novo campo */}
                  <div className="md:col-span-2">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-gray-50 dark:bg-gray-700/30 rounded-lg ring-1 ring-gray-200 dark:ring-gray-600">
                      <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                          Nome do Campo
                        </label>
                        <input
                          type="text"
                          value={newField.name}
                          onChange={(e) => setNewField({ ...newField, name: e.target.value })}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                          placeholder="Ex: nome_cliente"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                          Tipo
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                            <svg
                              className="h-4 w-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              aria-label="Type icon"
                            >
                              <title>Type icon</title>
                              <path d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-3l-4 4z"></path>
                            </svg>
                          </div>
                          <Select
                            value={newField.type}
                            onValueChange={(value) => setNewField({ ...newField, type: value as DocumentFieldType })}
                          >
                            <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="TEXT">Texto</SelectItem>
                              <SelectItem value="EMAIL">Email</SelectItem>
                              <SelectItem value="NUMBER">Número</SelectItem>
                              <SelectItem value="DATE">Data</SelectItem>
                              <SelectItem value="TEXTAREA">Texto Longo</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                          Placeholder
                        </label>
                        <input
                          type="text"
                          value={newField.placeholder}
                          onChange={(e) => setNewField({ ...newField, placeholder: e.target.value })}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                          placeholder="Ex: Digite o nome"
                        />
                      </div>

                      <div className="flex items-center">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newField.required}
                            onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                            className="h-4 w-4 rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                          />
                          <span className="text-xs text-gray-700 dark:text-gray-300">Obrigatório</span>
                        </label>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddField}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors text-sm font-medium ring-1 ring-gray-300 dark:ring-gray-600"
                    >
                      <PlusIcon className="w-4 h-4" />
                      Adicionar Campo
                    </button>
                  </div>

                  {/* Seção de Clínicas (apenas para Super Admin) */}
                  {isSuperAdmin && (
                    <>
                      <div className="col-span-1 md:col-span-2">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                          Permissões de Acesso
                        </h2>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium mb-2 text-gray-700 dark:text-gray-300">
                          Clínicas com Acesso ao Template
                        </label>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                          Selecione as clínicas que poderão visualizar e usar este template
                        </p>

                        {loadingTenants ? (
                          <div className="flex items-center justify-center py-8">
                            <div className="text-sm text-gray-500 dark:text-gray-400">Carregando clínicas...</div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {/* Select All */}
                            <div className="flex items-center p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg ring-1 ring-gray-200 dark:ring-gray-600">
                              <label className="flex items-center gap-3 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={formData.tenantIds.length === tenants.length && tenants.length > 0}
                                  onChange={handleSelectAllTenants}
                                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                                />
                                <div className="flex items-center gap-2">
                                  <svg
                                    className="h-5 w-5 text-blue-500"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth="1.5"
                                  >
                                    <path d="M3 21h18M5 21V7l8-4v18m-8-8h8m-8 4h8m4-10h4v14h-4M17 9h2m-2 4h2m-2 4h2"></path>
                                  </svg>
                                  <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                    {formData.tenantIds.length === tenants.length ? 'Desselecionar' : 'Selecionar'} Todas ({tenants.length})
                                  </span>
                                </div>
                              </label>
                            </div>

                            {/* Lista de clínicas */}
                            <div className="max-h-64 overflow-y-auto space-y-2 p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg ring-1 ring-gray-200 dark:ring-gray-600">
                              {tenants.length === 0 ? (
                                <div className="text-center py-4 text-sm text-gray-500 dark:text-gray-400">
                                  Nenhuma clínica ativa encontrada
                                </div>
                              ) : (
                                tenants.map((tenant) => (
                                  <label
                                    key={tenant.id}
                                    className="flex items-center gap-3 p-2 hover:bg-white dark:hover:bg-gray-700 rounded cursor-pointer transition-colors"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={formData.tenantIds.includes(tenant.id)}
                                      onChange={() => handleToggleTenant(tenant.id)}
                                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                                    />
                                    <div className="flex items-center gap-2 flex-1">
                                      <svg
                                        className="h-4 w-4 text-gray-400"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth="1.5"
                                      >
                                        <path d="M3 21h18M5 21V7l8-4v18m-8-8h8m-8 4h8m4-10h4v14h-4M17 9h2m-2 4h2m-2 4h2"></path>
                                      </svg>
                                      <span className="text-sm text-gray-700 dark:text-gray-300">
                                        {tenant.nome}
                                      </span>
                                    </div>
                                  </label>
                                ))
                              )}
                            </div>

                            {/* Contador de selecionados */}
                            {formData.tenantIds.length > 0 && (
                              <div className="text-xs text-gray-600 dark:text-gray-400 text-center">
                                {formData.tenantIds.length} {formData.tenantIds.length === 1 ? 'clínica selecionada' : 'clínicas selecionadas'}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-4 pt-6">
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={saving}
                    className="w-full inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-label="Back icon"
                    >
                      <title>Back icon</title>
                      <path d="m15 18-6-6 6-6"></path>
                    </svg>
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Salvando...
                      </>
                    ) : (
                      <>
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2"
                          aria-label="Save icon"
                        >
                          <title>Save icon</title>
                          <path d="M5 13l4 4L19 7"></path>
                        </svg>
                        Salvar Alterações
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
