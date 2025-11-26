import {
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import { yupResolver } from '@hookform/resolvers/yup'
import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'

import { usePublicComplaint } from '../../hooks'
import { ComplaintStatus, ComplaintType } from '../../types'

// Form validation schema
const schema = yup.object({
  protocol: yup
    .string()
    .required('Protocolo é obrigatório')
    .matches(/^R-\d{4}-\d{6}$/, 'Protocolo deve ter o formato R-YYYY-XXXXXX'),
})

type FormData = yup.InferType<typeof schema>

const statusConfig = {
  [ComplaintStatus.ABERTA]: {
    label: 'Aberta',
    color: 'text-blue-600 bg-blue-100',
    icon: DocumentTextIcon,
  },
  [ComplaintStatus.EM_ANALISE]: {
    label: 'Em Análise',
    color: 'text-yellow-600 bg-yellow-100',
    icon: ClockIcon,
  },
  [ComplaintStatus.RESOLVIDA]: {
    label: 'Resolvida',
    color: 'text-green-600 bg-green-100',
    icon: CheckCircleIcon,
  },
  [ComplaintStatus.ENCERRADA]: {
    label: 'Encerrada',
    color: 'text-gray-600 bg-gray-100',
    icon: CheckCircleIcon,
  },
}

const typeLabels = {
  [ComplaintType.ATENDIMENTO]: 'Atendimento',
  [ComplaintType.FINANCEIRO]: 'Financeiro',
  [ComplaintType.TRATAMENTO]: 'Tratamento',
  [ComplaintType.ESTRUTURA]: 'Estrutura',
  [ComplaintType.GERAL]: 'Geral',
}

interface PublicComplaintTrackerProps {
  initialProtocol?: string
}

export const PublicComplaintTracker: React.FC<PublicComplaintTrackerProps> = ({
  initialProtocol = '',
}) => {
  const [searchedProtocol, setSearchedProtocol] = useState(initialProtocol)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      protocol: initialProtocol,
    },
  })

  const { data: complaintData, isLoading, isError } = usePublicComplaint(searchedProtocol)

  const onSubmit = (data: FormData) => {
    setSearchedProtocol(data.protocol)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Consultar Reclamação</h2>
        <p className="text-gray-600">
          Digite o protocolo da sua reclamação para consultar o andamento.
        </p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="mb-8">
        <div className="flex space-x-4">
          <div className="flex-1">
            <label htmlFor="protocol" className="sr-only">
              Protocolo
            </label>
            <input
              {...register('protocol')}
              type="text"
              placeholder="Ex: R-2024-123456"
              className="w-full px-4 py-3 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-lg"
            />
            {errors.protocol && (
              <p className="mt-1 text-sm text-red-600">{errors.protocol.message}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-3 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <MagnifyingGlassIcon className="h-5 w-5" />
          </button>
        </div>
      </form>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Consultando protocolo...</p>
        </div>
      )}

      {/* Error State */}
      {isError && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Protocolo não encontrado</h3>
              <p className="mt-1 text-sm text-red-700">
                Verifique se o protocolo foi digitado corretamente.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Complaint Details */}
      {complaintData && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-gray-50 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">
                Protocolo: {complaintData.protocol}
              </h3>
              <div className="flex items-center space-x-3">
                {/* Status Badge */}
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusConfig[complaintData.status].color}`}
                >
                  {React.createElement(statusConfig[complaintData.status].icon, {
                    className: 'w-4 h-4 mr-1.5',
                  })}
                  {statusConfig[complaintData.status].label}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">Tipo:</span>
                <p className="text-gray-900">{typeLabels[complaintData.type] || 'Não informado'}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Criado em:</span>
                <p className="text-gray-900">{formatDate(complaintData.createdAt)}</p>
              </div>
              <div>
                <span className="font-medium text-gray-700">Última atualização:</span>
                <p className="text-gray-900">{formatDate(complaintData.updatedAt)}</p>
              </div>
            </div>

            {complaintData.title && (
              <div className="mt-4">
                <span className="font-medium text-gray-700">Título:</span>
                <p className="text-gray-900 mt-1">{complaintData.title}</p>
              </div>
            )}

            <div className="mt-4">
              <span className="font-medium text-gray-700">Descrição:</span>
              <p className="text-gray-900 mt-1 whitespace-pre-wrap">{complaintData.description}</p>
            </div>
          </div>

          {/* Timeline */}
          {complaintData.timeline && complaintData.timeline.length > 0 && (
            <div>
              <h4 className="text-lg font-medium text-gray-900 mb-4">Histórico de Ações</h4>
              <div className="space-y-4">
                {complaintData.timeline.map((item, index) => (
                  <div key={`${item.date}-${item.message.slice(0, 20)}-${index}`} className="flex">
                    <div className="flex-shrink-0">
                      <div className="flex items-center justify-center w-8 h-8 bg-indigo-100 rounded-full">
                        <div className="w-3 h-3 bg-indigo-600 rounded-full"></div>
                      </div>
                    </div>
                    <div className="ml-4 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-gray-900">{item.message}</p>
                        <p className="text-sm text-gray-500">{formatDate(item.date)}</p>
                      </div>
                      {item.type && <p className="text-xs text-gray-500 mt-1">Tipo: {item.type}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
            <div className="flex">
              <DocumentTextIcon className="h-5 w-5 text-blue-400" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">Informações Importantes</h3>
                <div className="mt-1 text-sm text-blue-700 space-y-1">
                  <p>• Guarde este protocolo para futuras consultas</p>
                  <p>• Você será notificado sobre atualizações via email (se fornecido)</p>
                  <p>• Em caso de dúvidas, entre em contato conosco informando o protocolo</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Help Section */}
      {!complaintData && !isLoading && !isError && (
        <div className="text-center py-8">
          <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            Digite um protocolo para consultar
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            O protocolo é fornecido após o envio da reclamação e tem o formato R-YYYY-XXXXXX
          </p>
        </div>
      )}
    </div>
  )
}
