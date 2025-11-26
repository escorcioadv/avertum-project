import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { usePaymentFlowStore } from '@/store/payment-flow'

interface OverdueInvoicesAlertProps {
  invoices: Array<{
    id: string
    amount: number
    dueDate: string
    daysOverdue: number
  }>
  totalOverdue: number
}

const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export const OverdueInvoicesAlert: React.FC<OverdueInvoicesAlertProps> = ({
  invoices,
  totalOverdue
}) => {
  const { openPayInvoiceModal } = usePaymentFlowStore()

  const countOverdue = invoices.filter(inv => inv.daysOverdue > 0).length

  return (
    <div
      className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-600 p-4 mb-6"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-start gap-3">
        <ExclamationTriangleIcon
          className="h-6 w-6 text-red-600 flex-shrink-0"
          aria-hidden="true"
        />
        <div className="flex-1">
          <h3 className="text-red-800 dark:text-red-200 font-medium">
            Você tem {countOverdue} fatura{countOverdue > 1 ? 's' : ''} vencida{countOverdue > 1 ? 's' : ''} ({formatCurrency(totalOverdue)})
          </h3>
          <p className="text-red-700 dark:text-red-300 text-sm mt-1">
            Regularize seu pagamento para continuar usando o sistema sem interrupções.
          </p>
          <button
            onClick={() => openPayInvoiceModal(invoices[0] as any)}
            className="mt-3 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
            aria-label="Pagar fatura vencida agora"
          >
            Pagar Agora
          </button>
        </div>
      </div>
    </div>
  )
}
