import {
  DocumentTextIcon,
  LinkIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState } from 'react'
import { documentService } from '../../services'
import type {
  DocumentLink,
  UpdateLinkRequest,
} from '../../types'

interface LinkEditorProps {
  link: DocumentLink
  onClose?: () => void
  onSuccess?: (link: DocumentLink) => void
}

export const LinkEditor: React.FC<LinkEditorProps> = ({
  link,
  onClose,
  onSuccess,
}) => {
  const [formData, setFormData] = useState<UpdateLinkRequest>({
    name: link.name,
    description: link.description || '',
    expiresAt: link.expiresAt ? new Date(link.expiresAt).toISOString().slice(0, 16) : '',
    maxSubmissions: link.maxSubmissions || undefined,
    settings: link.settings || {
      allowMultipleSubmissions: false,
      showProgress: true,
      notifyOnSubmission: true,
    },
  })

  const [loading, setLoading] = useState(false)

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name) return

    try {
      setLoading(true)
      const updatedLink = await documentService.updateLink(link.id, formData)
      onSuccess?.(updatedLink)
      onClose?.()
    } catch (error) {
      console.error('Erro ao atualizar link:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <LinkIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Editar Link de Documento</h2>
            </div>
            {onClose && (
              <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <XMarkIcon className="h-6 w-6" />
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Template Info (Read-only) */}
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-md">
            <div className="flex items-start gap-3">
              <DocumentTextIcon className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100">{link.template.name}</p>
                <p className="text-sm text-blue-700 dark:text-blue-300">
                  Template vinculado a este link
                </p>
              </div>
            </div>
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="link-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Nome do Link *
              </label>
              <input
                id="link-name"
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="Ex: Contrato de Tratamento - Janeiro 2024"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                required
              />
            </div>

            <div>
              <label htmlFor="link-expires" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Data de Expiração
              </label>
              <input
                id="link-expires"
                type="datetime-local"
                value={formData.expiresAt}
                onChange={(e) => handleInputChange('expiresAt', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="link-description"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
            >
              Descrição
            </label>
            <textarea
              id="link-description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Descrição opcional do link..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            />
          </div>

          {/* Advanced Settings */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Configurações Avançadas</h3>

            <div className="space-y-4">
              {/* Max Submissions */}
              <div>
                <label
                  htmlFor="link-max-submissions"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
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
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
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
                  <span className="text-sm text-gray-700 dark:text-gray-300">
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
                  <span className="text-sm text-gray-700 dark:text-gray-300">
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
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    Enviar notificação por email a cada submissão
                  </span>
                </label>
              </div>

              {/* Custom Success Message */}
              <div>
                <label
                  htmlFor="link-success-message"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  Mensagem de Sucesso Personalizada
                </label>
                <input
                  id="link-success-message"
                  type="text"
                  value={formData.settings.customSuccessMessage || ''}
                  onChange={(e) => handleSettingsChange('customSuccessMessage', e.target.value)}
                  placeholder="Obrigado! Seu documento foi enviado com sucesso."
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-6 border-t border-gray-200 dark:border-gray-700">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={loading || !formData.name}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
              ) : (
                <LinkIcon className="h-4 w-4" />
              )}
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
