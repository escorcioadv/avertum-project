import {
  ArrowLeftIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LinkGenerator } from '../features/documents'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { documentService } from '../services'
import type { DocumentLink, DocumentTemplate } from '../types'

export const CreateDocumentLinkPage: React.FC = () => {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [loading, setLoading] = useState(true)

  const loadTemplates = useCallback(async () => {
    try {
      setLoading(true)
      const response = await documentService.listTemplates({}, 1, 100)
      setTemplates(response.templates)
    } catch (error) {
      console.error('Erro ao carregar templates:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTemplates()
  }, [loadTemplates])

  const handleLinkCreated = (link: DocumentLink) => {
    // Redireciona para a página de documentos na aba de links
    navigate('/documents?tab=links', {
      state: {
        message: `Link "${link.name}" criado com sucesso!`,
        linkId: link.id
      }
    })
  }

  const handleGoBack = () => {
    navigate('/documents')
  }

  if (loading) {
    return (
      <DashboardLayout
        title="Criar Link de Documento"
        subtitle="Gerando link para compartilhamento de documentos"
      >
        <div className="flex items-center justify-center min-h-96">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent" />
          <span className="ml-3 text-gray-600">Carregando templates...</span>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout
      title="Criar Link de Documento"
      subtitle="Gerando link para compartilhamento de documentos"
    >
      <div className="max-w-4xl mx-auto">
        <LinkGenerator
          templates={templates}
          onLinkCreated={handleLinkCreated}
          onClose={handleGoBack}
        />
      </div>
    </DashboardLayout>
  )
}