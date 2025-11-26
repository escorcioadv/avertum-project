import { CheckCircleIcon, EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline'
import { yupResolver } from '@hookform/resolvers/yup'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import * as yup from 'yup'
import { LoadingSpinner } from '../components/ui/loading-spinner'
import { useAuth } from '../contexts/auth-context'
import type { ResetPasswordData } from '../types/auth'

const resetPasswordSchema = yup.object({
  password: yup
    .string()
    .min(8, 'Senha deve ter pelo menos 8 caracteres')
    .matches(/(?=.*[a-z])/, 'Senha deve conter ao menos uma letra minúscula')
    .matches(/(?=.*[A-Z])/, 'Senha deve conter ao menos uma letra maiúscula')
    .matches(/(?=.*\d)/, 'Senha deve conter ao menos um número')
    .required('Senha é obrigatória'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Senhas devem coincidir')
    .required('Confirmação de senha é obrigatória'),
})

type ResetPasswordFormData = Omit<ResetPasswordData, 'token'> & {
  confirmPassword: string
}

export function ResetPasswordPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordReset, setPasswordReset] = useState(false)
  const [searchParams] = useSearchParams()
  const { resetPassword, isLoading } = useAuth()
  const navigate = useNavigate()

  const token = searchParams.get('token')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormData>({
    resolver: yupResolver(resetPasswordSchema) as any,
  })

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 lg:grid lg:grid-cols-2">
        <div className="flex flex-col justify-center py-12 sm:px-6 lg:px-8">
          <div className="sm:mx-auto sm:w-full sm:max-w-md">
            <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
              <div className="text-center">
                <h2 className="text-xl font-extrabold text-gray-900">Link inválido</h2>
                <p className="mt-2 text-sm text-gray-600">
                  O link de recuperação de senha é inválido ou expirou.
                </p>
                <div className="mt-6">
                  <Link
                    to="/forgot-password"
                    className="btn-primary w-full flex justify-center py-2 px-4"
                  >
                    Solicitar novo link
                  </Link>
                </div>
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

  const onSubmit = async (data: ResetPasswordFormData) => {
    try {
      await resetPassword({
        token,
        password: data.password,
        confirmPassword: data.confirmPassword,
      })
      setPasswordReset(true)
    } catch (_error) {
      // Error is handled by AuthContext
    }
  }

  if (passwordReset) {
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
                <h2 className="mt-6 text-xl font-extrabold text-gray-900">Senha redefinida!</h2>
                <p className="mt-2 text-sm text-gray-600">
                  Sua senha foi redefinida com sucesso. Você já pode fazer login com sua nova senha.
                </p>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="btn-primary w-full flex justify-center py-2 px-4"
                >
                  Fazer login
                </button>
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
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">Redefinir senha</h2>
          <p className="mt-2 text-center text-sm text-gray-600">Digite sua nova senha</p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10">
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit as any)}>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                  Nova senha
                </label>
                <div className="mt-1 relative">
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="input pr-10"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                    ) : (
                      <EyeIcon className="h-5 w-5 text-gray-400" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                )}
                <div className="mt-2 text-xs text-gray-500">
                  <p>A senha deve conter:</p>
                  <ul className="list-disc list-inside mt-1 space-y-1">
                    <li>Pelo menos 8 caracteres</li>
                    <li>Uma letra minúscula</li>
                    <li>Uma letra maiúscula</li>
                    <li>Um número</li>
                  </ul>
                </div>
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                  Confirmar nova senha
                </label>
                <div className="mt-1 relative">
                  <input
                    {...register('confirmPassword')}
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="input pr-10"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  >
                    {showConfirmPassword ? (
                      <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                    ) : (
                      <EyeIcon className="h-5 w-5 text-gray-400" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
                )}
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
                      Redefinindo...
                    </>
                  ) : (
                    'Redefinir senha'
                  )}
                </button>
              </div>
            </form>

            <div className="mt-6 text-center">
              <Link to="/login" className="text-sm text-primary-600 hover:text-primary-500">
                Voltar ao login
              </Link>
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
