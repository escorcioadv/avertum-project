import React, { useCallback, useEffect, useState, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon,
  DocumentTextIcon,
  TagIcon,
  UserIcon,
  CalendarIcon,
  ClockIcon,
  PencilIcon,
} from '@heroicons/react/24/outline'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { AdminLayout } from '../layouts'
import { documentService } from '../services'
import type { DocumentTemplate } from '../types'
import { DocumentFieldType } from '../types/document'
import { useAuth } from '../contexts/auth-context'

interface TemplateField {
  id: string
  name: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'date' | 'number' | 'email' | 'phone'
  required: boolean
  placeholder?: string
  options?: string[]
  validation?: any
}

const statusColors = {
  ACTIVE: 'bg-green-100 text-green-800',
  INACTIVE: 'bg-gray-100 text-gray-800',
  DRAFT: 'bg-yellow-100 text-yellow-800',
}

const statusLabels = {
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
  DRAFT: 'Rascunho',
}

const fieldTypeLabels: Record<string, string> = {
  [DocumentFieldType.TEXT]: 'Texto',
  [DocumentFieldType.TEXTAREA]: 'Texto Longo',
  [DocumentFieldType.SELECT]: 'Seleção',
  [DocumentFieldType.CHECKBOX]: 'Checkbox',
  [DocumentFieldType.DATE]: 'Data',
  [DocumentFieldType.NUMBER]: 'Número',
  [DocumentFieldType.EMAIL]: 'Email',
  [DocumentFieldType.PHONE]: 'Telefone',
}

