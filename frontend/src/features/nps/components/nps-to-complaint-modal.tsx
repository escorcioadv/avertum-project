import { useState } from 'react'
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type React from 'react'

import { npsService } from '../../../services'
import type { NPSResponse } from '../../../types'
import { getNPSCategory, NPS_CATEGORY_CONFIG } from '../../../types'

interface NPSToComplaintModalProps {
  response: NPSResponse
  onClose: () => void
  onSuccess?: (complaintId: string) => void
}

export const NPSToComplaintModal: React.FC<NPSToComplaintModalProps> = ({
  response,
  onClose,
  onSuccess,
}) => {
  const [isConverting, setIsConverting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [complaintId, setComplaintId] = useState<string | null>(null)

  const category = getNPSCategory(response.score)
  const categoryConfig = NPS_CATEGORY_CONFIG[category]

  const handleConvert = async () => {
    if (isConverting || success) return

    setIsConverting(true)
    setError(null)

    try {
      const result = await npsService.convertToComplaint(response.id)
      setComplaintId(result.complaintId)
      setSuccess(true)

      if (onSuccess) {
        onSuccess(result.complaintId)
      }
    } catch (err) {
      console.error('Error converting NPS to complaint:', err)
      setError(
        err instanceof Error
          ? err.message
          : 'Erro inesperado ao criar reclamação. Tente novamente.'
      )
    } finally {
      setIsConverting(false)
    }
  }

  const handleViewComplaint = () => {
    if (complaintId) {
      // Navigate to the complaint detail page
      window.location.href = `/dashboard/reclamacoes/${complaintId}`
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal */}
        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
          {/* Header */}
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-3">
                <div
                  className="flex items-center justify-center w-12 h-12 rounded-full text-white font-bold text-lg"
                  style={{ backgroundColor: categoryConfig.color }}
                >
                  {response.score}
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900">
                    Converter NPS em Reclamação
                  </h3>
                  <p className="text-sm text-gray-600">
                    Transformar feedback negativo em processo de melhoria
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="px-4 pb-4 sm:px-6 sm:pb-6">
            {success ? (
              // Success State
              <div className="text-center py-4">
                <CheckCircleIcon className="mx-auto h-12 w-12 text-green-500 mb-4" />
                <h4 className="text-lg font-medium text-gray-900 mb-2">
                  Reclamação Criada com Sucesso!
                </h4>
                <p className="text-sm text-gray-600 mb-4">
                  O feedback NPS foi convertido em uma reclamação formal e será tratado pela equipe.
                </p>
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                  <p className="text-sm text-green-800">
                    <strong>ID da Reclamação:</strong> {complaintId}
                  </p>
                </div>
              </div>
            ) : (
              // Conversion Form
              <div className="space-y-4">
                {/* Response Details */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-medium text-gray-900 mb-3">Dados do Feedback NPS</h4>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-gray-500">Cliente:</span>
                      <p className="text-gray-900">
                        {response.respondentName || 'Anônimo'}
                      </p>
                    </div>

                    {response.respondentEmail && (
                      <div>
                        <span className="font-medium text-gray-500">Email:</span>
                        <p className="text-gray-900">{response.respondentEmail}</p>
                      </div>
                    )}

                    <div>
                      <span className="font-medium text-gray-500">Nota:</span>
                      <p className="text-gray-900 flex items-center">
                        {response.score}/10
                        <span
                          className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            backgroundColor: categoryConfig.bgColor,
                            color: categoryConfig.color,
                          }}
                        >
                          {categoryConfig.label}
                        </span>
                      </p>
                    </div>

                    <div>
                      <span className="font-medium text-gray-500">Data:</span>
                      <p className="text-gray-900">
                        {format(new Date(response.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                      </p>
                    </div>
                  </div>

                  {response.comment && (
                    <div className="mt-3">
                      <span className="font-medium text-gray-500">Comentário:</span>
                      <p className="text-gray-900 mt-1 text-sm bg-white p-3 rounded border">
                        "{response.comment}"
                      </p>
                    </div>
                  )}
                </div>

                {/* Conversion Info */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start space-x-2">
                    <ExclamationTriangleIcon className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <h4 className="font-medium text-blue-900 mb-1">
                        O que acontecerá após a conversão?
                      </h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Uma reclamação formal será criada no sistema</li>
                        <li>• A equipe será notificada automaticamente</li>
                        <li>• O feedback será incluído na descrição da reclamação</li>
                        <li>• O cliente poderá acompanhar o progresso</li>
                        <li>• Métricas de satisfação serão atualizadas</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Error Display */}
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-start space-x-2">
                      <ExclamationTriangleIcon className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="font-medium text-red-900 mb-1">Erro na Conversão</h4>
                        <p className="text-sm text-red-800">{error}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
            {success ? (
              <>
                <button
                  type="button"
                  onClick={handleViewComplaint}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Ver Reclamação
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Fechar
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleConvert}
                  disabled={isConverting}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-orange-600 text-base font-medium text-white hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500 disabled:opacity-50 disabled:cursor-not-allowed sm:ml-3 sm:w-auto sm:text-sm"
                >
                  {isConverting ? 'Convertendo...' : 'Criar Reclamação'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isConverting}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}