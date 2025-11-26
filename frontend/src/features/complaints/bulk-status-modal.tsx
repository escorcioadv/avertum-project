import { Dialog, Transition } from '@headlessui/react'
import { CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Fragment, useState } from 'react'
import type React from 'react'
import toast from 'react-hot-toast'

import { LoadingSpinner } from '../../components/ui/loading-spinner'
import { ConfirmDialog } from '../../components/ui/confirm-dialog'
import { useBulkComplaintAction } from '../../hooks/use-complaints'
import { ComplaintStatus } from '../../types/complaint'

interface BulkStatusModalProps {
  isOpen: boolean
  onClose: () => void
  selectedIds: string[]
  onSuccess: () => void
}

const statusOptions = [
  { value: ComplaintStatus.ABERTA, label: 'Aberta', color: 'bg-blue-100 text-blue-800' },
  { value: ComplaintStatus.EM_ANALISE, label: 'Em Análise', color: 'bg-yellow-100 text-yellow-800' },
  { value: ComplaintStatus.RESOLVIDA, label: 'Resolvida', color: 'bg-green-100 text-green-800' },
  { value: ComplaintStatus.ENCERRADA, label: 'Encerrada', color: 'bg-gray-100 text-gray-800' },
]

export const BulkStatusModal: React.FC<BulkStatusModalProps> = ({
  isOpen,
  onClose,
  selectedIds,
  onSuccess,
}) => {
  const [selectedStatus, setSelectedStatus] = useState<string>('')
  const [showConfirm, setShowConfirm] = useState(false)
  const bulkActionMutation = useBulkComplaintAction()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedStatus) {
      toast.error('Selecione um status')
      return
    }

    setShowConfirm(true)
  }

  const handleConfirm = async () => {
    try {
      await bulkActionMutation.mutateAsync({
        complaintIds: selectedIds,
        action: 'status',
        value: selectedStatus,
      })

      toast.success(`${selectedIds.length} reclamação(ões) atualizada(s) com sucesso`)
      onSuccess()
      setSelectedStatus('')
      onClose()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Erro ao alterar status das reclamações')
    }
  }

  const handleClose = () => {
    if (!bulkActionMutation.isPending) {
      setSelectedStatus('')
      onClose()
    }
  }

  return (
    <>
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
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                      <CheckCircleIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-white">
                      Alterar Status em Lote
                    </Dialog.Title>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={bulkActionMutation.isPending}
                    className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 disabled:opacity-50"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                  Alterar o status de {selectedIds.length} reclamação(ões) selecionada(s)
                </p>

                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="status"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Novo Status
                      </label>

                      <select
                        id="status"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        disabled={bulkActionMutation.isPending}
                      >
                        <option value="">Selecione um status</option>
                        {statusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedStatus && (
                      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                          Preview do novo status:
                        </p>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            statusOptions.find((s) => s.value === selectedStatus)?.color
                          }`}
                        >
                          {statusOptions.find((s) => s.value === selectedStatus)?.label}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={bulkActionMutation.isPending}
                      className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!selectedStatus || bulkActionMutation.isPending}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center"
                    >
                      {bulkActionMutation.isPending && (
                        <LoadingSpinner size="sm" className="mr-2" />
                      )}
                      {bulkActionMutation.isPending ? 'Alterando...' : 'Alterar Status'}
                    </button>
                  </div>
                </form>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>

    <ConfirmDialog
      isOpen={showConfirm}
      onClose={() => setShowConfirm(false)}
      onConfirm={handleConfirm}
      title="Confirmar Alteração em Lote"
      message={`Tem certeza que deseja alterar o status de ${selectedIds.length} reclamação(ões) para "${statusOptions.find((s) => s.value === selectedStatus)?.label}"? Esta ação não pode ser desfeita.`}
      confirmText="Sim, alterar"
      cancelText="Cancelar"
      variant="warning"
      isLoading={bulkActionMutation.isPending}
    />
  </>
  )
}
