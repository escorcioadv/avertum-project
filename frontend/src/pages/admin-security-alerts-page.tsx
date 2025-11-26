// Página de Configuração de Alertas de Segurança
import {
  CheckIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TrashIcon,
  XMarkIcon,
  BellIcon,
  ShieldCheckIcon,
  CogIcon,
  PlayIcon
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useState, useEffect } from 'react'
import { Card } from '../components/ui/card'
import { LoadingSpinner } from '../components/ui/loading-spinner'
import { Modal } from '../components/ui/modal'
import { AdminLayout } from '../layouts'
import {
  getSecurityAlertConfig,
  createDefaultSecurityAlertConfig,
  createSecurityAlertRule,
  updateSecurityAlertRule,
  deleteSecurityAlertRule,
  createNotificationChannel,
  testNotificationChannel,
  getRecommendedAlertRules,
  getChannelConfigTemplate,
  validateChannelConfig,
  getSecurityEventTypeLabel,
  getSecuritySeverityLabel,
  getSecuritySeverityColor,
  getChannelTypeLabel,
  getChannelTypeIcon,
  getActionLabel,
  type SecurityAlertConfig,
  type SecurityAlertRule,
  type SecurityAlertChannelConfig,
  type SecurityEventType,
  type SecuritySeverity,
  type SecurityAlertChannel,
  type AlertAction
} from '../services/security-alerts'
import toast from 'react-hot-toast'

