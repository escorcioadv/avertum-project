import { DocumentArrowUpIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { zodResolver } from '@hookform/resolvers/zod'
import type React from 'react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-hot-toast'
import { z } from 'zod'

import { useMutation } from '@tanstack/react-query'
import { Modal, ModalContent, ModalFooter } from '../../components/ui/modal'
import type { CreateComplaintRequest } from '../../types'
import { ComplaintType, ComplaintPriority } from '../../types'

// TODO: Implement internal complaint creation in complaint service
// Temporary stub until backend endpoint is implemented
const useCreateComplaint = () => {
  return useMutation<{ protocol: string; message: string }, Error, CreateComplaintRequest>({
    mutationFn: async (_data: CreateComplaintRequest) => {
      throw new Error('Internal complaint creation not implemented yet')
    },
  })
}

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
  type: z.nativeEnum(ComplaintType),
  title: z.string().max(200, 'Título deve ter no máximo 200 caracteres').optional(),
  description: z
    .string()
    .min(10, 'Descrição deve ter pelo menos 10 caracteres')
    .max(2000, 'Descrição deve ter no máximo 2000 caracteres'),
  priority: z.nativeEnum(ComplaintPriority).optional(),
  assigneeId: z.string().optional(),
})

type FormData = z.infer<typeof schema>

interface NewComplaintModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (protocol: string) => void
}

export const NewComplaintModal: React.FC<NewComplaintModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [attachments, setAttachments] = useState<File[]>([])
  const [dragActive, setDragActive] = useState(false)

  const createComplaintMutation = useCreateComplaint()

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
      type: ComplaintType.GERAL,
      title: '',
      description: '',
      priority: undefined,
      assigneeId: '',
    },
  })

  const onSubmit = async (data: FormData) => {
    const requestData: CreateComplaintRequest = {
      patientName: data.patientName,
      patientEmail: data.patientEmail || undefined,
      patientPhone: data.patientPhone || undefined,
      type: data.type || undefined,
      title: data.title || undefined,
      description: data.description,
      captchaToken: '', // TODO: Add captcha for internal creation if needed
      attachments: attachments.length > 0 ? attachments : undefined,
    }

    try {
      const result = await createComplaintMutation.mutateAsync(requestData)

      toast.success('Reclamação criada com sucesso!')

      // Reset form and close modal
      reset()
      setAttachments([])
      onClose()

      // Call success callback with protocol
      if (onSuccess && result.protocol) {
        onSuccess(result.protocol)
      }
    } catch (error) {
      console.error('Error creating complaint:', error)
      toast.error('Erro ao criar reclamação. Tente novamente.')
    }
  }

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

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const newFiles = Array.from(e.dataTransfer.files)
      setAttachments((prev) => [...prev, ...newFiles])
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files)
      setAttachments((prev) => [...prev, ...newFiles])
    }
  }

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  const handleClose = () => {
    reset()
    setAttachments([])
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Nova Reclamação" size="lg">
      <form onSubmit={handleSubmit(onSubmit)}>
        <ModalContent>
          <div className="space-y-6">
            {/* Patient Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Dados do Paciente</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="patientName" className="block text-sm font-medium text-gray-700 mb-1">
                    Nome do Paciente *
                  </label>
                  <input
                    type="text"
                    id="patientName"
                    {...register('patientName')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Nome completo do paciente"
                  />
                  {errors.patientName && (
                    <p className="mt-1 text-sm text-red-600">{errors.patientName.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="patientEmail" className="block text-sm font-medium text-gray-700 mb-1">
                    Email (opcional)
                  </label>
                  <input
                    type="email"
                    id="patientEmail"
                    {...register('patientEmail')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="email@exemplo.com"
                  />
                  {errors.patientEmail && (
                    <p className="mt-1 text-sm text-red-600">{errors.patientEmail.message}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Complaint Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Dados da Reclamação</h3>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="type" className="block text-sm font-medium text-gray-700 mb-1">
                      Tipo *
                    </label>
                    <select
                      id="type"
                      {...register('type')}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="">Selecione o tipo</option>
                      <option value={ComplaintType.ATENDIMENTO}>Atendimento</option>
                      <option value={ComplaintType.FINANCEIRO}>Financeiro</option>
                      <option value={ComplaintType.TRATAMENTO}>Tratamento</option>
                      <option value={ComplaintType.ESTRUTURA}>Estrutura</option>
                      <option value={ComplaintType.GERAL}>Geral</option>
                    </select>
                    {errors.type && (
                      <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="priority" className="block text-sm font-medium text-gray-700 mb-1">
                      Prioridade
                    </label>
                    <select
                      id="priority"
                      {...register('priority')}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="">Automática</option>
                      <option value={ComplaintPriority.BAIXA}>Baixa</option>
                      <option value={ComplaintPriority.MEDIA}>Média</option>
                      <option value={ComplaintPriority.ALTA}>Alta</option>
                      <option value={ComplaintPriority.URGENTE}>Urgente</option>
                    </select>
                    {errors.priority && (
                      <p className="mt-1 text-sm text-red-600">{errors.priority.message}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">
                    Título
                  </label>
                  <input
                    type="text"
                    id="title"
                    {...register('title')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Resumo da reclamação (opcional)"
                  />
                  {errors.title && (
                    <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                    Descrição *
                  </label>
                  <textarea
                    id="description"
                    rows={4}
                    {...register('description')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Descreva detalhadamente a reclamação..."
                  />
                  {errors.description && (
                    <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
                  )}
                </div>

                {/* File Upload */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Anexos (opcional)
                  </label>
                  <div
                    className={`relative border-2 border-dashed rounded-lg p-6 ${
                      dragActive ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300'
                    }`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                  >
                    <div className="text-center">
                      <DocumentArrowUpIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <div className="mt-4">
                        <label htmlFor="file-upload" className="cursor-pointer">
                          <span className="mt-2 block text-sm font-medium text-gray-900">
                            Arraste arquivos aqui ou{' '}
                            <span className="text-indigo-600 hover:text-indigo-500">
                              clique para selecionar
                            </span>
                          </span>
                          <input
                            id="file-upload"
                            name="file-upload"
                            type="file"
                            className="sr-only"
                            multiple
                            accept="image/*,application/pdf,.doc,.docx"
                            onChange={handleFileChange}
                          />
                        </label>
                        <p className="mt-1 text-xs text-gray-500">
                          PNG, JPG, PDF, DOC até 10MB
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Attached Files */}
                  {attachments.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <h4 className="text-sm font-medium text-gray-900">
                        Arquivos anexados ({attachments.length})
                      </h4>
                      {attachments.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-2 bg-gray-50 rounded border"
                        >
                          <div className="flex items-center">
                            <DocumentArrowUpIcon className="h-5 w-5 text-gray-400 mr-2" />
                            <span className="text-sm text-gray-700">{file.name}</span>
                            <span className="text-xs text-gray-500 ml-2">
                              ({(file.size / 1024).toFixed(1)} KB)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeAttachment(index)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <XMarkIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </ModalContent>

        <ModalFooter>
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!isValid || createComplaintMutation.isPending}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createComplaintMutation.isPending ? 'Criando...' : 'Criar Reclamação'}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  )
}