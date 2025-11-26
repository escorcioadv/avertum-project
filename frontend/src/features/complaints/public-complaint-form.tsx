import { CheckCircleIcon, DocumentArrowUpIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { zodResolver } from '@hookform/resolvers/zod'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-hot-toast'
import { z } from 'zod'

import { useCaptcha, useCreatePublicComplaint } from '../../hooks'
import type { CreateComplaintRequest } from '../../types'
import { ComplaintType } from '../../types'

// Form validation schema (Zod - padrão Avertum)
const schema = z.object({
  patientName: z
    .string()
    .min(2, 'Nome deve ter pelo menos 2 caracteres')
    .max(100, 'Nome deve ter no máximo 100 caracteres'),
  patientEmail: z
    .string()
    .email('Email inválido')
    .max(100, 'Email deve ter no máximo 100 caracteres')
    .optional()
    .or(z.literal('')),
  patientPhone: z
    .string()
    .max(20, 'Telefone deve ter no máximo 20 caracteres')
    .optional()
    .or(z.literal('')),
  type: z.nativeEnum(ComplaintType).optional(),
  title: z.string().max(200, 'Título deve ter no máximo 200 caracteres').optional(),
  description: z
    .string()
    .min(10, 'Descrição deve ter pelo menos 10 caracteres')
    .max(2000, 'Descrição deve ter no máximo 2000 caracteres'),
  captchaAnswer: z.string().min(1, 'Resposta do captcha é obrigatória'),
})

type FormData = z.infer<typeof schema>

interface PublicComplaintFormProps {
  tenantId: string
  onSuccess?: (protocol: string) => void
}

export const PublicComplaintForm: React.FC<PublicComplaintFormProps> = ({
  tenantId,
  onSuccess,
}) => {
  const [attachments, setAttachments] = useState<File[]>([])
  const [dragActive, setDragActive] = useState(false)

  const {
    captchaData,
    isLoading: captchaLoading,
    error: captchaError,
    generateCaptcha,
    verifyCaptcha,
    getCaptchaToken,
  } = useCaptcha()

  const createComplaintMutation = useCreatePublicComplaint()

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    reset,
    watch,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
    defaultValues: {
      patientName: '',
      patientEmail: '',
      patientPhone: '',
      type: undefined,
      title: '',
      description: '',
      captchaAnswer: '',
    },
  })

  // Generate captcha on mount
  useEffect(() => {
    generateCaptcha()
  }, [generateCaptcha])

  const onSubmit = async (data: FormData) => {
    // Verify captcha
    if (!verifyCaptcha(data.captchaAnswer)) {
      return
    }

    const requestData: CreateComplaintRequest = {
      patientName: data.patientName,
      patientEmail: data.patientEmail || undefined,
      patientPhone: data.patientPhone || undefined,
      type: data.type || undefined,
      title: data.title || undefined,
      description: data.description,
      captchaToken: getCaptchaToken(),
      attachments: attachments.length > 0 ? attachments : undefined,
    }

    try {
      const result = await createComplaintMutation.mutateAsync({
        data: requestData,
        tenantId,
      })

      toast.success('Reclamação enviada com sucesso!')

      if (onSuccess) {
        onSuccess(result.protocol)
      }

      // Reset form
      reset()
      setAttachments([])
      generateCaptcha()
    } catch (error: unknown) {
      console.error('Error creating complaint:', error)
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
          : 'Erro ao enviar reclamação'
      toast.error(message)
    }
  }

  // File upload handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    addFiles(files)
  }

  const addFiles = (files: File[]) => {
    const validFiles = files.filter((file) => {
      // Check file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`Arquivo "${file.name}" é muito grande (máx 10MB)`)
        return false
      }

      // Check file type
      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/gif',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ]

      if (!allowedTypes.includes(file.type)) {
        toast.error(`Tipo de arquivo "${file.name}" não permitido`)
        return false
      }

      return true
    })

    setAttachments((prev) => [...prev, ...validFiles])
  }

  const removeFile = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    const files = Array.from(e.dataTransfer.files)
    addFiles(files)
  }

  const description = watch('description', '')

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-lg p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Envie sua Reclamação</h2>
        <p className="text-gray-600">
          Preencha o formulário abaixo para registrar sua reclamação. Você receberá um protocolo
          para acompanhar o andamento.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Patient Information */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Informações do Paciente</h3>

          <div>
            <label htmlFor="patientName" className="block text-sm font-medium text-gray-700 mb-1">
              Nome Completo *
            </label>
            <input
              {...register('patientName')}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Digite seu nome completo"
            />
            {errors.patientName && (
              <p className="mt-1 text-sm text-red-600">{errors.patientName.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="patientEmail"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Email (opcional)
            </label>
            <input
              {...register('patientEmail')}
              type="email"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="seu@email.com"
            />
            {errors.patientEmail && (
              <p className="mt-1 text-sm text-red-600">{errors.patientEmail.message}</p>
            )}
          </div>
        </div>

        {/* Complaint Details */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Detalhes da Reclamação</h3>

          <div>
            <label htmlFor="type" className="block text-sm font-medium text-gray-700 mb-1">
              Tipo da Reclamação
            </label>
            <select
              {...register('type')}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">Selecione um tipo (opcional)</option>
              <option value={ComplaintType.ATENDIMENTO}>Atendimento</option>
              <option value={ComplaintType.FINANCEIRO}>Financeiro</option>
              <option value={ComplaintType.TRATAMENTO}>Tratamento</option>
              <option value={ComplaintType.ESTRUTURA}>Estrutura</option>
              <option value={ComplaintType.GERAL}>Geral</option>
            </select>
            {errors.type && <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>}
          </div>

          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
              Título da Reclamação
            </label>
            <input
              {...register('title')}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Resumo da sua reclamação (opcional)"
            />
            {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>}
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Descrição Detalhada *
            </label>
            <textarea
              {...register('description')}
              rows={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Descreva sua reclamação com o máximo de detalhes possível..."
            />
            <div className="flex justify-between mt-1">
              {errors.description ? (
                <p className="text-sm text-red-600">{errors.description.message}</p>
              ) : (
                <p className="text-sm text-gray-500">Mínimo 10 caracteres, máximo 2000</p>
              )}
              <p className="text-sm text-gray-400">{description.length}/2000</p>
            </div>
          </div>
        </div>

        {/* File Upload */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Anexos</h3>

          <button
            type="button"
            className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors w-full ${
              dragActive
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => {
              const input = document.querySelector('input[type="file"]') as HTMLInputElement | null
              input?.click()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                const input = document.querySelector('input[type="file"]') as HTMLInputElement | null
                input?.click()
              }
            }}
          >
            <DocumentArrowUpIcon className="mx-auto h-12 w-12 text-gray-400" />
            <p className="mt-2 text-sm text-gray-600">
              <label className="font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer">
                Clique para selecionar arquivos
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
              </label>{' '}
              ou arraste e solte aqui
            </p>
            <p className="text-xs text-gray-500">PNG, JPG, GIF, PDF, DOC até 10MB cada</p>
          </button>

          {attachments.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-gray-700">Arquivos selecionados:</h4>
              {attachments.map((file, index) => (
                <div
                  key={`${file.name}-${file.size}-${file.lastModified}`}
                  className="flex items-center justify-between bg-gray-50 p-3 rounded-md"
                >
                  <div className="flex items-center space-x-2">
                    <DocumentArrowUpIcon className="h-5 w-5 text-gray-400" />
                    <span className="text-sm text-gray-900">{file.name}</span>
                    <span className="text-xs text-gray-500">
                      ({(file.size / 1024 / 1024).toFixed(2)} MB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <XMarkIcon className="h-5 w-5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Captcha */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">Verificação de Segurança</h3>

          {captchaData && (
            <div className="bg-gray-50 p-4 rounded-md">
              <label
                htmlFor="captchaAnswer"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Resolva a operação: {captchaData.challenge}
              </label>
              <div className="flex items-center space-x-2">
                <input
                  {...register('captchaAnswer')}
                  type="text"
                  className="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Sua resposta"
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={generateCaptcha}
                  className="px-3 py-2 text-sm text-indigo-600 hover:text-indigo-500 border border-indigo-300 rounded-md hover:bg-indigo-50"
                >
                  Novo
                </button>
              </div>
              {(errors.captchaAnswer || captchaError) && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.captchaAnswer?.message || captchaError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="pt-4">
          <button
            type="submit"
            disabled={!isValid || createComplaintMutation.isPending || captchaLoading}
            className="w-full bg-indigo-600 text-white py-3 px-4 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {createComplaintMutation.isPending ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                Enviando...
              </div>
            ) : (
              'Enviar Reclamação'
            )}
          </button>
        </div>

        {/* Success Message */}
        {createComplaintMutation.isSuccess && (
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <CheckCircleIcon className="h-5 w-5 text-green-400" />
              <div className="ml-3">
                <h3 className="text-sm font-medium text-green-800">
                  Reclamação enviada com sucesso!
                </h3>
                <p className="mt-1 text-sm text-green-700">
                  Protocolo: {createComplaintMutation.data?.protocol}
                </p>
                <p className="mt-1 text-sm text-green-700">
                  Você pode usar este protocolo para acompanhar o andamento.
                </p>
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  )
}
