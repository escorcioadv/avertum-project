import { XMarkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useId, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../components/ui'
import type { Plan, TenantStats } from '../../../types/admin'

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

interface TenantEditModalProps {
  isOpen: boolean
  tenant: TenantStats | null
  plans: Plan[]
  onClose: () => void
  onSave: (data: any) => void
  isLoading?: boolean
}

export const TenantEditModal: React.FC<TenantEditModalProps> = ({
  isOpen,
  tenant,
  plans,
  onClose,
  onSave,
  isLoading = false,
}) => {
  const uid = useId()
  const [formData, setFormData] = useState({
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
    plan: '',
    status: 'ACTIVE' as 'ACTIVE' | 'SUSPENDED',
    trialEndDate: '',
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (tenant && isOpen) {
      // Tentar usar dados completos se disponíveis
      const fullData = (tenant as any).fullData || {}

      // Formatar dados existentes para exibição
      const formatPhoneForDisplay = (phone: string) => {
        if (!phone) return ''
        const cleaned = phone.replace(/\D/g, '')
        if (cleaned.length === 11) {
          return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`
        }
        return phone
      }

      const formatCNPJForDisplay = (cnpj: string) => {
        if (!cnpj) return ''
        const cleaned = cnpj.replace(/\D/g, '')
        if (cleaned.length === 14) {
          return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5, 8)}/${cleaned.slice(8, 12)}-${cleaned.slice(12, 14)}`
        }
        return cnpj
      }

      const formatCEPForDisplay = (cep: string) => {
        if (!cep) return ''
        const cleaned = cep.replace(/\D/g, '')
        if (cleaned.length === 8) {
          return `${cleaned.slice(0, 5)}-${cleaned.slice(5)}`
        }
        return cep
      }

      // Converter trialEndDate para formato YYYY-MM-DD se existir
      let trialDate = ''
      if (fullData.trialEndDate) {
        try {
          const date = new Date(fullData.trialEndDate)
          if (!isNaN(date.getTime())) {
            trialDate = date.toISOString().split('T')[0]
          }
        } catch (e) {
          console.error('Error parsing trialEndDate:', e)
        }
      }

      setFormData({
        name: fullData.name || tenant.name || '',
        email: fullData.email || '',
        emailAdmin: fullData.emailAdmin || fullData.email || tenant.domain || '',
        phone: formatPhoneForDisplay(fullData.phone || ''),
        cnpj: formatCNPJForDisplay(fullData.cnpj || ''),
        address: {
          street: fullData.address?.street || '',
          number: fullData.address?.number || '',
          complement: fullData.address?.complement || '',
          neighborhood: fullData.address?.neighborhood || '',
          city: fullData.address?.city || '',
          state: fullData.address?.state || '',
          zipCode: formatCEPForDisplay(fullData.address?.zipCode || ''),
        },
        plan: fullData.plan || tenant.plan.name || '',
        status: (fullData.status?.toUpperCase() || (tenant.status === 'active' ? 'ACTIVE' : tenant.status === 'suspended' ? 'SUSPENDED' : 'ACTIVE')) as 'ACTIVE' | 'SUSPENDED',
        trialEndDate: trialDate,
      })
    } else if (!isOpen) {
      // Reset form quando fechar
      setFormData({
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
        plan: '',
        status: 'ACTIVE',
        trialEndDate: '',
      })
    }
    setErrors({})
  }, [tenant, isOpen])

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
    if (cleaned.length <= 2) return `(${cleaned}`
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`
    if (cleaned.length <= 10)
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7, 11)}`
  }

  const formatCNPJ = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length === 0) return ''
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
      .replace(/[^a-zA-ZÀ-ÿ\s]/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase())
  }

  const formatEmail = (value: string) => {
    return value.toLowerCase().trim()
  }

  const formatAddress = (value: string) => {
    return value
      .replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (l) => l.toUpperCase())
  }

  const handleInputChange = (field: string, value: string) => {
    if (field.startsWith('address.')) {
      const child = field.split('.')[1] as keyof typeof formData.address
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(formData)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        {/* Background overlay */}
        <button
          type="button"
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          aria-label="Fechar modal"
          onClick={onClose}
        />

        {/* Modal */}
        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          <form onSubmit={handleSubmit}>
            {/* Header */}
            <div className="bg-white dark:bg-gray-800 px-6 pt-5 pb-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                  Editar Clínica
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Form Fields */}
            <div className="bg-white dark:bg-gray-800 px-6 py-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-6">
                {/* Informações Básicas */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
                    Informações Básicas
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Nome da Clínica */}
                    <div>
                      <label
                        htmlFor={`${uid}-name`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Nome da Clínica *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-name`}
                        value={formData.name}
                        onChange={(e) => handleInputChange('name', formatName(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.name ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="Ex: Clínica Odontológica São Francisco"
                        maxLength={100}
                      />
                      {errors.name && (
                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.name}</p>
                      )}
                    </div>

                    {/* CNPJ/CPF */}
                    <div>
                      <label
                        htmlFor={`${uid}-cnpj`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        CNPJ/CPF *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-cnpj`}
                        value={formData.cnpj}
                        onChange={(e) => handleInputChange('cnpj', formatCNPJ(e.target.value))}
                        maxLength={18}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.cnpj ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="00.000.000/0000-00"
                      />
                      {errors.cnpj && (
                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.cnpj}</p>
                      )}
                    </div>

                    {/* Email da Clínica */}
                    <div>
                      <label
                        htmlFor={`${uid}-email`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Email da Clínica *
                      </label>
                      <input
                        type="email"
                        id={`${uid}-email`}
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', formatEmail(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.email ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="contato@clinica.com"
                        maxLength={100}
                      />
                      {errors.email && (
                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.email}</p>
                      )}
                    </div>

                    {/* Email do Administrador */}
                    <div>
                      <label
                        htmlFor={`${uid}-emailAdmin`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Email do Administrador *
                      </label>
                      <input
                        type="email"
                        id={`${uid}-emailAdmin`}
                        value={formData.emailAdmin}
                        onChange={(e) => handleInputChange('emailAdmin', formatEmail(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.emailAdmin ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="admin@clinica.com"
                        maxLength={100}
                      />
                      {errors.emailAdmin && (
                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.emailAdmin}</p>
                      )}
                    </div>

                    {/* Telefone */}
                    <div className="col-span-1 md:col-span-2">
                      <label
                        htmlFor={`${uid}-phone`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Telefone *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-phone`}
                        value={formData.phone}
                        onChange={(e) => handleInputChange('phone', formatPhone(e.target.value))}
                        maxLength={15}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.phone ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="(11) 99999-9999"
                      />
                      {errors.phone && (
                        <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.phone}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Endereço */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
                    Endereço
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* CEP */}
                    <div>
                      <label
                        htmlFor={`${uid}-zipCode`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        CEP *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-zipCode`}
                        value={formData.address.zipCode}
                        onChange={(e) => handleInputChange('address.zipCode', formatCEP(e.target.value))}
                        maxLength={9}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.zipCode'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="00000-000"
                      />
                    </div>

                    {/* Estado */}
                    <div>
                      <label
                        htmlFor={`${uid}-state`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Estado *
                      </label>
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

                    {/* Cidade */}
                    <div>
                      <label
                        htmlFor={`${uid}-city`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Cidade *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-city`}
                        value={formData.address.city}
                        onChange={(e) => handleInputChange('address.city', formatName(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.city'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="São Paulo"
                      />
                    </div>

                    {/* Bairro */}
                    <div>
                      <label
                        htmlFor={`${uid}-neighborhood`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Bairro *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-neighborhood`}
                        value={formData.address.neighborhood}
                        onChange={(e) => handleInputChange('address.neighborhood', formatName(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.neighborhood'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="Centro"
                      />
                    </div>

                    {/* Rua */}
                    <div>
                      <label
                        htmlFor={`${uid}-street`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Rua *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-street`}
                        value={formData.address.street}
                        onChange={(e) => handleInputChange('address.street', formatAddress(e.target.value))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.street'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="Rua das Flores"
                      />
                    </div>

                    {/* Número */}
                    <div>
                      <label
                        htmlFor={`${uid}-number`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Número *
                      </label>
                      <input
                        type="text"
                        id={`${uid}-number`}
                        value={formData.address.number}
                        onChange={(e) => handleInputChange('address.number', e.target.value.replace(/[^0-9a-zA-Z]/g, ''))}
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors['address.number'] ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                        placeholder="123A"
                        maxLength={10}
                      />
                    </div>

                    {/* Complemento */}
                    <div className="md:col-span-2">
                      <label
                        htmlFor={`${uid}-complement`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Complemento
                      </label>
                      <input
                        type="text"
                        id={`${uid}-complement`}
                        value={formData.address.complement}
                        onChange={(e) => handleInputChange('address.complement', formatAddress(e.target.value))}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        placeholder="Apt 101, Bloco A"
                      />
                    </div>
                  </div>
                </div>

                {/* Configurações */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
                    Configurações
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Plano */}
                    <div>
                      <label
                        htmlFor={`${uid}-plan`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Plano *
                      </label>
                      <Select
                        value={formData.plan}
                        onValueChange={(value) => handleInputChange('plan', value)}
                      >
                        <SelectTrigger id={`${uid}-plan`}>
                          <SelectValue placeholder="Selecione um plano" />
                        </SelectTrigger>
                        <SelectContent>
                          {plans.map((plan) => (
                            <SelectItem key={plan.id} value={plan.name}>
                              {plan.displayName || plan.name} - R$ {plan.price.toFixed(2).replace('.', ',')}/mês
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {formData.plan && (
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                          {(() => {
                            const selectedPlan = plans.find((p) => p.name === formData.plan)
                            if (!selectedPlan) return ''
                            return `${selectedPlan.limits.users} usuários, ${selectedPlan.limits.complaints} reclamações/mês, ${selectedPlan.limits.storage}GB armazenamento`
                          })()}
                        </p>
                      )}
                    </div>

                    {/* Status */}
                    <div>
                      <label
                        htmlFor={`${uid}-status`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Status *
                      </label>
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
              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 dark:bg-gray-700 px-6 py-4 flex flex-row-reverse gap-3 border-t border-gray-200 dark:border-gray-600">
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Salvando...' : 'Salvar Alterações'}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
