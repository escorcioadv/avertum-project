import { Fragment } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { CheckCircleIcon } from '@heroicons/react/24/outline'
import { toast } from 'react-hot-toast'
import type { PaymentMethod } from '@/types/billing'

interface PaymentInfoModalProps {
  isOpen: boolean
  payment: {
    id: string
    amount: number
    pixQrCode?: string | null
    pixCopyPaste?: string | null
    invoiceUrl?: string | null
    bankSlipUrl?: string | null
  } | null
  paymentMethod: PaymentMethod | null
  onClose: () => void
}

export const PaymentInfoModal: React.FC<PaymentInfoModalProps> = ({
  isOpen,
  payment,
  paymentMethod,
  onClose
}) => {
  if (!payment || !paymentMethod) return null

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-50" />
        </Transition.Child>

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
              <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 shadow-xl transition-all">
                <div className="p-8">
                  {/* Header Centralizado */}
                  <div className="text-center mb-6">
                    <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900 mb-4">
                      <svg className="h-10 w-10 text-blue-600 dark:text-blue-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>

                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                      {paymentMethod === 'PIX' ? 'Pague com PIX' : paymentMethod === 'BOLETO' ? 'Pague o Boleto' : 'Pagamento Confirmado'}
                    </h2>
                    <p className="text-gray-600 dark:text-gray-400">
                      {paymentMethod === 'PIX'
                        ? 'Escaneie o QR Code abaixo para pagar'
                        : paymentMethod === 'BOLETO'
                        ? 'Use o código de barras abaixo para pagar'
                        : 'Seu pagamento está sendo processado'}
                    </p>
                  </div>

                  {/* Conteúdo do Pagamento */}
                  <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6 mb-6">
                    {paymentMethod === 'PIX' && (
                      <>
                        {/* QR Code do PIX */}
                        {payment.pixQrCode && (
                          <div className="flex justify-center mb-4">
                            <img
                              src={`data:image/png;base64,${payment.pixQrCode}`}
                              alt="QR Code PIX"
                              className="w-64 h-64 border-4 border-white dark:border-gray-700 rounded-lg shadow-lg"
                            />
                          </div>
                        )}

                        {/* Aviso de Confirmação de Pagamento */}
                        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                          <div className="flex items-start gap-3">
                            <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <div className="flex-1">
                              <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                                Confirmação de Pagamento
                              </p>
                              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                                Após realizar o pagamento, aguarde até 3 minutos para a confirmação automática e atualização do seu plano.
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Código PIX Copia e Cola */}
                        {payment.pixCopyPaste && (
                          <div className="mt-4">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Código PIX (Copia e Cola):
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={payment.pixCopyPaste}
                                readOnly
                                className="flex-1 px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-mono text-gray-900 dark:text-white"
                              />
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(payment.pixCopyPaste!)
                                  toast.success('Código copiado!')
                                }}
                                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium whitespace-nowrap"
                              >
                                Copiar
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {paymentMethod === 'BOLETO' && (
                      <>
                        {/* Link para PDF */}
                        {payment.bankSlipUrl && (
                          <a
                            href={payment.bankSlipUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-center rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-medium transition-colors"
                          >
                            Baixar Boleto PDF
                          </a>
                        )}
                      </>
                    )}

                    {paymentMethod === 'CREDIT_CARD' && (
                      <div className="flex flex-col items-center justify-center py-6">
                        <CheckCircleIcon className="h-16 w-16 text-green-500 dark:text-green-400 mb-4" />
                        <p className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                          Pagamento em Processamento
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
                          Seu pagamento está sendo processado e será confirmado em breve.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Resumo do Valor */}
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 mb-6">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-700 dark:text-gray-300">Valor a pagar:</span>
                      <span className="text-2xl font-bold text-gray-900 dark:text-white">
                        R$ {payment.amount.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Botão para Fechar */}
                  <div className="mt-6">
                    <button
                      onClick={onClose}
                      className="w-full px-6 py-3 bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
