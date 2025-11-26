import { Fragment, useState } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon, CreditCardIcon, QrCodeIcon, DocumentTextIcon } from '@heroicons/react/24/outline'
import { toast } from 'react-hot-toast'
import type { BillingPlan, PaymentMethod, ProRataDetails } from '@/types/billing'
import { useUpgradePlan } from '@/hooks/useBilling'

interface UpgradeCheckoutModalProps {
  isOpen: boolean
  plan: BillingPlan | null
  proRataDetails: ProRataDetails | null
  onClose: () => void
  onSuccess: (payment: any, paymentMethod: PaymentMethod) => void
}

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
}

export const UpgradeCheckoutModal: React.FC<UpgradeCheckoutModalProps> = ({
  isOpen,
  plan,
  proRataDetails,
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

  const upgradeMutation = useUpgradePlan()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!plan) {
      toast.error('Plano não selecionado')
      return
    }

    try {
      const payload: any = {
        newPlanId: plan.id,
        paymentMethod: selectedMethod
      }

      // Add credit card data if payment method is CREDIT_CARD
      if (selectedMethod === 'CREDIT_CARD') {
        if (!cardData.holderName || !cardData.number || !cardData.expiryMonth || !cardData.expiryYear || !cardData.ccv) {
          toast.error('Preencha todos os dados do cartão')
          return
        }

        payload.creditCard = {
          holderName: cardData.holderName,
          number: cardData.number.replace(/\s/g, ''),
          expiryMonth: cardData.expiryMonth,
          expiryYear: cardData.expiryYear,
          ccv: cardData.ccv
        }
      }

      const response = await upgradeMutation.mutateAsync(payload)

      onClose()
      onSuccess(response.payment, selectedMethod)
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Erro ao processar upgrade')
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
      id: 'BOLETO' as PaymentMethod,
      name: 'Boleto Bancário',
      description: 'Vencimento em 3 dias úteis',
      icon: DocumentTextIcon
    },
    {
      id: 'CREDIT_CARD' as PaymentMethod,
      name: 'Cartão de Crédito',
      description: 'Aprovação imediata',
      icon: CreditCardIcon
    }
  ]

  if (!plan || !proRataDetails) return null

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
                    Finalizar Pagamento
                  </Dialog.Title>
                  <button
                    type="button"
                    className="rounded-md p-2 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    onClick={onClose}
                    disabled={upgradeMutation.isPending}
                    aria-label="Fechar modal"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                {/* Summary */}
                <div className="mb-6 p-4 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-200 dark:border-primary-800">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Plano selecionado:</p>
                      <p className="text-lg font-bold text-gray-900 dark:text-white">{plan.displayName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600 dark:text-gray-400">Total a pagar agora:</p>
                      <p className="text-2xl font-bold text-primary-600 dark:text-primary-400">
                        {formatCurrency(proRataDetails.proRataAmount)}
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
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          placeholder="Nome como está no cartão"
                          required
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
                          onChange={(e) => setCardData({ ...cardData, number: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                          placeholder="0000 0000 0000 0000"
                          maxLength={19}
                          required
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
                            onChange={(e) => setCardData({ ...cardData, expiryMonth: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            placeholder="MM"
                            maxLength={2}
                            required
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
                            onChange={(e) => setCardData({ ...cardData, expiryYear: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            placeholder="AA"
                            maxLength={2}
                            required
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
                            onChange={(e) => setCardData({ ...cardData, ccv: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                            placeholder="123"
                            maxLength={4}
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      className="px-6 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={onClose}
                      disabled={upgradeMutation.isPending}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                      disabled={upgradeMutation.isPending}
                      aria-label="Finalizar pagamento"
                    >
                      {upgradeMutation.isPending ? (
                        <>
                          <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                          Processando...
                        </>
                      ) : (
                        `Pagar ${formatCurrency(proRataDetails.proRataAmount)}`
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
