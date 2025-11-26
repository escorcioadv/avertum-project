import { Dialog, Transition } from '@headlessui/react'
import {
  LockClosedIcon,
  LockOpenIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline'
import { Fragment, useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import type { Tenant } from '../../../services/tenant-api'
import { grantManualAccess, revokeManualAccess } from '../../../services/manual-access-service'

interface ManualAccessModalProps {
  isOpen: boolean
  onClose: () => void
  tenant: Tenant | null
  onSuccess: () => void
}

export const ManualAccessModal = ({
  isOpen,
  onClose,
  tenant,
  onSuccess,
}: ManualAccessModalProps) => {
  const [reason, setReason] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setReason('')
    }
  }, [isOpen])

  if (!tenant) return null

  const isGrantMode = !tenant.manualAccessGranted
  const charCount = reason.trim().length
  const isReasonValid = charCount >= 20 && charCount <= 500

  const handleGrant = async () => {
    if (!isReasonValid) {
      toast.error('A justificativa deve ter entre 20 e 500 caracteres')
      return
    }

    setIsLoading(true)
    try {
      await grantManualAccess(tenant.id, reason.trim())
      toast.success('Acesso manual liberado com sucesso')
      onSuccess()
    } catch (error) {
      console.error('Erro ao liberar acesso manual:', error)
      toast.error('Erro ao liberar acesso manual')
    } finally {
      setIsLoading(false)
    }
  }

  const handleRevoke = async () => {
    setIsLoading(true)
    try {
      await revokeManualAccess(tenant.id)
      toast.success('Acesso manual revogado com sucesso')
      onSuccess()
    } catch (error) {
      console.error('Erro ao revogar acesso manual:', error)
      toast.error('Erro ao revogar acesso manual')
    } finally {
      setIsLoading(false)
    }
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog
        as="div"
        className="relative z-50"
        onClose={isLoading ? () => {} : onClose}
        aria-labelledby="manual-access-modal-title"
        aria-describedby="manual-access-modal-description"
      >
        {/* Backdrop with blur */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/30 backdrop-blur-sm" aria-hidden="true" />
        </Transition.Child>

        {/* Modal positioning */}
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
              <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-2xl transition-all border border-gray-200 dark:border-gray-700">
                {/* Header */}
                <div className="flex items-start gap-4 mb-6">
                  <div
                    className={`flex-shrink-0 rounded-full p-3 ${
                      isGrantMode
                        ? 'bg-yellow-100 dark:bg-yellow-900/20'
                        : 'bg-red-100 dark:bg-red-900/20'
                    }`}
                    aria-hidden="true"
                  >
                    {isGrantMode ? (
                      <LockOpenIcon
                        className="h-6 w-6 text-yellow-600 dark:text-yellow-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <LockClosedIcon
                        className="h-6 w-6 text-red-600 dark:text-red-400"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="flex-1">
                    <Dialog.Title
                      id="manual-access-modal-title"
                      as="h3"
                      className="text-lg font-semibold leading-6 text-gray-900 dark:text-white"
                    >
                      {isGrantMode ? 'Liberar Acesso Manual' : 'Revogar Acesso Manual'}
                    </Dialog.Title>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                      Tenant: <span className="font-medium">{tenant.name}</span>
                    </p>
                  </div>
                </div>

                {/* Content */}
                <div id="manual-access-modal-description" className="mt-4">
                  {isGrantMode ? (
                    // GRANT MODE
                    <div className="space-y-4">
                      {/* Info Alert */}
                      <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-4">
                        <div className="flex">
                          <div className="flex-shrink-0">
                            <InformationCircleIcon
                              className="h-5 w-5 text-blue-400"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="ml-3">
                            <p className="text-sm text-blue-700 dark:text-blue-300">
                              A liberação manual permite que o tenant acesse o sistema mesmo com
                              pagamento pendente. Use apenas em casos excepcionais.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Reason Input */}
                      <div>
                        <label
                          htmlFor="reason"
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                        >
                          Justificativa <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          id="reason"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-yellow-500 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                          placeholder="Ex: Cliente parceiro estratégico - acesso vitalício conforme acordo comercial de 15/01/2025 assinado pelo CEO..."
                          rows={4}
                          maxLength={500}
                          disabled={isLoading}
                          aria-required="true"
                          aria-describedby="reason-help"
                        />
                        <div
                          id="reason-help"
                          className="mt-2 flex items-center justify-between text-xs"
                        >
                          <span
                            className={
                              charCount < 20
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-gray-500 dark:text-gray-400'
                            }
                          >
                            Mínimo: 20 caracteres
                          </span>
                          <span
                            className={
                              charCount > 500
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : 'text-gray-500 dark:text-gray-400'
                            }
                          >
                            {charCount}/500
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // REVOKE MODE
                    <div className="space-y-4">
                      {/* Warning Alert */}
                      <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4">
                        <div className="flex">
                          <div className="flex-shrink-0">
                            <ExclamationTriangleIcon
                              className="h-5 w-5 text-red-400"
                              aria-hidden="true"
                            />
                          </div>
                          <div className="ml-3">
                            <p className="text-sm text-red-700 dark:text-red-300">
                              Tem certeza que deseja revogar o acesso manual? O tenant voltará a
                              ser bloqueado se estiver com pagamento pendente.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Current Info */}
                      <div className="rounded-lg bg-gray-50 dark:bg-gray-700/50 p-4 space-y-3">
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                          Informações Atuais
                        </h4>

                        <div className="space-y-2 text-sm">
                          <div>
                            <span className="text-gray-600 dark:text-gray-400">Liberado por:</span>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {tenant.manualAccessGrantor?.name || 'N/A'}
                            </p>
                            {tenant.manualAccessGrantor?.email && (
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {tenant.manualAccessGrantor.email}
                              </p>
                            )}
                          </div>

                          <div>
                            <span className="text-gray-600 dark:text-gray-400">Data:</span>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {formatDate(tenant.manualAccessGrantedAt)}
                            </p>
                          </div>

                          <div>
                            <span className="text-gray-600 dark:text-gray-400">Motivo:</span>
                            <p className="font-medium text-gray-900 dark:text-white mt-1 whitespace-pre-wrap">
                              {tenant.manualAccessReason || 'N/A'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-6 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={onClose}
                    disabled={isLoading}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className={`inline-flex justify-center items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      isGrantMode
                        ? 'bg-yellow-600 hover:bg-yellow-700 focus-visible:ring-yellow-500'
                        : 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-500'
                    }`}
                    onClick={isGrantMode ? handleGrant : handleRevoke}
                    disabled={isLoading || (isGrantMode && !isReasonValid)}
                    aria-label={isGrantMode ? 'Confirmar liberação' : 'Confirmar revogação'}
                  >
                    {isLoading ? (
                      <>
                        <svg
                          className="animate-spin h-4 w-4 text-white"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        <span>Processando...</span>
                      </>
                    ) : (
                      <>
                        {isGrantMode ? (
                          <>
                            <LockOpenIcon className="h-4 w-4" aria-hidden="true" />
                            <span>Confirmar Liberação</span>
                          </>
                        ) : (
                          <>
                            <LockClosedIcon className="h-4 w-4" aria-hidden="true" />
                            <span>Revogar Acesso</span>
                          </>
                        )}
                      </>
                    )}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
