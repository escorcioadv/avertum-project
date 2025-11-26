import { useState, useEffect, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { AdminLayout } from '@/layouts/admin-layout'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { useAuth } from '@/contexts/auth-context'
import { settingsApi } from '@/services/settings'
import { ClinicInfoSettings } from '@/components/clinic-info-settings'
import {
  CogIcon,
  KeyIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  DocumentDuplicateIcon,
  LinkIcon,
  EnvelopeIcon,
  SparklesIcon
} from '@heroicons/react/24/outline'

export const AdminSettingsPage = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Generate unique IDs for form elements
  const apiKeyId = useId()
  const openaiApiKeyId = useId()
  const sendgridApiKeyId = useId()
  const sendgridSenderId = useId()

  // ASAAS Configuration
  const [asaasConfig, setAsaasConfig] = useState({
    apiKey: '',
    environment: 'production' as 'sandbox' | 'production',
    hasApiKey: false,
    apiKeyPreview: ''
  })

  // OpenAI Configuration
  const [openaiConfig, setOpenaiConfig] = useState({
    apiKey: '',
    hasApiKey: false,
    apiKeyPreview: ''
  })

  // SendGrid Configuration
  const [sendgridConfig, setSendgridConfig] = useState({
    apiKey: '',
    verifiedSender: '',
    hasApiKey: false,
    apiKeyPreview: ''
  })

  // Fixed webhook URL
  const webhookUrl = 'https://www.avertum.com.br/api/webhooks/asaas'

  // Check if user is super admin (normalize to lowercase for comparison)
  useEffect(() => {
    if (!user || (user.role.toUpperCase() !== 'SUPER_ADMIN')) {
      navigate('/dashboard')
      toast.error('Acesso negado')
    }
  }, [user, navigate])

  // Load current configuration
  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      setLoading(true)

      // Load ASAAS config
      const asaasData = await settingsApi.getAsaasConfig()
      setAsaasConfig({
        apiKey: '', // Never load the actual key
        environment: 'production', // Always production
        hasApiKey: asaasData.hasApiKey,
        apiKeyPreview: asaasData.apiKeyPreview || ''
      })

      // Load OpenAI config
      const openaiData = await settingsApi.getOpenAIConfig()
      setOpenaiConfig({
        apiKey: '',
        hasApiKey: openaiData.hasApiKey,
        apiKeyPreview: openaiData.apiKeyPreview || ''
      })

      // Load SendGrid config
      const sendgridData = await settingsApi.getSendGridConfig()
      setSendgridConfig({
        apiKey: '',
        verifiedSender: sendgridData.verifiedSender || '',
        hasApiKey: sendgridData.hasApiKey,
        apiKeyPreview: sendgridData.apiKeyPreview || ''
      })
    } catch (error) {
      console.error('Error loading settings:', error)
      toast.error('Erro ao carregar configurações')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveAsaas = async () => {
    // Validate inputs
    if (!asaasConfig.apiKey && !asaasConfig.hasApiKey) {
      toast.error('Por favor, insira a API Key do ASAAS')
      return
    }

    // Only send if new values are provided
    const dataToSend: any = {
      environment: 'production' // Always production
    }

    if (asaasConfig.apiKey) {
      dataToSend.apiKey = asaasConfig.apiKey
    }

    try {
      setSaving(true)
      await settingsApi.updateAsaasConfig(dataToSend)
      toast.success('Configurações do ASAAS atualizadas com sucesso')

      // Clear sensitive fields after saving
      setAsaasConfig(prev => ({
        ...prev,
        apiKey: '',
        hasApiKey: true
      }))

      // Reload settings to get updated preview
      await loadSettings()
    } catch (error: any) {
      console.error('Error saving settings:', error)
      toast.error(error.response?.data?.error || 'Erro ao salvar configurações')
    } finally {
      setSaving(false)
    }
  }

  const handleCopyWebhookUrl = () => {
    navigator.clipboard.writeText(webhookUrl)
    toast.success('URL do Webhook copiada!')
  }

  const handleTestConnection = async () => {
    if (!asaasConfig.hasApiKey) {
      toast.error('Configure a API Key antes de testar a conexão')
      return
    }

    try {
      setSaving(true)
      const result = await settingsApi.testAsaasConnection()
      toast.success(`✅ ${result.message} (${result.environment})`)
    } catch (error: any) {
      console.error('Error testing connection:', error)
      toast.error(error.response?.data?.message || error.response?.data?.error || 'Falha ao testar conexão')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveOpenAI = async () => {
    if (!openaiConfig.apiKey && !openaiConfig.hasApiKey) {
      toast.error('Por favor, insira a API Key do OpenAI')
      return
    }

    if (!openaiConfig.apiKey) {
      toast.error('Digite a nova API Key para atualizar')
      return
    }

    try {
      setSaving(true)
      await settingsApi.updateOpenAIConfig({ apiKey: openaiConfig.apiKey })
      toast.success('Configurações do OpenAI atualizadas com sucesso')

      // Clear sensitive fields after saving
      setOpenaiConfig(prev => ({
        ...prev,
        apiKey: '',
        hasApiKey: true
      }))

      // Reload settings to get updated preview
      await loadSettings()
    } catch (error: any) {
      console.error('Error saving OpenAI settings:', error)
      toast.error(error.response?.data?.error || 'Erro ao salvar configurações')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveSendGrid = async () => {
    if (!sendgridConfig.apiKey && !sendgridConfig.hasApiKey && !sendgridConfig.verifiedSender) {
      toast.error('Por favor, preencha pelo menos um campo')
      return
    }

    const dataToSend: any = {}

    if (sendgridConfig.apiKey) {
      dataToSend.apiKey = sendgridConfig.apiKey
    }

    if (sendgridConfig.verifiedSender) {
      dataToSend.verifiedSender = sendgridConfig.verifiedSender
    }

    try {
      setSaving(true)
      await settingsApi.updateSendGridConfig(dataToSend)
      toast.success('Configurações do SendGrid atualizadas com sucesso')

      // Clear sensitive fields after saving
      setSendgridConfig(prev => ({
        ...prev,
        apiKey: '',
        hasApiKey: prev.hasApiKey || !!dataToSend.apiKey
      }))

      // Reload settings to get updated preview
      await loadSettings()
    } catch (error: any) {
      console.error('Error saving SendGrid settings:', error)
      toast.error(error.response?.data?.error || 'Erro ao salvar configurações')
    } finally {
      setSaving(false)
    }
  }

  const handleTestSendGridConnection = async () => {
    if (!sendgridConfig.hasApiKey) {
      toast.error('Configure a API Key antes de testar a conexão')
      return
    }

    try {
      setSaving(true)
      const result = await settingsApi.testSendGridConnection()
      toast.success(`✅ ${result.message}`)
    } catch (error: any) {
      console.error('Error testing SendGrid connection:', error)
      toast.error(error.response?.data?.message || error.response?.data?.error || 'Falha ao testar conexão')
    } finally {
      setSaving(false)
    }
  }


  if (loading) {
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
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Configurações do Sistema
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Gerencie as configurações e integrações do sistema
          </p>
        </div>

        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg">
          {/* Header */}
          <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <div className="flex items-center space-x-2">
              <KeyIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">ASAAS (Gateway de Pagamento)</h3>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            <div className="space-y-6">
                {/* Status Card */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                  <div className="flex items-start space-x-3">
                    {asaasConfig.hasApiKey ? (
                      <>
                        <CheckCircleIcon className="h-6 w-6 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Configurada</h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                            API Key: {asaasConfig.apiKeyPreview}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            Ambiente: <span className="font-medium">Produção</span>
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <ExclamationCircleIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                        <div>
                          <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Não Configurada</h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                            Configure as credenciais do ASAAS para habilitar pagamentos
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Configuration Form */}
                <form onSubmit={(e) => { e.preventDefault(); handleSaveAsaas(); }} className="space-y-5">
                  {/* API Key */}
                  <div>
                    <label
                      htmlFor={apiKeyId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      API Key
                    </label>
                    <div className="relative group/apikey">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <KeyIcon className="h-4 w-4" />
                      </div>
                      <input
                        id={apiKeyId}
                        type="password"
                        value={asaasConfig.apiKey}
                        onChange={(e) => setAsaasConfig(prev => ({
                          ...prev,
                          apiKey: e.target.value
                        }))}
                        disabled={saving}
                        placeholder={asaasConfig.hasApiKey ? 'Digite para alterar a API Key atual' : 'Digite sua API Key do ASAAS'}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Encontre sua API Key no painel do ASAAS em Integrações → API Key
                    </p>
                  </div>

                  {/* Webhook URL (Read-only with copy button) */}
                  <div>
                    <label
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Webhook Secret
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <LinkIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        value={webhookUrl}
                        disabled
                        className="w-full rounded-lg ring-1 transition pl-10 pr-11 py-2.5 text-sm bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 ring-gray-300 dark:ring-gray-600 border-0 cursor-not-allowed"
                      />
                      <button
                        type="button"
                        onClick={handleCopyWebhookUrl}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400 transition-colors"
                        title="Copiar URL"
                      >
                        <DocumentDuplicateIcon className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Configure o Webhook no ASAAS com esta URL
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      disabled={saving || !asaasConfig.hasApiKey}
                      className="inline-flex gap-2 shadow-sm ring-1 hover:shadow-md transition-all duration-200 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium rounded-lg px-4 py-2.5 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircleIcon className="h-4 w-4" />
                      {saving ? 'Testando...' : 'Testar Conexão'}
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:focus-visible:outline-primary-400 text-sm font-medium bg-gradient-to-r rounded-lg px-4 py-2.5 items-center justify-center ring-primary-600 hover:ring-primary-700 dark:ring-primary-500 dark:hover:ring-primary-600 text-white from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 dark:from-primary-500 dark:to-primary-600 dark:hover:from-primary-600 dark:hover:to-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CogIcon className="h-4 w-4" />
                      {saving ? 'Salvando...' : 'Salvar Configurações'}
                    </button>
                  </div>
                </form>

                {/* Help Section */}
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">
                    Como configurar o ASAAS
                  </h4>
                  <ol className="text-sm text-blue-700 dark:text-blue-400 space-y-1 list-decimal list-inside">
                    <li>Crie uma conta no ASAAS (asaas.com)</li>
                    <li>Acesse o painel e vá em Integrações → API</li>
                    <li>Gere sua API Key e copie aqui</li>
                    <li>Configure o Webhook no ASAAS com a URL fornecida acima</li>
                    <li>Teste a conexão para validar</li>
                  </ol>
                </div>
              </div>
          </div>
        </div>

        {/* OpenAI Configuration */}
        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg">
          {/* Header */}
          <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <div className="flex items-center space-x-2">
              <SparklesIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">OpenAI (Inteligência Artificial)</h3>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            <div className="space-y-6">
              {/* Status Card */}
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
                <div className="flex items-start space-x-3">
                  {openaiConfig.hasApiKey ? (
                    <>
                      <CheckCircleIcon className="h-6 w-6 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Configurada</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          API Key: {openaiConfig.apiKeyPreview}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <ExclamationCircleIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Não Configurada</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          Configure a API Key do OpenAI para habilitar recursos de IA
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Configuration Form */}
              <form onSubmit={(e) => { e.preventDefault(); handleSaveOpenAI(); }} className="space-y-5">
                {/* API Key */}
                <div>
                  <label
                    htmlFor={openaiApiKeyId}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    API Key
                  </label>
                  <div className="relative group/openaikey">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <KeyIcon className="h-4 w-4" />
                    </div>
                    <input
                      id={openaiApiKeyId}
                      type="password"
                      value={openaiConfig.apiKey}
                      onChange={(e) => setOpenaiConfig(prev => ({
                        ...prev,
                        apiKey: e.target.value
                      }))}
                      disabled={saving}
                      placeholder={openaiConfig.hasApiKey ? 'Digite para alterar a API Key atual' : 'Digite sua API Key do OpenAI'}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Obtenha sua API Key no painel do OpenAI em platform.openai.com
                  </p>
                </div>

                {/* Action Button */}
                <div className="flex items-center justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:focus-visible:outline-primary-400 text-sm font-medium bg-gradient-to-r rounded-lg px-4 py-2.5 items-center justify-center ring-primary-600 hover:ring-primary-700 dark:ring-primary-500 dark:hover:ring-primary-600 text-white from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 dark:from-primary-500 dark:to-primary-600 dark:hover:from-primary-600 dark:hover:to-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CogIcon className="h-4 w-4" />
                    {saving ? 'Salvando...' : 'Salvar Configurações'}
                  </button>
                </div>
              </form>

              {/* Help Section */}
              <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                <h4 className="text-sm font-medium text-purple-900 dark:text-purple-300 mb-2">
                  Como configurar o OpenAI
                </h4>
                <ol className="text-sm text-purple-700 dark:text-purple-400 space-y-1 list-decimal list-inside">
                  <li>Crie uma conta no OpenAI (platform.openai.com)</li>
                  <li>Acesse API Keys no menu lateral</li>
                  <li>Clique em "Create new secret key"</li>
                  <li>Copie a chave gerada e cole aqui</li>
                  <li>Recursos de IA serão habilitados no sistema</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* SendGrid Configuration */}
        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg">
          {/* Header */}
          <div className="border-b border-gray-200 dark:border-gray-700 px-6 py-4">
            <div className="flex items-center space-x-2">
              <EnvelopeIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">SendGrid (Envio de E-mails)</h3>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            <div className="space-y-6">
              {/* Status Card */}
              <div className="bg-gradient-to-r from-green-50 to-teal-50 dark:from-green-900/20 dark:to-teal-900/20 rounded-lg p-4 border border-green-200 dark:border-green-800">
                <div className="flex items-start space-x-3">
                  {sendgridConfig.hasApiKey ? (
                    <>
                      <CheckCircleIcon className="h-6 w-6 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Configurada</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          API Key: {sendgridConfig.apiKeyPreview}
                        </p>
                        {sendgridConfig.verifiedSender && (
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            Remetente: <span className="font-medium">{sendgridConfig.verifiedSender}</span>
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <ExclamationCircleIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                      <div>
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Integração Não Configurada</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          Configure o SendGrid para habilitar envio de e-mails transacionais
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Configuration Form */}
              <form onSubmit={(e) => { e.preventDefault(); handleSaveSendGrid(); }} className="space-y-5">
                {/* API Key */}
                <div>
                  <label
                    htmlFor={sendgridApiKeyId}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    API Key
                  </label>
                  <div className="relative group/sendgridkey">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <KeyIcon className="h-4 w-4" />
                    </div>
                    <input
                      id={sendgridApiKeyId}
                      type="password"
                      value={sendgridConfig.apiKey}
                      onChange={(e) => setSendgridConfig(prev => ({
                        ...prev,
                        apiKey: e.target.value
                      }))}
                      disabled={saving}
                      placeholder={sendgridConfig.hasApiKey ? 'Digite para alterar a API Key atual' : 'Digite sua API Key do SendGrid'}
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Encontre sua API Key no painel do SendGrid em Settings → API Keys
                  </p>
                </div>

                {/* Verified Sender */}
                <div>
                  <label
                    htmlFor={sendgridSenderId}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Remetente Verificado (Verified Sender)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                      <EnvelopeIcon className="h-4 w-4" />
                    </div>
                    <input
                      id={sendgridSenderId}
                      type="email"
                      value={sendgridConfig.verifiedSender}
                      onChange={(e) => setSendgridConfig(prev => ({
                        ...prev,
                        verifiedSender: e.target.value
                      }))}
                      disabled={saving}
                      placeholder="noreply@seudominio.com.br"
                      className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-primary-500 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Este e-mail deve estar verificado no SendGrid em Settings → Sender Authentication
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                  <button
                    type="button"
                    onClick={handleTestSendGridConnection}
                    disabled={saving || !sendgridConfig.hasApiKey}
                    className="inline-flex gap-2 shadow-sm ring-1 hover:shadow-md transition-all duration-200 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium rounded-lg px-4 py-2.5 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    {saving ? 'Testando...' : 'Testar Conexão'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:focus-visible:outline-primary-400 text-sm font-medium bg-gradient-to-r rounded-lg px-4 py-2.5 items-center justify-center ring-primary-600 hover:ring-primary-700 dark:ring-primary-500 dark:hover:ring-primary-600 text-white from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 dark:from-primary-500 dark:to-primary-600 dark:hover:from-primary-600 dark:hover:to-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CogIcon className="h-4 w-4" />
                    {saving ? 'Salvando...' : 'Salvar Configurações'}
                  </button>
                </div>
              </form>

              {/* Help Section */}
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                <h4 className="text-sm font-medium text-green-900 dark:text-green-300 mb-2">
                  Como configurar o SendGrid
                </h4>
                <ol className="text-sm text-green-700 dark:text-green-400 space-y-1 list-decimal list-inside">
                  <li>Crie uma conta no SendGrid (sendgrid.com)</li>
                  <li>Vá em Settings → API Keys e crie uma nova chave</li>
                  <li>Configure um Verified Sender em Settings → Sender Authentication</li>
                  <li>Copie a API Key e o e-mail verificado aqui</li>
                  <li>Teste a conexão para validar</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Clinic Info Settings */}
        <ClinicInfoSettings />
      </div>
    </AdminLayout>
  )
}

export default AdminSettingsPage