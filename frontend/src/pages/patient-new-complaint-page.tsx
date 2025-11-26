import {
  ChatBubbleBottomCenterTextIcon,
  ExclamationTriangleIcon,
  TagIcon,
  UserIcon,
  EnvelopeIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  ClockIcon,
  CheckCircleIcon,
  PhoneIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { useAuth } from '../contexts/auth-context'
import { ComplaintType } from '../types/complaint'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { complaintService } from '../services/complaint'

interface ComplaintFormData {
  title: string
  description: string
  type: ComplaintType
}

export const PatientNewComplaintPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, tenant } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [protocol, setProtocol] = useState<string>('')

  // Generate unique IDs for form elements
  const titleId = useId()
  const typeId = useId()
  const descriptionId = useId()

  const [formData, setFormData] = useState<ComplaintFormData>({
    title: '',
    description: '',
    type: ComplaintType.GERAL,
  })

  // Função para formatar título (capitalizar)
  const formatTitle = (value: string) => {
    return value
      .replace(/\s+/g, ' ') // Remove espaços duplos
      .replace(/^\s/, '') // Remove espaço no início
  }

  const handleInputChange = (
    field: keyof ComplaintFormData,
    value: string | ComplaintType
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validar campos obrigatórios
    if (!formData.title.trim() || !formData.description.trim()) {
      toast.error('Por favor, preencha todos os campos obrigatórios')
      return
    }

    setIsSubmitting(true)

    try {
      // Call the API to create the complaint
      const response = await complaintService.createMyComplaint({
        title: formData.title.trim(),
        description: formData.description.trim(),
        type: formData.type,
      })

      // Store the protocol from the response
      if (response.complaint?.protocol) {
        setProtocol(response.complaint.protocol)
      }

      toast.success('Reclamação enviada com sucesso!')
      setSubmitted(true)

      // Redirect to patient dashboard after 2 seconds to show success state
      setTimeout(() => {
        navigate('/patient')
      }, 2000)
    } catch (error) {
      console.error('Erro ao enviar reclamação:', error)
      const errorMessage = (error as any)?.response?.data?.error || 'Erro ao enviar reclamação. Tente novamente.'
      toast.error(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    navigate('/patient/complaints')
  }

  if (submitted) {
    return (
      <DashboardLayout>
        <div className="max-w-md mx-auto">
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
                <div className="text-center">
                  <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-gradient-to-r from-green-100 to-green-200 mb-4">
                    <CheckCircleIcon className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
                    Reclamação enviada com sucesso!
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Protocolo gerado: <strong>{protocol || 'Aguardando...'}</strong>
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-8">
                    Você receberá atualizações sobre sua reclamação por email.
                  </p>
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => navigate('/patient/complaints')}
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                    >
                      <ExclamationTriangleIcon className="h-4 w-4" />
                      Ver Minhas Reclamações
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/patient')}
                      className="w-full inline-flex gap-2 ring-1 hover:shadow transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg py-2.5 px-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                    >
                      Voltar ao Portal
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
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
                  <span>{tenant?.name || 'Avertum'} / Reclamações</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                  Nova Reclamação
                </h2>
                <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                  Registre sua reclamação. Responderemos em até 48 horas.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Informações da Reclamação
                    </h2>
                  </div>

                  {/* Título */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={titleId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Título da Reclamação *
                    </label>
                    <div className="relative group/title">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <DocumentTextIcon className="h-4 w-4" />
                      </div>
                      <input
                        id={titleId}
                        name="title"
                        type="text"
                        required
                        value={formData.title}
                        onChange={(e) => handleInputChange('title', formatTitle(e.target.value))}
                        disabled={isSubmitting}
                        maxLength={150}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        placeholder="Descreva brevemente o problema"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {formData.title.length}/150 caracteres
                    </p>
                  </div>

                  {/* Categoria */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={typeId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Categoria *
                    </label>
                    <div className="relative">
                      <Select
                        value={formData.type}
                        onValueChange={(value) => handleInputChange('type', value as ComplaintType)}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger
                          id={typeId}
                          className="rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition py-2.5 px-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        >
                          <span className="flex items-center gap-2">
                            <TagIcon className="h-4 w-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                            <SelectValue />
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ComplaintType.ATENDIMENTO}>Atendimento</SelectItem>
                          <SelectItem value={ComplaintType.TRATAMENTO}>Tratamento</SelectItem>
                          <SelectItem value={ComplaintType.FINANCEIRO}>Financeiro</SelectItem>
                          <SelectItem value={ComplaintType.ESTRUTURA}>Estrutura</SelectItem>
                          <SelectItem value={ComplaintType.GERAL}>Geral</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Descrição */}
                  <div className="col-span-1 md:col-span-2">
                    <label
                      htmlFor={descriptionId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Descrição Detalhada *
                    </label>
                    <div className="relative group/description">
                      <div className="absolute top-3 left-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                        <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
                      </div>
                      <textarea
                        id={descriptionId}
                        name="description"
                        rows={6}
                        required
                        value={formData.description}
                        onChange={(e) => handleInputChange('description', e.target.value)}
                        disabled={isSubmitting}
                        maxLength={1000}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        placeholder="Descreva detalhadamente o que aconteceu, quando ocorreu e quais foram as circunstâncias..."
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {formData.description.length}/1000 caracteres
                    </p>
                  </div>
                </div>

                {/* Informações de Contato */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="col-span-1 md:col-span-2">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-6">
                      Dados de Contato
                    </h2>
                  </div>

                  {/* Nome (readonly) */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Nome *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <UserIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        disabled
                        value={user?.name || 'Não informado'}
                        className="w-full rounded-lg px-10 py-2.5 text-sm bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-300 ring-1 ring-gray-200 dark:ring-gray-700 border-0 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Email (readonly) */}
                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                      Email *
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <EnvelopeIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="email"
                        disabled
                        value={user?.email || 'Não informado'}
                        className="w-full rounded-lg px-10 py-2.5 text-sm bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-300 ring-1 ring-gray-200 dark:ring-gray-700 border-0 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div className="col-span-1 md:col-span-2">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      <span className="text-red-500">*</span> Campos obrigatórios. Entraremos em contato através dos dados cadastrados em sua conta.
                    </p>
                  </div>
                </div>

                {/* Submit */}
                <div className="flex items-center gap-4 pt-6">
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={isSubmitting}
                    className="w-full inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      !formData.title.trim() ||
                      !formData.description.trim()
                    }
                    className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                        Enviando...
                      </>
                    ) : (
                      <>
                        <ExclamationTriangleIcon className="h-4 w-4" />
                        Enviar Reclamação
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
