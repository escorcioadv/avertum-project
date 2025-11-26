import { Dialog, Transition } from '@headlessui/react'
import {
  ClockIcon,
  DocumentTextIcon,
  PaperClipIcon,
  UserIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  PrinterIcon,
} from '@heroicons/react/24/outline'
import { Fragment, useEffect, useState } from 'react'
import { useComplaint } from '../../hooks/use-complaints'
import { formatPhone } from '../../utils/formatters'
import { WhatsAppButton } from '../../components/ui/whatsapp-button'
import { AssigneeAvatar } from './components/assignee-avatar'
import { SLAStatusBadge } from './components/sla-status-badge'
import { PrintPreviewModal } from './print-preview-modal'
import { useAuth } from '../../contexts/auth-context'

interface ComplaintDetailModalProps {
  complaintId: string | null
  isOpen: boolean
  onClose: () => void
}

export const ComplaintDetailModal: React.FC<ComplaintDetailModalProps> = ({
  complaintId,
  isOpen,
  onClose,
}) => {
  const { data: complaint, isLoading } = useComplaint(complaintId ?? '')
  const [showPhoneAlert, setShowPhoneAlert] = useState(false)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false)
  const { user, tenant } = useAuth()

  // Debug logs
  useEffect(() => {
    if (complaintId) {
      console.log('[ComplaintDetailModal] Estado:', {
        complaintId,
        isLoading,
        hasData: !!complaint,
        title: complaint?.title,
        descriptionLength: complaint?.description?.length,
        descriptionPreview: complaint?.description?.substring(0, 100),
      })
    }
  }, [complaintId, complaint, isLoading])

  if (!complaintId) return null

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <Transition show={isOpen} as={Fragment}>
      <Dialog onClose={onClose} className="relative z-50">
        {/* Backdrop */}
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/30 backdrop-blur-sm" />
        </Transition.Child>

        {/* Modal Panel */}
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-4xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 shadow-xl transition-all">
                {/* Header (sticky) */}
                <div className="sticky top-0 z-10 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-sm font-mono text-gray-500 dark:text-gray-400">
                          {complaint?.protocol}
                        </span>
                        {complaint && <SLAStatusBadge complaint={complaint} size="md" />}
                      </div>
                      <Dialog.Title className="text-xl font-semibold text-gray-900 dark:text-white">
                        {complaint?.description.substring(0, 100) || complaint?.title || 'Sem descrição'}
                      </Dialog.Title>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Botão de Impressão - Apenas para usuários administrativos (não pacientes) */}
                      {user && user.role !== 'PACIENTE' && user.role !== 'paciente' && complaint && (
                        <button
                          onClick={() => setIsPrintModalOpen(true)}
                          className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                          aria-label="Imprimir reclamação"
                          title="Imprimir reclamação completa"
                        >
                          <PrinterIcon className="h-4 w-4" />
                          <span className="hidden sm:inline">Imprimir</span>
                        </button>
                      )}
                      <button
                        onClick={onClose}
                        className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        aria-label="Fechar modal"
                      >
                        <XMarkIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Scrollable Content */}
                <div className="max-h-[calc(100vh-200px)] overflow-y-auto px-6 py-6 space-y-6">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="space-y-3 w-full max-w-md">
                        <div className="animate-pulse h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
                        <div className="animate-pulse h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
                        <div className="animate-pulse h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                      </div>
                    </div>
                  ) : !complaint ? (
                    <div className="text-center py-12">
                      <p className="text-sm text-red-500 dark:text-red-400">
                        Reclamação não encontrada (ID: {complaintId})
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Patient Info Section */}
                      <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                          <UserIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          Informações do Paciente
                        </h3>
                        <dl className="grid grid-cols-2 gap-3">
                          <div>
                            <dt className="text-xs text-gray-600 dark:text-gray-400">Nome:</dt>
                            <dd className="text-sm font-medium text-gray-900 dark:text-white">
                              {complaint.patientName}
                            </dd>
                          </div>
                          {complaint.patientEmail && (
                            <div>
                              <dt className="text-xs text-gray-600 dark:text-gray-400">Email:</dt>
                              <dd className="text-sm font-medium text-gray-900 dark:text-white">
                                {complaint.patientEmail}
                              </dd>
                            </div>
                          )}
                          <div className="col-span-2">
                            <dt className="text-xs text-gray-600 dark:text-gray-400 mb-1">Telefone:</dt>
                            <dd className="flex items-center gap-2">
                              <span className="text-sm font-medium text-gray-900 dark:text-white">
                                {complaint.patientPhone
                                  ? formatPhone(complaint.patientPhone)
                                  : 'Não cadastrado'}
                              </span>
                              <WhatsAppButton
                                phone={complaint.patientPhone || ''}
                                message={`Olá! Em relação à reclamação ${complaint.protocol}...`}
                                size="sm"
                                onMissingPhone={() => setShowPhoneAlert(true)}
                              />
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {/* Complaint Details Section */}
                      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                          <DocumentTextIcon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                          Descrição Completa
                        </h3>
                        <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                          {complaint.description}
                        </p>

                        <div className="mt-4 grid grid-cols-2 gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                          <div>
                            <dt className="text-xs text-gray-600 dark:text-gray-400">Tipo:</dt>
                            <dd className="text-sm font-medium text-gray-900 dark:text-white">
                              {complaint.type}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-gray-600 dark:text-gray-400">
                              Prioridade:
                            </dt>
                            <dd className="text-sm font-medium text-gray-900 dark:text-white">
                              {complaint.priority}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-gray-600 dark:text-gray-400">Status:</dt>
                            <dd className="text-sm font-medium text-gray-900 dark:text-white">
                              {complaint.status}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-gray-600 dark:text-gray-400">Criado em:</dt>
                            <dd className="text-sm font-medium text-gray-900 dark:text-white">
                              {formatDateTime(complaint.createdAt)}
                            </dd>
                          </div>
                          {complaint.slaDeadline && (
                            <div>
                              <dt className="text-xs text-gray-600 dark:text-gray-400">
                                Prazo SLA:
                              </dt>
                              <dd className="text-sm font-medium text-gray-900 dark:text-white">
                                {formatDateTime(complaint.slaDeadline)}
                              </dd>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Assignment Section */}
                      {complaint.assigneeName && (
                        <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                            Responsável
                          </h3>
                          <AssigneeAvatar assigneeName={complaint.assigneeName} size="lg" />
                        </div>
                      )}

                      {/* Attachments Section */}
                      {complaint.attachments && complaint.attachments.length > 0 && (
                        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                            <PaperClipIcon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                            Anexos ({complaint.attachments.length})
                          </h3>
                          <div className="space-y-2">
                            {complaint.attachments.map((attachment) => (
                              <div
                                key={attachment.id}
                                className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-900/50"
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <PaperClipIcon className="h-4 w-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                                  <span className="text-sm text-gray-700 dark:text-gray-300 truncate">
                                    {attachment.originalName}
                                  </span>
                                </div>
                                <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                                  {(attachment.size / 1024).toFixed(1)} KB
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Timeline Section - FULL TIMELINE */}
                      {complaint.actions && complaint.actions.length > 0 && (
                        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                              <ClockIcon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                              Timeline Completa ({complaint.actions.length} eventos)
                            </h3>
                          </div>

                          <div className="p-4 max-h-96 overflow-y-auto">
                            <ol className="relative border-l border-gray-200 dark:border-gray-700 ml-3 space-y-4">
                              {complaint.actions.map((action) => (
                                <li key={action.id} className="ml-6">
                                  <span className="absolute flex items-center justify-center w-6 h-6 bg-blue-100 dark:bg-blue-900 rounded-full -left-3 ring-8 ring-white dark:ring-gray-800">
                                    <div className="w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full" />
                                  </span>
                                  <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                    <div className="flex items-center justify-between mb-1">
                                      <span className="text-xs font-medium text-gray-900 dark:text-white">
                                        {action.type.replace('_', ' ')}
                                      </span>
                                      <time className="text-xs text-gray-500 dark:text-gray-400">
                                        {formatDateTime(action.createdAt)}
                                      </time>
                                    </div>
                                    {action.message && (
                                      <p className="text-sm text-gray-700 dark:text-gray-300">
                                        {action.message}
                                      </p>
                                    )}
                                    {action.userName && (
                                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        Por: {action.userName}
                                      </p>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ol>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>

        {/* Phone Alert Modal */}
        <Transition show={showPhoneAlert} as={Fragment}>
          <Dialog
            onClose={() => setShowPhoneAlert(false)}
            className="relative z-[60]"
          >
            {/* Backdrop */}
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
            </Transition.Child>

            {/* Alert Panel */}
            <div className="fixed inset-0 overflow-y-auto">
              <div className="flex min-h-full items-center justify-center p-4">
                <Transition.Child
                  as={Fragment}
                  enter="ease-out duration-300"
                  enterFrom="opacity-0 scale-95"
                  enterTo="opacity-100 scale-100"
                  leave="ease-in duration-200"
                  leaveFrom="opacity-100 scale-100"
                  leaveTo="opacity-0 scale-95"
                >
                  <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 shadow-xl transition-all">
                    <div className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="flex-shrink-0 flex items-center justify-center w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-full">
                          <ExclamationTriangleIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                        </div>
                        <div className="flex-1">
                          <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                            Telefone não cadastrado
                          </Dialog.Title>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Este paciente não possui telefone cadastrado.
                          </p>
                        </div>
                      </div>
                      <div className="mt-6 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowPhoneAlert(false)}
                          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800"
                        >
                          Entendi
                        </button>
                      </div>
                    </div>
                  </Dialog.Panel>
                </Transition.Child>
              </div>
            </div>
          </Dialog>
        </Transition>

        {/* Print Preview Modal */}
        {complaint && (
          <PrintPreviewModal
            isOpen={isPrintModalOpen}
            onClose={() => setIsPrintModalOpen(false)}
            complaint={complaint}
            tenantName={tenant?.name}
          />
        )}
      </Dialog>
    </Transition>
  )
}
