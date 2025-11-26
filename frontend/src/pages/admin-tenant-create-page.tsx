import { PlusIcon } from '@heroicons/react/24/outline'
import { useEffect, useId, useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useParams } from 'react-router-dom'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui'
import type { CreateTenantFormData } from '../features/admin/components/new-tenant-modal'
import { AdminLayout } from '../layouts'
import { createTenant, fetchPlans, fetchTenants, updateTenant, type PlanData } from '../services/admin'
import { LoadingSpinner } from '../components/ui/loading-spinner'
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

export function AdminTenantCreatePage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = Boolean(id)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingPlans, setIsLoadingPlans] = useState(true)
  const [isLoadingTenant, setIsLoadingTenant] = useState(isEditMode)
  const [plans, setPlans] = useState<PlanData[]>([])
  const uid = useId()
  const [formData, setFormData] = useState<CreateTenantFormData>({
    name: '',
    email: '',
    emailAdmin: '',
    phone: '',
    cnpj: '',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: '',
    },
    plan: 'basic',
    status: 'ACTIVE',
    trialEndDate: '',
  })
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [cepDebounceTimer, setCepDebounceTimer] = useState<NodeJS.Timeout | null>(null)

  // Carregar planos ativos da API
  useEffect(() => {
    const loadPlans = async () => {
      try {
        setIsLoadingPlans(true)
        const response = await fetchPlans(true) // Buscar apenas planos ativos
        setPlans(response.data)

        // Se houver planos e o formData.plan ainda está como 'basic' (valor padrão),
        // atualizar para o primeiro plano ativo
        if (response.data.length > 0 && formData.plan === 'basic' && !isEditMode) {
          setFormData(prev => ({ ...prev, plan: response.data[0].name }))
        }
      } catch (error) {
        console.error('Erro ao carregar planos:', error)
        toast.error('Erro ao carregar planos disponíveis')
      } finally {
        setIsLoadingPlans(false)
      }
    }

    loadPlans()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Carregar dados do tenant em modo de edição
  useEffect(() => {
    if (!isEditMode || !id) return

    const loadTenant = async () => {
      try {
        setIsLoadingTenant(true)
        const response = await fetchTenants({ page: 1, limit: 100 })

        // A API retorna os dados diretamente em response.data (array)
        const tenantsArray = Array.isArray(response.data) ? response.data : []
        const tenant = tenantsArray.find(t => t.id === id)

        if (!tenant) {
          toast.error('Clínica não encontrada')
          navigate('/admin/tenants')
          return
        }

        // Preencher o formulário com os dados do tenant
        // A API retorna campos em inglês, mapear para o formato esperado
        const tenantStatus = tenant.status?.toUpperCase()
        const normalizedStatus: CreateTenantFormData['status'] =
          tenantStatus === 'SUSPENDED'
            ? 'SUSPENDED'
            : 'ACTIVE'

        setFormData({
          name: tenant.name || '',
          email: tenant.email || '',
          emailAdmin: tenant.emailAdmin || tenant.email || '',
          phone: tenant.phone || '',
          cnpj: tenant.cnpj || '',
          address: {
            street: tenant.address?.street || '',
            number: tenant.address?.number || '',
            complement: tenant.address?.complement || '',
            neighborhood: tenant.address?.neighborhood || '',
            city: tenant.address?.city || '',
            state: tenant.address?.state || '',
            zipCode: tenant.address?.zipCode || '',
          },
          plan: tenant.plan || 'basic',
          status: normalizedStatus,
          trialEndDate: tenant.trialEndDate || '',
        })
      } catch (error) {
        console.error('Erro ao carregar tenant:', error)
        toast.error('Erro ao carregar dados da clínica')
        navigate('/admin/tenants')
      } finally {
        setIsLoadingTenant(false)
      }
    }

    loadTenant()
  }, [id, isEditMode, navigate])

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 2) return `(${cleaned}`
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`
    if (cleaned.length <= 10)
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`
  }

  const formatCPFOrCNPJ = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''

    // CPF format: 000.000.000-00 (11 digits)
    if (cleaned.length <= 11) {
      if (cleaned.length <= 3) return cleaned
      if (cleaned.length <= 6) return `${cleaned.slice(0, 3)}.${cleaned.slice(3)}`
      if (cleaned.length <= 9)
        return `${cleaned.slice(0, 3)}.${cleaned.slice(3, 6)}.${cleaned.slice(6)}`
      return `${cleaned.slice(0, 3)}.${cleaned.slice(3, 6)}.${cleaned.slice(6, 9)}-${cleaned.slice(9, 11)}`
    }

    // CNPJ format: 00.000.000/0000-00 (14 digits)
    if (cleaned.length <= 2) return cleaned
    if (cleaned.length <= 5) return `${cleaned.slice(0, 2)}.${cleaned.slice(2)}`
    if (cleaned.length <= 8)
      return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5)}`
    if (cleaned.length <= 12)
      return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5, 8)}/${cleaned.slice(8)}`
    return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5, 8)}/${cleaned.slice(8, 12)}-${cleaned.slice(12, 14)}`
  }

  const formatCEP = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 5) return cleaned
    return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 8)}`
  }

  const formatName = (value: string) => {
    return value
      .replace(/[^a-zA-ZÀ-ÿ\s]/g, '') // Remove números e caracteres especiais
      .replace(/\s+/g, ' ') // Remove espaços duplos
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase()) // Primeira letra maiúscula de cada palavra
  }

  const formatEmail = (value: string) => {
    return value.toLowerCase().trim()
  }

  // removed unused: formatOnlyNumbers

  const formatAddress = (value: string) => {
    return value
      .replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, '') // Remove caracteres especiais exceto números
      .replace(/\s+/g, ' ') // Remove espaços duplos
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase()) // Primeira letra maiúscula de cada palavra
  }

  // Hook para buscar endereço via CEP usando ViaCEP API
  const fetchAddressByCep = useCallback(async (cep: string) => {
    // Remove formatação do CEP
    const cleanCep = cep.replace(/\D/g, '')

    // Valida se tem 8 dígitos
    if (cleanCep.length !== 8) {
      return
    }

    setIsLoadingCep(true)

    try {
      const response = await axios.get(`https://viacep.com.br/ws/${cleanCep}/json/`, {
        timeout: 5000, // Timeout de 5 segundos
      })

      // ViaCEP retorna { erro: true } quando CEP não é encontrado
      if (response.data.erro) {
        toast.error('CEP não encontrado. Verifique e tente novamente.')
        // Limpar campos de endereço
        setFormData((prev) => ({
          ...prev,
          address: {
            ...prev.address,
            street: '',
            neighborhood: '',
            city: '',
            state: '',
          },
        }))
        return
      }

      // Preencher campos com os dados retornados
      setFormData((prev) => ({
        ...prev,
        address: {
          ...prev.address,
          street: formatAddress(response.data.logradouro || ''),
          neighborhood: formatAddress(response.data.bairro || ''),
          city: formatName(response.data.localidade || ''),
          state: response.data.uf || '',
          // Não preencher número e complemento - usuário preenche manualmente
        },
      }))

      toast.success('Endereço preenchido automaticamente!')
    } catch (error) {
      console.error('Erro ao buscar CEP:', error)

      // Diferentes mensagens de erro
      if (axios.isAxiosError(error) && error.code === 'ECONNABORTED') {
        toast.error('Tempo esgotado ao buscar CEP. Tente novamente.')
      } else if (axios.isAxiosError(error) && !error.response) {
        toast.error('Erro de conexão ao buscar CEP. Verifique sua internet.')
      } else {
        toast.error('Erro ao buscar CEP. Digite o endereço manualmente.')
      }
    } finally {
      setIsLoadingCep(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce para busca automática de CEP
  useEffect(() => {
    const cleanCep = formData.address.zipCode.replace(/\D/g, '')

    // Limpar timer anterior se existir
    if (cepDebounceTimer) {
      clearTimeout(cepDebounceTimer)
    }

    // Só buscar se tiver 8 dígitos
    if (cleanCep.length === 8) {
      const timer = setTimeout(() => {
        fetchAddressByCep(cleanCep)
      }, 500) // Debounce de 500ms

      setCepDebounceTimer(timer)
    }

    // Cleanup
    return () => {
      if (cepDebounceTimer) {
        clearTimeout(cepDebounceTimer)
      }
    }
  }, [formData.address.zipCode]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleInputChange = (field: string, value: string) => {
    if (field.startsWith('address.')) {
      const child = field.split('.')[1] as keyof CreateTenantFormData['address']
      setFormData((prev) => ({
        ...prev,
        address: {
          ...prev.address,
          [child]: value,
        },
      }))
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }))
    }
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validar senhas (apenas no modo de criação)
    if (!isEditMode) {
      const newErrors: Record<string, string> = {}

      if (!password) {
        newErrors.password = 'Senha é obrigatória'
      } else if (password.length < 8) {
        newErrors.password = 'Senha deve ter no mínimo 8 caracteres'
      } else if (!/[A-Z]/.test(password)) {
        newErrors.password = 'Senha deve conter pelo menos uma letra maiúscula'
      } else if (!/[a-z]/.test(password)) {
        newErrors.password = 'Senha deve conter pelo menos uma letra minúscula'
      } else if (!/\d/.test(password)) {
        newErrors.password = 'Senha deve conter pelo menos um número'
      } else if (!/[@$!%*?&]/.test(password)) {
        newErrors.password = 'Senha deve conter pelo menos um caractere especial (@$!%*?&)'
      }

      if (!confirmPassword) {
        newErrors.confirmPassword = 'Confirmação de senha é obrigatória'
      } else if (password !== confirmPassword) {
        newErrors.confirmPassword = 'As senhas não conferem'
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors)
        toast.error('Por favor, corrija os erros no formulário')
        return
      }
    }

    setIsSubmitting(true)
    try {
      // Remove formatação de campos antes de enviar para o backend
      const cleanedFormData: CreateTenantFormData = {
        ...formData,
        cnpj: formData.cnpj.replace(/\D/g, ''), // Remove pontos, barras e traços
        phone: formData.phone.replace(/\D/g, ''), // Remove parênteses, espaços e traços
        address: {
          ...formData.address,
          zipCode: formData.address.zipCode.replace(/\D/g, '') // Remove traço
        },
        // Adicionar senha apenas no modo de criação
        password: !isEditMode && password ? password : undefined,
      }

      console.log('[CreateTenant] Submitting payload:', {
        ...cleanedFormData,
        password: cleanedFormData.password ? '***REDACTED***' : undefined
      })

      if (isEditMode && id) {
        await updateTenant(id, cleanedFormData)
        toast.success('Clínica atualizada com sucesso')
        navigate('/admin/tenants')
      } else {
        const response = await createTenant(cleanedFormData)

        // Buscar os dados do plano selecionado
        const selectedPlan = plans.find((p) => p.name === formData.plan)

        const newTenant = {
          id: response.data.id,
          name: formData.name,
          domain: `${formData.name.toLowerCase().replace(/\s+/g, '')}.juridico.app`,
          status:
            response.data.status === 'active'
              ? 'active'
              : (response.data.status.toLowerCase() as 'active' | 'inactive' | 'suspended'),
          plan: {
            name: response.data.plano,
            limits: {
              users: selectedPlan?.maxUsers || 0,
              storage: selectedPlan?.maxStorageGB || 0,
              documents: selectedPlan?.maxDocuments || 0,
            },
          },
          currentUsage: { users: 1, storage: 0, documents: 0 },
          lastActivity: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          revenue: selectedPlan?.price || 0,
        }

        toast.success(response.message || 'Clínica criada com sucesso!')
        navigate('/admin/tenants', { replace: true, state: { newTenant } })
      }
    } catch (error: unknown) {
      console.error('Error submitting tenant:', error)
      let message = isEditMode ? 'Erro ao atualizar clínica' : 'Erro ao criar clínica'
      if (typeof error === 'object' && error !== null && 'response' in error) {
        const resp = (error as { response?: { data?: { error?: string } } }).response
        if (resp?.data?.error) message = resp.data.error
      }
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoadingTenant || isLoadingPlans) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl mx-auto">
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
            <div className="relative p-8 flex flex-col h-full">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Administração / Clínicas</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                  {isEditMode ? 'Editar Clínica' : 'Nova Clínica'}
                </h2>
                <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                  {isEditMode ? 'Atualize os dados da clínica' : 'Preencha os dados para criar uma nova clínica'}
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="col-span-1 md:col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Informações Básicas
                </h2>
              </div>

              <div>
                <label
                  htmlFor={`${uid}-name`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Nome da Clínica *
                </label>
                <div className="relative group/name">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="Building icon"
                    >
                      <title>Building icon</title>
                      <path d="M3 21h18M5 21V7l8-4v18m-8-8h8m-8 4h8m4-10h4v14h-4M17 9h2m-2 4h2m-2 4h2"></path>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id={`${uid}-name`}
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', formatName(e.target.value))}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.name ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="Ex: Clínica Odontológica São Francisco"
                    maxLength={100}
                  />
                </div>
                {errors.name && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.name}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-cnpj`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  CNPJ/CPF *
                </label>
                <div className="relative group/cnpj">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="Document icon"
                    >
                      <title>Document icon</title>
                      <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5.586a1 1 0 0 1 .707.293l5.414 5.414a1 1 0 0 1 .293.707V19a2 2 0 0 1-2 2z"></path>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id={`${uid}-cnpj`}
                    value={formData.cnpj}
                    onChange={(e) => handleInputChange('cnpj', formatCPFOrCNPJ(e.target.value))}
                    maxLength={18}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.cnpj ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder={
                      formData.cnpj.replace(/\D/g, '').length > 0 && formData.cnpj.replace(/\D/g, '').length <= 11
                        ? '000.000.000-00'
                        : '00.000.000/0000-00'
                    }
                  />
                </div>
                {errors.cnpj && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.cnpj}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-email`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Email da Clínica *
                </label>
                <div className="relative group/email">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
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
                    type="email"
                    id={`${uid}-email`}
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', formatEmail(e.target.value))}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.email ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="contato@clinica.com"
                    maxLength={100}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-emailAdmin`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Email do Administrador *
                </label>
                <div className="relative group/emailAdmin">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="User icon"
                    >
                      <title>User icon</title>
                      <path d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"></path>
                    </svg>
                  </div>
                  <input
                    type="email"
                    id={`${uid}-emailAdmin`}
                    value={formData.emailAdmin}
                    onChange={(e) => handleInputChange('emailAdmin', formatEmail(e.target.value))}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.emailAdmin ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="admin@clinica.com"
                    maxLength={100}
                  />
                </div>
                {errors.emailAdmin && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.emailAdmin}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-password`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Senha do Administrador *
                </label>
                <div className="relative group/password">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="Lock icon"
                    >
                      <title>Lock icon</title>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                  </div>
                  <input
                    type="password"
                    id={`${uid}-password`}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.password ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="Mínimo 8 caracteres"
                    minLength={8}
                  />
                </div>
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.password}</p>
                )}
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Mínimo 8 caracteres, com letras maiúsculas, minúsculas, números e caracteres especiais
                </p>
              </div>

              <div>
                <label
                  htmlFor={`${uid}-confirmPassword`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Confirmar Senha *
                </label>
                <div className="relative group/confirmPassword">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="Lock icon"
                    >
                      <title>Lock icon</title>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                    </svg>
                  </div>
                  <input
                    type="password"
                    id={`${uid}-confirmPassword`}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.confirmPassword ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="Repita a senha"
                    minLength={8}
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.confirmPassword}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-phone`}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Telefone *
                </label>
                <div className="relative group/phone">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      aria-label="Phone icon"
                    >
                      <title>Phone icon</title>
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                    </svg>
                  </div>
                  <input
                    type="text"
                    id={`${uid}-phone`}
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', formatPhone(e.target.value))}
                    maxLength={15}
                    className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.phone ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                    placeholder="(11) 99999-9999"
                  />
                </div>
                {errors.phone && (
                  <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.phone}</p>
                )}
              </div>

              <div className="col-span-1 md:col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                  Endereço
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 col-span-1 md:col-span-2">
                <div>
                  <label
                    htmlFor={`${uid}-zipCode`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    CEP *
                  </label>
                  <div className="relative group/zipCode">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      {isLoadingCep ? (
                        <svg
                          className="h-4 w-4 animate-spin"
                          fill="none"
                          viewBox="0 0 24 24"
                          aria-label="Loading CEP"
                        >
                          <title>Buscando CEP...</title>
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      ) : (
                        <svg
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          aria-label="Location icon"
                        >
                          <title>Location icon</title>
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                          <circle cx="12" cy="10" r="3"></circle>
                        </svg>
                      )}
                    </div>
                    <input
                      type="text"
                      id={`${uid}-zipCode`}
                      value={formData.address.zipCode}
                      onChange={(e) =>
                        handleInputChange('address.zipCode', formatCEP(e.target.value))
                      }
                      maxLength={9}
                      aria-busy={isLoadingCep}
                      aria-describedby={isLoadingCep ? `${uid}-cep-loading` : undefined}
                      className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.zipCode'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      placeholder="00000-000"
                    />
                    {isLoadingCep && (
                      <span id={`${uid}-cep-loading`} className="sr-only">
                        Buscando endereço por CEP...
                      </span>
                    )}
                  </div>
                  {errors['address.zipCode'] && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors['address.zipCode']}
                    </p>
                  )}
                  {isLoadingCep && (
                    <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                      Buscando endereço...
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-state`}
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                  >
                    Estado *
                  </label>
                  <div className="mt-1">
                    <Select
                      value={formData.address.state}
                      onValueChange={(value) => handleInputChange('address.state', value)}
                    >
                      <SelectTrigger
                        id={`${uid}-state`}
                        className={`${errors['address.state'] ? 'border-red-300' : ''}`}
                      >
                        <SelectValue placeholder="Selecione" />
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
                  {errors['address.state'] && (
                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                      {errors['address.state']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-city`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Cidade *
                  </label>
                  <div className="relative group/city">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-label="City icon"
                      >
                        <title>City icon</title>
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                        <polyline points="9 22 9 12 15 12 15 22"></polyline>
                      </svg>
                    </div>
                    <input
                      type="text"
                      id={`${uid}-city`}
                      value={formData.address.city}
                      onChange={(e) => handleInputChange('address.city', formatName(e.target.value))}
                      className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.city'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      placeholder="São Paulo"
                    />
                  </div>
                  {errors['address.city'] && (
                    <p className="mt-1 text-sm text-red-600">
                      {errors['address.city']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-neighborhood`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Bairro *
                  </label>
                  <div className="relative group/neighborhood">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-label="Map icon"
                      >
                        <title>Map icon</title>
                        <path d="M9 20l-5.447-2.724A1 1 0 0 1 3 16.382V5.618a1 1 0 0 1 1.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0 0 21 18.382V7.618a1 1 0 0 0-.553-.894L15 4m0 13V4m0 0L9 7"></path>
                      </svg>
                    </div>
                    <input
                      type="text"
                      id={`${uid}-neighborhood`}
                      value={formData.address.neighborhood}
                      onChange={(e) =>
                        handleInputChange('address.neighborhood', formatName(e.target.value))
                      }
                      className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.neighborhood'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      placeholder="Centro"
                    />
                  </div>
                  {errors['address.neighborhood'] && (
                    <p className="mt-1 text-sm text-red-600">
                      {errors['address.neighborhood']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-street`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Rua *
                  </label>
                  <div className="relative group/street">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-label="Road icon"
                      >
                        <title>Road icon</title>
                        <path d="M7 3v18M17 3v18M3 12h4m10 0h4M8 7h8M8 17h8"></path>
                      </svg>
                    </div>
                    <input
                      type="text"
                      id={`${uid}-street`}
                      value={formData.address.street}
                      onChange={(e) =>
                        handleInputChange('address.street', formatAddress(e.target.value))
                      }
                      className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.street'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      placeholder="Rua das Flores"
                    />
                  </div>
                  {errors['address.street'] && (
                    <p className="mt-1 text-sm text-red-600">
                      {errors['address.street']}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor={`${uid}-number`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Número *
                  </label>
                  <div className="relative group/number">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-label="Number icon"
                      >
                        <title>Number icon</title>
                        <path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"></path>
                      </svg>
                    </div>
                    <input
                      type="text"
                      id={`${uid}-number`}
                      value={formData.address.number}
                      onChange={(e) =>
                        handleInputChange(
                          'address.number',
                          e.target.value.replace(/[^0-9a-zA-Z]/g, '')
                        )
                      }
                      className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.number'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      placeholder="123A"
                      maxLength={10}
                    />
                  </div>
                  {errors['address.number'] && (
                    <p className="mt-1 text-sm text-red-600">
                      {errors['address.number']}
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor={`${uid}-complement`}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Complemento
                  </label>
                  <div className="relative group/complement">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <svg
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-label="Info icon"
                      >
                        <title>Info icon</title>
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="16" x2="12" y2="12"></line>
                        <line x1="12" y1="8" x2="12.01" y2="8"></line>
                      </svg>
                    </div>
                    <input
                      type="text"
                      id={`${uid}-complement`}
                      value={formData.address.complement}
                      onChange={(e) =>
                        handleInputChange('address.complement', formatAddress(e.target.value))
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      placeholder="Apt 101, Bloco A"
                    />
                  </div>
                </div>
              </div>

              <div className="col-span-1 md:col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                  Configurações
                </h2>
              </div>

              <div>
                <label
                  htmlFor={`${uid}-plan`}
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  Plano *
                </label>
                <div className="mt-1">
                  <Select
                    value={formData.plan}
                    onValueChange={(value) => handleInputChange('plan', value)}
                    disabled={isLoadingPlans}
                  >
                    <SelectTrigger id={`${uid}-plan`}>
                      <SelectValue placeholder={isLoadingPlans ? "Carregando planos..." : "Selecione um plano"} />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((plan) => {
                        const cycleLabel = plan.billingCycle === 'MONTHLY' ? 'mês' :
                                         plan.billingCycle === 'QUARTERLY' ? 'trimestre' :
                                         plan.billingCycle === 'SEMIANNUALLY' ? 'semestre' : 'ano'
                        return (
                          <SelectItem key={plan.id} value={plan.name}>
                            {plan.displayName} - R$ {plan.price.toFixed(2).replace('.', ',')}/{cycleLabel}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                </div>
                {formData.plan && !isLoadingPlans && (
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {(() => {
                      const selectedPlan = plans.find((p) => p.name === formData.plan)
                      if (!selectedPlan) return ''
                      return `${selectedPlan.maxUsers} usuários, ${selectedPlan.maxComplaints} reclamações/mês, ${selectedPlan.maxStorageGB}GB armazenamento`
                    })()}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor={`${uid}-status`}
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  Status *
                </label>
                <div className="mt-1">
                  <Select
                    value={formData.status}
                    onValueChange={(value) => handleInputChange('status', value)}
                  >
                    <SelectTrigger id={`${uid}-status`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">Ativo</SelectItem>
                      <SelectItem value="SUSPENDED">Suspenso</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

            </div>

            <div className="flex items-center gap-4 pt-6">
              <button
                type="button"
                onClick={() => navigate('/admin/tenants')}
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
                  isEditMode ? 'Salvando...' : 'Criando...'
                ) : (
                  <>
                    <PlusIcon className="w-4 h-4" />
                    {isEditMode ? 'Salvar Alterações' : 'Criar Clínica'}
                  </>
                )}
              </button>
            </div>
          </form>
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}

export default AdminTenantCreatePage
