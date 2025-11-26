import { useState, useEffect, useMemo, useCallback } from 'react'
import { Modal } from '@/components/ui/modal'
import { toast } from 'react-hot-toast'
import { paymentApi } from '@/services/payment'
import type { Plan } from '@/types/admin'
import { TermsOfServiceModal } from '@/components/legal/TermsOfServiceModal'
import { PrivacyPolicyModal } from '@/components/legal/PrivacyPolicyModal'
import {
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  IdentificationIcon,
  BuildingOfficeIcon,
  LockClosedIcon,
  KeyIcon,
  CreditCardIcon,
  DocumentTextIcon,
  QrCodeIcon,
  CheckIcon,
  MapPinIcon,
  HomeIcon,
  HashtagIcon,
  SquaresPlusIcon,
  MapIcon,
  BuildingOffice2Icon,
  FlagIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeSlashIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  UserCircleIcon,
  CalendarIcon
} from '@heroicons/react/24/outline'

interface CheckoutModalProps {
  isOpen: boolean
  plan: Plan | null
  onClose: () => void
}

type PaymentMethod = 'CREDIT_CARD' | 'BOLETO' | 'PIX'
type PersonType = 'PF' | 'PJ'

interface FormData {
  // Etapa 1
  name: string
  email: string
  phone: string
  personType: PersonType
  companyName: string
  document: string

  // Etapa 2
  password: string
  confirmPassword: string

  // Etapa 3
  paymentMethod: PaymentMethod
  creditCard: {
    holderName: string
    number: string
    expiryMonth: string
    expiryYear: string
    ccv: string
  }
  address: {
    zipCode: string
    street: string
    number: string
    complement: string
    neighborhood: string
    city: string
    state: string
  }

