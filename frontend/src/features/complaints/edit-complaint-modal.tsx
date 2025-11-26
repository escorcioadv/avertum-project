import { Dialog, Transition } from '@headlessui/react'
import { PencilIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Fragment, useEffect, useState } from 'react'
import type React from 'react'
import toast from 'react-hot-toast'

import { LoadingSpinner } from '../../components/ui/loading-spinner'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select'
import { useUpdateComplaint } from '../../hooks/use-complaints'
import { useTeamMembers } from '../../hooks/use-users'
import type { Complaint } from '../../types/complaint'
import { ComplaintPriority, ComplaintStatus } from '../../types/complaint'

interface EditComplaintModalProps {
  isOpen: boolean
  onClose: () => void
  complaint: Complaint
  onSuccess: () => void
}

const statusOptions = [
  { value: ComplaintStatus.ABERTA, label: 'Aberta' },
  { value: ComplaintStatus.EM_ANALISE, label: 'Em Análise' },
  { value: ComplaintStatus.RESOLVIDA, label: 'Resolvida' },
  { value: ComplaintStatus.ENCERRADA, label: 'Encerrada' },
]

const priorityOptions = [
  { value: ComplaintPriority.BAIXA, label: 'Baixa' },
  { value: ComplaintPriority.MEDIA, label: 'Média' },
  { value: ComplaintPriority.ALTA, label: 'Alta' },
  { value: ComplaintPriority.URGENTE, label: 'Urgente' },
]

export const EditComplaintModal: React.FC<EditComplaintModalProps> = ({
  isOpen,
  onClose,
  complaint,
  onSuccess,
}) => {
  const [status, setStatus] = useState(complaint.status)
  const [priority, setPriority] = useState(complaint.priority)
  const [title, setTitle] = useState(complaint.title || '')
  const [assigneeId, setAssigneeId] = useState(complaint.assigneeId || 'UNASSIGNED')

  const { data: teamMembers, isLoading: isLoadingTeam } = useTeamMembers()
  const updateMutation = useUpdateComplaint()

  // Reset form when complaint changes
  useEffect(() => {
    setStatus(complaint.status)
    setPriority(complaint.priority)
    setTitle(complaint.title || '')
    setAssigneeId(complaint.assigneeId || 'UNASSIGNED')
  }, [complaint])

  const hasChanges =
    status !== complaint.status ||
    priority !== complaint.priority ||
    title !== (complaint.title || '') ||
    (assigneeId === 'UNASSIGNED' ? '' : assigneeId) !== (complaint.assigneeId || '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!hasChanges) {
      toast.error('Nenhuma alteração foi feita')
      return
    }

    try {
      await updateMutation.mutateAsync({
        complaintId: complaint.id,
        data: {
          status,
          priority,
          title: title || undefined,
          assigneeId: assigneeId === 'UNASSIGNED' ? undefined : (assigneeId || undefined),
        },
      })

      toast.success('Reclamação atualizada com sucesso')
      onSuccess()
      onClose()
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Erro ao atualizar reclamação')
    }
  }

  const handleClose = () => {
    if (!updateMutation.isPending) {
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
              <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                      <PencilIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <Dialog.Title className="text-lg font-medium text-gray-900 dark:text-white">
                        Editar Reclamação
                      </Dialog.Title>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Protocolo: {complaint.protocol}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={updateMutation.isPending}
                    className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 disabled:opacity-50"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <form onSubmit={handleSubmit}>
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="title"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Título
                      </label>
                      <input
                        type="text"
                        id="title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        disabled={updateMutation.isPending}
                        placeholder="Título da reclamação (opcional)"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="status"
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                        >
                          Status
                        </label>
                        <Select value={status} onValueChange={(value) => setStatus(value as ComplaintStatus)} disabled={updateMutation.isPending}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {statusOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <label
                          htmlFor="priority"
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                        >
                          Prioridade
                        </label>
                        <Select value={priority} onValueChange={(value) => setPriority(value as ComplaintPriority)} disabled={updateMutation.isPending}>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {priorityOptions.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="assignee"
                        className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                      >
                        Responsável
                      </label>
                      {isLoadingTeam ? (
                        <div className="flex justify-center py-4">
                          <LoadingSpinner size="sm" />
                        </div>
                      ) : (
                        <Select value={assigneeId} onValueChange={setAssigneeId} disabled={updateMutation.isPending}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Não atribuído" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="UNASSIGNED">Não atribuído</SelectItem>
                            {teamMembers?.map((member) => (
                              <SelectItem key={member.id} value={member.id}>
                                {member.name} ({member.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={updateMutation.isPending}
                      className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={!hasChanges || updateMutation.isPending || isLoadingTeam}
                      className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center"
                    >
                      {updateMutation.isPending && <LoadingSpinner size="sm" className="mr-2" />}
                      {updateMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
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
