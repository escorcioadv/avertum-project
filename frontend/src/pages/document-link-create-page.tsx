import { ArrowLeftIcon, LinkIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { LinkGenerator } from '../features/documents'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { documentService } from '../services'
import type { DocumentLink, DocumentTemplate } from '../types'

export const DocumentLinkCreatePage: React.FC = () => {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadTemplates()
  }, [])

  const loadTemplates = async () => {
    try {
      setLoading(true)
      const response = await documentService.listTemplates({}, 1, 100)
      setTemplates(response.templates)
    } catch (error) {
      console.error('Erro ao carregar templates:', error)
      toast.error('Erro ao carregar templates')
    } finally {
      setLoading(false)
    }
  }

  const handleLinkCreated = (link: DocumentLink) => {
    toast.success('Link criado com sucesso!')
    navigate('/documents')
  }

  const handleBack = () => {
    navigate('/documents')
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeftIcon className="h-5 w-5" />
              Voltar
            </button>
            <div>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
                  <LinkIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Criar Link de Documento</h1>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Gere um link único para compartilhar com pacientes
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <LinkGenerator
              templates={templates}
              onLinkCreated={handleLinkCreated}
              onClose={handleBack}
            />
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
