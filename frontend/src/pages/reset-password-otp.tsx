import { useState, useId, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { authService } from '../services/auth'
import toast from 'react-hot-toast'

const resetPasswordSchema = yup.object({
  code: yup
    .string()
    .matches(/^\d{6}$/, 'Código deve ter 6 dígitos')
    .required('Código é obrigatório'),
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

type ResetPasswordFormData = {
  code: string
  password: string
  confirmPassword: string
}

export function ResetPasswordOTPPage() {
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [codeTimer, setCodeTimer] = useState(600) // 10 minutos em segundos
  const [success, setSuccess] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const codeId = useId()
  const passwordId = useId()
  const confirmPasswordId = useId()

  const userEmail = location.state?.email || ''

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<ResetPasswordFormData>({
    resolver: yupResolver(resetPasswordSchema) as any,
  })

  // Timer countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCodeTimer((prev) => {
        if (prev <= 0) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const onSubmit = async (data: ResetPasswordFormData) => {
    setLoading(true)
    try {
      await authService.resetPasswordOTP(data)
      setSuccess(true)
      toast.success('Senha redefinida com sucesso!')
      setTimeout(() => navigate('/login'), 3000)
    } catch (error: any) {
      toast.error(error.message || 'Código inválido ou expirado')
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (!userEmail) {
      toast.error('Email não encontrado. Volte para a página anterior.')
      return
    }
    setLoading(true)
    try {
      await authService.forgotPassword({ email: userEmail })
      toast.success('Novo código enviado!')
      setCodeTimer(600) // Reset timer
    } catch (error) {
      toast.error('Erro ao reenviar código.')
    } finally {
      setLoading(false)
    }
  }

  // Máscara para código OTP
  const handleCodeInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6)
    e.target.value = value
  }

  // Password strength indicator
  const passwordStrength = () => {
    const password = watch('password')
    if (!password) return { score: 0, label: '', color: '' }

    let score = 0
    if (password.length >= 8) score++
    if (/[a-z]/.test(password)) score++
    if (/[A-Z]/.test(password)) score++
    if (/\d/.test(password)) score++
    if (/[^a-zA-Z0-9]/.test(password)) score++

    const labels = ['', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Muito Forte']
    const colors = ['', 'bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-green-500', 'bg-green-600']

    return { score, label: labels[score], color: colors[score] }
  }

  if (success) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
        <section className="relative w-full max-w-lg">
          <div className="group relative w-full h-full">
            {/* Rotating blur background */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-green-200/40"></div>
            </div>

            {/* Card */}
            <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 rounded-2xl shadow-lg ring-green-200/50 bg-white/95 backdrop-blur-sm">
              <div className="relative sm:p-8 lg:p-10 flex flex-col h-full pt-6 pr-6 pb-6 pl-6">
                {/* Success Animation */}
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    <div className="absolute inset-0 bg-green-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
                    <div className="relative bg-green-100 rounded-full p-4">
                      <svg className="h-16 w-16 text-green-600 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>

                <h2 className="text-2xl font-semibold text-center text-gray-900 mb-2">
                  Senha Redefinida!
                </h2>
                <p className="text-sm text-center text-gray-600 mb-6">
                  Sua senha foi alterada com sucesso.
                </p>

                <div className="text-center text-sm text-gray-500">
                  Redirecionando para o login em 3 segundos...
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <section className="relative w-full max-w-lg">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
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
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Avertum</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                  Nova Senha
                </h2>
                <p className="text-sm mt-1.5 text-gray-600">
                  Digite o código recebido e sua nova senha.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-4">
                {/* OTP Code */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor={codeId} className="block text-xs font-medium text-gray-700">
                      Código de Verificação
                    </label>
                    <span className={`text-xs font-medium ${codeTimer <= 60 ? 'text-red-600' : 'text-gray-500'}`}>
                      {codeTimer > 0 ? formatTime(codeTimer) : 'Expirado'}
                    </span>
                  </div>
                  <input
                    {...register('code')}
                    id={codeId}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoComplete="one-time-code"
                    required
                    disabled={loading || codeTimer === 0}
                    onChange={handleCodeInput}
                    className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-4 py-2.5 text-2xl font-bold tracking-[0.5em] text-center bg-white text-gray-900 ring-gray-300 border-0"
                    placeholder="000000"
                  />
                  {errors.code && (
                    <p className="mt-1 text-xs text-red-600">{errors.code.message}</p>
                  )}
                  {codeTimer === 0 && (
                    <button
                      type="button"
                      onClick={handleResendCode}
                      disabled={loading}
                      className="mt-2 text-xs text-blue-600 hover:text-blue-800"
                    >
                      Reenviar código
                    </button>
                  )}
                </div>

                {/* New Password */}
                <div>
                  <label htmlFor={passwordId} className="block text-xs font-medium mb-1.5 text-gray-700">
                    Nova Senha
                  </label>
                  <div className="relative group/password">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                        <path d="m7 11V7a5 5 0 0 1 10 0v4"></path>
                      </svg>
                    </div>
                    <input
                      {...register('password')}
                      id={passwordId}
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      disabled={loading}
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 pr-11 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      {showPassword ? (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="m9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                          <line x1="2" x2="22" y1="2" y2="22"></line>
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                  )}

                  {/* Password Strength Indicator */}
                  {watch('password') && (
                    <div className="mt-2">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((level) => (
                          <div
                            key={level}
                            className={`h-1 flex-1 rounded-full transition-colors ${
                              level <= passwordStrength().score
                                ? passwordStrength().color
                                : 'bg-gray-200'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs mt-1 text-gray-500">
                        Força da senha: <span className="font-medium">{passwordStrength().label}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label htmlFor={confirmPasswordId} className="block text-xs font-medium mb-1.5 text-gray-700">
                    Confirmar Nova Senha
                  </label>
                  <div className="relative group/confirm">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                        <path d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <input
                      {...register('confirmPassword')}
                      id={confirmPasswordId}
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      disabled={loading}
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 pr-11 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="m9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                          <line x1="2" x2="22" y1="2" y2="22"></line>
                        </svg>
                      ) : (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                          <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
                  )}
                </div>

                {/* Password Requirements */}
                <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600">
                  <p className="font-medium mb-1">Requisitos da senha:</p>
                  <ul className="space-y-0.5 ml-4 list-disc">
                    <li>Mínimo de 8 caracteres</li>
                    <li>Pelo menos uma letra maiúscula</li>
                    <li>Pelo menos uma letra minúscula</li>
                    <li>Pelo menos um número</li>
                  </ul>
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={loading || codeTimer === 0}
                  className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Redefinindo...
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1721 9z" />
                      </svg>
                      Redefinir senha
                    </>
                  )}
                </button>
              </form>

              {/* Footer */}
              <div className="mt-6 text-xs text-gray-500">
                <div className="flex items-center justify-center">
                  <Link to="/login" className="hover:underline underline-offset-4 text-blue-600 hover:text-blue-800">
                    Voltar ao login
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
