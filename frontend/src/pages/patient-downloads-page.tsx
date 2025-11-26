import {
  ArrowDownTrayIcon,
  CalendarIcon,
  DocumentIcon,
  DocumentTextIcon,
  EyeIcon,
  FolderIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { apiClient } from '../services/api'

interface Document {
  id: string
  name: string
  type: 'RELATORIO' | 'COMPROVANTE' | 'RECEITA' | 'EXAME' | 'CONTRATO' | 'OUTROS'
  size: string
  format: 'PDF' | 'DOC' | 'DOCX' | 'XLS' | 'XLSX' | 'IMG'
  createdAt: string
  downloadUrl: string
  category: string
  status: string
}

const getTypeColor = (type: Document['type']) => {
  switch (type) {
    case 'RELATORIO':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300'
    case 'COMPROVANTE':
      return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300'
    case 'RECEITA':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-300'
    case 'EXAME':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-300'
    case 'CONTRATO':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300'
  }
}

const getTypeLabel = (type: Document['type']) => {
  switch (type) {
    case 'RELATORIO':
      return 'Relatório'
    case 'COMPROVANTE':
      return 'Comprovante'
    case 'RECEITA':
      return 'Receita'
    case 'EXAME':
      return 'Exame'
    case 'CONTRATO':
      return 'Contrato'
    default:
      return 'Outros'
  }
}

const getFormatIcon = (format: Document['format']) => {
  switch (format) {
    case 'PDF':
      return <DocumentIcon className="h-8 w-8 text-red-500" />
    case 'DOC':
    case 'DOCX':
      return <DocumentTextIcon className="h-8 w-8 text-blue-500" />
    case 'XLS':
    case 'XLSX':
      return <DocumentIcon className="h-8 w-8 text-green-500" />
    default:
      return <DocumentIcon className="h-8 w-8 text-gray-500" />
  }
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

export const PatientDownloadsPage: React.FC = () => {
  const { user, tenant } = useAuth()
  const [documents, setDocuments] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedType, setSelectedType] = useState<Document['type'] | 'ALL'>('ALL')
  const [selectedCategory, setSelectedCategory] = useState('ALL')

  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        setIsLoading(true)
        const response = await apiClient.get<{ documents: Document[] }>('/my/documents', {
          params: { limit: 1000 },
        })
        setDocuments(response.data.documents || [])
      } catch (error) {
        console.error('Erro ao buscar documentos:', error)
        toast.error('Erro ao carregar documentos')
        setDocuments([])
      } finally {
        setIsLoading(false)
      }
    }

    fetchDocuments()
  }, [])

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch = doc.name.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = selectedType === 'ALL' || doc.type === selectedType
    const matchesCategory = selectedCategory === 'ALL' || doc.category === selectedCategory
    return matchesSearch && matchesType && matchesCategory
  })

  const categories = Array.from(new Set(documents.map(doc => doc.category)))

  const handleDownload = async (doc: Document) => {
    try {
      toast.success(`Baixando ${doc.name}...`)

      // Download using API with authentication
      const response = await apiClient.get<Blob>(doc.downloadUrl, {
        responseType: 'blob',
      })

      // Create blob and download
      const blob = new Blob([response.data as BlobPart], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      const link = window.document.createElement('a')
      link.href = url
      link.download = doc.name.endsWith('.pdf') ? doc.name : `${doc.name}.pdf`
      window.document.body.appendChild(link)
      link.click()
      window.document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      toast.success('Download concluído!')
    } catch (error) {
      console.error('Erro ao baixar documento:', error)
      toast.error('Erro ao baixar documento. Tente novamente.')
    }
  }

  const handleView = async (doc: Document) => {
    try {
      toast.success(`Abrindo ${doc.name}...`)

      // Open in new tab with authentication
      const response = await apiClient.get<Blob>(doc.downloadUrl, {
        responseType: 'blob',
      })

      const blob = new Blob([response.data as BlobPart], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(blob)
      window.open(url, '_blank')

      // Clean up after a delay
      setTimeout(() => {
        window.URL.revokeObjectURL(url)
      }, 1000)
    } catch (error) {
      console.error('Erro ao visualizar documento:', error)
      toast.error('Erro ao visualizar documento. Tente novamente.')
    }
  }

  const downloadAll = async () => {
    if (filteredDocuments.length === 0) {
      toast.error('Nenhum documento para baixar')
      return
    }

    toast.success(`Iniciando download de ${filteredDocuments.length} documento(s)...`)

    for (const doc of filteredDocuments) {
      await handleDownload(doc)
      // Add small delay between downloads
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  }

  const actions = (
    <button
      type="button"
      onClick={downloadAll}
      disabled={filteredDocuments.length === 0 || isLoading}
      className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
    >
      <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
      Baixar Todos
    </button>
  )

  return (
    <DashboardLayout
      title="Downloads"
      subtitle={`Seus documentos e relatórios • ${tenant?.name}`}
      actions={actions}
    >
      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <div className="bg-white dark:bg-gray-800 shadow-xl rounded-lg mx-4 sm:mx-6 lg:mx-8">
          <div className="p-8 space-y-8">
            {isLoading ? (
              <div className="flex justify-center items-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <>
                {/* Estatísticas */}
                <div className="col-span-1 md:col-span-2">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Resumo
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <div className="flex items-center">
                        <FolderIcon className="h-6 w-6 text-blue-500 mr-3" />
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            Total de Documentos
                          </p>
                          <p className="text-lg font-bold text-blue-600">{documents.length}</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <div className="flex items-center">
                        <DocumentIcon className="h-6 w-6 text-green-500 mr-3" />
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            Relatórios
                          </p>
                          <p className="text-lg font-bold text-green-600">
                            {documents.filter(d => d.type === 'RELATORIO').length}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <div className="flex items-center">
                        <DocumentTextIcon className="h-6 w-6 text-purple-500 mr-3" />
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            Receitas
                          </p>
                          <p className="text-lg font-bold text-purple-600">
                            {documents.filter(d => d.type === 'RECEITA').length}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <div className="flex items-center">
                        <CalendarIcon className="h-6 w-6 text-orange-500 mr-3" />
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            Este Mês
                          </p>
                          <p className="text-lg font-bold text-orange-600">
                            {documents.filter(d =>
                              new Date(d.createdAt).getMonth() === new Date().getMonth()
                            ).length}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Filtros */}
                <div className="col-span-1 md:col-span-2">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Filtros
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Busca */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Buscar documento
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 pl-10 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Digite o nome do documento..."
                        />
                        <MagnifyingGlassIcon className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      </div>
                    </div>

                    {/* Tipo */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Tipo de documento
                      </label>
                      <select
                        value={selectedType}
                        onChange={(e) => setSelectedType(e.target.value as Document['type'] | 'ALL')}
                        className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="ALL">Todos os tipos</option>
                        <option value="RELATORIO">Relatórios</option>
                        <option value="COMPROVANTE">Comprovantes</option>
                        <option value="RECEITA">Receitas</option>
                        <option value="EXAME">Exames</option>
                        <option value="CONTRATO">Contratos</option>
                        <option value="OUTROS">Outros</option>
                      </select>
                    </div>

                    {/* Categoria */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Categoria
                      </label>
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="mt-1 block w-full border border-gray-300 dark:border-gray-600 rounded-md px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="ALL">Todas as categorias</option>
                        {categories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Lista de Documentos */}
                <div className="col-span-1 md:col-span-2">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Documentos Disponíveis ({filteredDocuments.length})
                  </h2>

                  {filteredDocuments.length === 0 ? (
                    <div className="text-center py-12">
                      <FolderIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                        Nenhum documento encontrado
                      </h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        {documents.length === 0
                          ? 'Você ainda não possui documentos disponíveis.'
                          : 'Tente ajustar os filtros para encontrar seus documentos.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredDocuments.map((document) => (
                        <div
                          key={document.id}
                          className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6 flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-4">
                            {/* Ícone do formato */}
                            <div className="flex-shrink-0">
                              {getFormatIcon(document.format)}
                            </div>

                            {/* Informações do documento */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2 mb-1">
                                <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                  {document.name}
                                </h3>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getTypeColor(document.type)}`}>
                                  {getTypeLabel(document.type)}
                                </span>
                              </div>
                              <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                                <span>{document.size}</span>
                                <span>•</span>
                                <span>{document.format}</span>
                                <span>•</span>
                                <span>{formatDate(document.createdAt)}</span>
                                <span>•</span>
                                <span className="text-blue-600 dark:text-blue-400">{document.category}</span>
                              </div>
                            </div>
                          </div>

                          {/* Ações */}
                          <div className="flex items-center space-x-2">
                            <button
                              type="button"
                              onClick={() => handleView(document)}
                              className="inline-flex items-center px-3 py-1 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600"
                              title="Visualizar documento"
                            >
                              <EyeIcon className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(document)}
                              className="inline-flex items-center px-3 py-1 border border-transparent rounded-md text-sm text-white bg-blue-600 hover:bg-blue-700"
                              title="Baixar documento"
                            >
                              <ArrowDownTrayIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Informações Adicionais */}
                <div className="col-span-1 md:col-span-2">
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                    <h3 className="text-base font-medium text-blue-900 dark:text-blue-100 mb-3">
                      Informações sobre Downloads
                    </h3>
                    <div className="space-y-2 text-sm text-blue-700 dark:text-blue-300">
                      <p>• Os documentos ficam disponíveis por 90 dias após a geração</p>
                      <p>• Relatórios são atualizados automaticamente após consultas</p>
                      <p>• Comprovantes de pagamento são gerados em até 24 horas</p>
                      <p>• Em caso de problemas, entre em contato conosco</p>
                    </div>
                    <div className="mt-4 pt-4 border-t border-blue-200 dark:border-blue-800">
                      <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                        Precisa de ajuda?
                      </h4>
                      <div className="space-y-1 text-sm text-blue-600 dark:text-blue-400">
                        <p>📞 (11) 3456-7890</p>
                        <p>📧 suporte@{tenant?.name?.toLowerCase().replace(' ', '')}.com.br</p>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
