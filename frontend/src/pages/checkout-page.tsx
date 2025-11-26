import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import type { RefObject } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { PlansService, type Plan } from '@/services/plans'
import { paymentApi } from '@/services/payment'
import {
  CreditCardIcon,
  DocumentTextIcon,
  QrCodeIcon,
  CheckIcon,
  UserIcon,
  EnvelopeIcon,
  IdentificationIcon,
  PhoneIcon,
  BuildingOfficeIcon,
  LockClosedIcon,
  KeyIcon,
  MapPinIcon,
  HomeIcon,
  HashtagIcon,
  SquaresPlusIcon,
  MapIcon,
  BuildingOffice2Icon,
  FlagIcon,
  CalendarIcon,
  CalendarDaysIcon,
  UserCircleIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeSlashIcon
} from '@heroicons/react/24/outline'

type PaymentMethod = 'CREDIT_CARD' | 'BOLETO' | 'PIX'
type PersonType = 'PF' | 'PJ'

type AddressState = {
  zipCode: string
  street: string
  number: string
  complement: string
  neighborhood: string
  city: string
  state: string
}

type FormState = {
  name: string
  email: string
  operationalEmail: string
  password: string
  confirmPassword: string
  personType: PersonType
  document: string
  phone: string
  companyName: string
  paymentMethod: PaymentMethod
  cardNumber: string
  cardHolder: string
  expiryMonth: string
  expiryYear: string
  cvv: string
  acceptTerms: boolean
  acceptPrivacy: boolean
  address: AddressState
  timezone: string
  locale: string
}

const brazilStates = [
  { value: 'AC', label: 'Acre' },
  { value: 'AL', label: 'Alagoas' },
  { value: 'AP', label: 'Amapá' },
  { value: 'AM', label: 'Amazonas' },
  { value: 'BA', label: 'Bahia' },
  { value: 'CE', label: 'Ceará' },
  { value: 'DF', label: 'Distrito Federal' },
  { value: 'ES', label: 'Espírito Santo' },
  { value: 'GO', label: 'Goiás' },
  { value: 'MA', label: 'Maranhão' },
  { value: 'MT', label: 'Mato Grosso' },
  { value: 'MS', label: 'Mato Grosso do Sul' },
  { value: 'MG', label: 'Minas Gerais' },
  { value: 'PA', label: 'Pará' },
  { value: 'PB', label: 'Paraíba' },
  { value: 'PR', label: 'Paraná' },
  { value: 'PE', label: 'Pernambuco' },
  { value: 'PI', label: 'Piauí' },
  { value: 'RJ', label: 'Rio de Janeiro' },
  { value: 'RN', label: 'Rio Grande do Norte' },
  { value: 'RS', label: 'Rio Grande do Sul' },
  { value: 'RO', label: 'Rondônia' },
  { value: 'RR', label: 'Roraima' },
  { value: 'SC', label: 'Santa Catarina' },
  { value: 'SP', label: 'São Paulo' },
  { value: 'SE', label: 'Sergipe' },
  { value: 'TO', label: 'Tocantins' }
]

