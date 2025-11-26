import {
  CameraIcon,
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  CalendarIcon,
  IdentificationIcon,
  MapPinIcon,
  BuildingOfficeIcon,
  HomeIcon,
  HashtagIcon,
  CheckIcon,
  XMarkIcon,
  GlobeAmericasIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline'
import { useId, useState, useEffect, useRef } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'

interface ProfileFormData {
  name: string
  email: string
  phone: string
  birthDate: string
  cpf: string
  address: {
    street: string
    number: string
    complement: string
    neighborhood: string
    city: string
    state: string
    zipCode: string
  }
}

export const PatientProfilePage: React.FC = () => {
  const { user, tenant } = useAuth()
  const uid = useId()
  const [isEditing, setIsEditing] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingCep, setIsLoadingCep] = useState(false)
  const [profileImage, setProfileImage] = useState<string | null>(null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [isLoadingProfile, setIsLoadingProfile] = useState(true)

  // Refs para focar nos campos
  const stateRef = useRef<HTMLButtonElement>(null)
  const cityRef = useRef<HTMLInputElement>(null)
  const neighborhoodRef = useRef<HTMLInputElement>(null)
  const streetRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [formData, setFormData] = useState<ProfileFormData>({
    name: user?.name || '',
    email: user?.email || '',
    phone: (user as any)?.phone || '',
    birthDate: '',
    cpf: '',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: '',
    },
  })

  // Carregar perfil do backend ao montar componente
  useEffect(() => {
    const loadProfile = async () => {
      try {
        setIsLoadingProfile(true)
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
        const token = localStorage.getItem('auth_token')

        const response = await fetch(`${apiUrl}/my/profile`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })

        const data = await response.json()

        if (data.success && data.data) {
          const profile = data.data

          // Carregar avatar se existir
          if (profile.avatar) {
            // Construir URL completa do avatar
            const baseUrl = apiUrl.replace(/\/api\/?$/, '')
            setProfileImage(`${baseUrl}${profile.avatar}`)
          }

          // Atualizar formData com dados do perfil
          setFormData({
            name: profile.name || '',
            email: profile.email || '',
            phone: profile.phone || '',
            birthDate: profile.birthDate || '',
            cpf: profile.cpf || '',
            address: {
              street: profile.address?.street || '',
              number: profile.address?.number || '',
              complement: profile.address?.complement || '',
              neighborhood: profile.address?.neighborhood || '',
              city: profile.address?.city || '',
              state: profile.address?.state || '',
              zipCode: profile.address?.zipCode || '',
            },
          })
        }
      } catch (error) {
        console.error('Erro ao carregar perfil:', error)
      } finally {
        setIsLoadingProfile(false)
      }
    }

    loadProfile()
  }, [])

  const handleInputChange = (field: string, value: string) => {
    if (field.startsWith('address.')) {
      const addressField = field.split('.')[1] as keyof ProfileFormData['address']
      setFormData((prev) => ({
        ...prev,
        address: {
          ...prev.address,
          [addressField]: value,
        },
      }))
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }))
    }
  }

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

  const searchCep = async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, '')
    if (cleanCep.length !== 8) return

    setIsLoadingCep(true)
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
      const data = await response.json() as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string }

      if (data.erro) {
        toast.error('CEP não encontrado')
        return
      }

      // Atualiza os campos do endereço
      setFormData(prev => ({
        ...prev,
        address: {
          ...prev.address,
          street: data.logradouro || '',
          neighborhood: data.bairro || '',
          city: data.localidade || '',
          state: data.uf || '',
        }
      }))

      toast.success('Endereço encontrado!')

      // Move o foco para o próximo campo não preenchido
      setTimeout(() => {
        if (!data.logradouro && streetRef.current) {
          streetRef.current.focus()
        } else if (!data.bairro && neighborhoodRef.current) {
          neighborhoodRef.current.focus()
        } else if (!data.localidade && cityRef.current) {
          cityRef.current.focus()
        } else if (!data.uf && stateRef.current) {
          stateRef.current.click()
        } else if (numberRef.current) {
          numberRef.current.focus()
        }
      }, 100)

    } catch (error) {
      console.error('Erro ao buscar CEP:', error)
      toast.error('Erro ao buscar CEP. Tente novamente.')
    } finally {
      setIsLoadingCep(false)
    }
  }

  // useEffect para monitorar mudanças no CEP
  useEffect(() => {
    const cep = formData.address.zipCode
    const cleanCep = cep.replace(/\D/g, '')

    // Verifica se o CEP tem 8 dígitos
    if (cleanCep.length === 8 && isEditing) {
      searchCep(cep)
    }
  }, [formData.address.zipCode, isEditing])

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Validar tipo de arquivo
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      toast.error('Apenas arquivos JPG, PNG e WebP são permitidos.')
      return
    }

    // Validar tamanho (5MB max)
    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      toast.error('A imagem deve ter no máximo 5MB.')
      return
    }

    try {
      setIsUploadingImage(true)

      // Upload para o backend
      const formData = new FormData()
      formData.append('file', file)

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
      const token = localStorage.getItem('auth_token')

      const response = await fetch(`${apiUrl}/my/avatar`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      const data = await response.json()

      if (data.success && data.data?.avatar) {
        // Criar preview local
        const reader = new FileReader()
        reader.onload = (e) => {
          const result = e.target?.result as string
          setProfileImage(result)
          toast.success('Foto atualizada com sucesso!')
        }
        reader.readAsDataURL(file)
      } else {
        toast.error(data.message || 'Erro ao fazer upload da foto.')
      }
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
      toast.error('Erro ao fazer upload da foto. Tente novamente.')
    } finally {
      setIsUploadingImage(false)
    }
  }

  const handleImageButtonClick = () => {
    fileInputRef.current?.click()
  }

  const removeImage = async () => {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
      const token = localStorage.getItem('auth_token')

      const response = await fetch(`${apiUrl}/my/avatar`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (data.success) {
        setProfileImage(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
        toast.success('Foto removida com sucesso!')
      } else {
        toast.error(data.message || 'Erro ao remover foto.')
      }
    } catch (error) {
      console.error('Erro ao remover foto:', error)
      toast.error('Erro ao remover foto. Tente novamente.')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      // TODO: Implementar chamada à API para atualizar perfil
      await new Promise(resolve => setTimeout(resolve, 1000))

      toast.success('Perfil atualizado com sucesso!')
    } catch (error) {
      console.error('Erro ao atualizar perfil:', error)
      toast.error('Erro ao atualizar perfil. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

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


  return (
    <DashboardLayout
      title="Meu Perfil"
      subtitle={`Gerencie suas informações pessoais • ${tenant?.name}`}
    >
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg mx-4 sm:mx-6 lg:mx-8">
          <form onSubmit={handleSubmit} className="p-8 space-y-8">
            {/* Avatar Section */}
            <div className="col-span-1 md:col-span-2">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Foto do Perfil
              </h2>
              <div className="flex items-center space-x-6">
                <div className="relative">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt="Foto do perfil"
                      className="h-24 w-24 rounded-full object-cover border-2 border-gray-200 dark:border-gray-600"
                    />
                  ) : (
                    <div className="h-24 w-24 bg-gradient-to-br from-blue-500 to-green-500 rounded-full flex items-center justify-center">
                      <span className="text-2xl font-medium text-white">
                        {user?.name
                          ?.split(' ')
                          ?.map(n => n[0])
                          ?.join('')
                          ?.toUpperCase()
                          ?.slice(0, 2) || 'U'}
                      </span>
                    </div>
                  )}
                  {isEditing && (
                    <button
                      type="button"
                      onClick={handleImageButtonClick}
                      disabled={isUploadingImage}
                      className="absolute bottom-0 right-0 bg-blue-600 rounded-full p-2 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isUploadingImage ? (
                        <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                      ) : (
                        <CameraIcon className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    {user?.name}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {user?.email}
                  </p>
                  {isEditing && (
                    <div className="mt-2 space-y-2">
                      <button
                        type="button"
                        onClick={handleImageButtonClick}
                        disabled={isUploadingImage}
                        className="block text-sm text-blue-600 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {profileImage ? 'Alterar foto' : 'Adicionar foto'}
                      </button>
                      {profileImage && (
                        <button
                          type="button"
                          onClick={removeImage}
                          className="block text-sm text-red-600 hover:text-red-700"
                        >
                          Remover foto
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Input de arquivo oculto */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />

              {/* Informações sobre upload */}
              {isEditing && (
                <div className="mt-4 text-xs text-gray-500 dark:text-gray-400">
                  <p>• Formatos suportados: JPG, PNG, WebP</p>
                  <p>• Tamanho máximo: 5MB</p>
                  <p>• Recomendado: imagem quadrada para melhor resultado</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="col-span-1 md:col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  Informações Pessoais
                </h2>
              </div>

              {/* Nome */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Nome Completo *
                </label>
                <div className="relative group/name">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <UserIcon className="h-4 w-4" aria-label="Name icon" />
                  </div>
                  <input
                    type="text"
                    id={`${uid}-name`}
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Digite seu nome completo"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Email *
                </label>
                <div className="relative group/email">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <EnvelopeIcon className="h-4 w-4" aria-label="Email icon" />
                  </div>
                  <input
                    type="email"
                    id={`${uid}-email`}
                    value={formData.email}
                    disabled
                    placeholder="seu@email.com"
                    className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm bg-gray-50 dark:bg-gray-600 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  O email não pode ser alterado
                </p>
              </div>

              {/* Telefone */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Telefone *
                </label>
                <div className="relative group/phone">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <PhoneIcon className="h-4 w-4" aria-label="Phone icon" />
                  </div>
                  <input
                    type="text"
                    id={`${uid}-phone`}
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', formatPhone(e.target.value))}
                    disabled={!isEditing}
                    maxLength={15}
                    placeholder="(11) 99999-9999"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Data de Nascimento */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Data de Nascimento
                </label>
                <div className="relative group/birthDate">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <CalendarIcon className="h-4 w-4" aria-label="Calendar icon" />
                  </div>
                  <input
                    type="date"
                    id={`${uid}-birthDate`}
                    value={formData.birthDate}
                    onChange={(e) => handleInputChange('birthDate', e.target.value)}
                    disabled={!isEditing}
                    className={`w-full rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* CPF */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  CPF
                </label>
                <div className="relative group/cpf">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <IdentificationIcon className="h-4 w-4" aria-label="CPF icon" />
                  </div>
                  <input
                    type="text"
                    id={`${uid}-cpf`}
                    value={formData.cpf}
                    onChange={(e) => handleInputChange('cpf', formatCPF(e.target.value))}
                    disabled={!isEditing}
                    maxLength={14}
                    placeholder="000.000.000-00"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              <div className="col-span-1 md:col-span-2">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                  Endereço
                </h2>
              </div>

              {/* CEP */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  CEP
                </label>
                <div className="relative group/zipCode">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <MapPinIcon className="h-4 w-4" aria-label="CEP icon" />
                  </div>
                  {isLoadingCep && (
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    </div>
                  )}
                  <input
                    type="text"
                    id={`${uid}-zipCode`}
                    value={formData.address.zipCode}
                    onChange={(e) => handleInputChange('address.zipCode', formatCEP(e.target.value))}
                    disabled={!isEditing || isLoadingCep}
                    maxLength={9}
                    placeholder="00000-000"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing || isLoadingCep ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    } ${isLoadingCep ? 'pr-10' : ''}`}
                  />
                </div>
              </div>

              {/* Estado */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Estado
                </label>
                <div className="relative group/state">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 z-10">
                    <GlobeAmericasIcon className="h-4 w-4" aria-label="State icon" />
                  </div>
                  <Select
                    value={formData.address.state}
                    onValueChange={(value) => handleInputChange('address.state', value)}
                    disabled={!isEditing}
                  >
                    <SelectTrigger
                      ref={stateRef}
                      className={`w-full rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                        !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                      }`}
                    >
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

              {/* Cidade */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Cidade
                </label>
                <div className="relative group/city">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <BuildingOfficeIcon className="h-4 w-4" aria-label="City icon" />
                  </div>
                  <input
                    ref={cityRef}
                    type="text"
                    id={`${uid}-city`}
                    value={formData.address.city}
                    onChange={(e) => handleInputChange('address.city', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Digite o nome da cidade"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Bairro */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Bairro
                </label>
                <div className="relative group/neighborhood">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <MapPinIcon className="h-4 w-4" aria-label="Neighborhood icon" />
                  </div>
                  <input
                    ref={neighborhoodRef}
                    type="text"
                    id={`${uid}-neighborhood`}
                    value={formData.address.neighborhood}
                    onChange={(e) => handleInputChange('address.neighborhood', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Digite o nome do bairro"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Rua */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Rua
                </label>
                <div className="relative group/street">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <HomeIcon className="h-4 w-4" aria-label="Street icon" />
                  </div>
                  <input
                    ref={streetRef}
                    type="text"
                    id={`${uid}-street`}
                    value={formData.address.street}
                    onChange={(e) => handleInputChange('address.street', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Digite o nome da rua"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Número */}
              <div>
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Número
                </label>
                <div className="relative group/number">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <HashtagIcon className="h-4 w-4" aria-label="Number icon" />
                  </div>
                  <input
                    ref={numberRef}
                    type="text"
                    id={`${uid}-number`}
                    value={formData.address.number}
                    onChange={(e) => handleInputChange('address.number', e.target.value)}
                    disabled={!isEditing}
                    placeholder="123"
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

              {/* Complemento */}
              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                  Complemento (opcional)
                </label>
                <div className="relative group/complement">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <DocumentTextIcon className="h-4 w-4" aria-label="Complement icon" />
                  </div>
                  <input
                    type="text"
                    id={`${uid}-complement`}
                    value={formData.address.complement}
                    onChange={(e) => handleInputChange('address.complement', e.target.value)}
                    disabled={!isEditing}
                    placeholder="Apt, Bloco, etc."
                    className={`w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition px-10 py-2.5 text-sm text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0 ${
                      !isEditing ? 'bg-gray-50 dark:bg-gray-600' : 'bg-white dark:bg-gray-700'
                    }`}
                  />
                </div>
              </div>

            </div>

            {/* Botões de Ação */}
            <div className="flex items-center justify-between pt-6 dark:border-gray-700 gap-6">
              <button
                type="button"
                disabled={isSubmitting}
                className="px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center w-full"
              >
                <XMarkIcon className="h-4 w-4 mr-2" />
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center w-full"
              >
                {isSubmitting ? (
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Salvando...
                  </div>
                ) : (
                  <>
                    <CheckIcon className="h-4 w-4 mr-2" />
                    Salvar Alterações
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  )
}