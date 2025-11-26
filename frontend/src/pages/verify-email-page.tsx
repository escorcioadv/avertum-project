import { CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LoadingSpinner } from '../components/ui/loading-spinner'
import { useAuth } from '../contexts/auth-context'
import { authService } from '../services/auth'

export function VerifyEmailPage() {
  const [verificationStatus, setVerificationStatus] = useState<
    'loading' | 'success' | 'error' | 'pending'
  >('loading')
  const [isResending, setIsResending] = useState(false)
  const [searchParams] = useSearchParams()
  const { user, verifyEmail, logout } = useAuth()
  const navigate = useNavigate()

  const token = searchParams.get('token')

  useEffect(() => {
    if (token) {
      handleVerification()
    } else if (user?.emailVerified) {
      navigate('/dashboard')
    } else {
      setVerificationStatus('pending')
    }
  }, [token, user])

  const handleVerification = async () => {
    if (!token) return

    try {
      setVerificationStatus('loading')
      await verifyEmail({ token })
      setVerificationStatus('success')

      // Redirect to dashboard after 3 seconds
      setTimeout(() => {
        navigate('/dashboard')
      }, 3000)
    } catch (_error) {
      setVerificationStatus('error')
    }
  }

  const handleResendEmail = async () => {
    try {
      setIsResending(true)
      await authService.resendVerificationEmail()
      alert('Email de verificação reenviado!')
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error && 'response' in error
          ? (error as { response?: { data?: { message?: string } } }).response?.data?.message ||
            'Erro ao reenviar email'
          : 'Erro ao reenviar email'
      alert(errorMessage)
    } finally {
      setIsResending(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  if (verificationStatus === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <div className="text-center">
              <LoadingSpinner size="lg" className="mx-auto" />
              <h2 className="mt-6 text-xl font-extrabold text-gray-900">Verificando email...</h2>
              <p className="mt-2 text-sm text-gray-600">Aguarde enquanto verificamos seu email.</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (verificationStatus === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Sistema Jurídico</h1>
            <p className="mt-2 text-sm text-gray-600">
              Gestão preventiva para clínicas odontológicas
            </p>
          </div>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <div className="text-center">
              <CheckCircleIcon className="mx-auto h-12 w-12 text-green-600" />
              <h2 className="mt-6 text-xl font-extrabold text-gray-900">Email verificado!</h2>
              <p className="mt-2 text-sm text-gray-600">
                Seu email foi verificado com sucesso. Você será redirecionado para o dashboard em
                instantes.
              </p>
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="btn-primary w-full flex justify-center py-2 px-4"
              >
                Ir para o dashboard
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (verificationStatus === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Sistema Jurídico</h1>
            <p className="mt-2 text-sm text-gray-600">
              Gestão preventiva para clínicas odontológicas
            </p>
          </div>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <div className="text-center">
              <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-red-600" />
              <h2 className="mt-6 text-xl font-extrabold text-gray-900">Erro na verificação</h2>
              <p className="mt-2 text-sm text-gray-600">
                O link de verificação é inválido ou expirou. Solicite um novo email de verificação.
              </p>
            </div>

            <div className="mt-6 space-y-3">
              <button
                type="button"
                onClick={handleResendEmail}
                disabled={isResending}
                className="btn-primary w-full flex justify-center py-2 px-4 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isResending ? (
                  <>
                    <LoadingSpinner size="sm" color="white" className="mr-2" />
                    Reenviando...
                  </>
                ) : (
                  'Reenviar email de verificação'
                )}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="btn-secondary w-full flex justify-center py-2 px-4"
              >
                Fazer logout
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Pending verification - user needs to check email
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Sistema Jurídico</h1>
          <p className="mt-2 text-sm text-gray-600">
            Gestão preventiva para clínicas odontológicas
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
              <svg
                className="h-6 w-6 text-blue-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-label="Email icon"
              >
                <title>Email</title>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h2 className="mt-6 text-xl font-extrabold text-gray-900">Verifique seu email</h2>
            <p className="mt-2 text-sm text-gray-600">
              Enviamos um email de verificação para{' '}
              <span className="font-medium text-gray-900">{user?.email}</span>
            </p>
            <p className="mt-4 text-sm text-gray-600">
              Clique no link do email para verificar sua conta e acessar o sistema.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleResendEmail}
              disabled={isResending}
              className="btn-secondary w-full flex justify-center py-2 px-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isResending ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  Reenviando...
                </>
              ) : (
                'Reenviar email de verificação'
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-center text-sm text-gray-600 hover:text-gray-500"
            >
              Usar outro email (fazer logout)
            </button>
          </div>

          <div className="mt-6 text-center">
            <p className="text-xs text-gray-500">
              Não recebeu o email? Verifique sua pasta de spam ou lixo eletrônico.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
