import { CameraIcon, UserIcon, PhoneIcon, MapPinIcon, HomeIcon, BuildingOffice2Icon } from '@heroicons/react/24/outline'
import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { apiClient } from '../services/api'
import axios from 'axios'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'

interface Address {
  street?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  zipCode?: string
  country?: string
}

interface Profile {
  id: string
  name: string
  email: string
  phone?: string
  avatar?: string
  address?: Address
  role: string
  status: string
}

export function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [loadingCep, setLoadingCep] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const numberInputRef = useRef<HTMLInputElement>(null)
  const complementInputRef = useRef<HTMLInputElement>(null)
  const neighborhoodInputRef = useRef<HTMLInputElement>(null)

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: '',
    address: {
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'Brasil',
    },
  })

  useEffect(() => {
    loadProfile()
  }, [])

  // Buscar CEP
  useEffect(() => {
    const cep = formData.address.zipCode.replace(/\D/g, '')

    if (cep.length === 8) {
      fetchAddress(cep)
    }
  }, [formData.address.zipCode])

  const fetchAddress = async (cep: string) => {
    try {
      setLoadingCep(true)
      const response = await axios.get(`https://viacep.com.br/ws/${cep}/json/`)

      if (response.data.erro) {
        alert('CEP não encontrado')
        return
      }

      const { logradouro, complemento, bairro, localidade, uf } = response.data

      setFormData(prev => ({
        ...prev,
        address: {
          ...prev.address,
          street: logradouro || prev.address.street,
          complement: complemento || prev.address.complement,
          neighborhood: bairro || prev.address.neighborhood,
          city: localidade || prev.address.city,
          state: uf || prev.address.state,
        }
      }))

      // Mover foco para o próximo campo não preenchido
      setTimeout(() => {
        if (!formData.address.number) {
          numberInputRef.current?.focus()
        } else if (!formData.address.complement && !complemento) {
          complementInputRef.current?.focus()
        } else if (!formData.address.neighborhood && !bairro) {
          neighborhoodInputRef.current?.focus()
        }
      }, 100)
    } catch (error) {
      console.error('Erro ao buscar CEP:', error)
    } finally {
      setLoadingCep(false)
    }
  }

  const formatCep = (value: string) => {
    const numbers = value.replace(/\D/g, '')
    if (numbers.length <= 5) {
      return numbers
    }
    return `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`
  }

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '')
    if (numbers.length <= 2) {
      return numbers
    }
    if (numbers.length <= 6) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
    }
    if (numbers.length <= 10) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 6)}-${numbers.slice(6)}`
    }
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`
  }

  const loadProfile = async () => {
    try {
      setLoading(true)
      const response = await apiClient.get('/my/profile')
      const payload = (response as any)?.data
      if (payload?.success) {
        const profileData = payload.data
        setProfile(profileData)
        setFormData({
          name: profileData.name || '',
          phone: profileData.phone || '',
          address: {
            street: profileData.address?.street || '',
            number: profileData.address?.number || '',
            complement: profileData.address?.complement || '',
            neighborhood: profileData.address?.neighborhood || '',
            city: profileData.address?.city || '',
            state: profileData.address?.state || '',
            zipCode: profileData.address?.zipCode || '',
            country: profileData.address?.country || 'Brasil',
          },
        })
      }
    } catch (error) {
      console.error('Erro ao carregar perfil:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      const response = await apiClient.patch('/my/profile', formData)
      const payload = (response as any)?.data
      if (payload?.success) {
        setProfile(payload.data)
        alert('Perfil atualizado com sucesso!')
      }
    } catch (error) {
      console.error('Erro ao salvar perfil:', error)
      alert('Erro ao atualizar perfil')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarClick = () => {
    fileInputRef.current?.click()
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setUploadingAvatar(true)
      const formData = new FormData()
      formData.append('file', file)

      const response = await apiClient.post('/my/avatar', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      const payload = (response as any)?.data
      if (payload?.success) {
        await loadProfile()
      }
    } catch (error) {
      console.error('Erro ao fazer upload do avatar:', error)
      alert('Erro ao atualizar avatar')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const getAvatarUrl = () => {
    if (profile?.avatar) {
      // Em produção (HTTPS), usa URL relativa para evitar Mixed Content
      // Em desenvolvimento, usa a URL completa do backend
      if (window.location.protocol === 'https:') {
        // Produção: usa URL relativa (mesmo domínio via nginx proxy)
        return profile.avatar
      } else {
        // Desenvolvimento: remove /api da VITE_API_URL e concatena com avatar path
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
        const baseUrl = apiUrl.replace(/\/api\/?$/, '') // Remove /api do final
        return `${baseUrl}${profile.avatar}`
      }
    }
    return null
  }

  if (loading) {
    return (
      <DashboardLayout title="Meu Perfil" subtitle="Carregando..." className="max-w-5xl">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto">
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
                  <span>Avertum / Perfil</span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Meu Perfil
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Gerencie suas informações pessoais e preferências
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Avatar Section */}
        <div className="lg:col-span-1">
          <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg border border-gray-200/60 dark:border-gray-700/60 px-6 py-1">
            <div className="flex flex-col items-center">
              <div className="relative group">
                <div className="h-32 w-32 rounded-full bg-gradient-to-r from-primary-500 to-accent-500 flex items-center justify-center text-white overflow-hidden">
                  {getAvatarUrl() ? (
                    <img
                      src={getAvatarUrl()!}
                      alt="Avatar"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl font-bold">
                      {user?.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="h-16 w-16" />}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleAvatarClick}
                  disabled={uploadingAvatar}
                  className="absolute bottom-0 right-0 p-2 bg-primary-500 rounded-full text-white hover:bg-primary-600 transition-colors disabled:opacity-50"
                >
                  <CameraIcon className="h-5 w-5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>
              <div className="mt-4 text-center">
                <div className="text-lg font-semibold text-gray-900 dark:text-white">{user?.name || 'Usuário'}</div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{user?.email || ''}</div>
                <div className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 dark:bg-primary-900/50 text-primary-800 dark:text-primary-200 capitalize">
                  {user?.role?.toLowerCase()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Form Section */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-6">
            {/* Informações Básicas */}
            <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg border border-gray-200/60 dark:border-gray-700/60 p-6">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                Informações Básicas
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Nome
                  </label>
                  <div className="relative group/name">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <UserIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Seu nome completo"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Email
                  </label>
                  <div className="relative group/email">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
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
                      type="email"
                      value={user?.email || ''}
                      disabled
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 transition px-10 py-2.5 text-sm bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 ring-gray-300 dark:ring-gray-600 border-0 cursor-not-allowed"
                      placeholder="email@exemplo.com"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Telefone
                  </label>
                  <div className="relative group/phone">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <PhoneIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => {
                        const formatted = formatPhone(e.target.value)
                        setFormData({ ...formData, phone: formatted })
                      }}
                      maxLength={15}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Endereço */}
            <div className="bg-white/50 dark:bg-gray-900/50 rounded-lg border border-gray-200/60 dark:border-gray-700/60 p-6">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Endereço</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    CEP
                  </label>
                  <div className="relative group/zipcode">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <MapPinIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.address.zipCode}
                      onChange={(e) => {
                        const formatted = formatCep(e.target.value)
                        setFormData({
                          ...formData,
                          address: { ...formData.address, zipCode: formatted },
                        })
                      }}
                      maxLength={9}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="00000-000"
                    />
                    {loadingCep && (
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-500"></div>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Rua
                  </label>
                  <div className="relative group/street">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <HomeIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.address.street}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, street: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Nome da rua"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Número
                  </label>
                  <div className="relative group/number">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <BuildingOffice2Icon className="h-4 w-4" />
                    </div>
                    <input
                      ref={numberInputRef}
                      type="text"
                      value={formData.address.number}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, number: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="123"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Complemento
                  </label>
                  <div className="relative group/complement">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <HomeIcon className="h-4 w-4" />
                    </div>
                    <input
                      ref={complementInputRef}
                      type="text"
                      value={formData.address.complement}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, complement: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Apto, bloco, etc"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Bairro
                  </label>
                  <div className="relative group/neighborhood">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <MapPinIcon className="h-4 w-4" />
                    </div>
                    <input
                      ref={neighborhoodInputRef}
                      type="text"
                      value={formData.address.neighborhood}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, neighborhood: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Nome do bairro"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Cidade
                  </label>
                  <div className="relative group/city">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <BuildingOffice2Icon className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.address.city}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, city: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Nome da cidade"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Estado
                  </label>
                  <div className="relative group/state">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                      <MapPinIcon className="h-4 w-4" />
                    </div>
                    <Select
                      value={formData.address.state}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, state: value },
                        })
                      }
                    >
                      <SelectTrigger className="w-full rounded-lg ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0">
                        <SelectValue placeholder="Selecione o estado" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AC">Acre</SelectItem>
                        <SelectItem value="AL">Alagoas</SelectItem>
                        <SelectItem value="AP">Amapá</SelectItem>
                        <SelectItem value="AM">Amazonas</SelectItem>
                        <SelectItem value="BA">Bahia</SelectItem>
                        <SelectItem value="CE">Ceará</SelectItem>
                        <SelectItem value="DF">Distrito Federal</SelectItem>
                        <SelectItem value="ES">Espírito Santo</SelectItem>
                        <SelectItem value="GO">Goiás</SelectItem>
                        <SelectItem value="MA">Maranhão</SelectItem>
                        <SelectItem value="MT">Mato Grosso</SelectItem>
                        <SelectItem value="MS">Mato Grosso do Sul</SelectItem>
                        <SelectItem value="MG">Minas Gerais</SelectItem>
                        <SelectItem value="PA">Pará</SelectItem>
                        <SelectItem value="PB">Paraíba</SelectItem>
                        <SelectItem value="PR">Paraná</SelectItem>
                        <SelectItem value="PE">Pernambuco</SelectItem>
                        <SelectItem value="PI">Piauí</SelectItem>
                        <SelectItem value="RJ">Rio de Janeiro</SelectItem>
                        <SelectItem value="RN">Rio Grande do Norte</SelectItem>
                        <SelectItem value="RS">Rio Grande do Sul</SelectItem>
                        <SelectItem value="RO">Rondônia</SelectItem>
                        <SelectItem value="RR">Roraima</SelectItem>
                        <SelectItem value="SC">Santa Catarina</SelectItem>
                        <SelectItem value="SP">São Paulo</SelectItem>
                        <SelectItem value="SE">Sergipe</SelectItem>
                        <SelectItem value="TO">Tocantins</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    País
                  </label>
                  <div className="relative group/country">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <MapPinIcon className="h-4 w-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.address.country}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          address: { ...formData.address, country: e.target.value },
                        })
                      }
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Brasil"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default ProfilePage
