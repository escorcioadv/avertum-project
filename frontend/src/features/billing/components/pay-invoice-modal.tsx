import { Fragment, useState } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, CreditCardIcon, QrCodeIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { toast } from 'react-hot-toast'
import type { Invoice, PaymentMethod } from '@/types/billing'
import { usePayInvoice } from '@/hooks/useBilling'

interface PayInvoiceModalProps {
  isOpen: boolean
  invoice: Invoice | null
  onClose: () => void
  onSuccess: (payment: any, paymentMethod: PaymentMethod) => void
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

export const PayInvoiceModal: React.FC<PayInvoiceModalProps> = ({
  isOpen,
  invoice,
  onClose,
  onSuccess
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('PIX')
  const [cardData, setCardData] = useState({
    holderName: '',
    number: '',
    expiryMonth: '',
    expiryYear: '',
    ccv: ''
  })

  const payInvoiceMutation = usePayInvoice()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!invoice) {
      toast.error('Fatura não selecionada')
      return
    }

    try {
      const data: any = {
        paymentMethod: selectedMethod
      }

      // Add credit card data if payment method is CREDIT_CARD
      if (selectedMethod === 'CREDIT_CARD') {
        if (!cardData.holderName || !cardData.number || !cardData.expiryMonth || !cardData.expiryYear || !cardData.ccv) {
          toast.error('Preencha todos os dados do cartão')
          return
        }

        data.creditCard = {
          holderName: cardData.holderName,
          number: cardData.number.replace(/\s/g, ''),
          expiryMonth: cardData.expiryMonth,
          expiryYear: cardData.expiryYear,
          ccv: cardData.ccv
        }
      }

      const response = await payInvoiceMutation.mutateAsync({
        invoiceId: invoice.id,
        data
      }) as any

      onClose()
      onSuccess(response.payment || response, selectedMethod)
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erro ao processar pagamento')
    }
  }

  const paymentMethods = [
    {
      id: 'PIX' as PaymentMethod,
      name: 'PIX',
      description: 'Pagamento instantâneo',
      icon: QrCodeIcon
    },
    {
      id: 'CREDIT_CARD' as PaymentMethod,
      name: 'Cartão de Crédito',
      description: 'Aprovação imediata',
      icon: CreditCardIcon
    }
  ]

  if (!invoice) return null

  const isOverdue = invoice.daysOverdue > 0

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
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-white dark:bg-gray-800 p-6 text-left align-middle shadow-xl transition-all">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                  <Dialog.Title
                    as="h3"
                    className="text-2xl font-semibold leading-6 text-gray-900 dark:text-white"
                  >
                    Pagar Fatura
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md p-2 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onClick={onClose}
                    disabled={payInvoiceMutation.isPending}
                    aria-label="Fechar modal"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                {/* Invoice Summary */}
                <div className={`mb-6 p-4 rounded-lg border ${
                  isOverdue
                    ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                    : 'bg-primary-50 dark:bg-primary-900/20 border-primary-200 dark:border-primary-800'
                }`}>
                  {isOverdue && (
                    <div className="flex items-center gap-2 mb-3">
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400" />
                      <p className="text-sm font-medium text-red-800 dark:text-red-200">
                        Fatura vencida há {invoice.daysOverdue} {invoice.daysOverdue === 1 ? 'dia' : 'dias'}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Descrição:</p>
                        <p className="text-base font-medium text-gray-900 dark:text-white">{invoice.description}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600 dark:text-gray-400">Valor:</p>
                        <p className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                          {formatCurrency(invoice.amount)}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Vencimento: <span className="font-medium text-gray-900 dark:text-white">{formatDate(invoice.dueDate)}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Payment Form */}
                <form onSubmit={handleSubmit}>
                  {/* Payment Method Selection */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      Forma de Pagamento
                    </label>
                    <div className="space-y-3">
                      {paymentMethods.map((method) => {
                        const Icon = method.icon
                        return (
                          <label
                            key={method.id}
                            htmlFor={`payment-${method.id}`}
                            className={`relative flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all ${
                              selectedMethod === method.id
                                ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                                : 'border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500'
                            }`}
                          >
                            <input
                              id={`payment-${method.id}`}
                              type="radio"
                              name="paymentMethod"
                              value={method.id}
                              checked={selectedMethod === method.id}
                              onChange={(e) => setSelectedMethod(e.target.value as PaymentMethod)}
                              className="h-4 w-4 text-primary-600 focus:ring-primary-500"
                              aria-label={`Pagar com ${method.name}`}
                            />
                            <div className="ml-4 flex items-center flex-1">
                              <Icon className="h-6 w-6 text-gray-400 dark:text-gray-500 mr-3" />
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">{method.name}</p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">{method.description}</p>
                              </div>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  {/* Credit Card Form */}
                  {selectedMethod === 'CREDIT_CARD' && (
                    <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg space-y-4">
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
                        Dados do Cartão
                      </h4>

                      <div>
                        <label htmlFor="cardHolder" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Nome no Cartão
                        </label>
                        <input
                          id="cardHolder"
                          type="text"
                          value={cardData.holderName}
                          onChange={(e) => setCardData({ ...cardData, holderName: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          placeholder="Nome como está no cartão"
                          required
                          aria-label="Nome do titular do cartão"
                        />
                      </div>

                      <div>
                        <label htmlFor="cardNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Número do Cartão
                        </label>
                        <input
                          id="cardNumber"
                          type="text"
                          value={cardData.number}
                          onChange={(e) => {
                            const value = e.target.value.replace(/\D/g, '')
                            const formatted = value.replace(/(\d{4})(?=\d)/g, '$1 ')
                            setCardData({ ...cardData, number: formatted })
                          }}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          placeholder="0000 0000 0000 0000"
                          maxLength={19}
                          required
                          aria-label="Número do cartão de crédito"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label htmlFor="expiryMonth" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Mês
                          </label>
                          <input
                            id="expiryMonth"
                            type="text"
                            value={cardData.expiryMonth}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, '')
                              if (Number.parseInt(value) <= 12) {
                                setCardData({ ...cardData, expiryMonth: value })
                              }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                            placeholder="MM"
                            maxLength={2}
                            required
                            aria-label="Mês de validade"
                          />
                        </div>
                        <div>
                          <label htmlFor="expiryYear" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Ano
                          </label>
                          <input
                            id="expiryYear"
                            type="text"
                            value={cardData.expiryYear}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, '')
                              setCardData({ ...cardData, expiryYear: value })
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                            placeholder="AA"
                            maxLength={2}
                            required
                            aria-label="Ano de validade"
                          />
                        </div>
                        <div>
                          <label htmlFor="cvv" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            CVV
                          </label>
                          <input
                            id="cvv"
                            type="text"
                            value={cardData.ccv}
                            onChange={(e) => {
                              const value = e.target.value.replace(/\D/g, '')
                              setCardData({ ...cardData, ccv: value })
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                            placeholder="123"
                            maxLength={4}
                            required
                            aria-label="Código de segurança CVV"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PIX Info */}
                  {selectedMethod === 'PIX' && (
                    <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                      <p className="text-sm text-blue-800 dark:text-blue-200">
                        Após confirmar, você receberá o código QR Code PIX para realizar o pagamento.
                      </p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      className="px-6 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={onClose}
                      disabled={payInvoiceMutation.isPending}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                      disabled={payInvoiceMutation.isPending}
                      aria-label="Confirmar pagamento"
                    >
                      {payInvoiceMutation.isPending ? (
                        <>
                          <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          Processando...
                        </>
                      ) : (
                        `Pagar ${formatCurrency(invoice.amount)}`
                      )}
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
