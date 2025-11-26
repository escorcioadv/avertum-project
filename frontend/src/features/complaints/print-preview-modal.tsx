import { Dialog, Transition } from '@headlessui/react'
import { PrinterIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { Fragment, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Complaint } from '../../types/complaint'
import type { ChatMessage } from '../../services/complaint-chat'
import { complaintChatService } from '../../services/complaint-chat'
import { PrintableComplaint } from './printable-complaint'
import { toast } from 'react-hot-toast'

interface PrintPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  complaint: Complaint
  tenantName?: string
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  complaint,
  tenantName,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isPrinting, setIsPrinting] = useState(false)

  // Carregar mensagens ao abrir o modal
  useEffect(() => {
    if (isOpen && complaint?.id) {
      loadMessages()
    }
  }, [isOpen, complaint?.id])

  const loadMessages = async () => {
    try {
      setIsLoadingMessages(true)
      const data = await complaintChatService.getMessages(complaint.id, {
        limit: 1000, // Buscar todas as mensagens para impressão
      })
      setMessages(data.messages || [])
    } catch (error) {
      console.error('Erro ao carregar mensagens:', error)
      toast.error('Erro ao carregar mensagens do chat')
      setMessages([])
    } finally {
      setIsLoadingMessages(false)
    }
  }

  const handlePrint = () => {
    setIsPrinting(true)

    // Pequeno delay para garantir que o estado de impressão seja aplicado
    setTimeout(() => {
      window.print()

      // Resetar estado após impressão
      setTimeout(() => {
        setIsPrinting(false)
      }, 500)
    }, 100)
  }

  return (
    <>
      <Transition show={isOpen} as={Fragment}>
        <Dialog onClose={onClose} className="relative z-[60]">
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
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm no-print" />
          </Transition.Child>

          {/* Modal Panel */}
          <div className="fixed inset-0 overflow-y-auto no-print">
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
                <Dialog.Panel className="w-full max-w-6xl transform overflow-hidden rounded-2xl bg-white shadow-xl transition-all">
                  {/* Header (Não imprime) */}
                  <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-6 py-4 no-print">
                    <div className="flex items-center justify-between">
                      <Dialog.Title className="text-lg font-semibold text-gray-900">
                        Visualizar Impressão - {complaint.protocol}
                      </Dialog.Title>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handlePrint}
                          disabled={isLoadingMessages || isPrinting}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                          aria-label="Imprimir reclamação"
                        >
                          <PrinterIcon className="h-5 w-5" />
                          {isPrinting ? 'Imprimindo...' : 'Imprimir'}
                        </button>
                        <button
                          onClick={onClose}
                          className="rounded-lg p-2 hover:bg-gray-100 transition-colors"
                          aria-label="Fechar preview"
                        >
                          <XMarkIcon className="h-5 w-5 text-gray-500" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Preview Content */}
                  <div className="max-h-[calc(100vh-150px)] overflow-y-auto p-6 bg-gray-50 no-print">
                    {isLoadingMessages ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="text-gray-500">Carregando mensagens do chat...</div>
                      </div>
                    ) : (
                      <div className="bg-white shadow-lg mx-auto" style={{ maxWidth: '210mm' }}>
                        <PrintableComplaint
                          complaint={complaint}
                          messages={messages}
                          tenantName={tenantName}
                        />
                      </div>
                    )}
                  </div>

                  {/* Footer (Não imprime) */}
                  <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex justify-end gap-3 no-print">
                    <button
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handlePrint}
                      disabled={isLoadingMessages || isPrinting}
                      className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                    >
                      <PrinterIcon className="h-4 w-4" />
                      {isPrinting ? 'Imprimindo...' : 'Imprimir'}
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Printable Content (Apenas para impressão) - PORTAL NO BODY */}
      {isOpen && createPortal(
        <div
          className="print-only"
          style={{
            display: 'block',
            visibility: 'visible',
            opacity: 1,
            position: 'absolute',
            left: 0,
            top: 0
          }}
        >
          <PrintableComplaint
            complaint={complaint}
            messages={messages}
            tenantName={tenantName}
          />
        </div>,
        document.body
      )}
    </>
  )
}