export const AdminSecurityAlertsPage: React.FC = () => {
  const [config, setConfig] = useState<SecurityAlertConfig | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isCreatingDefault, setIsCreatingDefault] = useState(false)

  // Modais
  const [isCreateRuleModalOpen, setIsCreateRuleModalOpen] = useState(false)
  const [isCreateChannelModalOpen, setIsCreateChannelModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<SecurityAlertRule | null>(null)

  // Estado dos formulários
  const [newRule, setNewRule] = useState({
    eventType: 'FAILED_LOGIN' as SecurityEventType,
    severity: 'MEDIUM' as SecuritySeverity,
    isEnabled: true,
    channels: ['EMAIL'] as SecurityAlertChannel[],
    cooldownMinutes: 60,
    thresholds: [
      { timeWindow: 15, maxOccurrences: 5, action: 'NOTIFY' as AlertAction }
    ]
  })

  const [newChannel, setNewChannel] = useState({
    type: 'EMAIL' as SecurityAlertChannel,
    name: '',
    config: {} as Record<string, any>,
    isEnabled: true,
    isDefault: false
  })

  // Estados de teste
  const [testingChannels, setTestingChannels] = useState<Set<string>>(new Set())

  // Carregar configuração
  useEffect(() => {
    loadConfig()
  }, [])

  const loadConfig = async () => {
    try {
      setIsLoading(true)
      const configData = await getSecurityAlertConfig()
      setConfig(configData)
    } catch (error) {
      console.error('Error loading security alert config:', error)
      toast.error('Erro ao carregar configurações de alertas')
    } finally {
      setIsLoading(false)
    }
  }

  const createDefaultConfig = async () => {
    try {
      setIsCreatingDefault(true)
      const configData = await createDefaultSecurityAlertConfig()
      setConfig(configData)
      toast.success('Configuração padrão criada com sucesso')
    } catch (error) {
      console.error('Error creating default config:', error)
      toast.error('Erro ao criar configuração padrão')
    } finally {
      setIsCreatingDefault(false)
    }
  }

  const handleCreateRule = async () => {
    if (!config) return

    try {
      const rule = await createSecurityAlertRule(config.id, newRule)
      setConfig({
        ...config,
        rules: [...config.rules, rule]
      })
      setIsCreateRuleModalOpen(false)
      setNewRule({
        eventType: 'FAILED_LOGIN',
        severity: 'MEDIUM',
        isEnabled: true,
        channels: ['EMAIL'],
        cooldownMinutes: 60,
        thresholds: [
          { timeWindow: 15, maxOccurrences: 5, action: 'NOTIFY' }
        ]
      })
      toast.success('Regra de alerta criada com sucesso')
    } catch (error) {
      console.error('Error creating rule:', error)
      toast.error('Erro ao criar regra de alerta')
    }
  }

  const handleUpdateRule = async (ruleId: string, data: any) => {
    try {
      const updatedRule = await updateSecurityAlertRule(ruleId, data)
      if (config) {
        setConfig({
          ...config,
          rules: config.rules.map(rule =>
            rule.id === ruleId ? updatedRule : rule
          )
        })
      }
      toast.success('Regra atualizada com sucesso')
    } catch (error) {
      console.error('Error updating rule:', error)
      toast.error('Erro ao atualizar regra')
    }
  }

  const handleDeleteRule = async (ruleId: string) => {
    if (!confirm('Tem certeza que deseja deletar esta regra?')) return

    try {
      await deleteSecurityAlertRule(ruleId)
      if (config) {
        setConfig({
          ...config,
          rules: config.rules.filter(rule => rule.id !== ruleId)
        })
      }
      toast.success('Regra deletada com sucesso')
    } catch (error) {
      console.error('Error deleting rule:', error)
      toast.error('Erro ao deletar regra')
    }
  }

  const handleCreateChannel = async () => {
    if (!config) return

    const validation = validateChannelConfig(newChannel.type, newChannel.config)
    if (!validation.isValid) {
      validation.errors.forEach(error => toast.error(error))
      return
    }

    try {
      const channel = await createNotificationChannel(config.id, newChannel)
      setConfig({
        ...config,
        channels: [...config.channels, channel]
      })
      setIsCreateChannelModalOpen(false)
      setNewChannel({
        type: 'EMAIL',
        name: '',
        config: {},
        isEnabled: true,
        isDefault: false
      })
      toast.success('Canal de notificação criado com sucesso')
    } catch (error) {
      console.error('Error creating channel:', error)
      toast.error('Erro ao criar canal de notificação')
    }
  }

  const handleTestChannel = async (channelId: string) => {
    try {
      setTestingChannels(prev => new Set(prev).add(channelId))
      const result = await testNotificationChannel(channelId)

      if (result.success) {
        toast.success(result.message)
      } else {
        toast.error(result.message)
      }
    } catch (error) {
      console.error('Error testing channel:', error)
      toast.error('Erro ao testar canal')
    } finally {
      setTestingChannels(prev => {
        const next = new Set(prev)
        next.delete(channelId)
        return next
      })
    }
  }

  const handleChannelConfigChange = (field: string, value: any) => {
    setNewChannel(prev => ({
      ...prev,
      config: {
        ...prev.config,
        [field]: value
      }
    }))
  }

  // Atualizar template de configuração quando o tipo de canal muda
  useEffect(() => {
    if (newChannel.type) {
      setNewChannel(prev => ({
        ...prev,
        config: getChannelConfigTemplate(prev.type)
      }))
    }
  }, [newChannel.type])

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    )
  }

  if (!config) {
    return (
      <AdminLayout>
        <div className="max-w-4xl mx-auto py-8">
          <div className="text-center">
            <ShieldCheckIcon className="mx-auto h-24 w-24 text-gray-400" />
            <h3 className="mt-2 text-xl font-medium text-gray-900 dark:text-white">
              Nenhuma configuração de alertas encontrada
            </h3>
            <p className="mt-1 text-gray-500 dark:text-gray-400">
              Configure alertas de segurança para monitorar eventos importantes no sistema.
            </p>
            <div className="mt-6">
              <button
                onClick={createDefaultConfig}
                disabled={isCreatingDefault}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                {isCreatingDefault ? (
                  <>
                    <LoadingSpinner className="h-4 w-4 mr-2" />
                    Criando...
                  </>
                ) : (
                  <>
                    <PlusIcon className="h-4 w-4 mr-2" />
                    Criar Configuração Padrão
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto py-8 space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Alertas de Segurança
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Configure alertas automáticos para eventos de segurança
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
              config.isEnabled
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
            }`}>
              {config.isEnabled ? 'Ativo' : 'Inativo'}
            </div>
            <button
              onClick={() => setIsCreateRuleModalOpen(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
            >
              <PlusIcon className="h-4 w-4 mr-2" />
              Nova Regra
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <BellIcon className="h-6 w-6 text-blue-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Regras Ativas
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {config.rules.filter(r => r.isEnabled).length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <CogIcon className="h-6 w-6 text-green-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Canais de Notificação
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {config.channels.filter(c => c.isEnabled).length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <ExclamationTriangleIcon className="h-6 w-6 text-orange-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Alertas Críticos
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {config.rules.filter(r => r.severity === 'CRITICAL').length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <ShieldCheckIcon className="h-6 w-6 text-purple-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                      Total de Regras
                    </dt>
                    <dd className="text-lg font-medium text-gray-900 dark:text-white">
                      {config.rules.length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Alert Rules Table */}
        <Card>
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Regras de Alerta
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Configure quando e como receber alertas para diferentes eventos de segurança
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Evento
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Severidade
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Canais
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Cooldown
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                {config.rules.map((rule) => (
                  <tr key={rule.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {getSecurityEventTypeLabel(rule.eventType)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSecuritySeverityColor(rule.severity)}`}>
                        {getSecuritySeverityLabel(rule.severity)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      <div className="flex items-center space-x-1">
                        {rule.channels.map((channel, index) => (
                          <span key={index} title={getChannelTypeLabel(channel)}>
                            {getChannelTypeIcon(channel)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {rule.cooldownMinutes}min
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <label className="inline-flex items-center">
                        <input
                          type="checkbox"
                          checked={rule.isEnabled}
                          onChange={(e) => handleUpdateRule(rule.id, { isEnabled: e.target.checked })}
                          className="form-checkbox h-4 w-4 text-blue-600 transition duration-150 ease-in-out"
                        />
                        <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                          {rule.isEnabled ? 'Ativo' : 'Inativo'}
                        </span>
                      </label>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Notification Channels */}
        <Card>
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                  Canais de Notificação
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Configure onde enviar os alertas de segurança
                </p>
              </div>
              <button
                onClick={() => setIsCreateChannelModalOpen(true)}
                className="inline-flex items-center px-3 py-1 border border-transparent text-xs font-medium rounded text-blue-700 bg-blue-100 hover:bg-blue-200"
              >
                <PlusIcon className="h-3 w-3 mr-1" />
                Novo Canal
              </button>
            </div>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {config.channels.map((channel) => (
                <div
                  key={channel.id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center">
                      <span className="text-lg mr-2">
                        {getChannelTypeIcon(channel.type)}
                      </span>
                      <div>
                        <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                          {channel.name}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {getChannelTypeLabel(channel.type)}
                        </p>
                      </div>
                    </div>
                    <div className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      channel.isEnabled
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {channel.isEnabled ? 'Ativo' : 'Inativo'}
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    {channel.isDefault && (
                      <span className="text-xs text-blue-600 font-medium">Padrão</span>
                    )}
                    <button
                      onClick={() => handleTestChannel(channel.id)}
                      disabled={testingChannels.has(channel.id)}
                      className="inline-flex items-center px-2 py-1 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md disabled:opacity-50"
                    >
                      {testingChannels.has(channel.id) ? (
                        <LoadingSpinner className="h-3 w-3 mr-1" />
                      ) : (
                        <PlayIcon className="h-3 w-3 mr-1" />
                      )}
                      Testar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Modal para criar nova regra */}
        <Modal
          isOpen={isCreateRuleModalOpen}
          onClose={() => setIsCreateRuleModalOpen(false)}
          title="Nova Regra de Alerta"
          size="lg"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tipo de Evento
              </label>
              <select
                value={newRule.eventType}
                onChange={(e) => setNewRule(prev => ({ ...prev, eventType: e.target.value as SecurityEventType }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
              >
                {getRecommendedAlertRules().map((rule) => (
                  <option key={rule.eventType} value={rule.eventType}>
                    {getSecurityEventTypeLabel(rule.eventType)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Severidade
              </label>
              <select
                value={newRule.severity}
                onChange={(e) => setNewRule(prev => ({ ...prev, severity: e.target.value as SecuritySeverity }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
              >
                <option value="LOW">Baixa</option>
                <option value="MEDIUM">Média</option>
                <option value="HIGH">Alta</option>
                <option value="CRITICAL">Crítica</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Cooldown (minutos)
              </label>
              <input
                type="number"
                min="0"
                value={newRule.cooldownMinutes}
                onChange={(e) => setNewRule(prev => ({ ...prev, cooldownMinutes: parseInt(e.target.value, 10) }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
              />
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="isEnabled"
                checked={newRule.isEnabled}
                onChange={(e) => setNewRule(prev => ({ ...prev, isEnabled: e.target.checked }))}
                className="form-checkbox h-4 w-4 text-blue-600"
              />
              <label htmlFor="isEnabled" className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                Regra ativa
              </label>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <button
                onClick={() => setIsCreateRuleModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateRule}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
              >
                Criar Regra
              </button>
            </div>
          </div>
        </Modal>

        {/* Modal para criar canal de notificação */}
        <Modal
          isOpen={isCreateChannelModalOpen}
          onClose={() => setIsCreateChannelModalOpen(false)}
          title="Novo Canal de Notificação"
          size="lg"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tipo de Canal
              </label>
              <select
                value={newChannel.type}
                onChange={(e) => setNewChannel(prev => ({
                  ...prev,
                  type: e.target.value as SecurityAlertChannel,
                  config: getChannelConfigTemplate(e.target.value as SecurityAlertChannel)
                }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
              >
                <option value="EMAIL">E-mail</option>
                <option value="WEBHOOK">Webhook</option>
                <option value="SLACK">Slack</option>
                <option value="SMS">SMS</option>
                <option value="DISCORD">Discord</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Nome do Canal
              </label>
              <input
                type="text"
                value={newChannel.name}
                onChange={(e) => setNewChannel(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
                placeholder="Ex: Email Principal, Webhook DevOps, etc"
              />
            </div>

            {/* Configurações específicas por tipo de canal */}
            {newChannel.type === 'EMAIL' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  E-mail do Destinatário
                </label>
                <input
                  type="email"
                  value={newChannel.config.recipient || ''}
                  onChange={(e) => handleChannelConfigChange('recipient', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
                  placeholder="admin@example.com"
                />
              </div>
            )}

            {newChannel.type === 'WEBHOOK' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  URL do Webhook
                </label>
                <input
                  type="url"
                  value={newChannel.config.url || ''}
                  onChange={(e) => handleChannelConfigChange('url', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
                  placeholder="https://api.example.com/webhook"
                />
              </div>
            )}

            {newChannel.type === 'SLACK' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  URL do Webhook do Slack
                </label>
                <input
                  type="url"
                  value={newChannel.config.webhookUrl || ''}
                  onChange={(e) => handleChannelConfigChange('webhookUrl', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-800 dark:text-white"
                  placeholder="https://hooks.slack.com/services/..."
                />
              </div>
            )}

            <div className="flex items-center space-x-4">
              <label className="inline-flex items-center">
                <input
                  type="checkbox"
                  checked={newChannel.isEnabled}
                  onChange={(e) => setNewChannel(prev => ({ ...prev, isEnabled: e.target.checked }))}
                  className="form-checkbox h-4 w-4 text-blue-600"
                />
                <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Canal ativo</span>
              </label>

              <label className="inline-flex items-center">
                <input
                  type="checkbox"
                  checked={newChannel.isDefault}
                  onChange={(e) => setNewChannel(prev => ({ ...prev, isDefault: e.target.checked }))}
                  className="form-checkbox h-4 w-4 text-blue-600"
                />
                <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Canal padrão</span>
              </label>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <button
                onClick={() => setIsCreateChannelModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateChannel}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
              >
                Criar Canal
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </AdminLayout>
  )
}