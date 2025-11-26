import {
  BellAlertIcon,
  ChatBubbleLeftRightIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentArrowDownIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  TagIcon,
} from '@heroicons/react/24/outline'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type React from 'react'
import { useEffect, useState } from 'react'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { apiClient } from '../../services/api'

interface NPSSettingsData {
  // Alert Settings
  detractorAlertEnabled: boolean
  detractorAlertEmail: string
  detractorAlertThreshold: number
  detractorAlertChannels: {
    email: boolean
    whatsapp: boolean
  }

  // Auto-conversion Settings
  autoConvertToComplaint: boolean
  autoConvertThreshold: number

  // Default Channel Settings
  defaultChannel: 'email' | 'whatsapp' | 'manual'
  defaultLinkExpiration: number // days

  // Export Settings
  defaultExportFormat: 'csv' | 'xlsx'
  defaultIncludeComments: boolean
}

const DEFAULT_SETTINGS: NPSSettingsData = {
  detractorAlertEnabled: true,
  detractorAlertEmail: '',
  detractorAlertThreshold: 6,
  detractorAlertChannels: {
    email: true,
    whatsapp: false,
  },
  autoConvertToComplaint: false,
  autoConvertThreshold: 4,
  defaultChannel: 'email',
  defaultLinkExpiration: 30,
  defaultExportFormat: 'csv',
  defaultIncludeComments: true,
}

interface NPSSettingsProps {
  className?: string
}

