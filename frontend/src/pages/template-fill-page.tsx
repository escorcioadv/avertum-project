import React, { useCallback, useEffect, useState, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftIcon,
  DocumentCheckIcon,
  PrinterIcon,
} from '@heroicons/react/24/outline'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { AdminLayout } from '../layouts'
import { documentService } from '../services'
import type { DocumentTemplate } from '../types'
import { DocumentFieldType } from '../types/document'
import { toast } from 'react-hot-toast'
import { useAuth } from '../contexts/auth-context'

export const TemplateFillPage: React.FC = () => {
  const navigate = useNavigate()
  const { templateId } = useParams<{ templateId: string }>()
  const { user, isLoading: authLoading } = useAuth()
  const [template, setTemplate] = useState<DocumentTemplate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isGenerating, setIsGenerating] = useState(false)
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
    console.log('[TemplateFillPage] User role:', user.role, 'isSuperAdmin:', isSuperAdmin)
    return isSuperAdmin ? AdminLayout : DashboardLayout
  }, [user, authLoading])

  // Form data state
  const [formData, setFormData] = useState<Record<string, any>>({})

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

      const templateData = response.template

      // Convert fields object to array if needed
      let fieldsArray: any[] = []
      if (Array.isArray(templateData.fields)) {
        fieldsArray = templateData.fields
      } else if (templateData.fields && typeof templateData.fields === 'object') {
        // Convert object to array
        fieldsArray = Object.entries(templateData.fields).map(([name, field]: [string, any]) => ({
          id: name,
          name: name,
          type: field.type,
          label: field.label,
          required: field.required || false,
          placeholder: field.placeholder || '',
          options: field.options || []
        }))
      }

      // Update template with array format
      const normalizedTemplate = {
        ...templateData,
        fields: fieldsArray
      }
      setTemplate(normalizedTemplate)

      // Initialize form data with empty values
      const initialData: Record<string, any> = {}
      fieldsArray.forEach((field) => {
        if (field.type === DocumentFieldType.CHECKBOX) {
          initialData[field.name] = false
        } else if (field.type === DocumentFieldType.SELECT && field.options) {
          initialData[field.name] = ''
        } else {
          initialData[field.name] = ''
        }
      })
      setFormData(initialData)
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

  const handleGoBack = () => {
    navigate('/documents')
  }

  const handleFieldChange = (fieldName: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }))
  }

  const validateForm = (): { isValid: boolean; missingFields: string[] } => {
    if (!template) return { isValid: false, missingFields: [] }

    const missingFields: string[] = []

    template.fields.forEach((field) => {
      if (field.required) {
        const value = formData[field.name]
        if (value === null || value === undefined || value === '') {
          missingFields.push(field.label)
        }
      }
    })

    return {
      isValid: missingFields.length === 0,
      missingFields,
    }
  }

  const handleGeneratePDF = async () => {
    if (!template || !templateId) return

    // Validate form
    const validation = validateForm()
    if (!validation.isValid) {
      toast.error(
        `Campos obrigatórios não preenchidos: ${validation.missingFields.join(', ')}`,
        { duration: 4000 }
      )
      return
    }

    try {
      setIsGenerating(true)

      // Call API to generate PDF
      const pdfBlob = await documentService.fillTemplate(templateId, formData)

      // Create blob URL and open in new tab
      const blobUrl = URL.createObjectURL(pdfBlob)
      window.open(blobUrl, '_blank')

      // Clean up blob URL after a delay
      setTimeout(() => {
        URL.revokeObjectURL(blobUrl)
      }, 1000)

      toast.success('PDF gerado com sucesso! Abrindo em nova aba para impressão.')
    } catch (error: any) {
      console.error('Erro ao gerar PDF:', error)

      // Try to parse error message from blob
      if (error.response?.data instanceof Blob) {
        try {
          const text = await error.response.data.text()
          const errorData = JSON.parse(text)
          toast.error(errorData.error || 'Erro ao gerar PDF')
        } catch {
          toast.error('Erro ao gerar PDF preenchido')
        }
      } else {
        toast.error(error.response?.data?.error || 'Erro ao gerar PDF preenchido')
      }
    } finally {
      setIsGenerating(false)
    }
  }

  const renderField = (field: any) => {
    const value = formData[field.name] || ''

    switch (field.type) {
      case DocumentFieldType.TEXT:
      case DocumentFieldType.EMAIL:
      case DocumentFieldType.PHONE:
        return (
          <input
            type={field.type === DocumentFieldType.EMAIL ? 'email' : field.type === DocumentFieldType.PHONE ? 'tel' : 'text'}
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        )

      case DocumentFieldType.NUMBER:
        return (
          <input
            type="number"
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        )

      case DocumentFieldType.DATE:
        return (
          <input
            type="date"
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        )

      case DocumentFieldType.TEXTAREA:
        return (
          <textarea
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        )

      case DocumentFieldType.CHECKBOX:
        return (
          <div className="flex items-center">
            <input
              type="checkbox"
              checked={value === true}
              onChange={(e) => handleFieldChange(field.name, e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label className="ml-2 block text-sm text-gray-900">
              {field.placeholder || 'Sim'}
            </label>
          </div>
        )

      case DocumentFieldType.SELECT:
        return (
          <select
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Selecione...</option>
            {field.options?.map((option: string) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )

      default:
        return (
          <input
            type="text"
            value={value}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        )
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
        title="Preencher Template"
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
        title="Preencher Template"
        subtitle="Erro ao carregar template"
      >
        <div className="text-center py-12">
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
      title="Preencher Template"
      subtitle={`${template.name} - ${template.category}`}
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
            onClick={handleGeneratePDF}
            disabled={isGenerating}
            className="inline-flex items-center px-3 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Gerando PDF...
              </>
            ) : (
              <>
                <PrinterIcon className="w-4 h-4 mr-2" />
                Gerar PDF para Imprimir
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Template Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start">
            <DocumentCheckIcon className="w-5 h-5 text-blue-600 mt-0.5 mr-3" />
            <div>
              <h3 className="text-sm font-medium text-blue-900">
                Instruções de Preenchimento
              </h3>
              <p className="mt-1 text-sm text-blue-700">
                {template.description || 'Preencha todos os campos obrigatórios marcados com * antes de gerar o PDF.'}
              </p>
              <p className="mt-1 text-xs text-blue-600">
                Campos opcionais podem ser deixados em branco.
              </p>
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">
            Dados do Formulário
          </h3>

          {template.fields.length === 0 ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
              <p className="text-gray-500">Nenhum campo disponível neste template.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {template.fields.map((field, index) => (
                <div key={field.id || index} className="space-y-2">
                  <label className="block text-sm font-medium text-gray-700">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  {renderField(field)}
                  {field.required && (
                    <p className="text-xs text-gray-500">
                      Campo obrigatório
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Info Box */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-sm text-gray-700">
            <strong>Observação:</strong> Ao clicar em "Gerar PDF para Imprimir", um documento profissional será gerado
            e aberto em uma nova aba do navegador. Você poderá visualizar e imprimir o documento diretamente.
            O documento não será salvo no sistema - você pode preencher este formulário quantas vezes precisar.
          </p>
        </div>
      </div>
    </Layout>
  )
}
