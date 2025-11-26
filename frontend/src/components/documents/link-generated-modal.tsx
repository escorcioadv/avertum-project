import { CheckIcon, ClipboardIcon, QrCodeIcon, XMarkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useState } from 'react'

interface LinkGeneratedModalProps {
  isOpen: boolean
  onClose: () => void
  link: string
  qrCode?: string
  expiresAt: Date
}

export const LinkGeneratedModal: React.FC<LinkGeneratedModalProps> = ({
  isOpen,
  onClose,
  link,
  qrCode,
  expiresAt
}) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Erro ao copiar:', error)
    }
  }

  if (!isOpen) return null

  const formattedExpiry = new Date(expiresAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal */}
        <div className="relative z-50 w-full max-w-lg transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 shadow-xl transition-all">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                <CheckIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Link Gerado com Sucesso!
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Válido até {formattedExpiry}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-500"
            >
              <XMarkIcon className="h-6 w-6" />
            </button>
          </div>

          {/* Content */}
          <div className="space-y-6">
            {/* QR Code */}
            {qrCode && (
              <div className="flex flex-col items-center bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
                <div className="flex items-center gap-2 mb-3">
                  <QrCodeIcon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    QR Code
                  </span>
                </div>
                <img
                  src={qrCode}
                  alt="QR Code do Link"
                  className="w-48 h-48 bg-white p-2 rounded-lg"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 text-center">
                  Escaneie com a câmera do celular
                </p>
              </div>
            )}

            {/* Link URL */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Link de Preenchimento
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={link}
                  readOnly
                  className="flex-1 px-3 py-2.5 text-sm bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="h-4 w-4" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <ClipboardIcon className="h-4 w-4" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <h4 className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">
                Próximos passos:
              </h4>
              <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-1 list-disc list-inside">
                <li>Compartilhe o link ou QR Code com seus clientes</li>
                <li>Eles poderão preencher suas informações online</li>
                <li>Você receberá os documentos preenchidos automaticamente</li>
              </ul>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Concluir
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
