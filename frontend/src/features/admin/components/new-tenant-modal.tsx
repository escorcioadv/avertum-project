import { XMarkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import * as yup from 'yup'

interface NewTenantModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (tenantData: CreateTenantFormData) => Promise<void>
  isLoading?: boolean
}

export interface CreateTenantFormData {
  name: string
  email: string
  emailAdmin: string
  phone: string
  cnpj: string
  address: {
    street: string
    number: string
    complement?: string
    neighborhood: string
    city: string
    state: string
    zipCode: string
  }
  plan: string
  status: 'ACTIVE' | 'SUSPENDED'
  trialEndDate?: string
  password?: string // Optional password field (only used during creation)
}

const tenantSchema = yup.object({
  name: yup
    .string()
    .required('Nome da clínica é obrigatório')
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome deve ter no máximo 100 caracteres'),
  email: yup
    .string()
    .required('Email é obrigatório')
    .email('Email deve ser válido'),
  emailAdmin: yup
    .string()
    .required('Email do administrador é obrigatório')
    .email('Email do administrador deve ser válido'),
  phone: yup
    .string()
    .required('Telefone é obrigatório')
    .matches(/^\(\d{2}\)\s\d{4,5}-\d{4}$/, 'Formato: (11) 99999-9999'),
  cnpj: yup
    .string()
    .required('CNPJ é obrigatório')
    .matches(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/, 'Formato: 00.000.000/0000-00'),
  address: yup.object({
    street: yup.string().required('Rua é obrigatória'),
    number: yup.string().required('Número é obrigatório'),
    complement: yup.string(),
    neighborhood: yup.string().required('Bairro é obrigatório'),
    city: yup.string().required('Cidade é obrigatória'),
    state: yup.string().required('Estado é obrigatório').length(2, 'Estado deve ter 2 caracteres'),
    zipCode: yup.string().required('CEP é obrigatório').matches(/^\d{5}-\d{3}$/, 'Formato: 00000-000'),
  }),
  plan: yup.string().required('Plano é obrigatório'),
  status: yup.string().oneOf(['ACTIVE', 'SUSPENDED']).required(),
})

const plans = [
  { value: 'basic', label: 'Básico - R$ 99,00/mês', limits: '5 usuários, 100 reclamações/mês' },
  { value: 'standard', label: 'Padrão - R$ 199,00/mês', limits: '15 usuários, 500 reclamações/mês' },
  { value: 'premium', label: 'Premium - R$ 399,00/mês', limits: '50 usuários, 2000 reclamações/mês' },
  { value: 'enterprise', label: 'Enterprise - R$ 799,00/mês', limits: 'Ilimitado' },
]

const brazilianStates = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
  'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
  'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
]

