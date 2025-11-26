import {
  ArrowRightIcon,
  ChatBubbleLeftIcon,
  DocumentArrowUpIcon,
  PaperAirplaneIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import { yupResolver } from '@hookform/resolvers/yup'
import type React from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-hot-toast'
import * as yup from 'yup'

import { useAddComplaintAction } from '../../hooks'
import {
  ActionType,
  type ComplaintActionRequest,
  ComplaintPriority,
  ComplaintStatus,
} from '../../types'

const schema = yup.object({
  type: yup
    .string()
    .oneOf(Object.values(ActionType), 'Tipo de ação inválido')
    .required('Tipo de ação é obrigatório'),
  message: yup.string().max(1000, 'Mensagem deve ter no máximo 1000 caracteres'),
  newStatus: yup.string().when('type', ([type], schema) => {
    return type === ActionType.STATUS_CHANGE
      ? schema.required('Status é obrigatório para mudança de status')
      : schema.notRequired()
  }),
  newPriority: yup.string().when('type', ([type], schema) => {
    return type === ActionType.STATUS_CHANGE ? schema.notRequired() : schema.notRequired()
  }),
  assigneeId: yup.string().when('type', ([type], schema) => {
    return type === ActionType.ASSIGNMENT
      ? schema.required('Responsável é obrigatório para atribuição')
      : schema.notRequired()
  }),
})

type FormData = yup.InferType<typeof schema>

interface AddActionFormProps {
  complaintId: string
  currentStatus: ComplaintStatus
  currentPriority: ComplaintPriority
  onSuccess?: () => void
}

const actionTypes = [
  {
    value: ActionType.COMMENT,
    label: 'Comentário',
    icon: ChatBubbleLeftIcon,
    description: 'Adicionar um comentário ou observação',
  },
  {
    value: ActionType.STATUS_CHANGE,
    label: 'Mudança de Status',
    icon: ArrowRightIcon,
    description: 'Alterar o status da reclamação',
  },
  {
    value: ActionType.ASSIGNMENT,
    label: 'Atribuição',
    icon: UserIcon,
    description: 'Atribuir a reclamação a um responsável',
  },
  {
    value: ActionType.ATTACHMENT,
    label: 'Anexo',
    icon: DocumentArrowUpIcon,
    description: 'Adicionar documentos ou arquivos',
  },
]

const statusOptions = [
  { value: ComplaintStatus.ABERTA, label: 'Aberta' },
  { value: ComplaintStatus.EM_ANALISE, label: 'Em Análise' },
  { value: ComplaintStatus.RESOLVIDA, label: 'Resolvida' },
  { value: ComplaintStatus.ENCERRADA, label: 'Encerrada' },
]

const priorityOptions = [
  { value: ComplaintPriority.BAIXA, label: 'Baixa' },
  { value: ComplaintPriority.MEDIA, label: 'Média' },
  { value: ComplaintPriority.ALTA, label: 'Alta' },
  { value: ComplaintPriority.URGENTE, label: 'Urgente' },
]

// Mock users - in real app this would come from an API
const mockUsers = [
  { id: '1', name: 'João Silva' },
  { id: '2', name: 'Maria Santos' },
  { id: '3', name: 'Pedro Oliveira' },
]

export const AddActionForm: React.FC<AddActionFormProps> = ({
  complaintId,
  currentStatus,
  currentPriority,
  onSuccess,
}) => {
  const [isExpanded, setIsExpanded] = useState(false)

  const addActionMutation = useAddComplaintAction()

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
    reset,
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      type: ActionType.COMMENT,
      newStatus: currentStatus,
      newPriority: currentPriority,
    },
    mode: 'onChange',
  })

  const selectedType = watch('type')
  const message = watch('message', '')

  const onSubmit = async (data: FormData) => {
    try {
      const actionData: ComplaintActionRequest = {
        type: data.type as ActionType,
        message: data.message || undefined,
        details: {},
      }

      // Add type-specific details
      if (data.type === ActionType.STATUS_CHANGE) {
        actionData.details = {
          ...actionData.details,
          oldStatus: currentStatus,
          newStatus: data.newStatus,
        }

        if (data.newPriority && data.newPriority !== currentPriority) {
          actionData.details.oldPriority = currentPriority
          actionData.details.newPriority = data.newPriority
        }
      }

      if (data.type === ActionType.ASSIGNMENT && data.assigneeId) {
        const assignee = mockUsers.find((u) => u.id === data.assigneeId)
        actionData.details = {
          ...actionData.details,
          assigneeId: data.assigneeId,
          assigneeName: assignee?.name || 'Usuário',
        }
      }

      await addActionMutation.mutateAsync({
        complaintId,
        action: actionData,
      })

      toast.success('Ação adicionada com sucesso!')
      reset()
      setIsExpanded(false)

      if (onSuccess) {
        onSuccess()
      }
    } catch (error: unknown) {
      console.error('Error adding action:', error)
      const message =
        error &&
        typeof error === 'object' &&
        'response' in error &&
        error.response &&
        typeof error.response === 'object' &&
        'data' in error.response &&
        error.response.data &&
        typeof error.response.data === 'object' &&
        'error' in error.response.data &&
        typeof error.response.data.error === 'string'
          ? error.response.data.error
          : 'Erro ao adicionar ação'
      toast.error(message)
    }
  }

  const selectedActionType = actionTypes.find((at) => at.value === selectedType)

  return (
    <div className="bg-white border border-gray-200 rounded-lg">
      {/* Header */}
      <button
        type="button"
        className="w-full px-4 py-3 border-b border-gray-200 cursor-pointer hover:bg-gray-50 transition-colors text-left"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <PaperAirplaneIcon className="h-5 w-5 text-gray-500" />
            <h3 className="text-lg font-medium text-gray-900">Adicionar Ação</h3>
          </div>
          <svg
            className={`w-5 h-5 transform transition-transform text-gray-400 ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <title>{isExpanded ? 'Collapse form' : 'Expand form'}</title>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Form */}
      {isExpanded && (
        <form onSubmit={handleSubmit(onSubmit)} className="p-4 space-y-4">
          {/* Action Type Selection */}
          <div>
            <fieldset>
              <legend className="block text-sm font-medium text-gray-700 mb-3">Tipo de Ação</legend>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {actionTypes.map((type) => (
                  <label
                    key={type.value}
                    className={`
                    relative flex cursor-pointer rounded-lg border p-4 hover:bg-gray-50 transition-colors
                    ${
                      selectedType === type.value
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-300'
                    }
                  `}
                  >
                    <input
                      {...register('type')}
                      type="radio"
                      value={type.value}
                      className="sr-only"
                    />
                    <div className="flex items-start">
                      <type.icon
                        className={`
                      h-6 w-6 mt-0.5 mr-3
                      ${selectedType === type.value ? 'text-indigo-600' : 'text-gray-400'}
                    `}
                      />
                      <div>
                        <p
                          className={`
                        text-sm font-medium
                        ${selectedType === type.value ? 'text-indigo-900' : 'text-gray-900'}
                      `}
                        >
                          {type.label}
                        </p>
                        <p
                          className={`
                        text-xs mt-1
                        ${selectedType === type.value ? 'text-indigo-700' : 'text-gray-500'}
                      `}
                        >
                          {type.description}
                        </p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
              {errors.type && <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>}
            </fieldset>
          </div>

          {/* Status Change Fields */}
          {selectedType === ActionType.STATUS_CHANGE && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="newStatus" className="block text-sm font-medium text-gray-700 mb-1">
                  Novo Status *
                </label>
                <select
                  {...register('newStatus')}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {errors.newStatus && (
                  <p className="mt-1 text-sm text-red-600">{errors.newStatus.message}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="newPriority"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Nova Prioridade (opcional)
                </label>
                <select
                  {...register('newPriority')}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {priorityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Assignment Fields */}
          {selectedType === ActionType.ASSIGNMENT && (
            <div>
              <label htmlFor="assigneeId" className="block text-sm font-medium text-gray-700 mb-1">
                Responsável *
              </label>
              <select
                {...register('assigneeId')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="">Selecione um responsável</option>
                {mockUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
              {errors.assigneeId && (
                <p className="mt-1 text-sm text-red-600">{errors.assigneeId.message}</p>
              )}
            </div>
          )}

          {/* Message */}
          <div>
            <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
              {selectedActionType?.label === 'Comentário'
                ? 'Comentário *'
                : 'Observações (opcional)'}
            </label>
            <textarea
              {...register('message')}
              rows={4}
              placeholder={
                selectedActionType?.value === ActionType.COMMENT
                  ? 'Digite seu comentário...'
                  : 'Adicione observações sobre esta ação...'
              }
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            />
            <div className="flex justify-between mt-1">
              {errors.message ? (
                <p className="text-sm text-red-600">{errors.message.message || 'Campo obrigatório'}</p>
              ) : (
                <p className="text-sm text-gray-500">
                  {selectedActionType?.value === ActionType.COMMENT ? 'Obrigatório' : 'Opcional'}
                </p>
              )}
              <p className="text-sm text-gray-400">{(message || '').length}/1000</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => {
                reset()
                setIsExpanded(false)
              }}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={!isValid || addActionMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {addActionMutation.isPending ? (
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Adicionando...
                </div>
              ) : (
                'Adicionar Ação'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
