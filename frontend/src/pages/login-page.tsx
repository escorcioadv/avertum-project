import type React from 'react'
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Dialog, Transition } from '@headlessui/react'
import { useAuth } from '../contexts/auth-context'

// Placeholder Google Login Button component
function GoogleLoginButton({
  onSuccess,
  onError,
  className = '',
  disabled = false,
  redirectUrl = '/dashboard',
}: {
  onSuccess: (user: any) => void
  onError: (error: string) => void
  className?: string
  disabled?: boolean
  redirectUrl?: string
}) {
  const handleGoogleLogin = () => {
    // Placeholder implementation
    onError('Login com Google ainda não implementado')
  }

  return (
    <button
      type="button"
      onClick={handleGoogleLogin}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium ring-1 hover:ring-gray-500/40 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400/60 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
        <title>Google logo</title>
        <path
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          fill="#4285F4"
        />
        <path
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          fill="#34A853"
        />
        <path
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          fill="#FBBC05"
        />
        <path
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          fill="#EA4335"
        />
      </svg>
      Continuar com Google
    </button>
  )
}

interface MessageType {
  type: 'success' | 'error'
  text: string
}

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<MessageType | null>(null)
  const [showPaymentPendingModal, setShowPaymentPendingModal] = useState(false)
  const [pendingPaymentMessage, setPendingPaymentMessage] = useState('')
  const [pendingPaymentId, setPendingPaymentId] = useState<string | null>(null)

  const navigate = useNavigate()
  const location = useLocation()
  const { login, user } = useAuth() // Usar o AuthContext

  // Generate unique IDs for form elements
  const emailId = useId()
  const passwordId = useId()
  const rememberId = useId()

  const from = location.state?.from?.pathname

  // Fazer redirect quando o usuário estiver autenticado
  // IMPORTANTE: usar useRef para evitar múltiplos redirecionamentos
  const hasRedirected = useRef(false)

  useEffect(() => {
    // Only redirect if we're on the login page
    // Don't redirect if user is already on another page (e.g., after refresh)
    if (user && !hasRedirected.current && location.pathname === '/login') {
      hasRedirected.current = true
      const userRole = user.role

      // SUPER_ADMIN sempre vai para /admin, independente do 'from'
      if (userRole === 'SUPER_ADMIN' || userRole === 'super_admin') {
        navigate('/admin', { replace: true })
      }
      // PACIENTE sempre vai para /patient
      else if (userRole === 'PACIENTE' || userRole === 'paciente') {
        navigate('/patient', { replace: true })
      }
      // Se tem 'from' e não é SUPER_ADMIN/PACIENTE, redireciona para lá
      else if (from) {
        navigate(from, { replace: true })
      }
      // Caso contrário (ADMIN/EQUIPE sem from), vai para dashboard
      else {
        navigate('/dashboard', { replace: true })
      }
    }
  }, [user, navigate, from, location.pathname])

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      await login({ email, password })
      setMessage({ type: 'success', text: 'Login realizado com sucesso!' })

      // Aguardar um pequeno delay para garantir que o localStorage foi salvo
      await new Promise((resolve) => setTimeout(resolve, 100))
    } catch (error: any) {
      console.error('Login error:', error)

      // Verificar se é erro de pagamento pendente (403 com USER_INACTIVE ou TENANT_INACTIVE)
      if (error?.response?.status === 403) {
        const errorCode = error?.response?.data?.error?.code
        const errorMetadata = error?.response?.data?.error?.metadata

        if (errorCode === 'USER_INACTIVE' || errorCode === 'TENANT_INACTIVE') {
          // Mostrar modal de pagamento pendente
          setPendingPaymentMessage(
            error?.response?.data?.error?.message ||
            'Seu pagamento está pendente. Por favor, complete o pagamento para acessar o sistema.'
          )
          // Capturar paymentId se disponível
          setPendingPaymentId(errorMetadata?.paymentId || null)
          setShowPaymentPendingModal(true)
          setLoading(false)
          return
        }
      }

      // Outros erros: mostrar mensagem de erro como antes
      const errorMessage =
        error?.response?.data?.error?.message || error?.message || 'Erro ao fazer login'
      setMessage({ type: 'error', text: errorMessage })
    } finally {
      setLoading(false)
    }
  }

  // Se o usuário já está autenticado, não renderiza o formulário
  if (user) {
    return null
  }

  return (
    <>
      {/* Modal de Pagamento Pendente */}
      <Transition appear show={showPaymentPendingModal} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setShowPaymentPendingModal(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black bg-opacity-30" />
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
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white p-6 text-left align-middle shadow-xl transition-all">
                  {/* Ícone de Aviso */}
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-yellow-100">
                    <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                  </div>

                  {/* Título */}
                  <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900 mt-3 text-center">
                    Pagamento Pendente
                  </Dialog.Title>

                  {/* Mensagem */}
                  <div className="mt-2">
                    <p className="text-sm text-gray-500 text-center">
                      {pendingPaymentMessage}
                    </p>
                  </div>

                  {/* Botões */}
                  <div className="mt-6 flex gap-3">
                    <button
                      type="button"
                      className="inline-flex flex-1 justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                      onClick={() => setShowPaymentPendingModal(false)}
                    >
                      Fechar
                    </button>
                    <button
                      type="button"
                      className="inline-flex flex-1 justify-center rounded-md border border-transparent bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                      onClick={() => {
                        setShowPaymentPendingModal(false)

                        // Navegar para landing page
                        navigate('/')

                        // Tentar fazer scroll múltiplas vezes até encontrar o elemento
                        const tryScroll = (attempts = 0) => {
                          const pricingSection = document.getElementById('pricing')

                          if (pricingSection) {
                            // Elemento encontrado, fazer scroll
                            pricingSection.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start'
                            })
                            console.log('[Scroll] Scroll realizado com sucesso na tentativa', attempts + 1)
                          } else if (attempts < 10) {
                            // Elemento ainda não existe, tentar novamente
                            setTimeout(() => tryScroll(attempts + 1), 200)
                          } else {
                            console.error('[Scroll] Elemento #pricing não encontrado após 10 tentativas (2 segundos)')
                          }
                        }

                        // Iniciar tentativas após 100ms
                        setTimeout(() => tryScroll(), 100)
                      }}
                    >
                      Ir para Pagamento
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 lg:grid lg:grid-cols-2">
      <div className="flex min-h-screen items-center justify-center px-4 py-8 lg:px-8">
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
                    Entrar
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600">
                    Use seu email e palavra-passe para acessar o sistema.
                  </p>
                </div>

                {/* Message Alert */}
                {message && (
                  <div className={`rounded-lg p-3 text-sm ${
                    message.type === 'error'
                      ? 'bg-red-50 text-red-800 border border-red-200'
                      : 'bg-green-50 text-green-800 border border-green-200'
                  }`}>
                    {message.text}
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleEmailLogin} className="space-y-5">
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
                        className="w-full rounded-lg placeholder-gray-400 border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white text-gray-900 hover:border-gray-400 disabled:bg-gray-50 disabled:cursor-not-allowed"
                        placeholder="email@exemplo.com"
                        style={{
                          WebkitBoxShadow: '0 0 0 1000px white inset',
                          WebkitTextFillColor: '#111827',
                          backgroundColor: 'white'
                        } as React.CSSProperties}
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor={passwordId}
                        className="block text-xs font-medium mb-1.5 text-gray-700"
                      >
                        Palavra-passe
                      </label>
                    </div>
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
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={loading}
                        className="w-full rounded-lg placeholder-gray-400 border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 pr-11 py-2.5 text-sm bg-white text-gray-900 hover:border-gray-400 disabled:bg-gray-50 disabled:cursor-not-allowed"
                        placeholder="••••••••"
                        style={{
                          WebkitBoxShadow: '0 0 0 1000px white inset',
                          WebkitTextFillColor: '#111827',
                          backgroundColor: 'white'
                        } as React.CSSProperties}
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

                  {/* Options */}
                  <div className="flex items-center justify-between">
                    <div />
                    <Link
                      to="/forgot-password"
                      className="text-xs hover:underline underline-offset-4 text-blue-600 hover:text-blue-800"
                    >
                      Esqueceu a palavra-passe ?
                    </Link>
                  </div>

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
                      className="lucide lucide-log-in-icon lucide-log-in"
                      aria-label="Login icon"
                    >
                      <title>Login icon</title>
                      <path d="m10 17 5-5-5-5"></path>
                      <path d="M15 12H3"></path>
                      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                    </svg>
                    {loading ? 'A entrar...' : 'Entrar'}
                  </button>
                </form>

                {/* Footer */}
                <div className="mt-16 text-xs text-gray-500">
                  <div className="flex items-center justify-between">
                    <p>
                      Não tem uma conta?{' '}
                      <Link
                        to="/register"
                        className="hover:underline underline-offset-4 text-blue-600 hover:text-blue-800"
                      >
                        Criar conta
                      </Link>
                    </p>
                    <div className="flex items-center gap-3">
                      <button type="button" className="transition hover:text-gray-700">
                        Termos
                      </button>
                      <span className="text-gray-400">•</span>
                      <button type="button" className="transition hover:text-gray-700">
                        Privacidade
                      </button>
                    </div>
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
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
      </div>
      </div>
    </>
  )
}