export const TemplatePreviewPage: React.FC = () => {
  const navigate = useNavigate()
  const { templateId } = useParams<{ templateId: string }>()
  const { user, isLoading: authLoading } = useAuth()
  const [template, setTemplate] = useState<DocumentTemplate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Check if user is SUPER_ADMIN (aceita maiúsculas e minúsculas)
  // Usa useMemo para garantir que o Layout seja reativo às mudanças do user
  // IMPORTANTE: Só determina o Layout após o usuário estar carregado
  const Layout = useMemo(() => {
    // Se ainda está carregando auth, retorna null temporariamente
    if (authLoading || !user) {
      return null
    }
    const isSuperAdmin = user.role === 'SUPER_ADMIN' || user.role === 'super_admin'
    console.log('[TemplatePreviewPage] User role:', user.role, 'isSuperAdmin:', isSuperAdmin)
    return isSuperAdmin ? AdminLayout : DashboardLayout
  }, [user, authLoading])

  const loadTemplate = useCallback(async () => {
    if (!templateId) {
      setError('ID do template não fornecido')
      setIsLoading(false)
      return
    }

    try {
      setIsLoading(true)
      setError(null)
      const response = await documentService.getTemplate(templateId)

      if (!response || !response.template) {
        setError('Template não encontrado')
        return
      }

      setTemplate(response.template)
    } catch (error) {
      console.error('Erro ao carregar template:', error)
      setError('Erro ao carregar template')
    } finally {
      setIsLoading(false)
    }
  }, [templateId])

  useEffect(() => {
    loadTemplate()
  }, [loadTemplate])

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`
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

  const handleGoBack = () => {
    navigate('/documents')
  }

  const handleEditTemplate = () => {
    if (template) {
      navigate(`/documents/templates/${template.id}/edit`)
    }
  }

  // Se o Layout ainda não foi determinado (auth carregando), mostra loading simples
  if (!Layout || authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <Layout
        title="Preview do Template"
        subtitle="Carregando..."
      >
        <div className="flex items-center justify-center min-h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </Layout>
    )
  }

  if (error || !template) {
    return (
      <Layout
        title="Preview do Template"
        subtitle="Erro ao carregar template"
      >
        <div className="text-center py-12">
          <DocumentTextIcon className="w-12 h-12 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Template não encontrado
          </h3>
          <p className="text-gray-500 mb-6">
            {error || 'O template solicitado não foi encontrado.'}
          </p>
          <button
            onClick={handleGoBack}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            <ArrowLeftIcon className="w-4 h-4 mr-2" />
            Voltar para Documentos
          </button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout
      title={template.name}
      subtitle="Preview completo do template"
      actions={
        <div className="flex space-x-3">
          <button
            onClick={handleGoBack}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <ArrowLeftIcon className="w-4 h-4 mr-2" />
            Voltar
          </button>
          <button
            onClick={handleEditTemplate}
            className="inline-flex items-center px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            <PencilIcon className="w-4 h-4 mr-2" />
            Editar Template
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Template Info */}
        <div className="bg-white shadow rounded-lg p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Informações do Template
              </h3>
              {template.description && (
                <p className="text-gray-600 mb-4">{template.description}</p>
              )}

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <TagIcon className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-600">Categoria:</span>
                  <span className="font-medium">{template.category}</span>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <DocumentTextIcon className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-600">Tamanho:</span>
                  <span className="font-medium">{formatFileSize(template.fileSize)}</span>
                  <span className="text-gray-400">•</span>
                  <span className="font-medium">v{template.version}</span>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <UserIcon className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-600">Criado por:</span>
                  <span className="font-medium">{template.createdBy}</span>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <CalendarIcon className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-600">Criado em:</span>
                  <span className="font-medium">{formatDate(template.createdAt)}</span>
                </div>

                {template.updatedAt && (
                  <div className="flex items-center gap-2 text-sm">
                    <ClockIcon className="w-4 h-4 text-gray-500" />
                    <span className="text-gray-600">Atualizado em:</span>
                    <span className="font-medium">{formatDate(template.updatedAt)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="text-sm text-gray-600">Status:</span>
                <span
                  className={`ml-2 inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                    statusColors[template.status]
                  }`}
                >
                  {statusLabels[template.status]}
                </span>
              </div>

              <div>
                <span className="text-sm text-gray-600">Campos:</span>
                <span className="ml-2 font-medium">{template.fields.length} campo(s)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Template Content */}
        {(template as any).content && (
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Conteúdo do Template
            </h3>
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 max-h-96 overflow-y-auto">
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-gray-700 text-sm font-mono">
                  {(template as any).content}
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* Template Fields */}
        {template.fields.length > 0 && (
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Campos do Formulário ({template.fields.length})
            </h3>
            <div className="bg-gray-50 border border-gray-200 rounded-lg overflow-hidden">
              <div className="max-h-96 overflow-y-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Campo
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Tipo
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Obrigatório
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Placeholder
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {template.fields.map((field) => (
                      <tr key={field.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {field.label}
                            </div>
                            <div className="text-sm text-gray-500">
                              {field.name}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                            {fieldTypeLabels[field.type] || field.type}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                              field.required
                                ? 'bg-red-100 text-red-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {field.required ? 'Sim' : 'Não'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {field.placeholder || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Template Preview Form */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Preview do Formulário
          </h3>
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
            <div className="space-y-4">
              {template.fields.length > 0 ? (
                template.fields.map((field) => (
                  <div key={field.id}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {field.label}
                      {field.required && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </label>

                    {field.type === DocumentFieldType.TEXTAREA ? (
                      <textarea
                        placeholder={field.placeholder}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-gray-400 cursor-not-allowed"
                        rows={3}
                      />
                    ) : field.type === DocumentFieldType.SELECT ? (
                      <select
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-gray-400 cursor-not-allowed"
                      >
                        <option value="">
                          {field.placeholder || 'Selecione uma opção'}
                        </option>
                        {field.options?.map((option, index) => (
                          <option key={index} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : field.type === DocumentFieldType.CHECKBOX ? (
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          disabled
                          className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 cursor-not-allowed"
                        />
                        <span className="ml-2 text-gray-400">
                          {field.placeholder || field.label}
                        </span>
                      </div>
                    ) : (
                      <input
                        type={field.type}
                        placeholder={field.placeholder}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-gray-400 cursor-not-allowed"
                      />
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <DocumentTextIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  <p>Este template não possui campos de formulário</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}