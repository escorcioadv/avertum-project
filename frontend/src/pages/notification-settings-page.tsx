import {
  EnvelopeIcon,
  DevicePhoneMobileIcon,
  ClockIcon,
  CheckIcon,
} from '@heroicons/react/24/outline'
import { useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { DashboardLayout } from '../layouts/dashboard-layout'

interface NotificationSettings {
  email: {
    enabled: boolean
    categories: {
      complaint: boolean
      document: boolean
      system: boolean
      nps: boolean
      user: boolean
    }
    frequency: 'immediate' | 'hourly' | 'daily'
  }
  whatsapp: {
    enabled: boolean
    categories: {
      complaint: boolean
      document: boolean
      system: boolean
      nps: boolean
      user: boolean
    }
    frequency: 'immediate' | 'hourly' | 'daily'
  }
  sla: {
    enabled: boolean
    urgentOnly: boolean
    reminderTime: '30min' | '1hour' | '2hours' | '24hours'
  }
}

export function NotificationSettingsPage() {
  const [settings, setSettings] = useState<NotificationSettings>({
    email: {
      enabled: true,
      categories: {
        complaint: true,
        document: true,
        system: true,
        nps: true,
        user: false,
      },
      frequency: 'immediate',
    },
    whatsapp: {
      enabled: false,
      categories: {
        complaint: true,
        document: false,
        system: false,
        nps: false,
        user: false,
      },
      frequency: 'immediate',
    },
    sla: {
      enabled: true,
      urgentOnly: false,
      reminderTime: '2hours',
    },
  })

  const [isSaving, setIsSaving] = useState(false)

  const handleSettingsChange = (
    channel: 'email' | 'whatsapp',
    type: 'enabled' | 'frequency',
    value: boolean | string
  ) => {
    setSettings((prev) => ({
      ...prev,
      [channel]: {
        ...prev[channel],
        [type]: value,
      },
    }))
  }

  const handleCategoryChange = (
    channel: 'email' | 'whatsapp',
    category: keyof NotificationSettings['email']['categories'],
    value: boolean
  ) => {
    setSettings((prev) => ({
      ...prev,
      [channel]: {
        ...prev[channel],
        categories: {
          ...prev[channel].categories,
          [category]: value,
        },
      },
    }))
  }

  const handleSlaChange = (
    type: 'enabled' | 'urgentOnly' | 'reminderTime',
    value: boolean | string
  ) => {
    setSettings((prev) => ({
      ...prev,
      sla: {
        ...prev.sla,
        [type]: value,
      },
    }))
  }

  const saveSettings = async () => {
    setIsSaving(true)
    try {
      console.log('Saving notification settings:', settings)
      // Aqui seria feita a chamada para o backend para salvar as configurações
      // await api.put('/settings/notifications', settings)

      // Simular delay da API
      await new Promise(resolve => setTimeout(resolve, 1000))

      // Mostrar toast de sucesso (assumindo que react-hot-toast está disponível)
      // toast.success('Configurações salvas com sucesso!')
    } catch (error) {
      console.error('Erro ao salvar configurações:', error)
      // toast.error('Erro ao salvar configurações. Tente novamente.')
    } finally {
      setIsSaving(false)
    }
  }

  const actions = (
    <div className="flex items-center space-x-3">
      <button
        type="button"
        className="btn-primary inline-flex items-center"
        onClick={saveSettings}
        disabled={isSaving}
      >
        {isSaving ? (
          <>
            <div className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full"></div>
            Salvando...
          </>
        ) : (
          <>
            <CheckIcon className="h-4 w-4 mr-2" />
            Salvar Configurações
          </>
        )}
      </button>
    </div>
  )

  return (
    <DashboardLayout
      title="Configurações de Notificações"
      subtitle="Configure como e quando você deseja receber notificações do sistema"
      actions={actions}
    >
      <div className="space-y-8">
        {/* Configurações de E-mail */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                <EnvelopeIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Notificações por E-mail
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Receba notificações importantes diretamente no seu e-mail
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.email.enabled}
                onChange={(e) => handleSettingsChange('email', 'enabled', e.target.checked)}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {settings.email.enabled && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Frequência de Envio
                  </label>
                  <Select
                    value={settings.email.frequency}
                    onValueChange={(value) => handleSettingsChange('email', 'frequency', value)}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={
                        <ClockIcon className="h-4 w-4" />
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">Imediata</SelectItem>
                      <SelectItem value="hourly">A cada hora</SelectItem>
                      <SelectItem value="daily">Resumo diário</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Categorias de Notificação
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries({
                    complaint: { label: 'Reclamações', desc: 'Novas reclamações e atualizações de status' },
                    document: { label: 'Documentos', desc: 'Assinaturas e aprovações de documentos' },
                    system: { label: 'Sistema', desc: 'Manutenções e atualizações do sistema' },
                    nps: { label: 'Pesquisas NPS', desc: 'Novas respostas de satisfação' },
                    user: { label: 'Usuários', desc: 'Novos cadastros e alterações de perfil' },
                  }).map(([key, { label, desc }]) => (
                    <div key={key} className="flex items-start space-x-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <input
                        type="checkbox"
                        id={`email-${key}`}
                        className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
                        checked={settings.email.categories[key as keyof typeof settings.email.categories]}
                        onChange={(e) =>
                          handleCategoryChange('email', key as keyof typeof settings.email.categories, e.target.checked)
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`email-${key}`}
                          className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                        >
                          {label}
                        </label>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Configurações de WhatsApp */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-100 dark:bg-green-900/50 rounded-lg">
                <DevicePhoneMobileIcon className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center space-x-2">
                  <span>Notificações por WhatsApp</span>
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300">
                    Em breve
                  </span>
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Receba alertas urgentes direto no seu WhatsApp
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.whatsapp.enabled}
                onChange={(e) => handleSettingsChange('whatsapp', 'enabled', e.target.checked)}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 dark:peer-focus:ring-green-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-green-600"></div>
            </label>
          </div>

          {settings.whatsapp.enabled && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Frequência de Envio
                  </label>
                  <Select
                    value={settings.whatsapp.frequency}
                    onValueChange={(value) => handleSettingsChange('whatsapp', 'frequency', value)}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={
                        <ClockIcon className="h-4 w-4" />
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">Imediata</SelectItem>
                      <SelectItem value="hourly">A cada hora</SelectItem>
                      <SelectItem value="daily">Resumo diário</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Categorias de Notificação
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries({
                    complaint: { label: 'Reclamações', desc: 'Apenas reclamações urgentes' },
                    document: { label: 'Documentos', desc: 'Documentos que requerem ação imediata' },
                    system: { label: 'Sistema', desc: 'Alertas críticos do sistema' },
                    nps: { label: 'Pesquisas NPS', desc: 'Convites para avaliação' },
                    user: { label: 'Usuários', desc: 'Notificações importantes de usuários' },
                  }).map(([key, { label, desc }]) => (
                    <div key={key} className="flex items-start space-x-3 p-3 border border-gray-200 dark:border-gray-700 rounded-lg">
                      <input
                        type="checkbox"
                        id={`whatsapp-${key}`}
                        className="mt-1 rounded border-gray-300 text-green-600 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-700"
                        checked={settings.whatsapp.categories[key as keyof typeof settings.whatsapp.categories]}
                        onChange={(e) =>
                          handleCategoryChange('whatsapp', key as keyof typeof settings.whatsapp.categories, e.target.checked)
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={`whatsapp-${key}`}
                          className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                        >
                          {label}
                        </label>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Configurações de SLA */}
        <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                <ClockIcon className="h-6 w-6 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Alertas de SLA
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Notificações sobre prazos e vencimentos de reclamações
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.sla.enabled}
                onChange={(e) => handleSlaChange('enabled', e.target.checked)}
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-orange-300 dark:peer-focus:ring-orange-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-orange-600"></div>
            </label>
          </div>

          {settings.sla.enabled && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                    Tempo de Lembrete
                  </label>
                  <Select
                    value={settings.sla.reminderTime}
                    onValueChange={(value) => handleSlaChange('reminderTime', value)}
                  >
                    <SelectTrigger
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      icon={
                        <ClockIcon className="h-4 w-4" />
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30min">30 minutos antes</SelectItem>
                      <SelectItem value="1hour">1 hora antes</SelectItem>
                      <SelectItem value="2hours">2 horas antes</SelectItem>
                      <SelectItem value="24hours">24 horas antes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start space-x-3 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <input
                    type="checkbox"
                    id="sla-urgent-only"
                    className="mt-1 rounded border-gray-300 text-orange-600 focus:ring-orange-500 dark:border-gray-600 dark:bg-gray-700"
                    checked={settings.sla.urgentOnly}
                    onChange={(e) => handleSlaChange('urgentOnly', e.target.checked)}
                  />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="sla-urgent-only"
                      className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                    >
                      Apenas reclamações urgentes
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Receber alertas apenas para reclamações marcadas como urgentes ou de alta prioridade
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Informações Adicionais */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                Sobre as configurações de notificação
              </h3>
              <div className="mt-2 text-sm text-blue-700 dark:text-blue-300">
                <ul className="list-disc list-inside space-y-1">
                  <li>As configurações são aplicadas imediatamente após salvar</li>
                  <li>Você pode alterar suas preferências a qualquer momento</li>
                  <li>Notificações críticas de sistema sempre serão enviadas</li>
                  <li>WhatsApp estará disponível em breve como canal adicional</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}