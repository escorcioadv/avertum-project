import { Dialog, Transition } from '@headlessui/react'
import { UserIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Fragment, useState } from 'react'
import type React from 'react'
import toast from 'react-hot-toast'

import { LoadingSpinner } from '../../components/ui/loading-spinner'
import { useBulkComplaintAction } from '../../hooks/use-complaints'
import { useTeamMembers } from '../../hooks/use-users'

interface BulkAssignModalProps {
  isOpen: boolean
  onClose: () => void
  selectedIds: string[]
  onSuccess: () => void
}

export const BulkAssignModal: React.FC<BulkAssignModalProps> = ({
  isOpen,
  onClose,
  selectedIds,
  onSuccess,
}) => {
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>('')
  const { data: teamMembers, isLoading: isLoadingTeam } = useTeamMembers()
  const bulkActionMutation = useBulkComplaintAction()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedAssigneeId && selectedAssigneeId !== '') {
      toast.error('Selecione um responsável')
      return
    }

    try {
      await bulkActionMutation.mutateAsync({
        complaintIds: selectedIds,
        action: 'assign',
        value: selectedAssigneeId,
      })

      toast.success(
        `${selectedIds.length} reclamação(ões) ${selectedAssigneeId ? 'atribuída(s)' : 'desatribuída(s)'} com sucesso`
      )
      onSuccess()
      onClose()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Erro ao atribuir reclamações')
    }
  }

  const handleClose = () => {
    if (!bulkActionMutation.isPending) {
      setSelectedAssigneeId('')
      onClose()
    }
  }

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
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                      <UserIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-white">
                      Atribuir em Lote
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
                  Atribuir {selectedIds.length} reclamação(ões) selecionada(s) para um responsável
                </p>

                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="assignee"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Responsável
                      </label>

                      {isLoadingTeam ? (
                        <div className="flex justify-center py-8">
                          <LoadingSpinner size="md" />
                        </div>
                      ) : (
                        <select
                          id="assignee"
                          value={selectedAssigneeId}
                          onChange={(e) => setSelectedAssigneeId(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          disabled={bulkActionMutation.isPending}
                        >
                          <option value="">Selecione um responsável</option>
                          <option value="">--- Remover atribuição ---</option>
                          {teamMembers?.map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name} ({member.email})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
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
                      disabled={bulkActionMutation.isPending || isLoadingTeam}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center"
                    >
                      {bulkActionMutation.isPending && (
                        <LoadingSpinner size="sm" className="mr-2" />
                      )}
                      {bulkActionMutation.isPending ? 'Atribuindo...' : 'Atribuir'}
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
