import { ArrowLeftIcon, UserGroupIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui'
import { patientService } from '../services/patient'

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

export const ClientEditPage: React.FC = () => {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const uid = useId()
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswordSection, setShowPasswordSection] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    cpf: '',
    birthDate: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE' | 'BLOCKED',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: ''
    },
    notes: ''
  })

  // Refs para controlar o foco dos campos
  const streetRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLInputElement>(null)
  const complementRef = useRef<HTMLInputElement>(null)
  const neighborhoodRef = useRef<HTMLInputElement>(null)
  const cityRef = useRef<HTMLInputElement>(null)

  // Carregar dados do cliente
  useEffect(() => {
    const fetchClient = async () => {
      if (!id) {
        toast.error('ID do cliente não fornecido')
        navigate('/clients')
        return
      }

      try {
        setIsLoading(true)
        const client = await patientService.getPatient(id)

        // Formatar data de nascimento para input date
        let birthDate = ''
        if (client.birthDate) {
          const date = new Date(client.birthDate)
          birthDate = date.toISOString().split('T')[0]
        }

        setFormData({
          name: client.name || '',
          email: client.email || '',
          phone: client.phone || '',
          cpf: client.cpf || '',
          birthDate,
          status: client.status,
          address: {
            street: client.address?.street || '',
            number: client.address?.number || '',
            complement: client.address?.complement || '',
            neighborhood: client.address?.neighborhood || '',
            city: client.address?.city || '',
            state: client.address?.state || '',
            zipCode: client.address?.zipCode || ''
          },
          notes: client.notes || ''
        })
      } catch (error: any) {
        console.error('Error fetching client:', error)
        toast.error('Erro ao carregar dados do cliente')
        navigate('/clients')
      } finally {
        setIsLoading(false)
      }
    }

    fetchClient()
  }, [id, navigate])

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
        if (!data.logradouro && streetRef.current) {
          streetRef.current.focus()
        } else if (!data.bairro && neighborhoodRef.current) {
          neighborhoodRef.current.focus()
        } else if (!data.localidade && cityRef.current) {
          cityRef.current.focus()
        } else if (numberRef.current) {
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

    if (!id) {
      toast.error('ID do cliente não encontrado')
      return
    }

    setIsSubmitting(true)

    try {
      // Preparar dados para envio (sem notes)
      const { notes, ...clientData } = formData

      // Limpar campos vazios para evitar erros de validação
      const cleanData: any = {
        name: clientData.name,
        status: clientData.status,
      }

      // Adicionar campos opcionais apenas se preenchidos
      if (clientData.email && clientData.email.trim()) cleanData.email = clientData.email.trim()
      if (clientData.phone && clientData.phone.trim()) cleanData.phone = clientData.phone.trim()
      if (clientData.cpf && clientData.cpf.trim()) cleanData.cpf = clientData.cpf.trim()
      if (clientData.birthDate && clientData.birthDate.trim()) cleanData.birthDate = clientData.birthDate.trim()
      if (notes && notes.trim()) cleanData.notes = notes.trim()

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

      await patientService.updatePatient(id, cleanData)

      toast.success('Cliente atualizado com sucesso!')
      navigate('/clients')
    } catch (error: any) {
      console.error('Error updating client:', error)
      const errorMessage = error.response?.data?.error || error.message || 'Erro ao atualizar cliente'
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault()

    console.log('[PASSWORD RESET] Function called')
    console.log('[PASSWORD RESET] id:', id)
    console.log('[PASSWORD RESET] newPassword length:', newPassword?.length)
    console.log('[PASSWORD RESET] confirmPassword length:', confirmPassword?.length)

    if (!id) {
      console.error('[PASSWORD RESET] No client ID!')
      toast.error('ID do cliente não encontrado')
      return
    }

    // Validações
    if (!newPassword || newPassword.length < 8) {
      console.error('[PASSWORD RESET] Password too short:', newPassword?.length)
      toast.error('A senha deve ter pelo menos 8 caracteres')
      return
    }

    if (newPassword !== confirmPassword) {
      console.error('[PASSWORD RESET] Passwords do not match')
      toast.error('As senhas não coincidem')
      return
    }

    setIsResettingPassword(true)
    console.log('[PASSWORD RESET] Starting API call...')

    try {
      console.log('[PASSWORD RESET] Calling patientService.updatePassword')
      const result = await patientService.updatePassword(id, newPassword)
      console.log('[PASSWORD RESET] API call successful:', result)
      toast.success('Senha atualizada com sucesso!')

      // Limpar campos e fechar seção
      setNewPassword('')
      setConfirmPassword('')
      setShowPasswordSection(false)
    } catch (error: any) {
      console.error('[PASSWORD RESET] Error:', error)
      console.error('[PASSWORD RESET] Error response:', error.response)
      console.error('[PASSWORD RESET] Error message:', error.message)
      const errorMessage = error.response?.data?.error || error.message || 'Erro ao atualizar senha'
      toast.error(errorMessage)
    } finally {
      setIsResettingPassword(false)
      console.log('[PASSWORD RESET] Function completed')
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="max-w-7xl mx-auto p-8">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Carregando dados do cliente...</p>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto p-8">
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
                  <span>Clientes / Editar Cliente</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <UserGroupIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Editar Cliente</h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Atualize as informações do cliente
                      </p>
                    </div>
                  </div>
                </div>
              </div>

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
                      E-mail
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
                        value={formData.email}
                        onChange={handleChange}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="joao@email.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Telefone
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
                    <label htmlFor={`${uid}-status`} className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Status *
                    </label>
                    <div className="mt-1">
                      <Select
                        value={formData.status}
                        onValueChange={(value: 'ACTIVE' | 'INACTIVE' | 'BLOCKED') => {
                          setFormData(prev => ({ ...prev, status: value }))
                        }}
                      >
                        <SelectTrigger id={`${uid}-status`}>
                          <SelectValue placeholder="Selecione o status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ACTIVE">Ativo</SelectItem>
                          <SelectItem value="INACTIVE">Inativo</SelectItem>
                          <SelectItem value="BLOCKED">Bloqueado</SelectItem>
                        </SelectContent>
                      </Select>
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
                    <label htmlFor="notes" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Observações Gerais
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={4}
                      value={formData.notes}
                      onChange={handleChange}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600 resize-none"
                      placeholder="Informações adicionais sobre o cliente..."
                    ></textarea>
                  </div>
                </div>

                {/* Resetar Senha Section */}
                <div className="grid grid-cols-1 gap-6 border-t border-gray-200 dark:border-gray-700 pt-6">
                  <div className="col-span-1">
                    <div className="flex items-center justify-between mb-2 mt-6">
                      <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                          Resetar Senha
                        </h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                          Defina uma nova senha para o cliente acessar o sistema
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPasswordSection(!showPasswordSection)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path d="M15 7a2 2 0 0 1 2 2m4 0a6 6 0 0 1-7.743 5.743L11 17H9v2H7v2H4a1 1 0 0 1-1-1v-2.586a1 1 0 0 1 .293-.707l5.964-5.964A6 6 0 1 1 21 9z"></path>
                        </svg>
                        {showPasswordSection ? 'Ocultar' : 'Alterar Senha'}
                      </button>
                    </div>
                  </div>

                  {showPasswordSection && (
                    <form onSubmit={handlePasswordReset} className="col-span-1 space-y-4">
                      <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                        <div className="flex items-start">
                          <svg className="h-5 w-5 text-yellow-600 dark:text-yellow-500 mt-0.5 mr-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-1-8a1 1 0 0 0-1 1v3a1 1 0 0 0 2 0V6a1 1 0 0 0-1-1z" clipRule="evenodd" />
                          </svg>
                          <div className="flex-1">
                            <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                              Atenção
                            </h3>
                            <p className="mt-1 text-sm text-yellow-700 dark:text-yellow-300">
                              Esta ação irá alterar a senha do cliente. O cliente precisará usar a nova senha para acessar o sistema.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="newPassword" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                            Nova Senha *
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                <path d="M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2zm10-10V7a4 4 0 0 0-8 0v4h8z"></path>
                              </svg>
                            </div>
                            <input
                              type="password"
                              id="newPassword"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              minLength={8}
                              required
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                              placeholder="Mínimo 8 caracteres"
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Mínimo de 8 caracteres
                          </p>
                        </div>

                        <div>
                          <label htmlFor="confirmPassword" className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                            Confirmar Nova Senha *
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                <path d="M12 15v2m-6 4h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2zm10-10V7a4 4 0 0 0-8 0v4h8z"></path>
                              </svg>
                            </div>
                            <input
                              type="password"
                              id="confirmPassword"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              minLength={8}
                              required
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                              placeholder="Digite a senha novamente"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordSection(false)
                            setNewPassword('')
                            setConfirmPassword('')
                          }}
                          disabled={isResettingPassword}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={isResettingPassword}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 dark:from-orange-600 dark:to-orange-700 dark:hover:from-orange-700 dark:hover:to-orange-800 rounded-lg shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isResettingPassword ? (
                            <>
                              <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                              Atualizando...
                            </>
                          ) : (
                            <>
                              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path d="M5 13l4 4L19 7"></path>
                              </svg>
                              Atualizar Senha
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-4 pt-6">
                  <button
                    type="button"
                    onClick={() => navigate('/clients')}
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
                      'Atualizando...'
                    ) : (
                      <>
                        <ArrowLeftIcon className="w-4 h-4 rotate-180" />
                        Salvar Alterações
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
