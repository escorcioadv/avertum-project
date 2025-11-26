import {
  DocumentTextIcon,
  LinkIcon,
  TrashIcon,
  UserPlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { documentService } from '../../services'
import type {
  CreateLinkRequest,
  DocumentLink,
  DocumentSignatory,
  DocumentTemplate,
} from '../../types'

interface LinkGeneratorProps {
  templates: DocumentTemplate[]
  onLinkCreated?: (link: DocumentLink) => void
  onClose?: () => void
}

export const LinkGenerator: React.FC<LinkGeneratorProps> = ({
  templates,
  onLinkCreated,
  onClose,
}) => {
  const [formData, setFormData] = useState<CreateLinkRequest>({
    templateId: '',
    name: '',
    description: '',
    expiresAt: '',
    maxSubmissions: undefined,
    requiresSignature: false,
    signatories: [],
    settings: {
      allowMultipleSubmissions: false,
      showProgress: true,
      notifyOnSubmission: true,
    },
  })

  const [loading, setLoading] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null)
  const [newSignatory, setNewSignatory] = useState({
    name: '',
    email: '',
    role: '',
  })

  useEffect(() => {
    if (formData.templateId) {
      const template = templates.find((t) => t.id === formData.templateId)
      setSelectedTemplate(template || null)
    }
  }, [formData.templateId, templates])

  const handleInputChange = (field: string, value: string | number | boolean | undefined) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSettingsChange = (field: string, value: boolean | string) => {
    setFormData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [field]: value,
      },
    }))
  }

  const addSignatory = () => {
    if (!newSignatory.name || !newSignatory.email) return

    const signatory: Omit<DocumentSignatory, 'id' | 'status' | 'signedAt' | 'declinedAt'> = {
      ...newSignatory,
      order: (formData.signatories?.length ?? 0) + 1,
    }

    setFormData((prev) => ({
      ...prev,
      signatories: [...(prev.signatories ?? []), signatory],
    }))

    setNewSignatory({ name: '', email: '', role: '' })
  }

  const removeSignatory = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      signatories: (prev.signatories ?? []).filter((_, i) => i !== index),
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.templateId || !formData.name) return

    try {
      setLoading(true)
      const response = await documentService.createLink(formData)
      onLinkCreated?.(response.link)
      onClose?.()
    } catch (error) {
      console.error('Erro ao criar link:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white rounded-lg shadow-lg max-w-4xl mx-auto">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <LinkIcon className="h-6 w-6 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">Criar Link de Documento</h2>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <XMarkIcon className="h-6 w-6" />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        {/* Template Selection */}
        <div>
          <label htmlFor="template-select" className="block text-sm font-medium text-gray-700 mb-2">
            Template do Documento *
          </label>
          <select
            id="template-select"
            value={formData.templateId}
            onChange={(e) => handleInputChange('templateId', e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            required
          >
            <option value="">Selecione um template</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name} ({template.category})
              </option>
            ))}
          </select>

          {selectedTemplate && (
            <div className="mt-3 p-3 bg-blue-50 rounded-md">
              <div className="flex items-start gap-3">
                <DocumentTextIcon className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-900">{selectedTemplate.name}</p>
                  <p className="text-sm text-blue-700">
                    {selectedTemplate.fields.length} campos • Versão {selectedTemplate.version}
                  </p>
                  {selectedTemplate.description && (
                    <p className="text-sm text-blue-600 mt-1">{selectedTemplate.description}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Basic Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="link-name" className="block text-sm font-medium text-gray-700 mb-2">
              Nome do Link *
            </label>
            <input
              id="link-name"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ex: Contrato de Tratamento - Janeiro 2024"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              required
            />
          </div>

          <div>
            <label htmlFor="link-expires" className="block text-sm font-medium text-gray-700 mb-2">
              Data de Expiração
            </label>
            <input
              id="link-expires"
              type="datetime-local"
              value={formData.expiresAt}
              onChange={(e) => handleInputChange('expiresAt', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="link-description"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            Descrição
          </label>
          <textarea
            id="link-description"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="Descrição opcional do link..."
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Advanced Settings */}
        <div className="border-t border-gray-200 pt-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Configurações Avançadas</h3>

          <div className="space-y-4">
            {/* Max Submissions */}
            <div>
              <label
                htmlFor="link-max-submissions"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Máximo de Submissões
              </label>
              <input
                id="link-max-submissions"
                type="number"
                min="1"
                value={formData.maxSubmissions || ''}
                onChange={(e) =>
                  handleInputChange(
                    'maxSubmissions',
                    e.target.value ? parseInt(e.target.value, 10) : undefined
                  )
                }
                placeholder="Deixe vazio para ilimitado"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-sm text-gray-500 mt-1">
                Limite quantas pessoas podem preencher este formulário
              </p>
            </div>

            {/* Settings Checkboxes */}
            <div className="space-y-3">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.settings.allowMultipleSubmissions}
                  onChange={(e) =>
                    handleSettingsChange('allowMultipleSubmissions', e.target.checked)
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  Permitir múltiplas submissões pela mesma pessoa
                </span>
              </label>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.settings.showProgress}
                  onChange={(e) => handleSettingsChange('showProgress', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  Mostrar barra de progresso no formulário
                </span>
              </label>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.settings.notifyOnSubmission}
                  onChange={(e) => handleSettingsChange('notifyOnSubmission', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  Enviar notificação por email a cada submissão
                </span>
              </label>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.requiresSignature}
                  onChange={(e) => handleInputChange('requiresSignature', e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Requer assinatura digital</span>
              </label>
            </div>

            {/* Custom Success Message */}
            <div>
              <label
                htmlFor="link-success-message"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Mensagem de Sucesso Personalizada
              </label>
              <input
                id="link-success-message"
                type="text"
                value={formData.settings.customSuccessMessage || ''}
                onChange={(e) => handleSettingsChange('customSuccessMessage', e.target.value)}
                placeholder="Obrigado! Seu documento foi enviado com sucesso."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* Digital Signature Setup */}
        {formData.requiresSignature && (
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Configuração de Assinatura</h3>

            {/* Add Signatory */}
            <div className="bg-gray-50 p-4 rounded-lg mb-4">
              <h4 className="text-sm font-medium text-gray-700 mb-3">Adicionar Signatário</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Nome completo"
                  value={newSignatory.name}
                  onChange={(e) => setNewSignatory((prev) => ({ ...prev, name: e.target.value }))}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={newSignatory.email}
                  onChange={(e) => setNewSignatory((prev) => ({ ...prev, email: e.target.value }))}
                  className="px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Cargo/Função"
                    value={newSignatory.role}
                    onChange={(e) => setNewSignatory((prev) => ({ ...prev, role: e.target.value }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={addSignatory}
                    disabled={!newSignatory.name || !newSignatory.email}
                    className="px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    <UserPlusIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Signatories List */}
            {(formData.signatories?.length ?? 0) > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-700">
                  Signatários ({formData.signatories?.length ?? 0})
                </h4>
                {(formData.signatories ?? []).map((signatory, index) => (
                  <div
                    key={`${signatory.email}-${signatory.name}`}
                    className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-md"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full text-sm font-medium">
                        {index + 1}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{signatory.name}</p>
                        <p className="text-sm text-gray-500">{signatory.email}</p>
                        {signatory.role && (
                          <p className="text-sm text-gray-500">{signatory.role}</p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSignatory(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-6 border-t border-gray-200">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={loading || !formData.templateId || !formData.name}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
            ) : (
              <LinkIcon className="h-4 w-4" />
            )}
            Criar Link
          </button>
        </div>
      </form>
    </div>
  )
}
