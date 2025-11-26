import {
  ChevronDownIcon,
  DocumentIcon,
  PlusIcon,
  TrashIcon,
  TagIcon,
  ChatBubbleBottomCenterTextIcon,
  CheckCircleIcon,
  PencilSquareIcon,
  ListBulletIcon,
  ChatBubbleLeftRightIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useId, useState } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { documentService } from '../services'
import type { CreateTemplateRequest, DocumentField } from '../types'
import { DocumentFieldType } from '../types/document'

const fieldTypes = [
  { value: 'text', label: 'Texto' },
  { value: 'number', label: 'Número' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Telefone' },
  { value: 'date', label: 'Data' },
  { value: 'select', label: 'Seleção' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'textarea', label: 'Área de texto' },
] as const

// Tipo compatível com o backend
interface BackendDocumentField {
  name: string
  type: 'text' | 'number' | 'email' | 'phone' | 'date' | 'select' | 'checkbox' | 'textarea'
  label: string
  required: boolean
  placeholder?: string
  options?: string[]
  defaultValue?: string
  position?: {
    page: number
    x: number
    y: number
    width: number
    height: number
  }
}

const categories = [
  'Contrato de Prestação de Serviços',
  'Termo de Consentimento Livre e Esclarecido',
  'Contrato de Ortodontia',
  'Termo de Responsabilidade',
  'Aditivo Contratual',
  'Procuração',
  'Autorização de Tratamento',
  'Plano de Tratamento',
  'Outro',
]

export const NewTemplatePage: React.FC = () => {
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: '',
    customCategory: '',
  })
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fields, setFields] = useState<Omit<DocumentField, 'id'>[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdTemplate, setCreatedTemplate] = useState<{id: string, name: string} | null>(null)

  // IDs para acessibilidade
  const nameId = useId()
  const descriptionId = useId()
  const categoryId = useId()
  const customCategoryId = useId()
  const fileId = useId()

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      setSelectedFile(file)
    } else {
      toast.error('Por favor, selecione um arquivo PDF válido')
      event.target.value = ''
    }
  }

  const addField = () => {
    const newField: Omit<DocumentField, 'id'> = {
      name: `campo_${fields.length + 1}`,
      label: '',
      type: 'text' as any,
      required: false,
      placeholder: '',
      options: [],
      position: { x: 0, y: 0 },
    }
    setFields([...fields, newField])
  }

  const updateField = (index: number, updates: Partial<Omit<DocumentField, 'id'>>) => {
    const updatedFields = fields.map((field, i) => (i === index ? { ...field, ...updates } : field))
    setFields(updatedFields)
  }

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index))
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!selectedFile) {
      toast.error('Por favor, selecione um arquivo PDF')
      return
    }

    if (!formData.name.trim()) {
      toast.error('Nome do template é obrigatório')
      return
    }

    const category =
      formData.category === 'Outro' ? formData.customCategory.trim() : formData.category

    if (!category) {
      toast.error('Categoria é obrigatória')
      return
    }

    setIsSubmitting(true)

    try {
      // Converter campos para o formato do backend
      const backendFields: BackendDocumentField[] = fields
        .filter((field) => field.label.trim() !== '')
        .map((field) => ({
          name: field.name,
          type: field.type as BackendDocumentField['type'],
          label: field.label,
          required: field.required,
          placeholder: field.placeholder || undefined,
          options: field.options && field.options.length > 0 ? field.options : undefined,
          position: {
            page: 1,
            x: field.position.x,
            y: field.position.y,
            width: field.position.width || 100,
            height: field.position.height || 20,
          },
        }))

      const createRequest: CreateTemplateRequest = {
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        category,
        file: selectedFile,
        fields: backendFields as any,
      }

      const result = await documentService.createTemplate(createRequest)

      setCreatedTemplate({
        id: result.id || String(Date.now()),
        name: formData.name.trim()
      })
      toast.success('Template criado com sucesso!')
    } catch (error) {
      console.error('Erro ao criar template:', error)
      toast.error('Erro ao criar template. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    navigate('/documents')
  }

  if (createdTemplate) {
    return (
      <DashboardLayout
        title="Template Criado com Sucesso!"
        subtitle="Seu template foi criado e está disponível na biblioteca"
      >
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
                <CheckCircleIcon className="h-8 w-8 text-green-600" />
              </div>

              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
                Template Criado!
              </h2>

              <p className="text-gray-600 dark:text-gray-400 mb-8">
                O template {createdTemplate.name} foi criado com sucesso e está disponível na biblioteca de templates.
              </p>

              {/* Template Details */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 mb-8 text-left">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Detalhes do template:</h3>
                <div className="space-y-3 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span className="font-medium">Nome:</span>
                    <span>{formData.name}</span>
                  </div>
                  {formData.description && (
                    <div className="flex justify-between">
                      <span className="font-medium">Descrição:</span>
                      <span>{formData.description}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="font-medium">Categoria:</span>
                    <span>{formData.category === 'Outro' ? formData.customCategory : formData.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Arquivo:</span>
                    <span className="text-green-600 dark:text-green-400">✓ PDF carregado com sucesso</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Campos:</span>
                    <span>{fields.length} campo(s) configurado(s)</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleCancel}
                  className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors"
                >
                  Voltar para Documentos
                </button>
                <button
                  onClick={() => {
                    setCreatedTemplate(null)
                    setFormData({
                      name: '',
                      description: '',
                      category: '',
                      customCategory: '',
                    })
                    setSelectedFile(null)
                    setFields([])
                  }}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
                >
                  Criar Novo Template
                </button>
              </div>
            </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title="Criar Novo Template"
      subtitle="Configure um novo template de documento para sua clínica"
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8">

          <div className="space-y-8">
            {/* Nome do Template */}
            <div>
              <label
                htmlFor={nameId}
                className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
              >
                Nome do template *
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                  <TagIcon className="h-4 w-4" />
                </div>
                <input
                  id={nameId}
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Ex: Contrato de Prestação de Serviços Odontológicos"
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
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                  placeholder="Descrição opcional do template..."
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Categoria */}
              <div>
                <label
                  className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                >
                  Categoria *
                </label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => handleInputChange('category', value)}
                  disabled={isSubmitting}
                >
                  <SelectTrigger
                    icon={<DocumentIcon className="h-4 w-4" />}
                  >
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Categoria Customizada - se necessário */}
              {formData.category === 'Outro' && (
                <div>
                  <label
                    htmlFor={customCategoryId}
                    className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                  >
                    Nome da categoria *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                      <TagIcon className="h-4 w-4" />
                    </div>
                    <input
                      id={customCategoryId}
                      type="text"
                      value={formData.customCategory}
                      onChange={(e) => handleInputChange('customCategory', e.target.value)}
                      disabled={isSubmitting}
                      className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                      placeholder="Digite o nome da categoria"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Upload PDF */}
            <div>
              <label htmlFor={fileId} className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                Arquivo PDF *
              </label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-gray-600 border-dashed rounded-lg hover:border-gray-400 dark:hover:border-gray-500 transition-colors">
                <div className="space-y-1 text-center">
                  <DocumentIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" />
                  <div className="flex text-sm text-gray-600 dark:text-gray-400">
                    <label
                      htmlFor={fileId}
                      className="relative cursor-pointer bg-white dark:bg-gray-700 rounded-md font-medium text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500"
                    >
                      <span>Upload de arquivo</span>
                      <input
                        id={fileId}
                        type="file"
                        accept=".pdf"
                        onChange={handleFileChange}
                        className="sr-only"
                        required
                      />
                    </label>
                    <p className="pl-1">ou arraste e solte</p>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">PDF até 10MB</p>
                  {selectedFile && (
                    <p className="text-sm text-green-600 dark:text-green-400 font-medium">{selectedFile.name}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Form Fields Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">
                  Campos do formulário (opcional)
                </label>
                <button
                  type="button"
                  onClick={addField}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <PlusIcon className="h-4 w-4" />
                  Adicionar Campo
                </button>
              </div>

              {fields.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <DocumentIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600 mb-2" />
                  <p>Nenhum campo adicionado ainda</p>
                  <p className="text-sm">Os campos também podem ser extraídos automaticamente do PDF</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {fields.map((field, index) => (
                    <div key={index} className="p-4 border border-gray-200 dark:border-gray-600 rounded-lg space-y-3 bg-gray-50 dark:bg-gray-700/50">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Campo {index + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeField(index)}
                          className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                            Nome do campo
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                              <TagIcon className="h-4 w-4" />
                            </div>
                            <input
                              type="text"
                              value={field.name}
                              onChange={(e) => updateField(index, { name: e.target.value })}
                              placeholder="nome_do_campo"
                              className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                            Label
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                              <PencilSquareIcon className="h-4 w-4" />
                            </div>
                            <input
                              type="text"
                              value={field.label}
                              onChange={(e) => updateField(index, { label: e.target.value })}
                              placeholder="Nome completo"
                              className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                            Tipo
                          </label>
                          <Select
                            value={field.type}
                            onValueChange={(value: any) => updateField(index, { type: value })}
                          >
                            <SelectTrigger
                              className="w-full text-sm ring-1 ring-gray-300 focus:ring-2 focus:ring-blue-500"
                              icon={<ListBulletIcon className="h-4 w-4" />}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {fieldTypes.map((type) => (
                                <SelectItem key={type.value} value={type.value}>
                                  {type.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                            Placeholder
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500">
                              <ChatBubbleLeftRightIcon className="h-4 w-4" />
                            </div>
                            <input
                              type="text"
                              value={field.placeholder || ''}
                              onChange={(e) => updateField(index, { placeholder: e.target.value })}
                              placeholder="Digite seu nome completo"
                              className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                            />
                          </div>
                        </div>

                        <div className="md:col-span-2">
                          <label className="flex items-center">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) => updateField(index, { required: e.target.checked })}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">Campo obrigatório</span>
                          </label>
                        </div>

                        {field.type === DocumentFieldType.SELECT && (
                          <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                              Opções (uma por linha)
                            </label>
                            <div className="relative">
                              <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none text-gray-500">
                                <ListBulletIcon className="h-4 w-4" />
                              </div>
                              <textarea
                                rows={4}
                                value={field.options?.join('\n') || ''}
                                onChange={(e) =>
                                  updateField(index, {
                                    options: e.target.value.split('\n').filter((opt) => opt.trim()),
                                  })
                                }
                                placeholder="Opção 1&#10;Opção 2&#10;Opção 3"
                                className="w-full rounded-lg placeholder-gray-400 ring-1 focus:ring-2 focus:ring-blue-500 focus:outline-none transition pl-10 pr-4 py-2.5 text-sm bg-white text-gray-900 ring-gray-300 border-0"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex justify-end space-x-4 mt-10 pt-4 dark:border-gray-600">
            <button
              onClick={handleCancel}
              disabled={isSubmitting}
              className="px-6 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors w-full flex justify-center items-center"
            >
              Cancelar
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !selectedFile || !formData.name.trim()}
              className="px-8 py-3 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors w-full"
            >
              {isSubmitting ? (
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
                  Criar Template
                </>
              )}
            </button>
          </div>
      </div>
    </DashboardLayout>
  )
}