export const NewTenantModal: React.FC<NewTenantModalProps> = ({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
}) => {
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

  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (isOpen) {
      // Reset form quando modal abre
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
        plan: 'basic',
        status: 'ACTIVE',
        trialEndDate: '',
      })
      setErrors({})
    }
  }, [isOpen])

  const formatPhone = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{2})(\d{4,5})(\d{4})$/)
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`
    }
    return value
  }

  const formatCNPJ = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/)
    if (match) {
      return `${match[1]}.${match[2]}.${match[3]}/${match[4]}-${match[5]}`
    }
    return value
  }

  const formatCEP = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const match = cleaned.match(/^(\d{5})(\d{3})$/)
    if (match) {
      return `${match[1]}-${match[2]}`
    }
    return value
  }

  const validateForm = async () => {
    try {
      await tenantSchema.validate(formData, { abortEarly: false })
      setErrors({})
      return true
    } catch (validationErrors) {
      if (validationErrors instanceof yup.ValidationError) {
        const newErrors: Record<string, string> = {}
        validationErrors.inner.forEach((error) => {
          if (error.path) {
            newErrors[error.path] = error.message
          }
        })
        setErrors(newErrors)
      }
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const isValid = await validateForm()
    if (!isValid) return

    await onSave(formData)
  }

  const handleInputChange = (field: string, value: string) => {
    if (field.includes('.')) {
      // Handle nested fields like address.street
      const [parent, child] = field.split('.')
      setFormData((prev) => ({
        ...prev,
        [parent]: {
          ...(prev[parent as keyof CreateTenantFormData] as object || {}),
          [child]: value,
        },
      }))
    } else {
      setFormData((prev) => ({ ...prev, [field]: value }))
    }

    // Clear error for this field
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  const handlePhoneChange = (value: string) => {
    const formatted = formatPhone(value)
    handleInputChange('phone', formatted)
  }

  const handleCNPJChange = (value: string) => {
    const formatted = formatCNPJ(value)
    handleInputChange('cnpj', formatted)
  }

  const handleCEPChange = (value: string) => {
    const formatted = formatCEP(value)
    handleInputChange('address.zipCode', formatted)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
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
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
                  Nova Clínica
                </h3>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>

              {/* Form Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Informações Básicas */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="text-md font-medium text-gray-900 dark:text-white mb-4 border-b pb-2">
                    Informações da Clínica
                  </h4>
                </div>

                {/* Nome da Clínica */}
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Nome da Clínica *
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.name ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="Digite o nome da clínica"
                  />
                  {errors.name && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.name}</p>}
                </div>

                {/* CNPJ/CPF */}
                <div>
                  <label htmlFor="cnpj" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    CNPJ/CPF *
                  </label>
                  <input
                    type="text"
                    id="cnpj"
                    value={formData.cnpj}
                    onChange={(e) => handleCNPJChange(e.target.value)}
                    maxLength={18}
                    className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.cnpj ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="00.000.000/0000-00"
                  />
                  {errors.cnpj && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.cnpj}</p>}
                </div>

                {/* Email */}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email da Clínica *
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.email ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="contato@clinica.com"
                  />
                  {errors.email && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.email}</p>}
                </div>

                {/* Email Admin */}
                <div>
                  <label htmlFor="emailAdmin" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email do Administrador *
                  </label>
                  <input
                    type="email"
                    id="emailAdmin"
                    value={formData.emailAdmin}
                    onChange={(e) => handleInputChange('emailAdmin', e.target.value)}
                    className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.emailAdmin ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="admin@clinica.com"
                  />
                  {errors.emailAdmin && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.emailAdmin}</p>}
                </div>

                {/* Telefone */}
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Telefone *
                  </label>
                  <input
                    type="text"
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    maxLength={15}
                    className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      errors.phone ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="(11) 99999-9999"
                  />
                  {errors.phone && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.phone}</p>}
                </div>

                {/* Endereço */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="text-md font-medium text-gray-900 dark:text-white mb-4 border-b pb-2 mt-6">
                    Endereço
                  </h4>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 col-span-1 md:col-span-2">
                  <div className="md:col-span-2">
                    <label htmlFor="street" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Rua *
                    </label>
                    <input
                      type="text"
                      id="street"
                      value={formData.address.street}
                      onChange={(e) => handleInputChange('address.street', e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.street'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                    />
                    {errors['address.street'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.street']}</p>}
                  </div>

                  <div>
                    <label htmlFor="number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Número *
                    </label>
                    <input
                      type="text"
                      id="number"
                      value={formData.address.number}
                      onChange={(e) => handleInputChange('address.number', e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.number'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                    />
                    {errors['address.number'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.number']}</p>}
                  </div>

                  <div>
                    <label htmlFor="complement" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Complemento
                    </label>
                    <input
                      type="text"
                      id="complement"
                      value={formData.address.complement}
                      onChange={(e) => handleInputChange('address.complement', e.target.value)}
                      className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="neighborhood" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Bairro *
                    </label>
                    <input
                      type="text"
                      id="neighborhood"
                      value={formData.address.neighborhood}
                      onChange={(e) => handleInputChange('address.neighborhood', e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.neighborhood'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                    />
                    {errors['address.neighborhood'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.neighborhood']}</p>}
                  </div>

                  <div>
                    <label htmlFor="city" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Cidade *
                    </label>
                    <input
                      type="text"
                      id="city"
                      value={formData.address.city}
                      onChange={(e) => handleInputChange('address.city', e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.city'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                    />
                    {errors['address.city'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.city']}</p>}
                  </div>

                  <div>
                    <label htmlFor="state" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Estado *
                    </label>
                    <select
                      id="state"
                      value={formData.address.state}
                      onChange={(e) => handleInputChange('address.state', e.target.value)}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.state'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                    >
                      <option value="">Selecione</option>
                      {brazilianStates.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                    {errors['address.state'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.state']}</p>}
                  </div>

                  <div>
                    <label htmlFor="zipCode" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      CEP *
                    </label>
                    <input
                      type="text"
                      id="zipCode"
                      value={formData.address.zipCode}
                      onChange={(e) => handleCEPChange(e.target.value)}
                      maxLength={9}
                      className={`mt-1 block w-full border rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        errors['address.zipCode'] ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'
                      }`}
                      placeholder="00000-000"
                    />
                    {errors['address.zipCode'] && <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors['address.zipCode']}</p>}
                  </div>
                </div>

                {/* Configurações */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="text-md font-medium text-gray-900 dark:text-white mb-4 border-b pb-2 mt-6">
                    Configurações
                  </h4>
                </div>

                {/* Plano */}
                <div>
                  <label htmlFor="plan" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Plano *
                  </label>
                  <select
                    id="plan"
                    value={formData.plan}
                    onChange={(e) => handleInputChange('plan', e.target.value)}
                    className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {plans.map((plan) => (
                      <option key={plan.value} value={plan.value}>
                        {plan.label}
                      </option>
                    ))}
                  </select>
                  {/* Plan details */}
                  {formData.plan && (
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {plans.find(p => p.value === formData.plan)?.limits}
                    </p>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Status *
                  </label>
                  <select
                    id="status"
                    value={formData.status}
                    onChange={(e) => handleInputChange('status', e.target.value)}
                    className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="ACTIVE">Ativo</option>
                    <option value="SUSPENDED">Suspenso</option>
                  </select>
                </div>

              </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed w-full"
              >
                {isLoading ? 'Criando...' : 'Criar Clínica'}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed w-full"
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