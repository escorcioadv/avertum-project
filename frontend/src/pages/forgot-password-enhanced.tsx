import { yupResolver } from '@hookform/resolvers/yup'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import * as yup from 'yup'
import { authService } from '../services/auth'

const forgotPasswordSchema = yup.object({
  email: yup.string().email('Email deve ser válido').required('Email é obrigatório'),
})

type ForgotPasswordFormData = {
  email: string
}

export function ForgotPasswordEnhancedPage() {
  const [loading, setLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [userEmail, setUserEmail] = useState('')
  const navigate = useNavigate()
  const emailId = useId()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: yupResolver(forgotPasswordSchema) as any,
  })

  const onSubmit = async (data: ForgotPasswordFormData) => {
    setLoading(true)
    try {
      const response = await authService.forgotPassword(data)
      setUserEmail(response.email || data.email)
      setEmailSent(true)
      toast.success('Código enviado para seu email!')
    } catch (error) {
      toast.error('Erro ao enviar código. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (!userEmail) return
    setLoading(true)
    try {
      await authService.forgotPassword({ email: userEmail })
      toast.success('Novo código enviado!')
    } catch (error) {
      toast.error('Erro ao reenviar código.')
    } finally {
      setLoading(false)
    }
  }

  if (emailSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 lg:grid lg:grid-cols-2">
        <div className="flex items-center justify-center px-4 lg:px-8">
          <section className="relative w-full max-w-lg">
            <div className="group relative w-full h-full">
              {/* Rotating blur background - igual login */}
              <div className="absolute inset-0 rounded-2xl overflow-hidden">
                <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40"></div>
                <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
              </div>

              {/* Border gradient */}
              <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60"></div>

              {/* Card */}
              <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 bg-white/95 backdrop-blur-sm">
                <div className="relative sm:p-8 lg:p-10 flex flex-col h-full pt-6 pr-6 pb-6 pl-6">
                  {/* Header */}
                  <div className="mb-8">
                    <div className="flex items-center gap-2 text-xs mb-3 text-gray-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                      <span>Avertum</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                      Email Enviado
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600">
                      Enviamos um código de 6 dígitos para {userEmail}
                    </p>
                  </div>

                  {/* Success Icon */}
                  <div className="flex justify-center mb-6">
                    <div className="relative">
                      <div className="absolute inset-0 bg-green-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
                      <div className="relative bg-green-100 rounded-full p-4">
                        <svg
                          className="h-12 w-12 text-green-600"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Instructions */}
                  <div className="bg-blue-50 rounded-lg p-4 mb-6">
                    <h3 className="font-medium text-sm text-blue-900 mb-2">Próximos passos:</h3>
                    <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                      <li>Verifique sua caixa de entrada</li>
                      <li>Copie o código de 6 dígitos</li>
                      <li>Clique em continuar para inserir o código</li>
                    </ol>
                  </div>

                  {/* Actions */}
                  <div className="space-y-3">
                    <button
                      onClick={() =>
                        navigate('/reset-password-otp', { state: { email: userEmail } })
                      }
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                    >
                      Continuar para inserir o código
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M14 5l7 7m0 0l-7 7m7-7H3"
                        />
                      </svg>
                    </button>

                    <button
                      onClick={handleResendCode}
                      disabled={loading}
                      className="w-full text-sm text-blue-600 hover:text-blue-800 py-2 disabled:opacity-50"
                    >
                      {loading ? 'Enviando...' : 'Reenviar código'}
                    </button>
                  </div>

                  {/* Footer */}
                  <div className="mt-8 text-xs text-gray-500">
                    <p className="text-center">Não recebeu o email? Verifique a pasta de spam</p>
                    <div className="mt-4 flex items-center justify-center">
                      <Link
                        to="/login"
                        className="text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        Voltar ao login
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
        <div className="relative hidden lg:block">
          <img
            src="/auth-image.jpeg"
            alt="Imagem de autenticação"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 lg:grid lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 lg:px-8">
        <section className="relative w-full max-w-lg">
          <div className="group relative w-full h-full">
            {/* Rotating blur background - igual login */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40"></div>
              <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
            </div>

            {/* Border gradient */}
            <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60"></div>

            {/* Card */}
            <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 bg-white/95 backdrop-blur-sm">
              <div className="relative sm:p-8 lg:p-10 flex flex-col h-full pt-6 pr-6 pb-6 pl-6">
                {/* Header */}
                <div className="mb-8">
                  <div className="flex items-center gap-2 text-xs mb-3 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    <span>Avertum</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                    Recuperar Senha
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600">
                    Digite seu email para receber um código de recuperação.
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  {/* Email */}
                  <div>
                    <label
                      htmlFor={emailId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Email
                    </label>
                    <div className="relative group/email">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        >
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                          <polyline points="22,6 12,13 2,6"></polyline>
                        </svg>
                      </div>
                      <input
                        {...register('email')}
                        id={emailId}
                        type="email"
                        autoComplete="email"
                        required
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        placeholder="seu@email.com"
                      />
                    </div>
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <svg
                          className="animate-spin h-4 w-4 text-white"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          ></circle>
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          ></path>
                        </svg>
                        Enviando...
                      </>
                    ) : (
                      <>
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                          />
                        </svg>
                        Enviar código de recuperação
                      </>
                    )}
                  </button>
                </form>

                {/* Footer */}
                <div className="mt-16 text-xs text-gray-500">
                  <div className="flex items-center justify-between">
                    <p>
                      Lembrou a senha?{' '}
                      <Link
                        to="/login"
                        className="hover:underline underline-offset-4 text-blue-600 hover:text-blue-800"
                      >
                        Fazer login
                      </Link>
                    </p>
                    <Link
                      to="/register"
                      className="hover:underline underline-offset-4 text-blue-600 hover:text-blue-800"
                    >
                      Criar conta
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
      <div className="relative hidden lg:block">
        <img
          src="/auth-image.jpeg"
          alt="Imagem de autenticação"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>
    </div>
  )
}