  // Etapa 4
  acceptTerms: boolean
  acceptPrivacy: boolean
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

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, plan, onClose }) => {
  const [currentStep, setCurrentStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isFetchingCep, setIsFetchingCep] = useState(false)
  const [paymentData, setPaymentData] = useState<any>(null)
  const [showPaymentPending, setShowPaymentPending] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'confirmed' | 'failed'>('pending')
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null)
  const [showTermsModal, setShowTermsModal] = useState(false)
  const [showPrivacyModal, setShowPrivacyModal] = useState(false)
  const [isSimulating, setIsSimulating] = useState(false)

  const defaultTimezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
    } catch (error) {
      console.error('Failed to resolve timezone', error)
      return 'America/Sao_Paulo'
    }
  }, [])

  const [formData, setFormData] = useState<FormData>({
    name: '',
    email: '',
    phone: '',
    personType: 'PF',
    companyName: '',
    document: '',
    password: '',
    confirmPassword: '',
    paymentMethod: 'CREDIT_CARD',
    creditCard: {
      holderName: '',
      number: '',
      expiryMonth: '',
      expiryYear: '',
      ccv: ''
    },
    address: {
      zipCode: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: ''
    },
    acceptTerms: false,
    acceptPrivacy: false
  })

  const isFreePlan = useMemo(() => {
    if (!plan) return false
    return Number(plan.price) === 0
  }, [plan])

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(1)
      setShowSuccess(false)
      setFormData({
        name: '',
        email: '',
        phone: '',
        personType: 'PF',
        companyName: '',
        document: '',
        password: '',
        confirmPassword: '',
        paymentMethod: 'CREDIT_CARD',
        creditCard: {
          holderName: '',
          number: '',
          expiryMonth: '',
          expiryYear: '',
          ccv: ''
        },
        address: {
          zipCode: '',
          street: '',
          number: '',
          complement: '',
          neighborhood: '',
          city: '',
          state: ''
        },
        acceptTerms: false,
        acceptPrivacy: false
      })
    }
  }, [isOpen])

  // Format functions
  const formatDocument = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 11) {
      return cleaned
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    } else {
      return cleaned
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
    }
  }

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length <= 10) {
      return cleaned
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2')
    } else {
      return cleaned
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2')
    }
  }

  const formatCardNumber = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{4})(?=\d)/g, '$1 ')
      .trim()
  }

  const formatZipCode = (value: string) => {
    return value
      .replace(/\D/g, '')
      .replace(/(\d{5})(\d)/, '$1-$2')
      .slice(0, 9)
  }

  // Validate CPF
  const validateCPF = (cpf: string): boolean => {
    const cleaned = cpf.replace(/\D/g, '')
    if (cleaned.length !== 11) return false
    if (/^(\d)\1{10}$/.test(cleaned)) return false

    let sum = 0
    for (let i = 0; i < 9; i++) {
      sum += parseInt(cleaned.charAt(i)) * (10 - i)
    }
    let digit = 11 - (sum % 11)
    if (digit >= 10) digit = 0
    if (digit !== parseInt(cleaned.charAt(9))) return false

    sum = 0
    for (let i = 0; i < 10; i++) {
      sum += parseInt(cleaned.charAt(i)) * (11 - i)
    }
    digit = 11 - (sum % 11)
    if (digit >= 10) digit = 0
    if (digit !== parseInt(cleaned.charAt(10))) return false

    return true
  }

  // Validate CNPJ
  const validateCNPJ = (cnpj: string): boolean => {
    const cleaned = cnpj.replace(/\D/g, '')
    if (cleaned.length !== 14) return false
    if (/^(\d)\1{13}$/.test(cleaned)) return false

    let length = cleaned.length - 2
    let numbers = cleaned.substring(0, length)
    const digits = cleaned.substring(length)
    let sum = 0
    let pos = length - 7

    for (let i = length; i >= 1; i--) {
      sum += parseInt(numbers.charAt(length - i)) * pos--
      if (pos < 2) pos = 9
    }

    let result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    if (result !== parseInt(digits.charAt(0))) return false

    length = length + 1
    numbers = cleaned.substring(0, length)
    sum = 0
    pos = length - 7

    for (let i = length; i >= 1; i--) {
      sum += parseInt(numbers.charAt(length - i)) * pos--
      if (pos < 2) pos = 9
    }

    result = sum % 11 < 2 ? 0 : 11 - (sum % 11)
    if (result !== parseInt(digits.charAt(1))) return false

    return true
  }

  // Validate credit card (Luhn algorithm)
  const validateCreditCard = (cardNumber: string): boolean => {
    const cleaned = cardNumber.replace(/\D/g, '')
    if (cleaned.length < 13 || cleaned.length > 19) return false

    let sum = 0
    let isEven = false

    for (let i = cleaned.length - 1; i >= 0; i--) {
      let digit = parseInt(cleaned.charAt(i))

      if (isEven) {
        digit *= 2
        if (digit > 9) {
          digit -= 9
        }
      }

      sum += digit
      isEven = !isEven
    }

    return sum % 10 === 0
  }

  // Validate password
  const validatePassword = (password: string) => {
    const minLength = password.length >= 8
    const hasUppercase = /[A-Z]/.test(password)
    const hasLowercase = /[a-z]/.test(password)
    const hasNumber = /[0-9]/.test(password)
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password)

    return {
      isValid: minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial,
      strength: [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(Boolean).length,
      requirements: { minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial }
    }
  }

  // Fetch address by CEP
  const fetchAddressByCEP = async (cep: string) => {
    try {
      const cleanCEP = cep.replace(/\D/g, '')
      if (cleanCEP.length !== 8) return

      setIsFetchingCep(true)
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`)
      const data = await response.json()

      if (data.erro) {
        toast.error('CEP não encontrado')
        return
      }

      setFormData(prev => ({
        ...prev,
        address: {
          ...prev.address,
          street: data.logradouro || prev.address.street,
          neighborhood: data.bairro || prev.address.neighborhood,
          city: data.localidade || prev.address.city,
          state: data.uf || prev.address.state
        }
      }))
    } catch (error) {
      toast.error('Erro ao buscar CEP')
    } finally {
      setIsFetchingCep(false)
    }
  }

  // Handle CEP change
  useEffect(() => {
    const digits = formData.address.zipCode.replace(/\D/g, '')
    if (digits.length === 8) {
      fetchAddressByCEP(digits)
    }
  }, [formData.address.zipCode])

  // Validation functions for each step
  const validateStep1 = (): boolean => {
    const docDigits = formData.document.replace(/\D/g, '')
    const phoneDigits = formData.phone.replace(/\D/g, '')

    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error('Preencha nome e email')
      return false
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      toast.error('Email inválido')
      return false
    }

    if (!docDigits) {
      toast.error('Informe um CPF ou CNPJ válido')
      return false
    }

    if (formData.personType === 'PF') {
      if (docDigits.length !== 11) {
        toast.error('CPF deve conter 11 dígitos')
        return false
      }
      if (!validateCPF(docDigits)) {
        toast.error('CPF inválido')
        return false
      }
    }

    if (formData.personType === 'PJ') {
      if (docDigits.length !== 14) {
        toast.error('CNPJ deve conter 14 dígitos')
        return false
      }
      if (!validateCNPJ(docDigits)) {
        toast.error('CNPJ inválido')
        return false
      }
      if (!formData.companyName.trim()) {
        toast.error('Informe o nome da clínica')
        return false
      }
    }

    if (phoneDigits.length < 10) {
      toast.error('Informe um telefone com DDD')
      return false
    }

    return true
  }

  const validateStep2 = (): boolean => {
    const validation = validatePassword(formData.password)

    if (!validation.isValid) {
      toast.error('A senha não atende aos requisitos mínimos')
      return false
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('As senhas não conferem')
      return false
    }

    return true
  }

  const validateStep3 = (): boolean => {
    if (formData.paymentMethod === 'CREDIT_CARD') {
      const digitsCard = formData.creditCard.number.replace(/\s/g, '')

      if (!digitsCard || digitsCard.length < 13) {
        toast.error('Número do cartão inválido')
        return false
      }

      if (!validateCreditCard(digitsCard)) {
        toast.error('Número do cartão inválido (validação Luhn)')
        return false
      }

      if (!formData.creditCard.holderName.trim()) {
        toast.error('Informe o nome impresso no cartão')
        return false
      }

      if (!formData.creditCard.expiryMonth || !formData.creditCard.expiryYear) {
        toast.error('Informe mês e ano de validade do cartão')
        return false
      }

      if (!formData.creditCard.ccv || formData.creditCard.ccv.length < 3) {
        toast.error('Informe o código de segurança do cartão')
        return false
      }

      const { zipCode, street, number } = formData.address
      if (!zipCode.trim() || !street.trim() || !number.trim()) {
        toast.error('Preencha CEP, endereço e número para pagamento com cartão')
        return false
      }
    }

    return true
  }

  // Handle next button
  const handleNext = () => {
    if (currentStep === 1) {
      if (!validateStep1()) return
      setCurrentStep(2)
    } else if (currentStep === 2) {
      if (!validateStep2()) return
      // Skip payment step if free plan
      if (isFreePlan) {
        setCurrentStep(4)
      } else {
        setCurrentStep(3)
      }
    } else if (currentStep === 3) {
      if (!validateStep3()) return
      setCurrentStep(4)
    }
  }

  // Handle back button
  const handleBack = () => {
    if (currentStep === 4 && isFreePlan) {
      setCurrentStep(2) // Skip payment step
    } else {
      setCurrentStep(currentStep - 1)
    }
  }

  // Start payment polling (usando useCallback para evitar stale closures)
  const startPaymentPolling = useCallback((paymentId: string) => {
    console.log('[CheckoutModal] ========== INICIANDO POLLING ULTRA-RÁPIDO ==========')
    console.log('[CheckoutModal] paymentId:', paymentId)
    console.log('[CheckoutModal] Intervalo: 0.3s (15 verificações nos primeiros 10s)')
    console.log('[CheckoutModal] Timestamp:', new Date().toISOString())

    // Limpar polling anterior se existir
    if (pollingInterval) {
      console.log('[CheckoutModal] Limpando polling anterior...')
      clearInterval(pollingInterval)
      setPollingInterval(null)
    }

    let attemptCount = 0
    const MAX_ATTEMPTS = 2000 // 10 minutos (2000 * 0.3s = 600s = 10min)
    let isPolling = true

    const checkStatus = async () => {
      if (!isPolling) {
        console.log('[CheckoutModal] Polling já foi interrompido, saindo...')
        return
      }

      attemptCount++
      console.log(`[CheckoutModal] ========== TENTATIVA ${attemptCount}/${MAX_ATTEMPTS} ==========`)
      console.log('[CheckoutModal] Timestamp:', new Date().toISOString())

      try {
        const data = await paymentApi.checkPaymentStatusPublic(paymentId)
        console.log('[CheckoutModal] ✅ Response recebido:', JSON.stringify(data, null, 2))
        console.log('[CheckoutModal] Payment status:', data.status)

        // Detectar pagamento confirmado (RECEIVED ou CONFIRMED)
        if (data.status === 'RECEIVED' || data.status === 'CONFIRMED') {
          console.log('[CheckoutModal] ========== 🎉 PAGAMENTO CONFIRMADO! ==========')
          console.log('[CheckoutModal] Status detectado:', data.status)
          isPolling = false // Parar polling IMEDIATAMENTE

          // Chamar endpoint de confirmação para ativar tenant
          console.log('[CheckoutModal] Chamando endpoint de confirmação...')
          try {
            const confirmResponse = await fetch(`/api/payments/${paymentId}/confirm`, {
              method: 'POST'
            })

            if (confirmResponse.ok) {
              const confirmData = await confirmResponse.json()
              console.log('[CheckoutModal] ✅ Tenant ativado:', confirmData)
              toast.success('Pagamento confirmado! Ativando acesso...')
            } else {
              console.warn('[CheckoutModal] ⚠️ Endpoint de confirmação falhou:', confirmResponse.status)
              // Continuar mesmo se falhar - webhook pode ativar depois
              toast.success('Pagamento confirmado!')
            }
          } catch (confirmError) {
            console.error('[CheckoutModal] ❌ Erro ao chamar endpoint de confirmação:', confirmError)
            // Não bloquear o fluxo se falhar
            toast.success('Pagamento confirmado!')
          }

          // Atualizar estados em LOTE para garantir re-renderização atômica
          console.log('[CheckoutModal] Atualizando estados...')
          setPaymentStatus('confirmed')
          setShowPaymentPending(false)
          setShowSuccess(true)

          console.log('[CheckoutModal] ✅ Estados atualizados! Modal deve fechar agora.')
        } else if (data.status === 'FAILED' || data.status === 'CANCELLED') {
          console.log('[CheckoutModal] ❌ Pagamento FALHOU ou CANCELADO:', data.status)
          isPolling = false
          setPaymentStatus('failed')
          setShowPaymentPending(false)
          toast.error('Pagamento não foi confirmado')
        } else {
          console.log('[CheckoutModal] Status ainda pendente:', data.status)
        }
      } catch (error) {
        console.error('[CheckoutModal] ❌ Erro ao verificar status:', error)
        console.error('[CheckoutModal] Error stack:', error instanceof Error ? error.stack : 'No stack')
      }

      // Timeout de segurança
      if (attemptCount >= MAX_ATTEMPTS) {
        console.log('[CheckoutModal] ⏱️ Timeout atingido (10 minutos)')
        isPolling = false
        toast('Tempo limite excedido. Verifique seu email para confirmar o pagamento.', { icon: '⏱️' })
      }
    }

    // ✅ 15 VERIFICAÇÕES IMEDIATAS NOS PRIMEIROS 10 SEGUNDOS
    console.log('[CheckoutModal] Executando 1ª verificação imediatamente (0s)...')
    checkStatus()

    console.log('[CheckoutModal] Agendando verificações ultra-rápidas...')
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
    console.log('[CheckoutModal] Configurando polling contínuo (0.3s)...')
    const newInterval = setInterval(() => {
      if (isPolling) {
        checkStatus()
      } else {
        console.log('[CheckoutModal] isPolling=false, limpando interval...')
        clearInterval(newInterval)
        setPollingInterval(null)
      }
    }, 300) // ✅ 300ms para detecção ULTRA-rápida (5x mais rápido!)

    setPollingInterval(newInterval)
    console.log('[CheckoutModal] ✅ Polling configurado com sucesso!')
  }, [pollingInterval]) // Dependência: pollingInterval

  // Limpar polling ao desmontar
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
      }
    }
  }, [pollingInterval])

  // Handle payment simulation (sandbox only)
  const handleSimulatePayment = async () => {
    if (!paymentData?.id) {
      toast.error('ID do pagamento não encontrado')
      return
    }

    setIsSimulating(true)

    try {
      console.log('[CheckoutModal] Simulando pagamento:', paymentData.id)

      const response = await fetch(`/api/payments/${paymentData.id}/simulate-receipt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Falha ao simular pagamento')
      }

      const data = await response.json()

      console.log('[CheckoutModal] Pagamento simulado com sucesso:', data)

      toast.success('Pagamento simulado com sucesso! Ativando acesso...')

      // Forçar verificação imediata após simulação
      setTimeout(() => {
        console.log('[CheckoutModal] Verificando status após simulação...')
        // O polling vai detectar o status RECEIVED na próxima verificação
      }, 1000)

    } catch (error: any) {
      console.error('[CheckoutModal] Erro ao simular pagamento:', error)
      toast.error(error.message || 'Erro ao simular pagamento. Tente novamente.')
    } finally {
      setIsSimulating(false)
    }
  }

  // Handle final submission
  const handleSubmit = async () => {
    if (!formData.acceptTerms || !formData.acceptPrivacy) {
      toast.error('Aceite os termos de uso e a política de privacidade para continuar')
      return
    }

    if (!plan) return

    try {
      setIsSubmitting(true)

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

      const checkoutData = {
        planId: plan.id,
        paymentMethod: normalizedPaymentMethod,
        customerData: {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          personType: formData.personType,
          document: documentDigits,
          phone: phoneDigits,
          companyName: formData.personType === 'PJ' ? formData.companyName : undefined,
          operationalEmail: formData.email,
          timezone: defaultTimezone,
          locale: 'pt-BR',
          address: customerAddress
        },
        consents: {
          termsOfUse: formData.acceptTerms,
          privacyPolicy: formData.acceptPrivacy
        },
        creditCard:
          !isFreePlan && formData.paymentMethod === 'CREDIT_CARD'
            ? {
                holderName: formData.creditCard.holderName,
                number: formData.creditCard.number.replace(/\D/g, ''),
                expiryMonth: formData.creditCard.expiryMonth,
                expiryYear: formData.creditCard.expiryYear,
                ccv: formData.creditCard.ccv
              }
            : undefined
      }

      const result = await paymentApi.checkout(checkoutData)

      console.log('[CheckoutModal] Checkout result:', result)

      // Verificar método de pagamento
      const isPendingPayment = result.payment &&
        (result.payment.billingType === 'PIX' || result.payment.billingType === 'BOLETO') &&
        result.payment.status === 'PENDING'

      if (isPendingPayment) {
        // PIX ou Boleto pendente → Mostrar modal de aguardo
        setPaymentData(result.payment)
        setShowPaymentPending(true)

        // Iniciar polling de status
        startPaymentPolling(result.payment.id)

        toast('Aguardando confirmação do pagamento...', { icon: '⏳' })
      } else {
        // Plano gratuito ou cartão aprovado → Sucesso direto
        toast.success(result.isFree ? 'Conta criada com sucesso!' : 'Pagamento confirmado!')
        setShowSuccess(true)
      }
    } catch (error: any) {
      console.error('Checkout error:', error)
      toast.error(error.response?.data?.error || 'Erro ao processar pagamento')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Password strength indicator
  const passwordValidation = validatePassword(formData.password)
  const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500']
  const strengthLabels = ['Muito fraca', 'Fraca', 'Média', 'Forte', 'Muito forte']

  // Billing cycle label
  const getBillingCycleLabel = (cycle: string): string => {
    const labels: Record<string, string> = {
      MONTHLY: 'Mensal',
      QUARTERLY: 'Trimestral',
      SEMIANNUALLY: 'Semestral',
      YEARLY: 'Anual'
    }
    return labels[cycle] || cycle
  }

  // Payment method label
  const getPaymentMethodLabel = (method: PaymentMethod): string => {
    const labels: Record<PaymentMethod, string> = {
      CREDIT_CARD: 'Cartão de crédito',
      BOLETO: 'Boleto bancário',
      PIX: 'PIX'
    }
    return labels[method]
  }

  if (!plan) return null

  // Modal de Aguardo de Pagamento PIX/Boleto
  if (showPaymentPending && paymentData) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={() => {}} // Prevent closing during payment
        size="lg"
        showCloseButton={false}
        closeOnOverlayClick={false}
      >
        <div className="p-8">
          <div className="text-center mb-6">
            <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-blue-100 dark:bg-blue-900 mb-4">
              <svg className="h-10 w-10 text-blue-600 dark:text-blue-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>

            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {paymentData.billingType === 'PIX' ? 'Pague com PIX' : 'Pague o Boleto'}
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              {paymentData.billingType === 'PIX'
                ? 'Escaneie o QR Code abaixo para pagar'
                : 'Use o código de barras abaixo para pagar'}
            </p>
          </div>

          {/* Conteúdo do Pagamento */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6 mb-6">
            {paymentData.billingType === 'PIX' && (
              <>
                {/* QR Code do PIX */}
                {paymentData.pixQrCode && (
                  <div className="flex justify-center mb-4">
                    <img
                      src={`data:image/png;base64,${paymentData.pixQrCode}`}
                      alt="QR Code PIX"
                      className="w-64 h-64 border-4 border-white dark:border-gray-700 rounded-lg shadow-lg"
                    />
                  </div>
                )}

                {/* Aviso de Confirmação de Pagamento */}
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <div className="flex items-start gap-3">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                        Confirmação de Pagamento
                      </p>
                      <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                        Após realizar o pagamento, aguarde até 3 minutos para a confirmação automática e criação do seu usuário.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Código PIX Copia e Cola */}
                {paymentData.pixCopyPaste && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Código PIX (Copia e Cola):
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={paymentData.pixCopyPaste}
                        readOnly
                        className="flex-1 px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-mono text-gray-900 dark:text-white"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(paymentData.pixCopyPaste)
                          toast.success('Código copiado!')
                        }}
                        className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium whitespace-nowrap"
                      >
                        Copiar
                      </button>
                    </div>
                  </div>
                )}

                {/* Botão de Simulação (apenas em ambiente de desenvolvimento) */}
                {import.meta.env.MODE === 'development' && (
                  <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-300 dark:border-yellow-700 rounded-lg">
                    <div className="flex items-start gap-2 mb-3">
                      <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-1">
                          Modo Teste - Ambiente Sandbox
                        </p>
                        <p className="text-xs text-yellow-700 dark:text-yellow-300">
                          Use o botão abaixo para forçar confirmação instantânea sem aguardar o ASAAS (apenas para testes)
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={handleSimulatePayment}
                      disabled={isSimulating}
                      className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-semibold py-3 px-4 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2"
                    >
                      {isSimulating ? (
                        <>
                          <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z" />
                          </svg>
                          <span>Simulando...</span>
                        </>
                      ) : (
                        <>
                          <span className="text-lg">⚡</span>
                          <span>Simular Pagamento Instantâneo</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}

            {paymentData.billingType === 'BOLETO' && (
              <>
                {/* Código de Barras (DigitableLine) */}
                {paymentData.invoiceUrl && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Linha Digitável:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={paymentData.invoiceUrl}
                        readOnly
                        className="flex-1 px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-mono text-gray-900 dark:text-white"
                      />
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(paymentData.invoiceUrl)
                          toast.success('Linha digitável copiada!')
                        }}
                        className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium whitespace-nowrap"
                      >
                        Copiar
                      </button>
                    </div>
                  </div>
                )}

                {/* Link para PDF */}
                {paymentData.bankSlipUrl && (
                  <a
                    href={paymentData.bankSlipUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-center rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-medium transition-colors"
                  >
                    Baixar Boleto PDF
                  </a>
                )}
              </>
            )}
          </div>

          {/* Resumo do Valor */}
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 mb-6">
            <div className="flex justify-between items-center">
              <span className="text-gray-700 dark:text-gray-300">Valor a pagar:</span>
              <span className="text-2xl font-bold text-gray-900 dark:text-white">
                R$ {paymentData.value.toFixed(2)}
              </span>
            </div>
            {paymentData.dueDate && (
              <div className="flex justify-between items-center mt-2 text-sm">
                <span className="text-gray-600 dark:text-gray-400">Vencimento:</span>
                <span className="text-gray-700 dark:text-gray-300">
                  {new Date(paymentData.dueDate).toLocaleDateString('pt-BR')}
                </span>
              </div>
            )}
          </div>

          {/* Status do Pagamento */}
          <div className="flex items-center justify-center gap-2 text-sm text-gray-600 dark:text-gray-400 mb-6">
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z" />
            </svg>
            <span>Aguardando confirmação do pagamento...</span>
          </div>

          {/* Informações Adicionais */}
          <div className="text-center text-sm text-gray-600 dark:text-gray-400">
            <p>Após o pagamento, você receberá um email de confirmação.</p>
            <p className="mt-1">O acesso será liberado automaticamente.</p>
          </div>

          {/* Botão para Fechar */}
          <div className="mt-6">
            <button
              onClick={() => {
                if (pollingInterval) clearInterval(pollingInterval)
                onClose()
              }}
              className="w-full px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-medium transition-colors"
            >
              Fechar e Aguardar Email
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  // Success modal
  if (showSuccess) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={() => {}} // Prevent closing
        size="md"
        showCloseButton={false}
        closeOnOverlayClick={false}
      >
        <div className="p-8 text-center">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 dark:bg-green-900 mb-6">
            <CheckCircleIcon className="h-10 w-10 text-green-600 dark:text-green-400" />
          </div>

          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Conta criada com sucesso!
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 mb-6">
            Bem-vindo ao Avertum, {formData.name}!
          </p>

          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 mb-6 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">Plano:</span>
              <span className="font-medium text-gray-900 dark:text-white">{plan.displayName || plan.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600 dark:text-gray-400">Método:</span>
              <span className="font-medium text-gray-900 dark:text-white">{getPaymentMethodLabel(formData.paymentMethod)}</span>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                // Apenas redirecionar se o pagamento foi confirmado ou é plano gratuito
                if (paymentStatus === 'confirmed' || isFreePlan) {
                  window.location.href = '/dashboard'
                } else {
                  toast('Aguarde a confirmação do pagamento', { icon: '⏳' })
                }
              }}
              className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium transition-colors"
            >
              Acessar Área de Membros
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full px-6 py-3 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 font-medium transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      </Modal>
    )
  }

  // Calculate total steps (skip step 3 if free plan)
  const totalSteps = isFreePlan ? 3 : 4
  const displayStep = currentStep > 2 && isFreePlan ? currentStep - 1 : currentStep

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" title="Finalizar Assinatura">
      <div className="p-6">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Etapa {displayStep} de {totalSteps}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {Math.round((displayStep / totalSteps) * 100)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-primary-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(displayStep / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Step 1: Personal Data */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Dados Pessoais</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Tipo de Pessoa *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, personType: 'PF' }))}
                      className={`px-4 py-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                        formData.personType === 'PF'
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                          : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                    >
                      Pessoa Física
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, personType: 'PJ' }))}
                      className={`px-4 py-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                        formData.personType === 'PJ'
                          ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400'
                          : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                    >
                      Pessoa Jurídica
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Nome completo *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <UserIcon className="h-5 w-5" />
                    </span>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder="Digite o nome completo"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Email *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <EnvelopeIcon className="h-5 w-5" />
                    </span>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder="email@exemplo.com"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Telefone (WhatsApp) *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <PhoneIcon className="h-5 w-5" />
                    </span>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={e => setFormData(prev => ({ ...prev, phone: formatPhone(e.target.value) }))}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder="(00) 00000-0000"
                      maxLength={15}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {formData.personType === 'PJ' ? 'CNPJ' : 'CPF'} *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <IdentificationIcon className="h-5 w-5" />
                    </span>
                    <input
                      type="text"
                      value={formData.document}
                      onChange={e => setFormData(prev => ({ ...prev, document: formatDocument(e.target.value) }))}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder={formData.personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                      maxLength={18}
                      required
                    />
                  </div>
                </div>

                {formData.personType === 'PJ' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Nome da Clínica *
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <BuildingOfficeIcon className="h-5 w-5" />
                      </span>
                      <input
                        type="text"
                        value={formData.companyName}
                        onChange={e => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                        placeholder="Razão social da clínica"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Password */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Criar Senha</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Senha *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <LockClosedIcon className="h-5 w-5" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                      className="w-full pl-10 pr-12 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder="Crie uma senha forte"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      {showPassword ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                    </button>
                  </div>

                  {/* Password strength indicator */}
                  {formData.password && (
                    <div className="mt-2">
                      <div className="flex gap-1 mb-2">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              i < passwordValidation.strength ? strengthColors[passwordValidation.strength - 1] : 'bg-gray-200 dark:bg-gray-700'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        Força: {strengthLabels[passwordValidation.strength - 1] || 'Muito fraca'}
                      </p>
                    </div>
                  )}

                  {/* Password requirements */}
                  <div className="mt-3 space-y-1">
                    <p className="text-xs text-gray-600 dark:text-gray-400 font-medium mb-1">A senha deve conter:</p>
                    {[
                      { key: 'minLength', label: 'Mínimo 8 caracteres' },
                      { key: 'hasUppercase', label: '1 letra maiúscula' },
                      { key: 'hasLowercase', label: '1 letra minúscula' },
                      { key: 'hasNumber', label: '1 número' },
                      { key: 'hasSpecial', label: '1 caractere especial (!@#$%...)' }
                    ].map(req => (
                      <div key={req.key} className="flex items-center gap-2 text-xs">
                        {passwordValidation.requirements[req.key as keyof typeof passwordValidation.requirements] ? (
                          <CheckIcon className="h-4 w-4 text-green-500" />
                        ) : (
                          <div className="h-4 w-4 rounded-full border-2 border-gray-300 dark:border-gray-600" />
                        )}
                        <span className={passwordValidation.requirements[req.key as keyof typeof passwordValidation.requirements] ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}>
                          {req.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Confirmar senha *
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                      <KeyIcon className="h-5 w-5" />
                    </span>
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={formData.confirmPassword}
                      onChange={e => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                      className="w-full pl-10 pr-12 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                      placeholder="Repita a senha"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      {showConfirmPassword ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
                    </button>
                  </div>
                  {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400 flex items-center gap-1">
                      <ExclamationTriangleIcon className="h-4 w-4" />
                      As senhas não conferem
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Payment (only if not free plan) */}
        {currentStep === 3 && !isFreePlan && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Pagamento</h3>

              {/* Payment Method Selection */}
              <div className="space-y-3 mb-6">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Método de Pagamento
                </label>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, paymentMethod: 'CREDIT_CARD' }))}
                  className={`w-full px-4 py-3 rounded-lg border-2 flex items-center justify-between transition-colors ${
                    formData.paymentMethod === 'CREDIT_CARD'
                      ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CreditCardIcon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                    <span className="font-medium text-gray-900 dark:text-white">Cartão de Crédito</span>
                  </div>
                  {formData.paymentMethod === 'CREDIT_CARD' && (
                    <CheckIcon className="h-5 w-5 text-primary-600" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, paymentMethod: 'BOLETO' }))}
                  className={`w-full px-4 py-3 rounded-lg border-2 flex items-center justify-between transition-colors ${
                    formData.paymentMethod === 'BOLETO'
                      ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <DocumentTextIcon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                    <span className="font-medium text-gray-900 dark:text-white">Boleto Bancário</span>
                  </div>
                  {formData.paymentMethod === 'BOLETO' && (
                    <CheckIcon className="h-5 w-5 text-primary-600" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, paymentMethod: 'PIX' }))}
                  className={`w-full px-4 py-3 rounded-lg border-2 flex items-center justify-between transition-colors ${
                    formData.paymentMethod === 'PIX'
                      ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <QrCodeIcon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                    <span className="font-medium text-gray-900 dark:text-white">PIX</span>
                  </div>
                  {formData.paymentMethod === 'PIX' && (
                    <CheckIcon className="h-5 w-5 text-primary-600" />
                  )}
                </button>
              </div>

              {/* Credit Card Fields */}
              {formData.paymentMethod === 'CREDIT_CARD' && (
                <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Número do Cartão *
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <CreditCardIcon className="h-5 w-5" />
                      </span>
                      <input
                        type="text"
                        value={formData.creditCard.number}
                        onChange={e => setFormData(prev => ({ ...prev, creditCard: { ...prev.creditCard, number: formatCardNumber(e.target.value) } }))}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                        placeholder="0000 0000 0000 0000"
                        maxLength={19}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Nome no Cartão *
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                        <UserCircleIcon className="h-5 w-5" />
                      </span>
                      <input
                        type="text"
                        value={formData.creditCard.holderName}
                        onChange={e => setFormData(prev => ({ ...prev, creditCard: { ...prev.creditCard, holderName: e.target.value.toUpperCase() } }))}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white uppercase"
                        placeholder="NOME IMPRESSO NO CARTÃO"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Mês *
                      </label>
                      <select
                        value={formData.creditCard.expiryMonth}
                        onChange={e => setFormData(prev => ({ ...prev, creditCard: { ...prev.creditCard, expiryMonth: e.target.value } }))}
                        className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                        required
                      >
                        <option value="">MM</option>
                        {[...Array(12)].map((_, i) => {
                          const month = String(i + 1).padStart(2, '0')
                          return (
                            <option key={month} value={month}>
                              {month}
                            </option>
                          )
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Ano *
                      </label>
                      <select
                        value={formData.creditCard.expiryYear}
                        onChange={e => setFormData(prev => ({ ...prev, creditCard: { ...prev.creditCard, expiryYear: e.target.value } }))}
                        className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                        required
                      >
                        <option value="">AAAA</option>
                        {[...Array(10)].map((_, i) => {
                          const year = String(new Date().getFullYear() + i)
                          return (
                            <option key={year} value={year}>
                              {year}
                            </option>
                          )
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        CVV *
                      </label>
                      <input
                        type="text"
                        value={formData.creditCard.ccv}
                        onChange={e => setFormData(prev => ({ ...prev, creditCard: { ...prev.creditCard, ccv: e.target.value.replace(/\D/g, '') } }))}
                        className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                        placeholder="123"
                        maxLength={4}
                        required
                      />
                    </div>
                  </div>

                  {/* Address Section */}
                  <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Endereço de Cobrança</h4>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          CEP *
                        </label>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                            <MapPinIcon className="h-5 w-5" />
                          </span>
                          <input
                            type="text"
                            value={formData.address.zipCode}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, zipCode: formatZipCode(e.target.value) } }))}
                            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="00000-000"
                            maxLength={9}
                            required
                          />
                          {isFetchingCep && (
                            <span className="absolute inset-y-0 right-3 flex items-center text-blue-500">
                              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z" />
                              </svg>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Endereço *
                          </label>
                          <input
                            type="text"
                            value={formData.address.street}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, street: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="Rua, avenida..."
                            required
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Número *
                          </label>
                          <input
                            type="text"
                            value={formData.address.number}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, number: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="Nº"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Complemento
                          </label>
                          <input
                            type="text"
                            value={formData.address.complement}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, complement: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="Apto, sala..."
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Bairro *
                          </label>
                          <input
                            type="text"
                            value={formData.address.neighborhood}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, neighborhood: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="Bairro"
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Cidade *
                          </label>
                          <input
                            type="text"
                            value={formData.address.city}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, city: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            placeholder="Cidade"
                            required
                          />
                        </div>

                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Estado (UF) *
                          </label>
                          <select
                            value={formData.address.state}
                            onChange={e => setFormData(prev => ({ ...prev, address: { ...prev.address, state: e.target.value } }))}
                            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-800 dark:text-white"
                            required
                          >
                            <option value="">Selecione</option>
                            {brazilStates.map(state => (
                              <option key={state.value} value={state.value}>
                                {state.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Boleto/PIX info */}
              {(formData.paymentMethod === 'BOLETO' || formData.paymentMethod === 'PIX') && (
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <p className="text-sm text-blue-800 dark:text-blue-300">
                    Você receberá as instruções de pagamento por email após confirmar.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Confirmation */}
        {currentStep === 4 || (currentStep === 3 && isFreePlan) ? (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Confirmação</h3>

              {/* Order Summary */}
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Plano:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{plan.displayName || plan.name}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Periodicidade:</span>
                  <span className="font-medium text-gray-900 dark:text-white">{getBillingCycleLabel(plan.billingCycle)}</span>
                </div>
                {!isFreePlan && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Forma de Pagamento:</span>
                    <span className="font-medium text-gray-900 dark:text-white">{getPaymentMethodLabel(formData.paymentMethod)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-semibold pt-2 border-t border-gray-200 dark:border-gray-700">
                  <span className="text-gray-900 dark:text-white">Total:</span>
                  <span className="text-gray-900 dark:text-white">R$ {plan.price.toFixed(2)}</span>
                </div>
              </div>

              {/* Consent checkboxes */}
              <div className="space-y-3">
                <label className="flex items-start cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.acceptTerms}
                    onChange={e => setFormData(prev => ({ ...prev, acceptTerms: e.target.checked }))}
                    className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                    Li e aceito os{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        setShowTermsModal(true)
                      }}
                      className="text-primary-600 hover:underline"
                    >
                      termos de uso
                    </button>
                    .
                  </span>
                </label>

                <label className="flex items-start cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.acceptPrivacy}
                    onChange={e => setFormData(prev => ({ ...prev, acceptPrivacy: e.target.checked }))}
                    className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                    Concordo com a{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        setShowPrivacyModal(true)
                      }}
                      className="text-primary-600 hover:underline"
                    >
                      política de privacidade
                    </button>{' '}
                    e o tratamento dos meus dados.
                  </span>
                </label>
              </div>

              {/* Security badge */}
              <div className="mt-6 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <ShieldCheckIcon className="h-5 w-5 text-green-600" />
                <span>Pagamento 100% seguro e criptografado</span>
              </div>
            </div>
          </div>
        ) : null}

        {/* Footer Buttons */}
        <div className="mt-8 flex justify-between items-center pt-6 border-t border-gray-200 dark:border-gray-700">
          {currentStep > 1 && (
            <button
              type="button"
              onClick={handleBack}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white disabled:opacity-50"
            >
              Voltar
            </button>
          )}
          <div className="ml-auto">
            {currentStep < (isFreePlan ? 3 : 4) ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={isSubmitting}
                className="px-6 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-50 transition-colors"
              >
                Avançar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !formData.acceptTerms || !formData.acceptPrivacy}
                className="px-6 py-2.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v2a6 6 0 00-6 6H4z" />
                    </svg>
                    {formData.paymentMethod === 'CREDIT_CARD'
                      ? 'Processando pagamento... pode levar até 60 segundos'
                      : 'Processando...'}
                  </span>
                ) : (
                  'Finalizar Assinatura'
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modais de Termos e Política */}
      <TermsOfServiceModal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
      />

      <PrivacyPolicyModal
        isOpen={showPrivacyModal}
        onClose={() => setShowPrivacyModal(false)}
      />
    </Modal>
  )
}
