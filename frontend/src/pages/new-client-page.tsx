import {
  ArrowLeftIcon,
  UserIcon,
  AtSymbolIcon,
  DevicePhoneMobileIcon,
  CheckCircleIcon,
  PlusIcon,
  TagIcon,
  CheckIcon,
  KeyIcon,
  EyeIcon,
  EyeSlashIcon
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'

interface NewClientForm {
  name: string
  email: string
  phone: string
  password: string
  status: 'active' | 'inactive'
}

export const NewClientPage: React.FC = () => {
  const navigate = useNavigate()
  const [newClientForm, setNewClientForm] = useState<NewClientForm>({
    name: '',
    email: '',
    phone: '',
    password: '',
    status: 'active'
  })
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdClient, setCreatedClient] = useState<{id: string, name: string} | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const nameId = useId()
  const emailId = useId()
  const phoneId = useId()
  const passwordId = useId()
  const statusId = useId()

  // Helper functions
  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{2})(\d{4,5})(\d{4})$/)
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`
    }
    return value
  }

  const validateForm = () => {
    const errors: Record<string, string> = {}

    if (!newClientForm.name.trim()) {
      errors.name = 'Nome é obrigatório'
    }

    if (!newClientForm.email.trim()) {
      errors.email = 'Email é obrigatório'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newClientForm.email)) {
      errors.email = 'Email deve ser válido'
    }

    if (!newClientForm.phone.trim()) {
      errors.phone = 'Telefone é obrigatório'
    } else if (!/^\(\d{2}\) \d{4,5}-\d{4}$/.test(newClientForm.phone)) {
      errors.phone = 'Telefone deve estar no formato (11) 99999-9999'
    }

    if (!newClientForm.password.trim()) {
      errors.password = 'Senha é obrigatória'
    } else if (newClientForm.password.length < 8) {
      errors.password = 'Senha deve ter pelo menos 8 caracteres'
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(newClientForm.password)) {
      errors.password = 'Senha deve conter pelo menos: 1 letra minúscula, 1 maiúscula e 1 número'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleFormChange = (field: keyof NewClientForm, value: string) => {
    let processedValue = value

    if (field === 'phone') {
      processedValue = formatPhone(value)
    }

    setNewClientForm(prev => ({
      ...prev,
      [field]: processedValue
    }))

    // Clear error when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => ({
        ...prev,
        [field]: ''
      }))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    try {
      setIsSubmitting(true)

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000))

      // TODO: Replace with actual API call
      console.log('Creating new client:', newClientForm)

      const clientData = {
        id: String(Date.now()),
        name: newClientForm.name.trim()
      }

      setCreatedClient(clientData)
      toast.success('Cliente criado com sucesso!')

    } catch (error: any) {
      console.error('Erro ao criar cliente:', error)
      const errorMessage = error?.response?.data?.error?.message || 'Erro ao criar cliente'
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleBackToClients = () => {
    navigate('/clients')
  }

  if (createdClient) {
    return (
      <DashboardLayout
        title="Cliente Criado com Sucesso!"
        subtitle="O cliente foi cadastrado e está disponível na lista de clientes"
      >
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
                <CheckCircleIcon className="h-8 w-8 text-green-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Cliente Cadastrado!
              </h2>

              <p className="text-gray-600 dark:text-gray-400 mb-8">
                O cliente {createdClient.name} foi cadastrado com sucesso na sua clínica.
              </p>

              {/* Client Details */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 mb-8 text-left">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Dados do cliente:</h3>
                <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span className="font-medium">Nome:</span>
                    <span>{newClientForm.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Email:</span>
                    <span>{newClientForm.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Telefone:</span>
                    <span>{newClientForm.phone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Senha:</span>
                    <span className="text-green-600 dark:text-green-400">✓ Senha criada com sucesso</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Status:</span>
                    <span>{newClientForm.status === 'active' ? 'Ativo' : 'Inativo'}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleBackToClients}
                  className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                >
                  Voltar para Lista de Clientes
                </button>
                <button
                  onClick={() => {
                    setCreatedClient(null)
                    setNewClientForm({
                      name: '',
                      email: '',
                      phone: '',
                      password: '',
                      status: 'active'
                    })
                    setFormErrors({})
                  }}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                >
                  Cadastrar Novo Cliente
                </button>
              </div>
            </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title="Novo Cliente"
      subtitle="Cadastre um novo cliente na sua clínica"
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">

          <div className="space-y-8">
            {/* Nome */}
            <div>
              <label
                htmlFor={nameId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Nome completo *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <TagIcon className="h-4 w-4" />
                </div>
                <input
                  id={nameId}
                  type="text"
                  value={newClientForm.name}
                  onChange={(e) => handleFormChange('name', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Digite o nome completo do cliente"
                />
              </div>
              {formErrors.name && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formErrors.name}
                </p>
              )}
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor={emailId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Email *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <AtSymbolIcon className="h-4 w-4" />
                </div>
                <input
                  id={emailId}
                  type="email"
                  value={newClientForm.email}
                  onChange={(e) => handleFormChange('email', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="cliente@exemplo.com"
                />
              </div>
              {formErrors.email && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formErrors.email}
                </p>
              )}
            </div>

            {/* Telefone */}
            <div>
              <label
                htmlFor={phoneId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Telefone *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <DevicePhoneMobileIcon className="h-4 w-4" />
                </div>
                <input
                  id={phoneId}
                  type="tel"
                  value={newClientForm.phone}
                  onChange={(e) => handleFormChange('phone', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="(11) 99999-9999"
                  maxLength={15}
                />
              </div>
              {formErrors.phone && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formErrors.phone}
                </p>
              )}
            </div>

            {/* Senha */}
            <div>
              <label
                htmlFor={passwordId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Senha *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <KeyIcon className="h-4 w-4" />
                </div>
                <input
                  id={passwordId}
                  type={showPassword ? 'text' : 'password'}
                  value={newClientForm.password}
                  onChange={(e) => handleFormChange('password', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-12 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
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
              {formErrors.password && (
                <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                  {formErrors.password}
                </p>
              )}
            </div>

            {/* Status */}
            <div>
              <label
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Status
              </label>
              <Select
                value={newClientForm.status}
                onValueChange={(value) => handleFormChange('status', value)}
                disabled={isSubmitting}
              >
                <SelectTrigger
                  icon={<CheckIcon className="h-4 w-4" />}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativo</SelectItem>
                  <SelectItem value="inactive">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>

          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end space-x-4 mt-10 pt-4 dark:border-gray-600">
            <button
              onClick={handleBackToClients}
              disabled={isSubmitting}
              className="px-6 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors w-full flex justify-center items-center"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="px-8 py-3 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors w-full"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Salvando...
                </>
              ) : (
                <>
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Salvar Cliente
                </>
              )}
            </button>
          </div>
      </div>
    </DashboardLayout>
  )
}