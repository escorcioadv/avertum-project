import {
  ArrowDownTrayIcon,
  DocumentIcon,
  DocumentTextIcon,
  EyeIcon,
  MagnifyingGlassIcon,
  PhotoIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState } from 'react'

import type { ComplaintAttachment } from '../../types'

interface AttachmentsViewerProps {
  attachments: ComplaintAttachment[]
  isLoading?: boolean
}

const getFileIcon = (mimeType: string) => {
  if (mimeType.startsWith('image/')) {
    return PhotoIcon
  }
  if (mimeType === 'application/pdf') {
    return DocumentTextIcon
  }
  return DocumentIcon
}

const getFileIconColor = (mimeType: string) => {
  if (mimeType.startsWith('image/')) {
    return 'text-green-500'
  }
  if (mimeType === 'application/pdf') {
    return 'text-red-500'
  }
  return 'text-gray-500'
}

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

export const AttachmentsViewer: React.FC<AttachmentsViewerProps> = ({
  attachments,
  isLoading = false,
}) => {
  const [selectedAttachment, setSelectedAttachment] = useState<ComplaintAttachment | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const filteredAttachments = attachments.filter((attachment) =>
    attachment.originalName.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleDownload = (attachment: ComplaintAttachment) => {
    // Create download link
    const link = document.createElement('a')
    link.href = attachment.url
    link.download = attachment.originalName
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handlePreview = (attachment: ComplaintAttachment) => {
    if (attachment.mimeType.startsWith('image/') || attachment.mimeType === 'application/pdf') {
      setSelectedAttachment(attachment)
    } else {
      // For non-previewable files, just download
      handleDownload(attachment)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, _index) => (
          <div
            key={`attachment-loader-${crypto.randomUUID()}`}
            className="flex items-center space-x-4 animate-pulse"
          >
            <div className="w-12 h-12 bg-gray-200 rounded-lg"></div>
            <div className="flex-1">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
              <div className="h-3 bg-gray-200 rounded w-1/2"></div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (!attachments || attachments.length === 0) {
    return (
      <div className="text-center py-8">
        <DocumentIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum anexo</h3>
        <p className="mt-1 text-sm text-gray-500">Esta reclamação não possui arquivos anexados</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      {attachments.length > 3 && (
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <MagnifyingGlassIcon className="h-4 w-4 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Buscar anexos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md text-sm placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
      )}

      {/* Attachments List */}
      <div className="space-y-3">
        {filteredAttachments.map((attachment) => {
          const FileIcon = getFileIcon(attachment.mimeType)
          const iconColor = getFileIconColor(attachment.mimeType)

          return (
            <div
              key={attachment.id}
              className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              {/* File Icon */}
              <div className={`flex-shrink-0 ${iconColor}`}>
                <FileIcon className="h-8 w-8" />
              </div>

              {/* File Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {attachment.originalName}
                </p>
                <div className="flex items-center space-x-2 text-xs text-gray-500">
                  <span>{formatFileSize(attachment.size)}</span>
                  <span>•</span>
                  <span>{formatDate(attachment.createdAt)}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center space-x-2">
                {/* Preview Button */}
                {(attachment.mimeType.startsWith('image/') ||
                  attachment.mimeType === 'application/pdf') && (
                  <button
                    type="button"
                    onClick={() => handlePreview(attachment)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
                    title="Visualizar"
                  >
                    <EyeIcon className="h-5 w-5" />
                  </button>
                )}

                {/* Download Button */}
                <button
                  type="button"
                  onClick={() => handleDownload(attachment)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
                  title="Download"
                >
                  <ArrowDownTrayIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {/* No results */}
      {searchTerm && filteredAttachments.length === 0 && (
        <div className="text-center py-4">
          <p className="text-sm text-gray-500">Nenhum anexo encontrado para "{searchTerm}"</p>
        </div>
      )}

      {/* Preview Modal */}
      {selectedAttachment && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            {/* Background overlay */}
            <button
              type="button"
              className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
              onClick={() => setSelectedAttachment(null)}
              aria-label="Fechar modal"
            />

            {/* Modal */}
            <div className="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full sm:p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900 truncate">
                  {selectedAttachment.originalName}
                </h3>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleDownload(selectedAttachment)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                    title="Download"
                  >
                    <ArrowDownTrayIcon className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAttachment(null)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-md transition-colors"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Preview Content */}
              <div className="max-h-96 overflow-auto">
                {selectedAttachment.mimeType.startsWith('image/') ? (
                  <img
                    src={selectedAttachment.url}
                    alt={selectedAttachment.originalName}
                    className="max-w-full h-auto mx-auto"
                  />
                ) : selectedAttachment.mimeType === 'application/pdf' ? (
                  <iframe
                    src={selectedAttachment.url}
                    className="w-full h-96"
                    title={selectedAttachment.originalName}
                  />
                ) : (
                  <div className="text-center py-8">
                    <DocumentIcon className="mx-auto h-12 w-12 text-gray-400" />
                    <p className="mt-2 text-sm text-gray-500">
                      Visualização não disponível para este tipo de arquivo
                    </p>
                  </div>
                )}
              </div>

              {/* File Info */}
              <div className="mt-4 bg-gray-50 rounded-md p-3">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="font-medium text-gray-500">Tamanho:</dt>
                    <dd className="text-gray-900">{formatFileSize(selectedAttachment.size)}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-gray-500">Tipo:</dt>
                    <dd className="text-gray-900">{selectedAttachment.mimeType}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-gray-500">Enviado em:</dt>
                    <dd className="text-gray-900">{formatDate(selectedAttachment.createdAt)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
