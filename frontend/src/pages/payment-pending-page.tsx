import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { paymentApi } from '@/services/payment'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { CheckCircleIcon, XCircleIcon, ClockIcon } from '@heroicons/react/24/outline'

type PaymentStatus = 'pending' | 'confirmed' | 'failed'

export const PaymentPendingPage = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const subscriptionId = searchParams.get('subscriptionId')
  const [status, setStatus] = useState<PaymentStatus>('pending')
  const pollingCountRef = useRef(0)
  const intervalRef = useRef<number | null>(null)
  const redirectTimeoutRef = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false

    const checkPaymentStatus = async () => {
      try {
        const result = await paymentApi.getSubscriptionStatus()

        if (cancelled) return

        if (result.status === 'ACTIVE') {
          setStatus('confirmed')
          if (intervalRef.current != null) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
          }
          // Redirect to login after 3 seconds
          redirectTimeoutRef.current = window.setTimeout(() => navigate('/login'), 3000)
        } else if (pollingCountRef.current > 60) {
          // After 5 minutes (60 * 5s), mark as failed
          setStatus('failed')
          if (intervalRef.current != null) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
          }
        }
      } catch (error) {
        console.error('Error checking payment status:', error)
        if (!cancelled && pollingCountRef.current > 60) {
          setStatus('failed')
          if (intervalRef.current != null) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
          }
        }
      }
    }

    // Initial check
    void checkPaymentStatus()

    // Poll every 5 seconds
    intervalRef.current = window.setInterval(() => {
      pollingCountRef.current += 1
      void checkPaymentStatus()
    }, 5000)

    return () => {
      cancelled = true
      if (intervalRef.current != null) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
      if (redirectTimeoutRef.current != null) {
        clearTimeout(redirectTimeoutRef.current)
        redirectTimeoutRef.current = null
      }
    }
  }, [navigate])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white shadow-sm rounded-lg p-8">
          {/* Status Icon */}
          <div className="flex justify-center mb-6">
            {status === 'pending' && (
              <div className="relative">
                <ClockIcon className="h-16 w-16 text-blue-500 animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <LoadingSpinner />
                </div>
              </div>
            )}
            {status === 'confirmed' && (
              <CheckCircleIcon className="h-16 w-16 text-green-500" />
            )}
            {status === 'failed' && (
              <XCircleIcon className="h-16 w-16 text-red-500" />
            )}
          </div>

          {/* Status Content */}
          {status === 'pending' && (
            <>
              <h2 className="text-2xl font-semibold text-center text-gray-900 mb-2">
                Processando Pagamento
              </h2>
              <p className="text-center text-gray-600 mb-6">
                Aguarde enquanto confirmamos seu pagamento. Isso pode levar alguns minutos.
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 text-center">
                  <strong>Não feche esta página.</strong> Estamos verificando seu pagamento automaticamente.
                </p>
              </div>
              {subscriptionId && (
                <p className="text-xs text-gray-500 text-center mt-4">
                  ID da Assinatura: {subscriptionId}
                </p>
              )}
            </>
          )}

          {status === 'confirmed' && (
            <>
              <h2 className="text-2xl font-semibold text-center text-gray-900 mb-2">
                Pagamento Confirmado!
              </h2>
              <p className="text-center text-gray-600 mb-6">
                Seu pagamento foi confirmado com sucesso. Redirecionando para o login...
              </p>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-800 text-center">
                  ✓ Conta ativada com sucesso!
                </p>
              </div>
            </>
          )}

          {status === 'failed' && (
            <>
              <h2 className="text-2xl font-semibold text-center text-gray-900 mb-2">
                Tempo Esgotado
              </h2>
              <p className="text-center text-gray-600 mb-6">
                Não conseguimos confirmar seu pagamento automaticamente. Por favor, entre em contato com o suporte.
              </p>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-sm text-red-800 text-center">
                  Se você já realizou o pagamento, ele será processado em breve. Você receberá um email de confirmação.
                </p>
              </div>
              <button
                onClick={() => navigate('/')}
                className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Voltar para Home
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default PaymentPendingPage
