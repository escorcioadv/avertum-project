import React, { useState, useEffect } from 'react'
import {
  XMarkIcon,
  DocumentTextIcon,
  PlusIcon,
  TrashIcon,
  ArrowUpIcon,
  ArrowDownIcon,
} from '@heroicons/react/24/outline'
import type { DocumentTemplate, DocumentField } from '../../types/document'

type TemplateField = DocumentField

interface TemplateEditModalProps {
  template: DocumentTemplate | null
  isOpen: boolean
  onClose: () => void
  onSave: (template: DocumentTemplate) => void
}

const fieldTypes = [
  { value: 'TEXT', label: 'Texto' },
  { value: 'TEXTAREA', label: 'Texto Longo' },
  { value: 'SELECT', label: 'Seleção' },
  { value: 'CHECKBOX', label: 'Checkbox' },
  { value: 'DATE', label: 'Data' },
  { value: 'NUMBER', label: 'Número' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'PHONE', label: 'Telefone' },
]

const categories = [
  'Contratos',
  'Documentos',
  'Formulários',
  'Petições',
  'Procurações',
  'Outros',
]

export const TemplateEditModal: React.FC<TemplateEditModalProps> = ({
  template,
  isOpen,
  onClose,
  onSave,
}) => {
  const [formData, setFormData] = useState<Partial<DocumentTemplate>>({})
  const [activeTab, setActiveTab] = useState<'info' | 'content' | 'fields'>('info')
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (template) {
      setFormData({
        ...template,
        fields: [...template.fields], // Clone array to avoid mutation
      })
    } else {
      // Initialize for new template
      setFormData({
        name: '',
        description: '',
        category: categories[0],
        fields: [],
      })
    }
    setErrors({})
  }, [template])

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.name?.trim()) {
      newErrors.name = 'Nome é obrigatório'
    }

    if (!formData.category?.trim()) {
      newErrors.category = 'Categoria é obrigatória'
    }

    // Validate fields
    formData.fields?.forEach((field, index) => {
      if (!field.name?.trim()) {
        newErrors[`field_${index}_name`] = 'Nome do campo é obrigatório'
      }
      if (!field.label?.trim()) {
        newErrors[`field_${index}_label`] = 'Label do campo é obrigatório'
      }
      if (field.type === 'SELECT' && (!field.options || field.options.length === 0)) {
        newErrors[`field_${index}_options`] = 'Opções são obrigatórias para campos de seleção'
      }
    })

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSave = () => {
    if (!validateForm()) return

    const updatedTemplate: DocumentTemplate = {
      id: template?.id || crypto.randomUUID(),
      tenantId: template?.tenantId || '',
      name: formData.name!,
      description: formData.description || null,
      category: formData.category!,
      version: template?.version || '1.0',
      fields: formData.fields || [],
      pdfUrl: template?.pdfUrl || null,
      isActive: template?.isActive ?? true,
      createdAt: template?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    onSave(updatedTemplate)
    onClose()
  }

  const addField = () => {
    const newField: TemplateField = {
      id: crypto.randomUUID(),
      name: '',
      label: '',
      type: 'TEXT',
      required: false,
      placeholder: '',
      position: { x: 0, y: 0 },
    }

    setFormData(prev => ({
      ...prev,
      fields: [...(prev.fields || []), newField],
    }))
  }

  const updateField = (index: number, updates: Partial<TemplateField>) => {
    setFormData(prev => ({
      ...prev,
      fields: prev.fields?.map((field, i) =>
        i === index ? { ...field, ...updates } : field
      ) || [],
    }))
  }

  const removeField = (index: number) => {
    setFormData(prev => ({
      ...prev,
      fields: prev.fields?.filter((_, i) => i !== index) || [],
    }))
  }

  const moveField = (index: number, direction: 'up' | 'down') => {
    const fields = [...(formData.fields || [])]
    const newIndex = direction === 'up' ? index - 1 : index + 1

    if (newIndex >= 0 && newIndex < fields.length) {
      [fields[index], fields[newIndex]] = [fields[newIndex], fields[index]]
      setFormData(prev => ({ ...prev, fields }))
    }
  }

  const updateFieldOptions = (index: number, optionsText: string) => {
    const options = optionsText.split('\n').filter(option => option.trim())
    updateField(index, { options })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center">
        {/* Backdrop */}
        <div
          className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal */}
        <div className="inline-block w-full max-w-5xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white dark:bg-gray-800 shadow-xl rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-3">
              <DocumentTextIcon className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              <div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {template ? 'Editar Template' : 'Novo Template'}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {template ? 'Edite as informações do template' : 'Crie um novo template de documento'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Tabs */}
          <div className="mt-6">
            <div className="border-b border-gray-200 dark:border-gray-700">
              <nav className="-mb-px flex space-x-8">
                {[
                  { id: 'info', label: 'Informações Básicas' },
                  { id: 'content', label: 'Conteúdo' },
                  { id: 'fields', label: 'Campos do Formulário' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`py-2 px-1 border-b-2 font-medium text-sm ${
                      activeTab === tab.id
                        ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>
          </div>

          {/* Content */}
          <div className="mt-6 max-h-96 overflow-y-auto">
            {/* Info Tab */}
            {activeTab === 'info' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Nome do Template *
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 ${
                        errors.name
                          ? 'border-red-300 dark:border-red-700 focus:ring-red-500 dark:focus:ring-red-400'
                          : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 dark:focus:ring-blue-400'
                      }`}
                      placeholder="Nome do template"
                    />
                    {errors.name && (
                      <p className="mt-1 text-sm text-red-600">{errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Categoria *
                    </label>
                    <select
                      value={formData.category || ''}
                      onChange={(e) => handleInputChange('category', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-1 ${
                        errors.category
                          ? 'border-red-300 dark:border-red-700 focus:ring-red-500 dark:focus:ring-red-400'
                          : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 dark:focus:ring-blue-400'
                      }`}
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                    {errors.category && (
                      <p className="mt-1 text-sm text-red-600">{errors.category}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Descrição
                  </label>
                  <textarea
                    value={formData.description || ''}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400"
                    placeholder="Descrição do template"
                  />
                </div>
              </div>
            )}

            {/* Content Tab */}
            {activeTab === 'content' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Conteúdo do Template
                  </label>
                  <textarea
                    value={formData.content || ''}
                    onChange={(e) => handleInputChange('content', e.target.value)}
                    rows={12}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 font-mono text-sm"
                    placeholder="Digite o conteúdo do template aqui..."
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    Use variáveis como {'{nome}'}, {'{email}'}, etc. para substituição automática
                  </p>
                </div>
              </div>
            )}

            {/* Fields Tab */}
            {activeTab === 'fields' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h4 className="text-lg font-medium text-gray-900 dark:text-white">
                    Campos do Formulário ({formData.fields?.length || 0})
                  </h4>
                  <button
                    type="button"
                    onClick={addField}
                    className="flex items-center gap-2 px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Adicionar Campo
                  </button>
                </div>

                {formData.fields?.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <DocumentTextIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>Nenhum campo adicionado ainda</p>
                    <p className="text-sm">Clique em "Adicionar Campo" para começar</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {formData.fields?.map((field, index) => (
                      <div key={field.id} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 border border-gray-200 dark:border-gray-600">
                        <div className="flex justify-between items-start mb-3">
                          <h5 className="font-medium text-gray-900 dark:text-white">
                            Campo {index + 1}
                          </h5>
                          <div className="flex gap-1">
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => moveField(index, 'up')}
                                className="p-1 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                                title="Mover para cima"
                              >
                                <ArrowUpIcon className="w-4 h-4" />
                              </button>
                            )}
                            {index < (formData.fields?.length || 0) - 1 && (
                              <button
                                type="button"
                                onClick={() => moveField(index, 'down')}
                                className="p-1 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                                title="Mover para baixo"
                              >
                                <ArrowDownIcon className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeField(index)}
                              className="p-1 text-red-400 dark:text-red-500 hover:text-red-600 dark:hover:text-red-400"
                              title="Remover campo"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Nome do Campo *
                            </label>
                            <input
                              type="text"
                              value={field.name}
                              onChange={(e) => updateField(index, { name: e.target.value })}
                              className={`w-full px-2 py-1 text-sm border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 ${
                                errors[`field_${index}_name`]
                                  ? 'border-red-300 dark:border-red-700 focus:ring-red-500 dark:focus:ring-red-400'
                                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 dark:focus:ring-blue-400'
                              }`}
                              placeholder="ex: nome_cliente"
                            />
                            {errors[`field_${index}_name`] && (
                              <p className="mt-1 text-xs text-red-600">
                                {errors[`field_${index}_name`]}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Label *
                            </label>
                            <input
                              type="text"
                              value={field.label}
                              onChange={(e) => updateField(index, { label: e.target.value })}
                              className={`w-full px-2 py-1 text-sm border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 ${
                                errors[`field_${index}_label`]
                                  ? 'border-red-300 dark:border-red-700 focus:ring-red-500 dark:focus:ring-red-400'
                                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 dark:focus:ring-blue-400'
                              }`}
                              placeholder="ex: Nome do Cliente"
                            />
                            {errors[`field_${index}_label`] && (
                              <p className="mt-1 text-xs text-red-600">
                                {errors[`field_${index}_label`]}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Tipo
                            </label>
                            <select
                              value={field.type}
                              onChange={(e) => updateField(index, { type: e.target.value as any })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400"
                            >
                              {fieldTypes.map((type) => (
                                <option key={type.value} value={type.value}>
                                  {type.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Placeholder
                            </label>
                            <input
                              type="text"
                              value={field.placeholder || ''}
                              onChange={(e) => updateField(index, { placeholder: e.target.value })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400"
                              placeholder="Texto de exemplo"
                            />
                          </div>
                        </div>

                        {field.type === 'SELECT' && (
                          <div className="mt-3">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                              Opções (uma por linha) *
                            </label>
                            <textarea
                              value={field.options?.join('\n') || ''}
                              onChange={(e) => updateFieldOptions(index, e.target.value)}
                              rows={3}
                              className={`w-full px-2 py-1 text-sm border rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-1 ${
                                errors[`field_${index}_options`]
                                  ? 'border-red-300 dark:border-red-700 focus:ring-red-500 dark:focus:ring-red-400'
                                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500 dark:focus:ring-blue-400'
                              }`}
                              placeholder="Opção 1&#10;Opção 2&#10;Opção 3"
                            />
                            {errors[`field_${index}_options`] && (
                              <p className="mt-1 text-xs text-red-600">
                                {errors[`field_${index}_options`]}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="mt-3">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) => updateField(index, { required: e.target.checked })}
                              className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                              Campo obrigatório
                            </span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              {template ? 'Salvar Alterações' : 'Criar Template'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}