import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import type { RegisterData } from '../types/auth'

interface MessageType {
  type: 'success' | 'error'
  text: string
}

export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [clinicName, setClinicName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<MessageType | null>(null)

  const navigate = useNavigate()

  // Generate unique IDs for form elements
  const nameId = useId()
  const emailId = useId()
  const clinicNameId = useId()
  const phoneId = useId()
  const passwordId = useId()
  const confirmPasswordId = useId()
  const acceptTermsId = useId()

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{2})(\d{4,5})(\d{4})$/)
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`
    }
    return value
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value)
    setPhone(formatted)
  }

  const validateForm = () => {
    if (!name.trim()) return 'Nome é obrigatório'
    if (name.trim().length < 2) return 'Nome deve ter pelo menos 2 caracteres'
    if (!email.trim()) return 'Email é obrigatório'
    if (!/\S+@\S+\.\S+/.test(email)) return 'Email deve ser válido'
    if (!clinicName.trim()) return 'Nome da clínica é obrigatório'
    if (clinicName.trim().length < 2) return 'Nome da clínica deve ter pelo menos 2 caracteres'
    if (phone && !/^\(\d{2}\)\s\d{4,5}-\d{4}$/.test(phone))
      return 'Telefone deve estar no formato (11) 99999-9999'
    if (!password) return 'Senha é obrigatória'
    if (password.length < 8) return 'Senha deve ter pelo menos 8 caracteres'
    if (!/(?=.*[a-z])/.test(password)) return 'Senha deve conter ao menos uma letra minúscula'
    if (!/(?=.*[A-Z])/.test(password)) return 'Senha deve conter ao menos uma letra maiúscula'
    if (!/(?=.*\d)/.test(password)) return 'Senha deve conter ao menos um número'
    if (password !== confirmPassword) return 'Senhas devem coincidir'
    if (!acceptTerms) return 'Você deve aceitar os termos de uso'
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const validationError = validateForm()
    if (validationError) {
      setMessage({ type: 'error', text: validationError })
      return
    }

    setLoading(true)
    setMessage(null)

    try {
      const finalData: RegisterData = {
        name: name.trim(),
        email: email.trim(),
        clinicName: clinicName.trim(),
        phone: phone && phone.trim() !== '' ? phone : undefined,
        password,
      }

      const { authService } = await import('../services/auth')
      await authService.register(finalData)

      setMessage({ type: 'success', text: 'Conta criada com sucesso!' })

      setTimeout(() => {
        navigate('/dashboard')
      }, 1000)
    } catch (error: any) {
      console.error('Register error:', error)
      const errorMessage = error?.response?.data?.error?.message || 'Erro ao criar conta'
      setMessage({ type: 'error', text: errorMessage })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 lg:grid lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 lg:px-8">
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
                <div className="mb-8">
                  <div className="flex items-center gap-2 text-xs mb-3 text-gray-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    <span>Avertum</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900">
                    Criar Conta
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600">
                    Preencha os dados para cadastrar sua clínica.
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Nome */}
                  <div>
                    <label
                      htmlFor={nameId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Nome completo
                    </label>
                    <div className="relative group/name">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="User icon"
                        >
                          <title>User icon</title>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                          />
                        </svg>
                      </div>
                      <input
                        id={nameId}
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        placeholder="Seu nome completo"
                      />
                    </div>
                  </div>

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
                          aria-label="Email icon"
                        >
                          <title>Email icon</title>
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                          <polyline points="22,6 12,13 2,6"></polyline>
                        </svg>
                      </div>
                      <input
                        id={emailId}
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        placeholder="seu@email.com"
                      />
                    </div>
                  </div>

                  {/* Nome da Clínica */}
                  <div>
                    <label
                      htmlFor={clinicNameId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Nome da clínica
                    </label>
                    <div className="relative group/clinic">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Building icon"
                        >
                          <title>Building icon</title>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M2.25 21h19.5m-18-18v18m2.25-18v18m13.5-18v18m2.25-18v18M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.75m-.75 3h.75m-.75 3h.75m-3.75-16.5h.75m-.75 3h.75m-.75 3h.75m3.75-6h.75m-.75 3h.75"
                          />
                        </svg>
                      </div>
                      <input
                        id={clinicNameId}
                        name="clinicName"
                        type="text"
                        required
                        value={clinicName}
                        onChange={(e) => setClinicName(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        placeholder="Nome da sua clínica"
                      />
                    </div>
                  </div>

                  {/* Telefone */}
                  <div>
                    <label
                      htmlFor={phoneId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Telefone (opcional)
                    </label>
                    <div className="relative group/phone">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Phone icon"
                        >
                          <title>Phone icon</title>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                          />
                        </svg>
                      </div>
                      <input
                        id={phoneId}
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={handlePhoneChange}
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                        placeholder="(11) 99999-9999"
                      />
                    </div>
                  </div>

                  {/* Senha */}
                  <div>
                    <label
                      htmlFor={passwordId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Senha
                    </label>
                    <div className="relative group/password">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Password icon"
                        >
                          <title>Password icon</title>
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                          <path d="m7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                      </div>
                      <input
                        id={passwordId}
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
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
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Hide password"
                          >
                            <title>Hide password</title>
                            <path d="m9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                            <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                            <line x1="2" x2="22" y1="2" y2="22"></line>
                          </svg>
                        ) : (
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Show password"
                          >
                            <title>Show password</title>
                            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Confirmar Senha */}
                  <div>
                    <label
                      htmlFor={confirmPasswordId}
                      className="block text-xs font-medium mb-1.5 text-gray-700"
                    >
                      Confirmar senha
                    </label>
                    <div className="relative group/confirm-password">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Password icon"
                        >
                          <title>Password icon</title>
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                          <path d="m7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                      </div>
                      <input
                        id={confirmPasswordId}
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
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
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Hide password"
                          >
                            <title>Hide password</title>
                            <path d="m9.88 9.88a3 3 0 1 0 4.24 4.24"></path>
                            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path>
                            <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path>
                            <line x1="2" x2="22" y1="2" y2="22"></line>
                          </svg>
                        ) : (
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Show password"
                          >
                            <title>Show password</title>
                            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Terms Checkbox */}
                  <div className="flex items-start gap-3">
                    <div className="relative flex items-center">
                      <input
                        id={acceptTermsId}
                        name="acceptTerms"
                        type="checkbox"
                        className="peer h-4 w-4 shrink-0 rounded-md border border-gray-300 bg-white ring-offset-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sr-only"
                        checked={acceptTerms}
                        onChange={(e) => setAcceptTerms(e.target.checked)}
                      />
                      <div
                        className={`h-4 w-4 shrink-0 rounded-md border bg-white ring-offset-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center cursor-pointer border-gray-300 hover:border-gray-400`}
                        onClick={() => setAcceptTerms(!acceptTerms)}
                      >
                        {acceptTerms && (
                          <svg
                            className="h-3 w-3 text-blue-600"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="3"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                    </div>
                    <label
                      htmlFor={acceptTermsId}
                      className="text-xs text-gray-700 leading-relaxed cursor-pointer"
                      onClick={() => setAcceptTerms(!acceptTerms)}
                    >
                      Aceito os{' '}
                      <Link
                        to="/terms"
                        className="text-blue-600 hover:text-blue-800 hover:underline"
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                      >
                        termos de uso
                      </Link>{' '}
                      e{' '}
                      <Link
                        to="/privacy"
                        className="text-blue-600 hover:text-blue-800 hover:underline"
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                      >
                        política de privacidade
                      </Link>
                    </label>
                  </div>

                  {/* Message */}
                  {message && (
                    <div
                      className={`p-3 rounded-md text-sm ${message.type === 'error'
                          ? 'bg-red-900/30 text-red-300 ring-1 ring-red-500/30'
                          : 'bg-green-900/30 text-green-300 ring-1 ring-green-500/30'
                        }`}
                    >
                      {message.text}
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="lucide lucide-user-plus"
                      aria-label="Register icon"
                    >
                      <title>Register icon</title>
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                      <circle cx="9" cy="7" r="4"></circle>
                      <line x1="19" x2="19" y1="8" y2="14"></line>
                      <line x1="22" x2="16" y1="11" y2="11"></line>
                    </svg>
                    {loading ? 'Criando conta...' : 'Criar conta'}
                  </button>
                </form>

                {/* Footer */}
                <div className="mt-8 text-xs text-gray-500">
                  <div className="flex items-center justify-center">
                    <p>
                      Já tem uma conta?{' '}
                      <Link
                        to="/login"
                        className="hover:underline underline-offset-4 text-blue-600 hover:text-blue-800"
                      >
                        Fazer login
                      </Link>
                    </p>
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
