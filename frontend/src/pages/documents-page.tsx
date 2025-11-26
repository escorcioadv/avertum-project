import { DocumentTextIcon, FunnelIcon, PlusIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { TemplateLibrary } from '../features/documents'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { documentService } from '../services'
import type { DocumentStats, DocumentTemplate } from '../types'

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [mounted, setMounted] = useState(false)
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [stats, setStats] = useState<DocumentStats | null>(null)

  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'super_admin'

  useEffect(() => {
    setMounted(true)
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    try {
      const [templatesResponse, statsData] = await Promise.all([
        documentService.listTemplates({}, 1, 100),
        documentService.getDocumentStats(),
      ])
      setTemplates(templatesResponse.templates)
      setStats(statsData)
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    }
  }

  const handleCreateTemplate = () => {
    navigate('/documents/templates/new')
  }

  if (!mounted) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="flex items-center justify-center py-20">
          <div className="text-gray-500">Carregando...</div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-7xl mx-auto p-8">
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
            <div className="space-y-6 p-8">
              {/* Header */}
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Documentos / Templates</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <DocumentTextIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                        Biblioteca de Documentos
                      </h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        Gerencie templates e crie links para preenchimento
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    {stats && (
                      <>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">{stats.totalTemplates}</div>
                          <div className="text-sm text-gray-600">Templates</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">{stats.activeLinks}</div>
                          <div className="text-sm text-gray-600">Links Ativos</div>
                        </div>
                      </>
                    )}
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
                    >
                      <FunnelIcon className="h-4 w-4" />
                      Filtros
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={handleCreateTemplate}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                      >
                        <PlusIcon className="h-4 w-4" />
                        Novo Template
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Template Library Content */}
              <TemplateLibrary />
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