export const NPSSettings: React.FC<NPSSettingsProps> = ({ className = '' }) => {
  const queryClient = useQueryClient()

  // Fetch settings
  const {
    data: settings = DEFAULT_SETTINGS,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['nps-settings'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<NPSSettingsData>('/nps/settings')
        return response.data
      } catch (err) {
        // If settings don't exist, return defaults
        return DEFAULT_SETTINGS
      }
    },
  })

  const [formData, setFormData] = useState<NPSSettingsData>(settings)

  // Update settings when fetched
  useEffect(() => {
    if (settings) {
      setFormData(settings)
    }
  }, [settings])

  // Save settings mutation
  const saveSettingsMutation = useMutation({
    mutationFn: async (data: NPSSettingsData) => {
      const response = await apiClient.put('/nps/settings', data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nps-settings'] })
    },
  })

  const handleSave = () => {
    saveSettingsMutation.mutate(formData)
  }

  const handleReset = () => {
    setFormData(settings)
  }

  if (isLoading) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          <div className="space-y-4">
            {Array.from({ length: 4 }, (_, i) => ({ id: `skeleton-${i}` })).map((item) => (
              <div key={item.id} className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-6 ${className}`}>
        <div className="text-center text-red-600 dark:text-red-400">
          <p>Erro ao carregar configurações</p>
        </div>
      </div>
    )
  }

  const hasChanges = JSON.stringify(formData) !== JSON.stringify(settings)

  return (
    <div className={`max-w-7xl mx-auto p-8 ${className}`}>
      <div className="group relative w-full h-full">
        {/* Rotating blur background */}
        <div className="absolute inset-0 rounded-2xl overflow-hidden">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-indigo-200/40 dark:via-indigo-500/20"></div>
          <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-purple-200/30 dark:via-purple-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
        </div>

        {/* Border gradient */}
        <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-blue-400/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-blue-700/40"></div>

        {/* Card */}
        <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(99,102,241,0.3)] rounded-2xl shadow-lg ring-indigo-200/50 hover:ring-indigo-300/60 dark:ring-indigo-700/50 dark:hover:ring-indigo-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
          <div className="space-y-6 p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>NPS / Configurações</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                    <Cog6ToothIcon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Configurações NPS
                    </h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Personalize alertas, canais e integrações
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Settings Sections */}
            <div className="space-y-6">
              {/* Alert Settings */}
              <div className="bg-gradient-to-br from-red-50/80 to-red-100/50 dark:from-red-900/30 dark:to-red-800/20 p-6 rounded-xl ring-1 ring-red-200 dark:ring-red-700">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gradient-to-br from-red-500 to-red-600 rounded-lg">
                    <BellAlertIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Alertas de Detratores</h3>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="detractorAlertEnabled"
                      checked={formData.detractorAlertEnabled}
                      onChange={(e) =>
                        setFormData({ ...formData, detractorAlertEnabled: e.target.checked })
                      }
                      className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                    />
                    <label htmlFor="detractorAlertEnabled" className="text-sm text-gray-700 dark:text-gray-300">
                      Ativar alertas quando receber nota baixa
                    </label>
                  </div>

                  {formData.detractorAlertEnabled && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          E-mail para alertas
                        </label>
                        <div className="relative group/email">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <EnvelopeIcon className="h-4 w-4" />
                          </div>
                          <input
                            type="email"
                            value={formData.detractorAlertEmail}
                            onChange={(e) =>
                              setFormData({ ...formData, detractorAlertEmail: e.target.value })
                            }
                            placeholder="seu@email.com"
                            className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                          Alertar quando nota for menor ou igual a
                        </label>
                        <div className="relative group/threshold">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                            <ExclamationTriangleIcon className="h-4 w-4" />
                          </div>
                          <Select
                            value={String(formData.detractorAlertThreshold)}
                            onValueChange={(value) =>
                              setFormData({ ...formData, detractorAlertThreshold: Number(value) })
                            }
                          >
                            <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[0, 1, 2, 3, 4, 5, 6].map((score) => (
                                <SelectItem key={score} value={String(score)}>
                                  {score}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Canais de notificação
                        </label>
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              id="alertEmail"
                              checked={formData.detractorAlertChannels.email}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  detractorAlertChannels: {
                                    ...formData.detractorAlertChannels,
                                    email: e.target.checked,
                                  },
                                })
                              }
                              className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                            />
                            <label htmlFor="alertEmail" className="text-sm text-gray-700 dark:text-gray-300">
                              E-mail
                            </label>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              id="alertWhatsapp"
                              checked={formData.detractorAlertChannels.whatsapp}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  detractorAlertChannels: {
                                    ...formData.detractorAlertChannels,
                                    whatsapp: e.target.checked,
                                  },
                                })
                              }
                              className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                            />
                            <label htmlFor="alertWhatsapp" className="text-sm text-gray-700 dark:text-gray-300">
                              WhatsApp (requer integração)
                            </label>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Auto-conversion Settings */}
              <div className="bg-gradient-to-br from-orange-50/80 to-orange-100/50 dark:from-orange-900/30 dark:to-orange-800/20 p-6 rounded-xl ring-1 ring-orange-200 dark:ring-orange-700">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg">
                    <ExclamationTriangleIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Conversão para Reclamação
                  </h3>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="autoConvert"
                      checked={formData.autoConvertToComplaint}
                      onChange={(e) =>
                        setFormData({ ...formData, autoConvertToComplaint: e.target.checked })
                      }
                      className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                    />
                    <label htmlFor="autoConvert" className="text-sm text-gray-700 dark:text-gray-300">
                      Converter automaticamente detratores em reclamações
                    </label>
                  </div>

                  {formData.autoConvertToComplaint && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                        Converter automaticamente quando nota for menor ou igual a
                      </label>
                      <div className="relative group/autoThreshold">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                          <ExclamationTriangleIcon className="h-4 w-4" />
                        </div>
                        <Select
                          value={String(formData.autoConvertThreshold)}
                          onValueChange={(value) =>
                            setFormData({ ...formData, autoConvertThreshold: Number(value) })
                          }
                        >
                          <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {[0, 1, 2, 3, 4, 5, 6].map((score) => (
                              <SelectItem key={score} value={String(score)}>
                                {score}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                        Respostas com nota abaixo ou igual a este valor criarão automaticamente uma reclamação
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Channel Settings */}
              <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/50 dark:from-blue-900/30 dark:to-blue-800/20 p-6 rounded-xl ring-1 ring-blue-200 dark:ring-blue-700">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                    <ChatBubbleLeftRightIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Canais de Envio</h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                      Canal padrão para novas pesquisas
                    </label>
                    <div className="relative group/channel">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                        <ChatBubbleLeftRightIcon className="h-4 w-4" />
                      </div>
                      <Select
                        value={formData.defaultChannel}
                        onValueChange={(value) =>
                          setFormData({
                            ...formData,
                            defaultChannel: value as 'email' | 'whatsapp' | 'manual',
                          })
                        }
                      >
                        <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="email">E-mail</SelectItem>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                          <SelectItem value="manual">Manual</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                      Validade padrão dos links (dias)
                    </label>
                    <div className="relative group/expiration">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <ClockIcon className="h-4 w-4" />
                      </div>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={formData.defaultLinkExpiration}
                        onChange={(e) =>
                          setFormData({ ...formData, defaultLinkExpiration: Number(e.target.value) })
                        }
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
                      Links de pesquisa expirarão após este período (1-365 dias)
                    </p>
                  </div>
                </div>
              </div>

              {/* Export Settings */}
              <div className="bg-gradient-to-br from-green-50/80 to-green-100/50 dark:from-green-900/30 dark:to-green-800/20 p-6 rounded-xl ring-1 ring-green-200 dark:ring-green-700">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gradient-to-br from-green-500 to-green-600 rounded-lg">
                    <DocumentArrowDownIcon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Exportação</h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                      Formato padrão de exportação
                    </label>
                    <div className="relative group/format">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                        <DocumentArrowDownIcon className="h-4 w-4" />
                      </div>
                      <Select
                        value={formData.defaultExportFormat}
                        onValueChange={(value) =>
                          setFormData({
                            ...formData,
                            defaultExportFormat: value as 'csv' | 'xlsx',
                          })
                        }
                      >
                        <SelectTrigger className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="csv">CSV (Excel compatível)</SelectItem>
                          <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="includeComments"
                      checked={formData.defaultIncludeComments}
                      onChange={(e) =>
                        setFormData({ ...formData, defaultIncludeComments: e.target.checked })
                      }
                      className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                    />
                    <label htmlFor="includeComments" className="text-sm text-gray-700 dark:text-gray-300">
                      Incluir comentários nas exportações por padrão
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-4 pt-6 border-t border-gray-200 dark:border-gray-700">
              <button
                type="button"
                onClick={handleReset}
                disabled={!hasChanges || saveSettingsMutation.isPending}
                className="inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg py-3 px-6 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed w-full"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-label="Cancel icon"
                >
                  <title>Cancel icon</title>
                  <path d="m15 18-6-6 6-6"></path>
                </svg>
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!hasChanges || saveSettingsMutation.isPending}
                className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-3 px-6 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed w-full"
              >
                {saveSettingsMutation.isPending ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Salvando Configurações...
                  </div>
                ) : (
                  <>
                    <svg
                      className="h-5 w-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-label="Save icon"
                    >
                      <title>Save icon</title>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Salvar Configurações
                  </>
                )}
              </button>
            </div>

            {/* Success/Error Messages */}
            {saveSettingsMutation.isSuccess && (
              <div className="mt-4 p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-700 rounded-lg">
                <p className="text-sm text-green-700 dark:text-green-300">
                  Configurações salvas com sucesso!
                </p>
              </div>
            )}
            {saveSettingsMutation.isError && (
              <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-700 rounded-lg">
                <p className="text-sm text-red-700 dark:text-red-300">
                  Erro ao salvar configurações. Tente novamente.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
