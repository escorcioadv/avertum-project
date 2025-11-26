import {
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  Cog6ToothIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { yupResolver } from '@hookform/resolvers/yup'
import type React from 'react'
import { useEffect, useState } from 'react'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import * as yup from 'yup'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../components/ui/select'
import { useSLASettings, useSaveSLAConfiguration } from '../../hooks/useSLASettings'
import { ComplaintPriority, ComplaintType } from '../../types'

// Types for SLA configuration
interface SLARule {
  id: string
  type: ComplaintType | 'ALL'
  priority: ComplaintPriority | 'ALL'
  deadlineHours: number
  warningHours?: number
  description?: string
}

interface SLASettings {
  rules: SLARule[]
  escalationEnabled: boolean
  escalationHours: number
  notifyOnViolation: boolean
  notifyBeforeViolation: boolean
  notificationEmails: string[]
}

const schema = yup.object({
  rules: yup.array().of(
    yup.object({
      id: yup.string().required(),
      type: yup.string().required('Tipo é obrigatório'),
      priority: yup.string().required('Prioridade é obrigatória'),
      deadlineHours: yup
        .number()
        .required('Prazo é obrigatório')
        .min(1, 'Prazo deve ser maior que 0')
        .max(8760, 'Prazo não pode ser maior que 1 ano'),
      warningHours: yup
        .number()
        .min(1, 'Aviso deve ser maior que 0')
        .test('less-than-deadline', 'Aviso deve ser menor que o prazo', function(value) {
          const { deadlineHours } = this.parent
          if (!deadlineHours || !value) return true
          return value <= deadlineHours
        }),
      description: yup.string().max(200, 'Descrição deve ter no máximo 200 caracteres'),
    })
  ),
  escalationEnabled: yup.boolean(),
  escalationHours: yup.number().when('escalationEnabled', ([escalationEnabled], schema) => {
    return escalationEnabled
      ? schema.required('Tempo de escalação é obrigatório').min(1, 'Tempo deve ser maior que 0')
      : schema.notRequired()
  }),
  notifyOnViolation: yup.boolean(),
  notifyBeforeViolation: yup.boolean(),
  notificationEmails: yup.array().of(yup.string().email('Email inválido')),
})

type FormData = yup.InferType<typeof schema>

const typeOptions = [
  { value: 'ALL', label: 'Todos os tipos' },
  { value: ComplaintType.ATENDIMENTO, label: 'Atendimento' },
  { value: ComplaintType.FINANCEIRO, label: 'Financeiro' },
  { value: ComplaintType.TRATAMENTO, label: 'Tratamento' },
  { value: ComplaintType.ESTRUTURA, label: 'Estrutura' },
  { value: ComplaintType.GERAL, label: 'Geral' },
]

const priorityOptions = [
  { value: 'ALL', label: 'Todas as prioridades' },
  { value: ComplaintPriority.BAIXA, label: 'Baixa' },
  { value: ComplaintPriority.MEDIA, label: 'Média' },
  { value: ComplaintPriority.ALTA, label: 'Alta' },
  { value: ComplaintPriority.URGENTE, label: 'Urgente' },
]

// Mock default SLA settings
const defaultSettings: SLASettings = {
  rules: [
    {
      id: '1',
      type: 'ALL',
      priority: ComplaintPriority.URGENTE,
      deadlineHours: 4,
      warningHours: 2,
      description: 'Reclamações urgentes devem ser respondidas em até 4 horas',
    },
    {
      id: '2',
      type: 'ALL',
      priority: ComplaintPriority.ALTA,
      deadlineHours: 24,
      warningHours: 12,
      description: 'Reclamações de alta prioridade devem ser respondidas em até 24 horas',
    },
    {
      id: '3',
      type: 'ALL',
      priority: 'ALL',
      deadlineHours: 72,
      warningHours: 48,
      description: 'Prazo padrão para todas as reclamações',
    },
  ],
  escalationEnabled: true,
  escalationHours: 48,
  notifyOnViolation: true,
  notifyBeforeViolation: true,
  notificationEmails: ['admin@clinica.com'],
}

export const SLASettings: React.FC = () => {
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [newEmail, setNewEmail] = useState('')

  // Fetch SLA settings from API
  const { data: slaSettings, isLoading: isLoadingSettings } = useSLASettings()
  const saveMutation = useSaveSLAConfiguration()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
    watch,
    reset,
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: defaultSettings,
    mode: 'onChange',
  })

  // Update form when SLA settings are loaded from API
  useEffect(() => {
    if (slaSettings) {
      reset({
        rules: slaSettings.rules.map((rule) => ({
          id: rule.id || Date.now().toString(),
          type: rule.type,
          priority: rule.priority,
          deadlineHours: rule.deadlineHours,
          warningHours: rule.warningHours,
          description: rule.description,
        })),
        escalationEnabled: slaSettings.escalationEnabled,
        escalationHours: slaSettings.escalationHours || 48,
        notifyOnViolation: slaSettings.notifyOnViolation,
        notifyBeforeViolation: slaSettings.notifyBeforeViolation,
        notificationEmails: slaSettings.notificationEmails || [],
      })
    }
  }, [slaSettings, reset])

  const {
    fields: ruleFields,
    append: appendRule,
    remove: removeRule,
  } = useFieldArray({
    control,
    name: 'rules',
  })

  const {
    fields: emailFields,
    append: appendEmail,
    remove: removeEmail,
  } = useFieldArray({
    control,
    name: 'notificationEmails' as any,
  })

  const escalationEnabled = watch('escalationEnabled')

  const onSubmit = async (data: FormData) => {
    saveMutation.mutate({
      settings: {
        escalationEnabled: data.escalationEnabled,
        escalationHours: data.escalationHours,
        notifyOnViolation: data.notifyOnViolation,
        notifyBeforeViolation: data.notifyBeforeViolation,
        notificationEmails: data.notificationEmails,
      },
      rules: data.rules.map((rule, index) => ({
        type: rule.type as any,
        priority: rule.priority as any,
        deadlineHours: rule.deadlineHours,
        warningHours: rule.warningHours || undefined,
        description: rule.description || undefined,
        order: index,
      })),
    })
  }

  const addNewRule = () => {
    const newRule: SLARule = {
      id: Date.now().toString(),
      type: 'ALL',
      priority: 'ALL',
      deadlineHours: 24,
      warningHours: 12,
    }
    appendRule(newRule)
  }

  const addEmail = () => {
    if (newEmail?.includes('@')) {
      appendEmail({ email: newEmail } as any)
      setNewEmail('')
      setShowEmailForm(false)
    }
  }

  const formatHours = (hours: number) => {
    if (hours < 24) {
      return `${hours}h`
    }
    const days = Math.floor(hours / 24)
    const remainingHours = hours % 24
    return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`
  }

  // Show loading state while fetching settings
  if (isLoadingSettings) {
    return (
      <div className="w-full h-auto overflow-x-hidden">
        <div className="group relative w-full p-4 sm:p-6 lg:p-8">
          <div className="group relative w-full h-full">
            {/* Border gradient */}
            <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

            {/* Loading Card */}
            <div className="relative h-full overflow-hidden ring-1 rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-700/50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="space-y-6 p-4 sm:p-6 lg:p-8">
                <div className="flex items-center justify-center py-12">
                  <div className="flex flex-col items-center gap-4">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 dark:border-blue-400"></div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Carregando configurações...</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-auto overflow-x-hidden">
      <div className="group relative w-full p-4 sm:p-6 lg:p-8">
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
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-4 sm:p-6 lg:p-8">
            {/* Header */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                <span>Reclamações / Configurações</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                    <Cog6ToothIcon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">Configurações de SLA</h2>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Defina prazos e alertas para o atendimento de reclamações
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* SLA Rules */}
            <div className="mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Regras de SLA</h3>
                <button
                  type="button"
                  onClick={addNewRule}
                  className="inline-flex items-center gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 text-sm font-medium rounded-lg py-2.5 px-4 ring-blue-300 hover:ring-blue-400 dark:ring-blue-600 dark:hover:ring-blue-500 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 hover:shadow-md"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>Nova Regra</span>
                </button>
              </div>

              <div className="space-y-4">
                {ruleFields.map((field, index) => (
                  <div key={field.id} className="bg-gradient-to-br from-gray-50/80 to-gray-100/50 dark:from-gray-900/50 dark:to-gray-800/30 border border-gray-200/60 dark:border-gray-700/60 rounded-xl p-5 ring-1 ring-gray-200/50 dark:ring-gray-700/50 hover:ring-blue-400/60 dark:hover:ring-blue-500/60 transition-all duration-300"
>
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                        <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Regra {index + 1}</h4>
                      </div>
                      {ruleFields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRule(index)}
                          className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div>
                        <label
                          htmlFor={`rule-type-${index}`}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Tipo
                        </label>
                        <div className="relative group/type">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                            <TagIcon className="h-4 w-4" />
                          </div>
                          <Controller
                            name={`rules.${index}.type`}
                            control={control}
                            render={({ field }) => (
                              <Select value={field.value} onValueChange={field.onChange}>
                                <SelectTrigger className="w-full pl-10">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {typeOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`rule-priority-${index}`}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Prioridade
                        </label>
                        <div className="relative group/priority">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400 z-10">
                            <ExclamationTriangleIcon className="h-4 w-4" />
                          </div>
                          <Controller
                            name={`rules.${index}.priority`}
                            control={control}
                            render={({ field }) => (
                              <Select value={field.value} onValueChange={field.onChange}>
                                <SelectTrigger className="w-full pl-10">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {priorityOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`rule-deadline-${index}`}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Prazo (horas) *
                        </label>
                        <div className="relative group/deadline">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <ClockIcon className="h-4 w-4" />
                          </div>
                          <input
                            id={`rule-deadline-${index}`}
                            {...register(`rules.${index}.deadlineHours`, { valueAsNumber: true })}
                            type="number"
                            min="1"
                            max="8760"
                            className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.rules?.[index]?.deadlineHours ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                          />
                        </div>
                        {errors.rules?.[index]?.deadlineHours && (
                          <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                            {errors.rules[index]?.deadlineHours?.message}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`rule-warning-${index}`}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Aviso (horas)
                        </label>
                        <div className="relative group/warning">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <BellIcon className="h-4 w-4" />
                          </div>
                          <input
                            id={`rule-warning-${index}`}
                            {...register(`rules.${index}.warningHours`, { valueAsNumber: true })}
                            type="number"
                            min="1"
                            className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.rules?.[index]?.warningHours ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                          />
                        </div>
                        {errors.rules?.[index]?.warningHours && (
                          <p className="mt-1 text-sm text-red-600 dark:text-red-400">
                            {errors.rules[index]?.warningHours?.message}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4">
                      <label
                        htmlFor={`rule-description-${index}`}
                        className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                      >
                        Descrição (opcional)
                      </label>
                      <div className="relative group/description">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Info icon"
                          >
                            <title>Info icon</title>
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="16" x2="12" y2="12"></line>
                            <line x1="12" y1="8" x2="12.01" y2="8"></line>
                          </svg>
                        </div>
                        <input
                          id={`rule-description-${index}`}
                          {...register(`rules.${index}.description`)}
                          type="text"
                          placeholder="Descrição desta regra..."
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                        />
                      </div>
                    </div>

                    {/* Rule Preview */}
                    <div className="mt-4 p-3.5 bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-900/20 dark:to-blue-800/20 rounded-lg ring-1 ring-blue-200 dark:ring-blue-700">
                      <div className="flex items-center gap-2">
                        <ClockIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                          Prazo: {formatHours(watch(`rules.${index}.deadlineHours`) || 0)}
                          {watch(`rules.${index}.warningHours`) && (
                            <> • Aviso: {formatHours(watch(`rules.${index}.warningHours`) || 0)}</>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Escalation Settings */}
            <div className="mb-6 bg-gradient-to-br from-yellow-50/80 to-yellow-100/50 dark:from-yellow-900/20 dark:to-yellow-800/20 rounded-xl p-6 ring-1 ring-yellow-200 dark:ring-yellow-700">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Configurações de Escalação</h3>

              <div className="space-y-4">
                <div className="flex items-center">
                  <input
                    id="escalation-enabled"
                    {...register('escalationEnabled')}
                    type="checkbox"
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700"
                  />
                  <label htmlFor="escalation-enabled" className="ml-2.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                    Habilitar escalação automática
                  </label>
                </div>

                {escalationEnabled && (
                  <div className="ml-6 mt-3">
                    <label
                      htmlFor="escalationHours"
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Escalar após (horas) *
                    </label>
                    <div className="relative group/escalation w-32">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <ClockIcon className="h-4 w-4" />
                      </div>
                      <input
                        id="escalationHours"
                        {...register('escalationHours', { valueAsNumber: true })}
                        type="number"
                        min="1"
                        className={`w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ${errors.escalationHours ? 'ring-red-300 dark:ring-red-500' : 'ring-gray-300 dark:ring-gray-600'}`}
                      />
                    </div>
                    {errors.escalationHours && (
                      <p className="mt-1 text-sm text-red-600 dark:text-red-400">{errors.escalationHours.message}</p>
                    )}
                    <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                      Reclamações não resolvidas serão escaladas automaticamente
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Notification Settings */}
            <div className="mb-6 bg-gradient-to-br from-green-50/80 to-green-100/50 dark:from-green-900/20 dark:to-green-800/20 rounded-xl p-6 ring-1 ring-green-200 dark:ring-green-700">
              <div className="flex items-center gap-2.5 mb-4">
                <BellIcon className="h-5 w-5 text-green-600 dark:text-green-400" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Configurações de Notificação</h3>
              </div>

              <div className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center">
                    <input
                      id="notifyOnViolation"
                      {...register('notifyOnViolation')}
                      type="checkbox"
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700"
                    />
                    <label htmlFor="notifyOnViolation" className="ml-2.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                      Notificar quando SLA for violado
                    </label>
                  </div>

                  <div className="flex items-center">
                    <input
                      id="notifyBeforeViolation"
                      {...register('notifyBeforeViolation')}
                      type="checkbox"
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400 border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700"
                    />
                    <label htmlFor="notifyBeforeViolation" className="ml-2.5 text-xs font-medium text-gray-700 dark:text-gray-300">
                      Notificar antes da violação do SLA
                    </label>
                  </div>
                </div>

                {/* Notification Emails */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">Emails para notificação</div>
                    <button
                      type="button"
                      onClick={() => setShowEmailForm(true)}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                    >
                      + Adicionar email
                    </button>
                  </div>

                  <div className="space-y-2">
                    {emailFields.map((field, index) => (
                      <div key={field.id} className="flex items-center gap-2">
                        <div className="relative group/email flex-1">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                            <svg
                              className="h-4 w-4"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              aria-label="Email icon"
                            >
                              <title>Email icon</title>
                              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                              <polyline points="22,6 12,13 2,6"></polyline>
                            </svg>
                          </div>
                          <input
                            {...register(`notificationEmails.${index}`)}
                            type="email"
                            className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeEmail(index)}
                          className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {showEmailForm && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="relative group/newEmail flex-1">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            aria-label="Email icon"
                          >
                            <title>Email icon</title>
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                            <polyline points="22,6 12,13 2,6"></polyline>
                          </svg>
                        </div>
                        <input
                          type="email"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="novo@email.com"
                          className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white border-0 ring-gray-300 dark:ring-gray-600"
                          onKeyPress={(e) => e.key === 'Enter' && addEmail()}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={addEmail}
                        className="text-green-600 hover:text-green-700 dark:text-green-400 dark:hover:text-green-300 transition-colors p-1.5 rounded-md hover:bg-green-50 dark:hover:bg-green-900/20"
                      >
                        <CheckCircleIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowEmailForm(false)
                          setNewEmail('')
                        }}
                        className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <XMarkIcon className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-4 justify-end pt-4">
              <button
                type="button"
                onClick={() => reset()}
                disabled={!isDirty || saveMutation.isPending}
                className="inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg py-3 px-6 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed w-full"
              >
                <XMarkIcon className="h-5 w-5" />
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!isDirty || saveMutation.isPending}
                className="inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-3 px-6 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed w-full"
              >
                {saveMutation.isPending ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Salvando Configurações...
                  </div>
                ) : (
                  <>
                    <CheckCircleIcon className="h-5 w-5" />
                    Salvar Configurações SLA
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
        </div>
      </div>
    </div>
  )
}
