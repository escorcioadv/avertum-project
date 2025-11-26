import { ArrowLeftIcon, UserGroupIcon, EyeIcon, EyeSlashIcon, BuildingOfficeIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui'
import axios from 'axios'

const brazilianStates = [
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
  { value: 'TO', label: 'Tocantins' },
]

interface TenantInfo {
  id: string
  name: string
}

export const PublicClientRegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const { tenantId } = useParams<{ tenantId: string }>()
  const uid = useId()
  const [tenant, setTenant] = useState<TenantInfo | null>(null)
  const [isLoadingTenant, setIsLoadingTenant] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    cpf: '',
    birthDate: '',
    password: '',
    confirmPassword: '',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: ''
    },
    observations: ''
  })

  // Refs para controlar o foco dos campos
  const streetRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLInputElement>(null)
  const complementRef = useRef<HTMLInputElement>(null)
  const neighborhoodRef = useRef<HTMLInputElement>(null)
  const cityRef = useRef<HTMLInputElement>(null)

  // Funções de formatação
  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 2) return `(${cleaned}`
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`
    if (cleaned.length <= 10)
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`
  }

  const formatCPF = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 3) return cleaned
    if (cleaned.length <= 6) return `${cleaned.slice(0, 3)}.${cleaned.slice(3)}`
    if (cleaned.length <= 9)
      return `${cleaned.slice(0, 3)}.${cleaned.slice(3, 6)}.${cleaned.slice(6)}`
    return `${cleaned.slice(0, 3)}.${cleaned.slice(3, 6)}.${cleaned.slice(6, 9)}-${cleaned.slice(9, 11)}`
  }

  const formatCEP = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 5) return cleaned
    return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 8)}`
  }

  // Busca automática de CEP
  const fetchAddressByCep = async (cep: string) => {
    const cleanedCep = cep.replace(/\D/g, '')

    if (cleanedCep.length !== 8) return

    setIsLoadingCep(true)
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanedCep}/json/`)
      const data = await response.json()

      if (data.erro) {
        toast.error('CEP não encontrado')
        return
      }

      // Atualizar os campos de endereço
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

      // Mover foco para o próximo campo vazio
      setTimeout(() => {
        // O estado agora é um select, então não movemos foco para ele
        // Priorizamos mover para campos que não foram preenchidos pela API
        if (!data.logradouro && streetRef.current) {
          streetRef.current.focus()
        } else if (!data.bairro && neighborhoodRef.current) {
          neighborhoodRef.current.focus()
        } else if (!data.localidade && cityRef.current) {
          cityRef.current.focus()
        } else if (numberRef.current) {
          // Se todos os campos foram preenchidos, vai para o número
          numberRef.current.focus()
        } else if (complementRef.current) {
          complementRef.current.focus()
        }
      }, 100)

      toast.success('CEP encontrado!')
    } catch (error) {
      console.error('Erro ao buscar CEP:', error)
      toast.error('Erro ao buscar CEP')
    } finally {
      setIsLoadingCep(false)
    }
  }

  // Buscar informações do tenant
  useEffect(() => {
    const fetchTenantInfo = async () => {
      if (!tenantId) {
        toast.error('Link inválido - clínica não especificada')
        setIsLoadingTenant(false)
        return
      }

      try {
        const response = await axios.get(`/api/public/clients/${tenantId}/info`)
        if (response.data.success) {
          setTenant(response.data.data)
        }
      } catch (error: any) {
        console.error('Error fetching tenant info:', error)
        toast.error('Erro ao carregar informações da clínica')
      } finally {
        setIsLoadingTenant(false)
      }
    }

    fetchTenantInfo()
  }, [tenantId])

  // useEffect para buscar CEP automaticamente
  useEffect(() => {
    const cleanedCep = formData.address.zipCode.replace(/\D/g, '')
    if (cleanedCep.length === 8) {
      fetchAddressByCep(formData.address.zipCode)
    }
  }, [formData.address.zipCode]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target

    if (name.startsWith('address.')) {
      const addressField = name.split('.')[1]
      setFormData(prev => ({
        ...prev,
        address: {
          ...prev.address,
          [addressField]: value
        }
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validações
    if (!formData.password || formData.password.length < 8) {
      toast.error('Senha deve ter pelo menos 8 caracteres')
      return
    }

    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      toast.error('Senha deve conter pelo menos: 1 letra minúscula, 1 maiúscula e 1 número')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('As senhas não coincidem')
      return
    }

    if (!formData.email) {
      toast.error('Email é obrigatório para criar login de paciente')
      return
    }

    setIsSubmitting(true)

    try {
      // Preparar dados para envio (sem confirmPassword e observations)
      const { confirmPassword, observations, ...clientData } = formData

      // Limpar campos vazios para evitar erros de validação
      const cleanData: any = {
        name: clientData.name,
        password: clientData.password,
      }

      // Adicionar campos opcionais apenas se preenchidos
      if (clientData.email && clientData.email.trim()) cleanData.email = clientData.email.trim()
      if (clientData.phone && clientData.phone.trim()) cleanData.phone = clientData.phone.trim()
      if (clientData.cpf && clientData.cpf.trim()) cleanData.cpf = clientData.cpf.trim()
      if (clientData.birthDate && clientData.birthDate.trim()) cleanData.birthDate = clientData.birthDate.trim()

      // Limpar objeto de endereço
      if (clientData.address) {
        const address: any = {}
        if (clientData.address.street && clientData.address.street.trim()) address.street = clientData.address.street.trim()
        if (clientData.address.number && clientData.address.number.trim()) address.number = clientData.address.number.trim()
        if (clientData.address.complement && clientData.address.complement.trim()) address.complement = clientData.address.complement.trim()
        if (clientData.address.neighborhood && clientData.address.neighborhood.trim()) address.neighborhood = clientData.address.neighborhood.trim()
        if (clientData.address.city && clientData.address.city.trim()) address.city = clientData.address.city.trim()
        if (clientData.address.state && clientData.address.state.trim()) address.state = clientData.address.state.trim()
        if (clientData.address.zipCode && clientData.address.zipCode.trim()) address.zipCode = clientData.address.zipCode.trim()

        // Adicionar address apenas se tiver pelo menos um campo
        if (Object.keys(address).length > 0) {
          cleanData.address = address
        }
      }

      const response = await axios.post<{ success: boolean; data?: any; error?: string }>(
        `/api/public/clients/${tenantId}/register`,
        cleanData
      )

      if (!response.data || response.data.success === false) {
        const errorMsg = response.data?.error || 'Erro ao cadastrar'
        toast.error(errorMsg)
        return
      }

      toast.success('Cadastro realizado com sucesso! Você já pode fazer login.')
      // Redirecionar para página de login
      setTimeout(() => {
        navigate('/login')
      }, 2000)
    } catch (error: any) {
      console.error('Error creating client:', error)

      // Extrair mensagem de erro de diferentes possíveis formatos
      let errorMessage = 'Erro ao cadastrar cliente'

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message
      } else if (error.message) {
        errorMessage = error.message
      }

      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoadingTenant) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!tenant) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400">Clínica não encontrada</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 text-sm text-blue-600 hover:text-blue-700"
          >
            Voltar para o início
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="space-y-6 p-8">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Clientes / Novo Cliente</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <UserGroupIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Novo Cliente</h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Cadastre um novo cliente no sistema
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clinic Indicator Banner */}
              {tenant && (
                <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
                      <BuildingOfficeIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                        Cadastrando paciente para:
                      </p>
                      <p className="text-base font-semibold text-blue-700 dark:text-blue-300">
                        {tenant.name}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-blue-700 dark:text-blue-300">
                    Este paciente terá acesso ao painel de paciente desta clínica após o cadastro.
                  </p>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Dados Pessoais
                    </h2>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="name" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Nome Completo *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"></path>
                        </svg>
                      </div>
                      <input
                        type="text"
                        id="name"
                        name="name"
                        required
                        value={formData.name}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="João da Silva Santos"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      E-mail *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                          <polyline points="22,6 12,13 2,6"></polyline>
                        </svg>
                      </div>
                      <input
                        type="email"
                        id="email"
                        name="email"
                        required
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="joao@email.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Telefone *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                        </svg>
                      </div>
                      <input
                        type="tel"
                        id="phone"
                        name="phone"
                        required
                        value={formData.phone}
                        onChange={(e) => {
                          const formatted = formatPhone(e.target.value)
                          setFormData(prev => ({ ...prev, phone: formatted }))
                        }}
                        maxLength={15}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="(11) 99999-9999"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cpf" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      CPF
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"></path>
                        </svg>
                      </div>
                      <input
                        type="text"
                        id="cpf"
                        name="cpf"
                        value={formData.cpf}
                        onChange={(e) => {
                          const formatted = formatCPF(e.target.value)
                          setFormData(prev => ({ ...prev, cpf: formatted }))
                        }}
                        maxLength={14}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="000.000.000-00"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="birthDate" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Data de Nascimento
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                          <line x1="16" y1="2" x2="16" y2="6"></line>
                          <line x1="8" y1="2" x2="8" y2="6"></line>
                          <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                      </div>
                      <input
                        type="date"
                        id="birthDate"
                        name="birthDate"
                        value={formData.birthDate}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="password" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Senha *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
                        </svg>
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        name="password"
                        required
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 pr-12 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Digite uma senha segura"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                      >
                        {showPassword ? (
                          <EyeSlashIcon className="h-4 w-4" />
                        ) : (
                          <EyeIcon className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Min. 8 caracteres, 1 maiúscula, 1 minúscula e 1 número
                    </p>
                  </div>

                  <div>
                    <label htmlFor="confirmPassword" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Confirmar Senha *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                      </div>
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        id="confirmPassword"
                        name="confirmPassword"
                        required
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 pr-12 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Confirme a senha"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                      >
                        {showConfirmPassword ? (
                          <EyeSlashIcon className="h-4 w-4" />
                        ) : (
                          <EyeIcon className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                      Endereço
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="address.zipCode" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      CEP
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        {isLoadingCep ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
                        ) : (
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                            <circle cx="12" cy="10" r="3"></circle>
                          </svg>
                        )}
                      </div>
                      <input
                        type="text"
                        id="address.zipCode"
                        name="address.zipCode"
                        value={formData.address.zipCode}
                        onChange={(e) => {
                          const formatted = formatCEP(e.target.value)
                          setFormData(prev => ({
                            ...prev,
                            address: { ...prev.address, zipCode: formatted }
                          }))
                        }}
                        maxLength={9}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="00000-000"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`${uid}-state`} className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Estado
                    </label>
                    <div className="mt-1">
                      <Select
                        value={formData.address.state}
                        onValueChange={(value) => {
                          setFormData(prev => ({
                            ...prev,
                            address: { ...prev.address, state: value }
                          }))
                        }}
                      >
                        <SelectTrigger id={`${uid}-state`}>
                          <SelectValue placeholder="Selecione o estado" />
                        </SelectTrigger>
                        <SelectContent>
                          {brazilianStates.map((state) => (
                            <SelectItem key={state.value} value={state.value}>
                              {state.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="address.city" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Cidade
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                          <polyline points="9 22 9 12 15 12 15 22"></polyline>
                        </svg>
                      </div>
                      <input
                        ref={cityRef}
                        type="text"
                        id="address.city"
                        name="address.city"
                        value={formData.address.city}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="São Paulo"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="address.neighborhood" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Bairro
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M3 21h18M5 21V7l8-4v18m-8-8h8m-8 4h8m4-10h4v14h-4M17 9h2m-2 4h2m-2 4h2"></path>
                        </svg>
                      </div>
                      <input
                        ref={neighborhoodRef}
                        type="text"
                        id="address.neighborhood"
                        name="address.neighborhood"
                        value={formData.address.neighborhood}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Centro"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="address.street" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Logradouro
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M7 3v18M17 3v18M3 12h4m10 0h4M8 7h8M8 17h8"></path>
                        </svg>
                      </div>
                      <input
                        ref={streetRef}
                        type="text"
                        id="address.street"
                        name="address.street"
                        value={formData.address.street}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Rua das Flores"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="address.number" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Número
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"></path>
                        </svg>
                      </div>
                      <input
                        ref={numberRef}
                        type="text"
                        id="address.number"
                        name="address.number"
                        value={formData.address.number}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="123"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label htmlFor="address.complement" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Complemento
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                          <circle cx="12" cy="12" r="10"></circle>
                          <line x1="12" y1="16" x2="12" y2="12"></line>
                          <line x1="12" y1="8" x2="12.01" y2="8"></line>
                        </svg>
                      </div>
                      <input
                        ref={complementRef}
                        type="text"
                        id="address.complement"
                        name="address.complement"
                        value={formData.address.complement}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Apt 101, Bloco A"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="col-span-1">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                      Observações
                    </h2>
                  </div>

                  <div className="col-span-1">
                    <label htmlFor="observations" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Observações Gerais
                    </label>
                    <textarea
                      id="observations"
                      name="observations"
                      rows={4}
                      value={formData.observations}
                      onChange={handleChange}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600 resize-none"
                      placeholder="Informações adicionais sobre o cliente..."
                    ></textarea>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    disabled={isSubmitting}
                    className="w-full inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-label="Back icon"
                    >
                      <title>Back icon</title>
                      <path d="m15 18-6-6 6-6"></path>
                    </svg>
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      'Cadastrando...'
                    ) : (
                      <>
                        <ArrowLeftIcon className="w-4 h-4 rotate-180" />
                        Cadastrar Cliente
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
