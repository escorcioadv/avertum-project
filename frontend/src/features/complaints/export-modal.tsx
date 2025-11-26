import { Dialog, Transition } from '@headlessui/react'
import { ArrowDownTrayIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Fragment, useState } from 'react'
import type React from 'react'
import toast from 'react-hot-toast'

import { LoadingSpinner } from '../../components/ui/loading-spinner'
import { useExportComplaintsData } from '../../hooks/use-complaints'
import type { ComplaintFilters } from '../../types/complaint'

interface ExportModalProps {
  isOpen: boolean
  onClose: () => void
  currentFilters?: ComplaintFilters
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  currentFilters,
}) => {
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv')
  const [includeActions, setIncludeActions] = useState(false)
  const [applyFilters, setApplyFilters] = useState(true)

  const exportMutation = useExportComplaintsData()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const result = await exportMutation.mutateAsync({
        format,
        includeActions,
        filters: applyFilters ? currentFilters : undefined,
      })

      // Download file
      if (result.downloadUrl) {
        const link = document.createElement('a')
        link.href = result.downloadUrl
        link.download = `complaints-${Date.now()}.${format}`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        toast.success('Exportação concluída com sucesso')
        onClose()
      } else {
        toast.error('URL de download não disponível')
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Erro ao exportar dados')
    }
  }

  const handleClose = () => {
    if (!exportMutation.isPending) {
      setFormat('csv')
      setIncludeActions(false)
      setApplyFilters(true)
      onClose()
    }
  }

  const hasFilters = currentFilters && Object.keys(currentFilters).some(
    (key) => currentFilters[key as keyof ComplaintFilters] !== undefined
  )

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={handleClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                      <ArrowDownTrayIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                    <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-white">
                      Exportar Reclamações
                    </Dialog.Title>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={exportMutation.isPending}
                    className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 disabled:opacity-50"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Escolha o formato e opções de exportação dos dados
                </p>

                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    {/* Format Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                        Formato
                      </label>
                      <div className="space-y-2">
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="format"
                            value="csv"
                            checked={format === 'csv'}
                            onChange={(e) => setFormat(e.target.value as 'csv' | 'xlsx')}
                            className="h-4 w-4 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600"
                            disabled={exportMutation.isPending}
                          />
                          <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">
                            CSV (Compatível com Excel)
                          </span>
                        </label>
                        <label className="flex items-center cursor-pointer">
                          <input
                            type="radio"
                            name="format"
                            value="xlsx"
                            checked={format === 'xlsx'}
                            onChange={(e) => setFormat(e.target.value as 'csv' | 'xlsx')}
                            className="h-4 w-4 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600"
                            disabled={exportMutation.isPending}
                          />
                          <span className="ml-3 text-sm text-gray-700 dark:text-gray-300">
                            XLSX (Excel nativo)
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Options */}
                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                        Opções
                      </label>
                      <div className="space-y-3">
                        <label className="flex items-start cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeActions}
                            onChange={(e) => setIncludeActions(e.target.checked)}
                            className="h-4 w-4 mt-0.5 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded"
                            disabled={exportMutation.isPending}
                          />
                          <div className="ml-3">
                            <span className="text-sm text-gray-700 dark:text-gray-300">
                              Incluir histórico de ações
                            </span>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              Adiciona todas as ações e comentários de cada reclamação
                            </p>
                          </div>
                        </label>

                        <label className="flex items-start cursor-pointer">
                          <input
                            type="checkbox"
                            checked={applyFilters}
                            onChange={(e) => setApplyFilters(e.target.checked)}
                            className="h-4 w-4 mt-0.5 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded"
                            disabled={exportMutation.isPending || !hasFilters}
                          />
                          <div className="ml-3">
                            <span className="text-sm text-gray-700 dark:text-gray-300">
                              Aplicar filtros atuais
                            </span>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                              {hasFilters
                                ? 'Exporta apenas as reclamações filtradas'
                                : 'Nenhum filtro aplicado no momento'}
                            </p>
                          </div>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={exportMutation.isPending}
                      className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={exportMutation.isPending}
                      className="px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center"
                    >
                      {exportMutation.isPending && <LoadingSpinner size="sm" className="mr-2" />}
                      {exportMutation.isPending ? 'Exportando...' : 'Exportar'}
                    </button>
                  </div>
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