export const CheckoutPage = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const planId = searchParams.get('planId')
  const openPaymentParam = searchParams.get('openPayment')
  const paymentIdParam = searchParams.get('paymentId')

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [step, setStep] = useState(1)
  const [showPixModal, setShowPixModal] = useState(false)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [paymentData, setPaymentData] = useState<any>(null)
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null)
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'confirmed'>('pending')
  const [loginCredentials, setLoginCredentials] = useState<{email: string, password: string} | null>(null)
  const [shouldAutoOpenPayment, setShouldAutoOpenPayment] = useState(false)
  const defaultTimezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
    } catch (error) {
      console.error('Failed to resolve timezone', error)
      return 'America/Sao_Paulo'
    }
  }, [])

  const defaultLocale = useMemo(() => {
    try {
      if (typeof window !== 'undefined' && window.navigator?.language) {
        return window.navigator.language
      }
    } catch (error) {
      console.error('Failed to resolve locale', error)
    }
    return 'pt-BR'
  }, [])

  const baseInputClasses =
    'w-full rounded-lg border-0 ring-1 ring-gray-300 bg-white py-2.5 pl-12 pr-12 text-sm text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:outline-none transition shadow-sm'

  const baseSelectClasses =
    'w-full rounded-lg border-0 ring-1 ring-gray-300 bg-white py-2.5 pl-12 pr-10 text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:outline-none transition shadow-sm appearance-none'

  const iconWrapperClasses =
    'pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400'

  const zipCodeRef = useRef<HTMLInputElement>(null)
  const streetRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLInputElement>(null)
  const complementRef = useRef<HTMLInputElement>(null)
  const neighborhoodRef = useRef<HTMLInputElement>(null)
  const cityRef = useRef<HTMLInputElement>(null)
  const stateRef = useRef<HTMLInputElement>(null)

  const addressInputRefs: Record<keyof AddressState, RefObject<HTMLInputElement>> = {
    zipCode: zipCodeRef,
    street: streetRef,
    number: numberRef,
    complement: complementRef,
    neighborhood: neighborhoodRef,
    city: cityRef,
    state: stateRef
  }

  const addressFocusOrder: (keyof AddressState)[] = [
    'street',
    'number',
    'complement',
    'neighborhood',
    'city',
    'state'
  ]

  const lastFetchedCep = useRef<string>('')
  const [isFetchingCep, setIsFetchingCep] = useState(false)

  const [formData, setFormData] = useState<FormState>(() => ({
    name: '',
    email: '',
    operationalEmail: '',
    password: '',
    confirmPassword: '',
    personType: 'PF',
    document: '',
    phone: '',
    companyName: '',
    paymentMethod: 'CREDIT_CARD',
    cardNumber: '',
    cardHolder: '',
    expiryMonth: '',
    expiryYear: '',
    cvv: '',
    acceptTerms: false,
    acceptPrivacy: false,
    address: {
      zipCode: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: ''
    },
    timezone: defaultTimezone,
    locale: defaultLocale
  }))

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Função de polling para verificar status do pagamento (usando useCallback)
  const startPaymentPolling = useCallback((paymentId: string, credentials: {email: string, password: string}) => {
    console.log('[Checkout] ========== INICIANDO POLLING ULTRA-RÁPIDO ==========')
    console.log('[Checkout] paymentId:', paymentId)
    console.log('[Checkout] Intervalo: 0.3s (15 verificações nos primeiros 10s)')
    console.log('[Checkout] Timestamp:', new Date().toISOString())

    // Salvar credentials para usar no auto-login
    setLoginCredentials(credentials)

    // Limpar polling anterior se existir
    if (pollingInterval) {
      console.log('[Checkout] Limpando polling anterior...')
      clearInterval(pollingInterval)
      setPollingInterval(null)
    }

    let attemptCount = 0
    let consecutiveErrors = 0
    const MAX_ATTEMPTS = 2000 // 10 minutos (2000 * 0.3s = 600s = 10min)
    const MAX_CONSECUTIVE_ERRORS = 5 // Parar após 5 erros consecutivos
    let isPolling = true
    let currentInterval: NodeJS.Timeout | null = null

    const stopPolling = (reason: string) => {
      console.log(`[Checkout] 🛑 Parando polling: ${reason}`)
      isPolling = false
      if (currentInterval) {
        clearInterval(currentInterval)
        currentInterval = null
      }
      setPollingInterval(null)
    }

    const checkStatus = async () => {
      if (!isPolling) {
        console.log('[Checkout] Polling já foi interrompido, saindo...')
        return
      }

      attemptCount++
      console.log(`[Checkout] ========== TENTATIVA ${attemptCount}/${MAX_ATTEMPTS} ==========`)
      console.log('[Checkout] Timestamp:', new Date().toISOString())

      try {
        // USAR ENDPOINT PÚBLICO (sem autenticação)
        const response = await fetch(`/api/payments/${paymentId}/status/public`)
        console.log('[Checkout] Response status:', response.status)

        if (!response.ok) {
          // ✅ TRATAMENTO DIFERENCIADO DE ERROS HTTP
          if (response.status === 404) {
            console.error('[Checkout] ❌ Pagamento não encontrado (404) - PARANDO POLLING')
            stopPolling('Pagamento não encontrado (404)')
            toast.error('Pagamento não encontrado. Redirecionando...')
            setTimeout(() => navigate('/'), 3000)
            return
          }

          // Outros erros (500, 503, etc) - incrementar contador de erros consecutivos
          consecutiveErrors++
          console.warn(`[Checkout] ⚠️ Erro HTTP ${response.status} (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}) - tentando novamente...`)

          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            stopPolling(`Muitos erros consecutivos (${consecutiveErrors})`)
            toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
            setTimeout(() => navigate('/login'), 3000)
          }
          return
        }

        // ✅ Reset contador de erros em caso de sucesso
        consecutiveErrors = 0

        const data = await response.json()
        console.log('[Checkout] ✅ Response data:', JSON.stringify(data, null, 2))
        console.log('[Checkout] Payment status:', data.status)

        if (data.status === 'CONFIRMED' || data.status === 'RECEIVED') {
          console.log('[Checkout] ========== 🎉 PAGAMENTO CONFIRMADO! ==========')
          console.log('[Checkout] Status detectado:', data.status)
          stopPolling('Pagamento confirmado')

          // Chamar endpoint de confirmação para ativar tenant
          console.log('[Checkout] Chamando endpoint de confirmação...')
          try {
            const confirmResponse = await fetch(`/api/payments/${paymentId}/confirm`, {
              method: 'POST'
            })

            if (confirmResponse.ok) {
              const confirmData = await confirmResponse.json()
              console.log('[Checkout] ✅ Tenant ativado:', confirmData)
              toast.success('Pagamento confirmado! Ativando acesso...')
            } else {
              console.warn('[Checkout] ⚠️ Endpoint de confirmação falhou:', confirmResponse.status)
              toast.success('Pagamento confirmado!')
            }
          } catch (confirmError) {
            console.error('[Checkout] ❌ Erro ao chamar endpoint de confirmação:', confirmError)
            toast.success('Pagamento confirmado!')
          }

          // Atualizar estados em LOTE para garantir re-renderização atômica
          console.log('[Checkout] Atualizando estados...')
          setPaymentStatus('confirmed')
          setShowPixModal(false)
          setShowSuccessModal(true)

          console.log('[Checkout] ✅ Estados atualizados! Modal deve fechar agora.')
        } else if (data.status === 'FAILED' || data.status === 'CANCELLED') {
          console.log('[Checkout] ❌ Pagamento FALHOU ou CANCELADO:', data.status)
          stopPolling('Pagamento falhou/cancelado')
          setPaymentStatus('confirmed') // Mesmo assim mostrar modal de sucesso (webhook pode ter ativado)
          setShowPixModal(false)
          toast.error('Pagamento não foi confirmado')
        } else {
          console.log('[Checkout] Status ainda pendente:', data.status)
        }
      } catch (error) {
        consecutiveErrors++
        console.error(`[Checkout] ❌ Erro no polling (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}):`, error)
        console.error('[Checkout] Error stack:', error instanceof Error ? error.stack : 'No stack')

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          stopPolling(`Muitos erros consecutivos de rede (${consecutiveErrors})`)
          toast.error('Não foi possível verificar o pagamento. Tente novamente mais tarde.')
          setTimeout(() => navigate('/login'), 3000)
        }
      }

      // Timeout de segurança
      if (attemptCount >= MAX_ATTEMPTS) {
        console.log('[Checkout] ⏱️ Timeout atingido (10 minutos)')
        stopPolling('Timeout atingido (10 minutos)')
        toast('Tempo limite excedido. Verifique seu email para confirmar o pagamento.', { icon: '⏱️' })
      }
    }

    // ✅ 15 VERIFICAÇÕES IMEDIATAS NOS PRIMEIROS 10 SEGUNDOS
    console.log('[Checkout] Executando 1ª verificação imediatamente (0s)...')
    checkStatus()

    console.log('[Checkout] Agendando verificações ultra-rápidas...')
    setTimeout(() => { if (isPolling) checkStatus() }, 200)   // 0.2s
    setTimeout(() => { if (isPolling) checkStatus() }, 500)   // 0.5s
    setTimeout(() => { if (isPolling) checkStatus() }, 800)   // 0.8s
    setTimeout(() => { if (isPolling) checkStatus() }, 1200)  // 1.2s
    setTimeout(() => { if (isPolling) checkStatus() }, 1700)  // 1.7s
    setTimeout(() => { if (isPolling) checkStatus() }, 2300)  // 2.3s
    setTimeout(() => { if (isPolling) checkStatus() }, 3000)  // 3s
    setTimeout(() => { if (isPolling) checkStatus() }, 4000)  // 4s
    setTimeout(() => { if (isPolling) checkStatus() }, 5000)  // 5s
    setTimeout(() => { if (isPolling) checkStatus() }, 6000)  // 6s
    setTimeout(() => { if (isPolling) checkStatus() }, 7000)  // 7s
    setTimeout(() => { if (isPolling) checkStatus() }, 8000)  // 8s
    setTimeout(() => { if (isPolling) checkStatus() }, 9000)  // 9s
    setTimeout(() => { if (isPolling) checkStatus() }, 10000) // 10s

    // ✅ POLLING ULTRA-AGRESSIVO A CADA 300ms (após verificações iniciais)
    console.log('[Checkout] Configurando polling contínuo (0.3s)...')
    currentInterval = setInterval(() => {
      if (isPolling) {
        checkStatus()
      } else {
        console.log('[Checkout] isPolling=false, limpando interval...')
        if (currentInterval) {
          clearInterval(currentInterval)
          currentInterval = null
        }
        setPollingInterval(null)
      }
    }, 300) // ✅ 300ms para detecção ULTRA-rápida (5x mais rápido!)

    setPollingInterval(currentInterval)
    console.log('[Checkout] ✅ Polling configurado com sucesso!')
  }, [pollingInterval, navigate]) // Dependências: pollingInterval, navigate

  // Limpar interval quando componente desmontar
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
      }
    }
  }, [pollingInterval])

  // Load plan details
  useEffect(() => {
    // Check if coming from login with payment pending
    if (openPaymentParam === 'true' && paymentIdParam) {
      console.log('[Checkout] Detected auto-open payment with paymentId:', paymentIdParam)
      setShouldAutoOpenPayment(true)
      setLoading(false)
      return
    }

    if (!planId) {
      // If no planId and not coming from payment pending, redirect to home
      if (openPaymentParam !== 'true') {
        navigate('/')
        toast.error('Plano não selecionado')
      }
      return
    }

    const loadPlan = async () => {
      try {
        setLoading(true)
        const plans = await PlansService.getPublicPlans()
        const selectedPlan = plans.find(p => p.id === planId)

        if (!selectedPlan) {
          throw new Error('Plano não encontrado')
        }

        setPlan(selectedPlan)
      } catch (error) {
        console.error('Error loading plan:', error)
        toast.error('Erro ao carregar plano')
        navigate('/')
      } finally {
        setLoading(false)
      }
    }

    loadPlan()
  }, [planId, navigate, openPaymentParam, paymentIdParam])

  // Auto-open payment modal when coming from login with pending payment
  useEffect(() => {
    if (!shouldAutoOpenPayment || !paymentIdParam) {
      return
    }

    const fetchPendingPayment = async () => {
      try {
        console.log('[Checkout] Fetching payment details for paymentId:', paymentIdParam)
        setLoading(true)

        // Fetch payment details from public endpoint (no auth required)
        const response = await fetch(`/api/payments/${paymentIdParam}/status/public`)

        if (!response.ok) {
          throw new Error('Failed to fetch payment')
        }

        const payment = await response.json()
        console.log('[Checkout] Payment data fetched:', payment)

        // Construct paymentData structure expected by modal
        const paymentDataStructure = {
          success: true,
          requiresPaymentConfirmation: true,
          paymentMethod: payment.paymentMethod || 'PIX',
          payment: {
            id: payment.id,
            value: payment.amount,
            pixQrCode: payment.pixQrCode,
            pixCopyPaste: payment.pixCopyPaste,
            bankSlipUrl: payment.bankSlipUrl,
            dueDate: payment.dueDate
          }
        }

        setPaymentData(paymentDataStructure)
        setShowPixModal(true)

        // Clear URL params to avoid reopening on refresh
        window.history.replaceState({}, '', '/checkout')

        // Start polling for payment confirmation
        if (payment.id) {
          startPaymentPolling(payment.id, {
            email: '', // No credentials for auto-open (user will need to login after payment)
            password: ''
          })
        }
      } catch (error) {
        console.error('[Checkout] Error fetching pending payment:', error)
        toast.error('Erro ao carregar pagamento pendente')
        navigate('/login')
      } finally {
        setLoading(false)
        setShouldAutoOpenPayment(false)
      }
    }

    fetchPendingPayment()
  }, [shouldAutoOpenPayment, paymentIdParam, startPaymentPolling, navigate])

  useEffect(() => {
    if (!formData.email) {
      return
    }

    if (formData.operationalEmail) {
      return
    }

    setFormData((prev) => {
      if (prev.operationalEmail) {
        return prev
      }

      return {
        ...prev,
        operationalEmail: formData.email
      }
    })
  }, [formData.email, formData.operationalEmail])

  // Get plan price (já vem definido do backend)
  const calculatePrice = () => {
    if (!plan) {
      return {
        finalPrice: 0
      }
    }

    // O preço já vem definido do plano selecionado
    return {
      finalPrice: plan.price
    }
  }

  const formatDocument = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 11) {
      // Format as CPF: 000.000.000-00
      return cleaned
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    } else {
      // Format as CNPJ: 00.000.000/0000-00
      return cleaned
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
    }
  }

  const formatCardNumber = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{4})(?=\d)/g, '$1 ')
      .trim()
  }

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 10) {
      // Format as: (00) 0000-0000
      return cleaned
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
    } else {
      // Format as: (00) 00000-0000
      return cleaned
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2')
    }
  }

  const formatZipCode = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{5})(\d)/, '$1-$2')
      .slice(0, 9)
  }

  const updateForm = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value
    }))
  }

  const updateAddress = <K extends keyof AddressState>(key: K, value: AddressState[K]) => {
    setFormData((prev) => ({
      ...prev,
      address: {
        ...prev.address,
        [key]: value
      }
    }))
  }

  const focusNextAddressField = (address: AddressState) => {
    const nextKey = addressFocusOrder.find((key) => !(address[key]?.trim()))

    if (!nextKey) {
      return
    }

    const targetRef = addressInputRefs[nextKey]

    if (!targetRef?.current) {
      return
    }

    if (typeof window !== 'undefined' && window.requestAnimationFrame) {
      window.requestAnimationFrame(() => {
        targetRef.current?.focus()
      })
    } else {
      targetRef.current.focus()
    }
  }

  const fetchAddressByCep = async (cepDigits: string, force = false) => {
    if (!force && lastFetchedCep.current === cepDigits) {
      focusNextAddressField(formData.address)
      return
    }

    if (isFetchingCep) {
      return
    }

    setIsFetchingCep(true)

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepDigits}/json/`)

      if (!response.ok) {
        throw new Error('CEP lookup failed')
      }

      const data: any = await response.json()

      if (data?.erro) {
        lastFetchedCep.current = ''
        toast.error('CEP não encontrado')
        return
      }

      let updatedAddress: AddressState | null = null

      setFormData((prev) => {
        const nextAddress: AddressState = {
          ...prev.address,
          zipCode: formatZipCode(cepDigits),
          street: data.logradouro || prev.address.street,
          complement: data.complemento || prev.address.complement,
          neighborhood: data.bairro || prev.address.neighborhood,
          city: data.localidade || prev.address.city,
          state: (data.uf || prev.address.state || '').toUpperCase(),
        }

        updatedAddress = nextAddress

        return {
          ...prev,
          address: nextAddress,
        }
      })

      lastFetchedCep.current = cepDigits

      if (updatedAddress) {
        focusNextAddressField(updatedAddress)
      }
    } catch (error) {
      console.error('CEP lookup error:', error)
      lastFetchedCep.current = ''
      toast.error('Não foi possível buscar o endereço. Verifique o CEP informado.')
    } finally {
      setIsFetchingCep(false)
    }
  }

  const handleZipCodeChange = (value: string) => {
    const formatted = formatZipCode(value)
    updateAddress('zipCode', formatted)

    if (formatted.replace(/\D/g, '').length < 8) {
      lastFetchedCep.current = ''
    }
  }

  useEffect(() => {
    const digits = formData.address.zipCode.replace(/\D/g, '')

    if (digits.length === 8 && digits !== lastFetchedCep.current) {
      void fetchAddressByCep(digits)
    }

    if (digits.length < 8) {
      lastFetchedCep.current = ''
    }
  }, [formData.address.zipCode])

  const isFreePlan = useMemo(() => {
    if (!plan) {
      return false
    }
    return Number(plan.price) === 0
  }, [plan])

  useEffect(() => {
    if (!plan) {
      return
    }

    if (Number(plan.price) === 0) {
      setFormData((prev) => ({
        ...prev,
        paymentMethod: prev.paymentMethod === 'CREDIT_CARD' ? 'PIX' : prev.paymentMethod
      }))
    }
  }, [plan])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!plan) return

    // Validate step
    if (step === 1) {
      const docDigits = formData.document.replace(/\D/g, '')
      const phoneDigits = formData.phone.replace(/\D/g, '')

      if (!formData.name.trim() || !formData.email.trim() || !formData.operationalEmail.trim()) {
        toast.error('Preencha nome, email de login e email operacional')
        return
      }

      if (!docDigits) {
        toast.error('Informe um CPF ou CNPJ válido')
        return
      }

      if (formData.personType === 'PF' && docDigits.length !== 11) {
        toast.error('CPF deve conter 11 dígitos')
        return
      }

      if (formData.personType === 'PJ' && docDigits.length !== 14) {
        toast.error('CNPJ deve conter 14 dígitos')
        return
      }

      if (formData.personType === 'PJ' && !formData.companyName.trim()) {
        toast.error('Informe o nome da clínica (razão social)')
        return
      }

      if (phoneDigits.length < 10) {
        toast.error('Informe um telefone com DDD')
        return
      }

      if (formData.password.length < 8) {
        toast.error('A senha deve conter pelo menos 8 caracteres')
        return
      }

      if (!/[A-Z]/.test(formData.password) || !/[a-z]/.test(formData.password) || !/\d/.test(formData.password)) {
        toast.error('A senha deve ter letras maiúsculas, minúsculas e números')
        return
      }

      if (!/[@$!%*?&]/.test(formData.password)) {
        toast.error('A senha deve conter um caractere especial (@$!%*?&)')
        return
      }

      if (formData.password !== formData.confirmPassword) {
        toast.error('As senhas não conferem')
        return
      }

      if (isFreePlan) {
        setFormData((prev) => ({
          ...prev,
          paymentMethod: prev.paymentMethod === 'CREDIT_CARD' ? 'PIX' : prev.paymentMethod
        }))
        setStep(3)
        return
      }

      setStep(2)
      return
    }

    if (step === 2) {
      const digitsCard = formData.cardNumber.replace(/\s/g, '')

      if (formData.paymentMethod === 'CREDIT_CARD') {
        if (!digitsCard || digitsCard.length < 13) {
          toast.error('Número do cartão inválido')
          return
        }

        if (!formData.cardHolder.trim()) {
          toast.error('Informe o nome impresso no cartão')
          return
        }

        if (!formData.expiryMonth || !formData.expiryYear) {
          toast.error('Informe mês e ano de validade do cartão')
          return
        }

        if (!formData.cvv || formData.cvv.length < 3) {
          toast.error('Informe o código de segurança do cartão')
          return
        }

        const { zipCode, street, number } = formData.address
        if (!zipCode.trim() || !street.trim() || !number.trim()) {
          toast.error('Preencha CEP, endereço e número para pagamento com cartão')
          return
        }
      }

      setStep(3)
      return
    }

    // Step 3 - Submit checkout
    if (!formData.acceptTerms || !formData.acceptPrivacy) {
      toast.error('Aceite os termos de uso e a política de privacidade para continuar')
      return
    }

    try {
      setSubmitting(true)

      const documentDigits = formData.document.replace(/\D/g, '')
      const phoneDigits = formData.phone.replace(/\D/g, '')

      const addressPayload: Record<string, string> = {}
      if (formData.address.zipCode.trim()) {
        addressPayload.zipCode = formData.address.zipCode.replace(/\D/g, '')
      }
      if (formData.address.street.trim()) {
        addressPayload.street = formData.address.street.trim()
      }
      if (formData.address.number.trim()) {
        addressPayload.number = formData.address.number.trim()
      }
      if (formData.address.complement.trim()) {
        addressPayload.complement = formData.address.complement.trim()
      }
      if (formData.address.neighborhood.trim()) {
        addressPayload.neighborhood = formData.address.neighborhood.trim()
      }
      if (formData.address.city.trim()) {
        addressPayload.city = formData.address.city.trim()
      }
      if (formData.address.state.trim()) {
        addressPayload.state = formData.address.state.trim().toUpperCase().slice(0, 2)
      }

      const customerAddress = Object.keys(addressPayload).length > 0 ? addressPayload : undefined

      const normalizedPaymentMethod: PaymentMethod = isFreePlan
        ? 'PIX'
        : formData.paymentMethod

      // Map billingCycle from backend enum to lowercase format
      const billingCycleMap: Record<string, 'monthly' | 'quarterly' | 'semiannually' | 'yearly'> = {
        'MONTHLY': 'monthly',
        'QUARTERLY': 'quarterly',
        'SEMIANNUALLY': 'semiannually',
        'YEARLY': 'yearly'
      }

      const checkoutData = {
        planId: plan.id,
        billingCycle: billingCycleMap[plan.billingCycle] || 'monthly',
        paymentMethod: normalizedPaymentMethod,
        customerData: {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          personType: formData.personType,
          document: documentDigits,
          phone: phoneDigits,
          companyName: formData.personType === 'PJ' ? formData.companyName : undefined,
          operationalEmail: formData.operationalEmail,
          timezone: formData.timezone,
          locale: formData.locale,
          address: customerAddress
        },
        consents: {
          termsOfUse: formData.acceptTerms,
          privacyPolicy: formData.acceptPrivacy
        },
        creditCard:
          !isFreePlan && formData.paymentMethod === 'CREDIT_CARD'
            ? {
                holderName: formData.cardHolder,
                number: formData.cardNumber.replace(/\D/g, ''),
                expiryMonth: formData.expiryMonth,
                expiryYear: formData.expiryYear,
                ccv: formData.cvv
              }
            : undefined
      }

      const result = await paymentApi.checkout(checkoutData)

      // LOGS DETALHADOS para debug
      console.log('[Checkout] Result from backend:', {
        success: result.success,
        requiresPaymentConfirmation: result.requiresPaymentConfirmation,
        paymentMethod: result.paymentMethod,
        hasPayment: !!result.payment,
        paymentId: result.payment?.id,
        hasPixQrCode: !!result.payment?.pixQrCode,
        hasPixCopyPaste: !!result.payment?.pixCopyPaste,
        pixQrCodeLength: result.payment?.pixQrCode?.length,
        pixCopyPasteLength: result.payment?.pixCopyPaste?.length
      })

      // Verificar se precisa aguardar confirmação manual
      if (result.requiresPaymentConfirmation) {
        console.log('[Checkout] Showing PIX modal with data:', result.payment)
        // PIX ou Boleto
        setPaymentData(result)
        setShowPixModal(true)

        // Iniciar polling COM credentials para auto-login
        if (result.payment?.id) {
          startPaymentPolling(result.payment.id, {
            email: formData.email,
            password: formData.password
          })
        } else {
          console.error('[Checkout] Missing payment ID:', {
            hasPaymentId: !!result.payment?.id
          })
        }
      } else {
        // Cartão de crédito ou plano gratuito
        toast.success(result.isFree ? 'Conta criada com sucesso!' : 'Assinatura criada com sucesso!')

        if (result.redirectUrl) {
          navigate(result.redirectUrl)
        } else {
          navigate('/login')
        }
      }
    } catch (error: any) {
      console.error('Checkout error:', error)
      toast.error(error.response?.data?.error || 'Erro ao processar pagamento')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    )
  }

  if (!plan) {
    return null
  }

  const pricing = calculatePrice()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <img src="/logo.png" alt="OdontoGest Pro" className="h-8" />
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">Checkout Seguro</span>
              <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form */}
          <div className="lg:col-span-2">
            {/* Progress Steps */}
            <div className="mb-8">
              <div className="flex items-center">
                <div className={`flex items-center ${step >= 1 ? 'text-primary-600' : 'text-gray-400'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step >= 1 ? 'bg-primary-600 text-white' : 'bg-gray-200'}`}>
                    {step > 1 ? <CheckIcon className="h-5 w-5" /> : '1'}
                  </div>
                  <span className="ml-2 text-sm font-medium">Seus Dados</span>
                </div>
                <div className={`flex-1 mx-4 h-0.5 ${step >= 2 ? 'bg-primary-600' : 'bg-gray-200'}`} />
                <div className={`flex items-center ${step >= 2 ? 'text-primary-600' : 'text-gray-400'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step >= 2 ? 'bg-primary-600 text-white' : 'bg-gray-200'}`}>
                    {step > 2 ? <CheckIcon className="h-5 w-5" /> : '2'}
                  </div>
                  <span className="ml-2 text-sm font-medium">Pagamento</span>
                </div>
                <div className={`flex-1 mx-4 h-0.5 ${step >= 3 ? 'bg-primary-600' : 'bg-gray-200'}`} />
                <div className={`flex items-center ${step >= 3 ? 'text-primary-600' : 'text-gray-400'}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${step >= 3 ? 'bg-primary-600 text-white' : 'bg-gray-200'}`}>
                    3
                  </div>
                  <span className="ml-2 text-sm font-medium">Confirmação</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="bg-white shadow-sm rounded-lg p-6">
              {step === 1 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">Informações da Clínica</h2>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Tipo de Pessoa *</label>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {(['PF', 'PJ'] as PersonType[]).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => updateForm('personType', type)}
                              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
                                formData.personType === type
                                  ? 'border-primary-600 bg-primary-50 text-primary-600'
                                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                              }`}
                            >
                              {type === 'PF' ? 'Pessoa Física' : 'Pessoa Jurídica'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Nome completo *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <UserIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => updateForm('name', e.target.value)}
                            className={baseInputClasses}
                            placeholder="Digite o nome completo"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Email (login) *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <EnvelopeIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="email"
                            value={formData.email}
                            onChange={(e) => updateForm('email', e.target.value)}
                            className={baseInputClasses}
                            placeholder="email@exemplo.com"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Email operacional *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <EnvelopeIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="email"
                            value={formData.operationalEmail}
                            onChange={(e) => updateForm('operationalEmail', e.target.value)}
                            className={baseInputClasses}
                            placeholder="financeiro@clinica.com"
                            required
                          />
                        </div>
                        <p className="mt-1 text-xs text-gray-500">Usado para cobranças e comunicações financeiras.</p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">{formData.personType === 'PJ' ? 'CNPJ' : 'CPF'} *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <IdentificationIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="text"
                            value={formData.document}
                            onChange={(e) => updateForm('document', formatDocument(e.target.value))}
                            className={baseInputClasses}
                            maxLength={18}
                            inputMode="numeric"
                            placeholder={formData.personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Telefone (WhatsApp) *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <PhoneIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="tel"
                            value={formData.phone}
                            onChange={(e) => updateForm('phone', formatPhone(e.target.value))}
                            className={baseInputClasses}
                            maxLength={15}
                            inputMode="tel"
                            placeholder="(00) 00000-0000"
                            required
                          />
                        </div>
                      </div>

                      {formData.personType === 'PJ' && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Nome da Clínica *</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <BuildingOfficeIcon className="h-5 w-5" />
                            </span>
                            <input
                              type="text"
                              value={formData.companyName}
                              onChange={(e) => updateForm('companyName', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Razão social da clínica"
                              required
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-md font-semibold text-gray-900 mb-4">Dados de acesso</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Senha *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <LockClosedIcon className="h-5 w-5" />
                          </span>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={formData.password}
                            onChange={(e) => updateForm('password', e.target.value)}
                            className={baseInputClasses}
                            placeholder="Crie uma senha forte"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                            aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          >
                            {showPassword ? (
                              <EyeSlashIcon className="h-5 w-5" />
                            ) : (
                              <EyeIcon className="h-5 w-5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Confirmar senha *</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <KeyIcon className="h-5 w-5" />
                          </span>
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={formData.confirmPassword}
                            onChange={(e) => updateForm('confirmPassword', e.target.value)}
                            className={baseInputClasses}
                            placeholder="Repita a senha"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                            aria-label={showConfirmPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          >
                            {showConfirmPassword ? (
                              <EyeSlashIcon className="h-5 w-5" />
                            ) : (
                              <EyeIcon className="h-5 w-5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-md font-semibold text-gray-900 mb-4">Endereço principal</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">CEP</label>
                        <div className="mt-1 flex gap-2">
                          <div className="relative flex-1">
                            <span className={iconWrapperClasses}>
                              <MapPinIcon className="h-5 w-5" />
                            </span>
                            <input
                              ref={zipCodeRef}
                              type="text"
                              value={formData.address.zipCode}
                              onChange={(e) => handleZipCodeChange(e.target.value)}
                              className={baseInputClasses}
                              maxLength={9}
                              inputMode="numeric"
                              placeholder="00000-000"
                            />
                            {isFetchingCep && (
                              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-blue-500">
                                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                  <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                  />
                                  <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z"
                                  />
                                </svg>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Endereço</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <HomeIcon className="h-5 w-5" />
                            </span>
                            <input
                              ref={streetRef}
                              type="text"
                              value={formData.address.street}
                              onChange={(e) => updateAddress('street', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Rua, avenida, etc."
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Número</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <HashtagIcon className="h-5 w-5" />
                            </span>
                            <input
                              ref={numberRef}
                              type="text"
                              value={formData.address.number}
                              onChange={(e) => updateAddress('number', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Nº"
                              inputMode="numeric"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Complemento</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <SquaresPlusIcon className="h-5 w-5" />
                            </span>
                            <input
                              ref={complementRef}
                              type="text"
                              value={formData.address.complement}
                              onChange={(e) => updateAddress('complement', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Apto, sala, bloco"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Bairro</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <MapIcon className="h-5 w-5" />
                            </span>
                            <input
                              ref={neighborhoodRef}
                              type="text"
                              value={formData.address.neighborhood}
                              onChange={(e) => updateAddress('neighborhood', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Bairro"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Cidade</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <BuildingOffice2Icon className="h-5 w-5" />
                            </span>
                            <input
                              ref={cityRef}
                              type="text"
                              value={formData.address.city}
                              onChange={(e) => updateAddress('city', e.target.value)}
                              className={baseInputClasses}
                              placeholder="Cidade"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Estado (UF)</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <FlagIcon className="h-5 w-5" />
                            </span>
                            <select
                              value={formData.address.state}
                              onChange={(e) => updateAddress('state', e.target.value)}
                              className={baseSelectClasses}
                              required
                            >
                              <option value="">Selecione o estado</option>
                              {brazilStates.map((state) => (
                                <option key={state.value} value={state.value}>
                                  {state.label}
                                </option>
                              ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                              <ChevronDownIcon className="h-5 w-5" />
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Estado (UF)</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <FlagIcon className="h-5 w-5" />
                          </span>
                          <input
                            ref={stateRef}
                            type="text"
                            value={formData.address.state}
                            onChange={(e) => updateAddress('state', e.target.value.toUpperCase().slice(0, 2))}
                            className={`${baseInputClasses} uppercase`}
                            maxLength={2}
                            inputMode="text"
                            placeholder="UF"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">Forma de Pagamento</h2>

                  {/* Payment Method */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Método de Pagamento</label>
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => updateForm('paymentMethod', 'CREDIT_CARD')}
                        className={`w-full px-4 py-3 rounded-lg border flex items-center justify-between ${
                          formData.paymentMethod === 'CREDIT_CARD'
                            ? 'border-primary-600 bg-primary-50'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center">
                          <CreditCardIcon className="h-5 w-5 mr-3" />
                          <span className="font-medium">Cartão de Crédito</span>
                        </div>
                        {formData.paymentMethod === 'CREDIT_CARD' && (
                          <CheckIcon className="h-5 w-5 text-primary-600" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateForm('paymentMethod', 'BOLETO')}
                        className={`w-full px-4 py-3 rounded-lg border flex items-center justify-between ${
                          formData.paymentMethod === 'BOLETO'
                            ? 'border-primary-600 bg-primary-50'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center">
                          <DocumentTextIcon className="h-5 w-5 mr-3" />
                          <span className="font-medium">Boleto Bancário</span>
                        </div>
                        {formData.paymentMethod === 'BOLETO' && (
                          <CheckIcon className="h-5 w-5 text-primary-600" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateForm('paymentMethod', 'PIX')}
                        className={`w-full px-4 py-3 rounded-lg border flex items-center justify-between ${
                          formData.paymentMethod === 'PIX'
                            ? 'border-primary-600 bg-primary-50'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center">
                          <QrCodeIcon className="h-5 w-5 mr-3" />
                          <span className="font-medium">PIX</span>
                        </div>
                        {formData.paymentMethod === 'PIX' && (
                          <CheckIcon className="h-5 w-5 text-primary-600" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Credit Card Fields */}
                  {formData.paymentMethod === 'CREDIT_CARD' && (
                    <div className="space-y-4 pt-4 border-t">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Número do Cartão</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <CreditCardIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="text"
                            value={formData.cardNumber}
                            onChange={(e) => updateForm('cardNumber', formatCardNumber(e.target.value))}
                            className={baseInputClasses}
                            placeholder="0000 0000 0000 0000"
                            maxLength={19}
                            inputMode="numeric"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Nome no Cartão</label>
                        <div className="mt-1 relative">
                          <span className={iconWrapperClasses}>
                            <UserCircleIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="text"
                            value={formData.cardHolder}
                            onChange={(e) => updateForm('cardHolder', e.target.value.toUpperCase())}
                            className={`${baseInputClasses} uppercase`}
                            placeholder="JOÃO DA SILVA"
                            autoCapitalize="characters"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Mês</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <CalendarIcon className="h-5 w-5" />
                            </span>
                            <select
                              value={formData.expiryMonth}
                              onChange={(e) => updateForm('expiryMonth', e.target.value)}
                              className={baseSelectClasses}
                              required
                            >
                              <option value="">MM</option>
                              {[...Array(12)].map((_, i) => (
                                <option key={i} value={String(i + 1).padStart(2, '0')}>
                                  {String(i + 1).padStart(2, '0')}
                                </option>
                              ))}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                              <ChevronDownIcon className="h-5 w-5" />
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700">Ano</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <CalendarDaysIcon className="h-5 w-5" />
                            </span>
                            <select
                              value={formData.expiryYear}
                              onChange={(e) => updateForm('expiryYear', e.target.value)}
                              className={baseSelectClasses}
                              required
                            >
                              <option value="">AAAA</option>
                              {[...Array(10)].map((_, i) => {
                                const year = new Date().getFullYear() + i
                                return (
                                  <option key={year} value={String(year)}>
                                    {year}
                                  </option>
                                )
                              })}
                            </select>
                            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400">
                              <ChevronDownIcon className="h-5 w-5" />
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700">CVV</label>
                          <div className="mt-1 relative">
                            <span className={iconWrapperClasses}>
                              <KeyIcon className="h-5 w-5" />
                            </span>
                            <input
                              type="text"
                              value={formData.cvv}
                              onChange={(e) => updateForm('cvv', e.target.value.replace(/\D/g, ''))}
                              className={baseInputClasses}
                              placeholder="123"
                              maxLength={4}
                              inputMode="numeric"
                              required
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">Confirmação do Pedido</h2>

                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Plano:</span>
                      <span className="font-medium">{plan.displayName}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Periodicidade:</span>
                      <span className="font-medium">
                        {plan.billingCycle === 'MONTHLY' && 'Mensal'}
                        {plan.billingCycle === 'QUARTERLY' && 'Trimestral'}
                        {plan.billingCycle === 'SEMIANNUALLY' && 'Semestral'}
                        {plan.billingCycle === 'YEARLY' && 'Anual'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Forma de Pagamento:</span>
                      <span className="font-medium">
                        {isFreePlan
                          ? 'Plano Gratuito'
                          : formData.paymentMethod === 'CREDIT_CARD'
                            ? 'Cartão de Crédito'
                            : formData.paymentMethod === 'BOLETO'
                              ? 'Boleto Bancário'
                              : 'PIX'}
                      </span>
                    </div>
                    <div className="flex justify-between text-lg font-semibold pt-2 border-t">
                      <span>Total:</span>
                      <span>R$ {pricing.finalPrice.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="flex items-start">
                      <input
                        type="checkbox"
                        checked={formData.acceptTerms}
                        onChange={(e) => updateForm('acceptTerms', e.target.checked)}
                        className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-600">
                        Li e aceito os{' '}
                        <a href="#" className="text-primary-600 hover:underline">termos de uso</a>.
                      </span>
                    </label>

                    <label className="flex items-start">
                      <input
                        type="checkbox"
                        checked={formData.acceptPrivacy}
                        onChange={(e) => updateForm('acceptPrivacy', e.target.checked)}
                        className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-600">
                        Concordo com a{' '}
                        <a href="#" className="text-primary-600 hover:underline">política de privacidade</a> e o tratamento dos meus dados.
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-6 flex justify-between">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep(step - 1)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
                  >
                    Voltar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="ml-auto px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? (
                    'Processando...'
                  ) : step === 3 ? (
                    'Confirmar Assinatura'
                  ) : (
                    'Continuar'
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white shadow-sm rounded-lg p-6 sticky top-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Resumo do Pedido</h3>

              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900">{plan.displayName}</h4>
                  <p className="text-sm text-gray-600 mt-1">{plan.description}</p>
                </div>

                <div className="space-y-2 pt-4 border-t">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Periodicidade:</span>
                    <span className="font-medium">
                      {plan.billingCycle === 'MONTHLY' && 'Mensal'}
                      {plan.billingCycle === 'QUARTERLY' && 'Trimestral'}
                      {plan.billingCycle === 'SEMIANNUALLY' && 'Semestral'}
                      {plan.billingCycle === 'YEARLY' && 'Anual'}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <div className="flex justify-between text-lg font-semibold">
                    <span>Total:</span>
                    <span>R$ {pricing.finalPrice.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Cobrança {plan.billingCycle === 'MONTHLY' ? 'mensal' : plan.billingCycle === 'QUARTERLY' ? 'trimestral' : plan.billingCycle === 'SEMIANNUALLY' ? 'semestral' : 'anual'}
                  </p>
                </div>

                <div className="pt-4 border-t space-y-2">
                  <div className="flex items-center text-sm text-gray-600">
                    <CheckIcon className="h-5 w-5 text-green-500 mr-2" />
                    Garantia de 14 dias
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <CheckIcon className="h-5 w-5 text-green-500 mr-2" />
                    Pagamento seguro
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <CheckIcon className="h-5 w-5 text-green-500 mr-2" />
                    Suporte especializado
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Pagamento PIX/Boleto */}
      {showPixModal && paymentData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              {paymentData.paymentMethod === 'PIX' ? 'Pagamento via PIX' : 'Boleto Bancário'}
            </h3>

            {paymentData.paymentMethod === 'PIX' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Escaneie o QR Code abaixo ou copie o código PIX para fazer o pagamento:
                </p>

                {paymentData.payment?.pixQrCode && (() => {
                  // LOG para debug
                  console.log('[Checkout] Rendering QR Code:', {
                    type: typeof paymentData.payment.pixQrCode,
                    isBase64: paymentData.payment.pixQrCode.startsWith('data:'),
                    length: paymentData.payment.pixQrCode.length
                  })

                  return (
                    <div className="flex justify-center bg-gray-50 p-4 rounded-lg">
                      <img
                        src={
                          paymentData.payment.pixQrCode.startsWith('data:')
                            ? paymentData.payment.pixQrCode
                            : `data:image/png;base64,${paymentData.payment.pixQrCode}`
                        }
                        alt="QR Code PIX"
                        className="w-64 h-64"
                        onError={(e) => {
                          console.error('[Checkout] QR Code failed to load')
                          console.log('[Checkout] QR Code data:', paymentData.payment.pixQrCode?.substring(0, 100))
                        }}
                      />
                    </div>
                  )
                })()}

                {paymentData.payment?.pixCopyPaste && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Código PIX Copia e Cola:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={paymentData.payment.pixCopyPaste}
                        readOnly
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(paymentData.payment.pixCopyPaste)
                          toast.success('Código PIX copiado!')
                        }}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
                      >
                        Copiar
                      </button>
                    </div>
                  </div>
                )}

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800">
                    <strong>Valor:</strong> R$ {paymentData.payment?.value?.toFixed(2)}
                  </p>
                  <p className="text-sm text-blue-800 mt-1">
                    ⏱️ Aguardando confirmação do pagamento...
                  </p>
                </div>
              </div>
            )}

            {paymentData.paymentMethod === 'BOLETO' && paymentData.payment?.bankSlipUrl && (
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Clique no botão abaixo para visualizar e pagar o boleto:
                </p>

                <a
                  href={paymentData.payment.bankSlipUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full px-4 py-3 bg-blue-600 text-white text-center rounded-lg hover:bg-blue-700 font-medium"
                >
                  Visualizar Boleto
                </a>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800">
                    <strong>Valor:</strong> R$ {paymentData.payment?.value?.toFixed(2)}
                  </p>
                  <p className="text-sm text-blue-800 mt-1">
                    <strong>Vencimento:</strong> {new Date(paymentData.payment?.dueDate).toLocaleDateString('pt-BR')}
                  </p>
                  <p className="text-sm text-blue-800 mt-1">
                    ⏱️ Aguardando confirmação do pagamento...
                  </p>
                </div>
              </div>
            )}

            <p className="text-xs text-gray-500 mt-4 text-center">
              Esta janela será atualizada automaticamente após a confirmação do pagamento.
            </p>
          </div>
        </div>
      )}

      {/* Modal de Sucesso */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-8 text-center">
            <div className="mb-4">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckIcon className="h-10 w-10 text-green-600" />
              </div>
            </div>

            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              Pagamento Confirmado!
            </h3>

            <p className="text-gray-600 mb-6">
              Sua assinatura foi ativada com sucesso. Agora você pode acessar a plataforma completa.
            </p>

            <button
              onClick={async () => {
                if (!loginCredentials) {
                  console.error('[Checkout] No login credentials available')
                  toast.error('Erro ao fazer login. Redirecionando...')
                  navigate('/login')
                  return
                }

                try {
                  console.log('[Checkout] Auto-login com email:', loginCredentials.email)

                  // Fazer login via API
                  const loginResponse = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      email: loginCredentials.email,
                      password: loginCredentials.password
                    })
                  })

                  if (!loginResponse.ok) {
                    throw new Error('Login falhou')
                  }

                  const loginData = await loginResponse.json()
                  console.log('[Checkout] Login bem-sucedido:', loginData)

                  // Salvar token e dados do usuário no localStorage
                  localStorage.setItem('auth_token', loginData.token)
                  localStorage.setItem('auth_refresh_token', loginData.refreshToken || '')
                  localStorage.setItem('auth_user', JSON.stringify(loginData.user))
                  localStorage.setItem('auth_tenant', JSON.stringify(loginData.tenant))

                  toast.success('Login realizado com sucesso!')

                  // Redirecionar para dashboard
                  navigate('/dashboard')
                } catch (error) {
                  console.error('[Checkout] Erro no auto-login:', error)
                  toast.error('Erro ao fazer login. Por favor, faça login manualmente.')
                  navigate('/login')
                }
              }}
              className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
            >
              Acessar Área de Membros
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default CheckoutPage
