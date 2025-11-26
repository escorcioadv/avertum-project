import React from 'react'
import {
  XMarkIcon,
  DocumentTextIcon,
  TagIcon,
  CalendarIcon,
  ClockIcon,
} from '@heroicons/react/24/outline'
import type { DocumentTemplate, DocumentField, DocumentFieldType } from '../../types/document'

type TemplateField = DocumentField

interface TemplatePreviewModalProps {
  template: DocumentTemplate | null
  isOpen: boolean
  onClose: () => void
}

const fieldTypeLabels: Record<DocumentFieldType, string> = {
  TEXT: 'Texto',
  TEXTAREA: 'Texto Longo',
  SELECT: 'Seleção',
  CHECKBOX: 'Checkbox',
  DATE: 'Data',
  NUMBER: 'Número',
  EMAIL: 'Email',
  PHONE: 'Telefone',
  FILE: 'Arquivo',
}

export const TemplatePreviewModal: React.FC<TemplatePreviewModalProps> = ({
  template,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !template) return null

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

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
        <div className="inline-block w-full max-w-4xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-200">
            <div className="flex items-center space-x-3">
              <DocumentTextIcon className="w-8 h-8 text-blue-600" />
              <div>
                <h3 className="text-xl font-semibold text-gray-900">
                  Preview do Template
                </h3>
                <p className="text-sm text-gray-500">
                  Visualização completa do template
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Content */}
          <div className="mt-6 space-y-6">
            {/* Template Info */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-lg font-medium text-gray-900 mb-3">
                    {template.name}
                  </h4>
                  {template.description && (
                    <p className="text-gray-600 mb-3">{template.description}</p>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <TagIcon className="w-4 h-4 text-gray-500" />
                      <span className="text-gray-600">Categoria:</span>
                      <span className="font-medium">{template.category}</span>
                    </div>

                    <div className="flex items-center gap-2 text-sm">
                      <DocumentTextIcon className="w-4 h-4 text-gray-500" />
                      <span className="text-gray-600">Versão:</span>
                      <span className="font-medium">v{template.version}</span>
                      <span className="text-gray-400">•</span>
                      <span className="font-medium">{template.fields.length} campo{template.fields.length !== 1 ? 's' : ''}</span>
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

                <div>
                  <div className="flex items-center gap-2 text-sm">
                    <TagIcon className="w-4 h-4 text-gray-500" />
                    <span className="text-gray-600">Status:</span>
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${template.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {template.isActive ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Template Content */}
            {template.content && (
              <div>
                <h5 className="text-lg font-medium text-gray-900 mb-3">Conteúdo do Template</h5>
                <div className="bg-white border border-gray-200 rounded-lg p-4 max-h-64 overflow-y-auto">
                  <div className="prose prose-sm max-w-none">
                    <pre className="whitespace-pre-wrap text-gray-700 text-sm">
                      {template.content}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {/* Template Fields */}
            {template.fields.length > 0 && (
              <div>
                <h5 className="text-lg font-medium text-gray-900 mb-3">
                  Campos do Formulário ({template.fields.length})
                </h5>
                <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <div className="max-h-80 overflow-y-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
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
            <div>
              <h5 className="text-lg font-medium text-gray-900 mb-3">
                Preview do Formulário
              </h5>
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

                        {field.type === 'TEXTAREA' ? (
                          <textarea
                            placeholder={field.placeholder}
                            disabled
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-gray-400 cursor-not-allowed"
                            rows={3}
                          />
                        ) : field.type === 'SELECT' ? (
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
                        ) : field.type === 'CHECKBOX' ? (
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

          {/* Footer */}
          <div className="mt-6 pt-4 border-t border-gray-200 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}