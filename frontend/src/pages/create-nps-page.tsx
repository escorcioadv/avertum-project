import {
  PlusIcon,
  CalendarIcon,
  LinkIcon,
  AtSymbolIcon,
  DevicePhoneMobileIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  ArrowLeftIcon,
  DocumentTextIcon,
  TagIcon,
  ChatBubbleBottomCenterTextIcon,
  ChatBubbleLeftEllipsisIcon
} from '@heroicons/react/24/outline'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import type React from 'react'
import { useState, useId } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

import { DashboardLayout } from '../layouts/dashboard-layout'
import { npsService } from '../services'

interface CreateSurveyData {
  name: string
  description?: string
  title?: string
  channel: 'email' | 'whatsapp' | 'both'
  expiresAt: string
}

export const CreateNPSPage: React.FC = () => {
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const [surveyData, setSurveyData] = useState<CreateSurveyData>({
    name: '',
    description: '',
    title: '',
    channel: 'email',
    expiresAt: getDefaultExpiryDate()
  })
  const [createdSurvey, setCreatedSurvey] = useState<{id: string, token: string, linkUrl: string} | null>(null)

  // Generate unique IDs for form elements
  const nameId = useId()
  const descriptionId = useId()
  const titleId = useId()
  const channelId = useId()
  const expiresId = useId()

  const handleInputChange = (field: keyof CreateSurveyData, value: string) => {
    setSurveyData(prev => ({ ...prev, [field]: value }))
  }

  const validateForm = (): string | null => {
    if (!surveyData.name.trim()) return 'Nome da pesquisa é obrigatório'
    if (surveyData.name.trim().length < 3) return 'Nome deve ter pelo menos 3 caracteres'
    if (!surveyData.expiresAt) return 'Data de expiração é obrigatória'

    const expiryDate = new Date(surveyData.expiresAt)
    const today = new Date()
    if (expiryDate <= today) return 'Data de expiração deve ser no futuro'

    return null
  }

  const handleCreateSurvey = async () => {
    const validationError = validateForm()
    if (validationError) {
      toast.error(validationError)
      return
    }

    try {
      setIsCreating(true)

      // Generate unique token for the survey
      const token = `nps_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const surveyPayload = {
        name: surveyData.name.trim(),
        description: surveyData.description?.trim() || undefined,
        title: surveyData.title?.trim() || 'Pesquisa de Satisfação',
        channel: surveyData.channel,
        expiresAt: new Date(surveyData.expiresAt),
        token,
        isActive: true,
        isPublic: true
      }

      // Call the service to create the survey
      const result = await npsService.createSurvey(surveyPayload)

      // Generate the public link
      const linkUrl = `${window.location.origin}/survey/nps?token=${token}`

      setCreatedSurvey({
        id: result.id,
        token,
        linkUrl
      })

      toast.success('Pesquisa NPS criada com sucesso!')

    } catch (error: any) {
      console.error('Error creating NPS survey:', error)
      const errorMessage = error?.response?.data?.error?.message || 'Erro ao criar pesquisa NPS'
      toast.error(errorMessage)
    } finally {
      setIsCreating(false)
    }
  }

  const handleCopyLink = () => {
    if (createdSurvey?.linkUrl) {
      navigator.clipboard.writeText(createdSurvey.linkUrl)
      toast.success('Link copiado para a área de transferência!')
    }
  }

  const handleBackToNPS = () => {
    navigate('/nps')
  }

  // Set default expiry date to 30 days from now
  function getDefaultExpiryDate() {
    const date = new Date()
    date.setDate(date.getDate() + 30)
    return date.toISOString().split('T')[0]
  }


  if (createdSurvey) {
    return (
      <DashboardLayout
        title="Pesquisa Criada com Sucesso!"
        subtitle="Sua pesquisa NPS foi criada e está pronta para ser enviada"
      >
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
                <CheckCircleIcon className="h-8 w-8 text-green-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Pesquisa NPS Criada!
              </h2>

              <p className="text-gray-600 dark:text-gray-400 mb-8">
                Copie o link abaixo e envie aos seus pacientes por {surveyData.channel === 'email' ? 'e-mail' : surveyData.channel === 'whatsapp' ? 'WhatsApp' : 'e-mail ou WhatsApp'}.
              </p>

              {/* Link Generated */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6 mb-8">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Link da pesquisa:
                </label>
                <div className="flex items-center space-x-3">
                  <div className="flex-1 relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <LinkIcon className="h-5 w-5" />
                    </div>
                    <input
                      type="text"
                      value={createdSurvey.linkUrl}
                      readOnly
                      className="w-full rounded-lg bg-white dark:bg-gray-600 border border-gray-300 dark:border-gray-500 pl-10 pr-4 py-3 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors flex items-center space-x-2"
                    title="Copiar link"
                  >
                    <ClipboardDocumentIcon className="h-5 w-5" />
                    <span>Copiar</span>
                  </button>
                </div>
              </div>

              {/* Survey Details */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 mb-8 text-left">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Detalhes da pesquisa:</h3>
                <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span className="font-medium">Nome:</span>
                    <span>{surveyData.name}</span>
                  </div>
                  {surveyData.title && (
                    <div className="flex justify-between">
                      <span className="font-medium">Título:</span>
                      <span>{surveyData.title}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-medium">Canal:</span>
                    <span>{surveyData.channel === 'email' ? 'E-mail' : surveyData.channel === 'whatsapp' ? 'WhatsApp' : 'E-mail e WhatsApp'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Válido até:</span>
                    <span>{new Date(surveyData.expiresAt).toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleBackToNPS}
                  className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                >
                  Voltar para Dashboard NPS
                </button>
                <button
                  onClick={() => {
                    setCreatedSurvey(null)
                    setSurveyData({
                      name: '',
                      description: '',
                      title: '',
                      channel: 'email',
                      expiresAt: getDefaultExpiryDate()
                    })
                  }}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                >
                  Criar Nova Pesquisa
                </button>
              </div>
            </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title="Criar Nova Pesquisa NPS"
      subtitle="Configure uma nova pesquisa de satisfação para seus pacientes"
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">

          <div className="space-y-8">
            {/* Nome da Pesquisa */}
            <div>
              <label
                htmlFor={nameId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Nome da pesquisa *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <TagIcon className="h-4 w-4" />
                </div>
                <input
                  id={nameId}
                  type="text"
                  value={surveyData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  disabled={isCreating}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Ex: Pesquisa Pós-Consulta Janeiro 2025"
                />
              </div>
            </div>

            {/* Título da Pesquisa */}
            <div>
              <label
                htmlFor={titleId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Título exibido ao paciente
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <DocumentTextIcon className="h-4 w-4" />
                </div>
                <input
                  id={titleId}
                  type="text"
                  value={surveyData.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  disabled={isCreating}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Pesquisa de Satisfação"
                />
              </div>
            </div>

            {/* Descrição */}
            <div>
              <label
                htmlFor={descriptionId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Descrição (opcional)
              </label>
              <div className="relative">
                <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none text-gray-500">
                  <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
                </div>
                <textarea
                  id={descriptionId}
                  rows={4}
                  value={surveyData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  disabled={isCreating}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Ajude-nos a melhorar nossos serviços com sua opinião..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Canal de Envio */}
              <div>
                <label
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Canal de envio
                </label>
                <Select
                  value={surveyData.channel}
                  onValueChange={(value) => handleInputChange('channel', value)}
                  disabled={isCreating}
                >
                  <SelectTrigger
                    icon={
                      surveyData.channel === 'whatsapp' ? (
                        <DevicePhoneMobileIcon className="h-4 w-4" />
                      ) : surveyData.channel === 'both' ? (
                        <ChatBubbleLeftEllipsisIcon className="h-4 w-4" />
                      ) : (
                        <AtSymbolIcon className="h-4 w-4" />
                      )
                    }
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="email">E-mail</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="both">E-mail e WhatsApp</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Data de Expiração */}
              <div>
                <label
                  htmlFor={expiresId}
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Válido até *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                    <CalendarIcon className="h-4 w-4" />
                  </div>
                  <input
                    id={expiresId}
                    type="date"
                    value={surveyData.expiresAt}
                    onChange={(e) => handleInputChange('expiresAt', e.target.value)}
                    disabled={isCreating}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end space-x-4 mt-10 pt-4 dark:border-gray-600">
            <button
              onClick={handleBackToNPS}
              disabled={isCreating}
              className="px-6 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors w-full flex justify-center items-center"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreateSurvey}
              disabled={isCreating}
              className="px-8 py-3 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors w-full"
            >
              {isCreating ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Criando...
                </>
              ) : (
                <>
                  <PlusIcon className="h-5 w-5 mr-2" />
                  Criar Pesquisa
                </>
              )}
            </button>
          </div>
      </div>
    </DashboardLayout>
  )
}