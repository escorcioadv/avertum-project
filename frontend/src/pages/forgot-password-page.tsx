import { ArrowLeftIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import { yupResolver } from '@hookform/resolvers/yup'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import * as yup from 'yup'
import { LoadingSpinner } from '../components/ui/loading-spinner'
import { useAuth } from '../contexts/auth-context'
import type { ForgotPasswordData } from '../types/auth'

const forgotPasswordSchema = yup.object({
  email: yup.string().email('Email deve ser válido').required('Email é obrigatório'),
})

export function ForgotPasswordPage() {
  const [emailSent, setEmailSent] = useState(false)
  const { forgotPassword, isLoading } = useAuth()

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<ForgotPasswordData>({
    resolver: yupResolver(forgotPasswordSchema) as any,
  })

  const onSubmit = async (data: ForgotPasswordData) => {
    try {
      await forgotPassword(data)
      setEmailSent(true)
    } catch (_error) {
      // Error is handled by AuthContext
    }
  }

  if (emailSent) {
    return (
      <div className="min-h-screen bg-gray-50 lg:grid lg:grid-cols-2">
        <div className="flex flex-col justify-center py-12 sm:px-6 lg:px-8">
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
                <h2 className="mt-6 text-xl font-extrabold text-gray-900">Email enviado!</h2>
                <p className="mt-2 text-sm text-gray-600">
                  Enviamos um link de recuperação para{' '}
                  <span className="font-medium text-gray-900">{getValues('email')}</span>
                </p>
                <p className="mt-4 text-sm text-gray-600">
                  Verifique sua caixa de entrada e siga as instruções para redefinir sua senha. O link
                  expira em 24 horas.
                </p>
              </div>

              <div className="mt-6 space-y-4">
                <button
                  type="button"
                  onClick={() => setEmailSent(false)}
                  className="btn-secondary w-full flex justify-center py-2 px-4"
                >
                  Enviar para outro email
                </button>

                <Link to="/login" className="btn-primary w-full flex justify-center py-2 px-4">
                  Voltar ao login
                </Link>
              </div>

              <div className="mt-6 text-center">
                <p className="text-xs text-gray-500">
                  Não recebeu o email? Verifique sua pasta de spam ou tente novamente em alguns
                  minutos.
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="relative hidden lg:block">
          <img src="/auth-image.jpeg" alt="Imagem de autenticação" className="absolute inset-0 h-full w-full object-cover" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 lg:grid lg:grid-cols-2">
      <div className="flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Sistema Jurídico</h1>
            <p className="mt-2 text-sm text-gray-600">
              Gestão preventiva para clínicas odontológicas
            </p>
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">Recuperar senha</h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Digite seu email para receber um link de recuperação
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit as any)}>
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email
                </label>
                <div className="mt-1">
                  <input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    className="input"
                    placeholder="seu@email.com"
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
                  )}
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full flex justify-center py-2 px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <LoadingSpinner size="sm" color="white" className="mr-2" />
                      Enviando...
                    </>
                  ) : (
                    'Enviar link de recuperação'
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6">
              <Link
                to="/login"
                className="flex items-center justify-center text-sm text-primary-600 hover:text-primary-500"
              >
                <ArrowLeftIcon className="h-4 w-4 mr-1" />
                Voltar ao login
              </Link>
            </div>

            <div className="mt-6 text-center">
              <p className="text-xs text-gray-500">
                Lembrou da sua senha?{' '}
                <Link to="/login" className="text-primary-600 hover:text-primary-500">
                  Faça login aqui
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="relative hidden lg:block">
        <img src="/auth-image.jpeg" alt="Imagem de autenticação" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  )
}
