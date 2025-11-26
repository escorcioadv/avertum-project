/**
 * Dashboard de Privacidade e LGPD
 * Visão geral do status de compliance e atividades de privacidade
 */

import {
  Activity,
  AlertTriangle,
  CheckCircle,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Badge } from '../../../components/ui/badge'
import { Button } from '../../../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../components/ui/card'
import { Progress } from '../../../components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs'

import { usePrivacy } from '../hooks/use-privacy'
import {
  ConsentType,
  DATA_CATEGORY_LABELS,
  EXPORT_STATUS_COLORS,
  ExportRequestStatus,
} from '../types'
import { ConsentModal } from './consent-modal'

export function PrivacyDashboard() {
  const privacyData = usePrivacy()
  const {
    dashboardData,
    loading,
    error,
    refreshComplianceReport,
    downloadExportFile,
    formatFileSize,
    formatRelativeDate,
  } = privacyData

  // Explicitly type cast to avoid type inference issues
  const complianceReport = privacyData.complianceReport as any
  const consents = (privacyData.consents || []) as any[]
  const exportRequests = (privacyData.exportRequests || []) as any[]

  const [showConsentModal, setShowConsentModal] = useState(false)
  const [selectedConsentType, setSelectedConsentType] = useState<ConsentType>(
    ConsentType.PRIVACY_POLICY
  )

  if (loading && !complianceReport) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Carregando dashboard...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center p-8">
        <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">Erro ao carregar dados</h3>
        <p className="text-gray-600 mb-4">{error}</p>
        <Button onClick={() => refreshComplianceReport()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Tentar novamente
        </Button>
      </div>
    )
  }

  const getComplianceColor = (score: number) => {
    if (score >= 90) return 'text-green-600'
    if (score >= 70) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getComplianceStatus = (score: number) => {
    if (score >= 90) return 'Excelente'
    if (score >= 70) return 'Bom'
    if (score >= 50) return 'Regular'
    return 'Crítico'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Privacidade & LGPD</h1>
          <p className="text-gray-600">
            Gerencie consentimentos, políticas de retenção e compliance
          </p>
        </div>
        <Button onClick={() => refreshComplianceReport()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Compliance Score */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Score de Compliance
              </CardTitle>
              <CardDescription>
                Avaliação geral do status de conformidade com a LGPD
              </CardDescription>
            </div>
            <div className="text-right">
              <div
                className={`text-3xl font-bold ${getComplianceColor(dashboardData.complianceScore)}`}
              >
                {dashboardData.complianceScore}%
              </div>
              <div className="text-sm text-gray-500">
                {getComplianceStatus(dashboardData.complianceScore)}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={dashboardData.complianceScore} className="w-full h-3" />
          <div className="flex justify-between text-xs text-gray-500 mt-2">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </CardContent>
      </Card>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Consentimentos Ativos</p>
                <p className="text-2xl font-bold text-gray-900">
                  {dashboardData.statistics.consents.active}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Download className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Exportações Pendentes</p>
                <p className="text-2xl font-bold text-gray-900">
                  {dashboardData.statistics.exports.pending}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Políticas Ativas</p>
                <p className="text-2xl font-bold text-gray-900">
                  {dashboardData.statistics.policies.active}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <Users className="h-8 w-8 text-orange-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Titulares de Dados</p>
                <p className="text-2xl font-bold text-gray-900">
                  {complianceReport?.dataSubjects?.totalUsers || 0}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Tabs */}
      <Tabs defaultValue="consents" className="space-y-4">
        <TabsList>
          <TabsTrigger value="consents">Consentimentos</TabsTrigger>
          <TabsTrigger value="exports">Exportações</TabsTrigger>
          <TabsTrigger value="policies">Políticas</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
        </TabsList>

        {/* Consents Tab */}
        <TabsContent value="consents">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Consentimentos</CardTitle>
                  <CardDescription>
                    Gerencie consentimentos dos usuários e pacientes
                  </CardDescription>
                </div>
                <Button
                  onClick={() => {
                    setSelectedConsentType(ConsentType.PRIVACY_POLICY)
                    setShowConsentModal(true)
                  }}
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Novo Consentimento
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {consents.length === 0 ? (
                <div className="text-center py-8">
                  <Eye className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900">Nenhum consentimento</h3>
                  <p className="text-gray-500">Registre o primeiro consentimento</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {consents.slice(0, 5).map((consent: any) => (
                    <div
                      key={consent.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-2 h-2 rounded-full ${consent.revokedAt ? 'bg-red-500' : 'bg-green-500'}`}
                        />
                        <div>
                          <p className="font-medium">{consent.consentType}</p>
                          <p className="text-sm text-gray-500">
                            {formatRelativeDate(consent.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Badge variant={consent.revokedAt ? 'destructive' : 'default'}>
                        {consent.revokedAt ? 'Revogado' : 'Ativo'}
                      </Badge>
                    </div>
                  ))}
                  {consents.length > 5 && (
                    <p className="text-sm text-gray-500 text-center">
                      E mais {consents.length - 5} consentimentos...
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Exports Tab */}
        <TabsContent value="exports">
          <Card>
            <CardHeader>
              <CardTitle>Solicitações de Exportação</CardTitle>
              <CardDescription>Acompanhe solicitações de exportação de dados</CardDescription>
            </CardHeader>
            <CardContent>
              {exportRequests.length === 0 ? (
                <div className="text-center py-8">
                  <Download className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900">Nenhuma exportação</h3>
                  <p className="text-gray-500">Não há solicitações de exportação</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {exportRequests.slice(0, 5).map((request: any) => (
                    <div
                      key={request.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-3">
                          <Badge
                            variant="outline"
                            className={`text-${EXPORT_STATUS_COLORS[request.status as keyof typeof EXPORT_STATUS_COLORS]}-600 border-${EXPORT_STATUS_COLORS[request.status as keyof typeof EXPORT_STATUS_COLORS]}-600`}
                          >
                            {request.status}
                          </Badge>
                          <span className="font-medium">{request.requesterName}</span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          {request.dataCategories
                            .map((cat: any) => DATA_CATEGORY_LABELS[cat as keyof typeof DATA_CATEGORY_LABELS] || cat)
                            .join(', ')}
                        </p>
                        <p className="text-xs text-gray-400">
                          Solicitado {formatRelativeDate(request.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        {request.fileSize && (
                          <span className="text-sm text-gray-500">
                            {formatFileSize(request.fileSize)}
                          </span>
                        )}
                        {request.status === ExportRequestStatus.COMPLETED && request.fileUrl && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (request.fileUrl) {
                                downloadExportFile(request.fileUrl, `export-${request.id}.zip`)
                              }
                            }}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Policies Tab */}
        <TabsContent value="policies">
          <Card>
            <CardHeader>
              <CardTitle>Políticas de Retenção</CardTitle>
              <CardDescription>Configure políticas de retenção de dados</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900">Em desenvolvimento</h3>
                <p className="text-gray-500">Interface de políticas em breve</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Compliance Tab */}
        <TabsContent value="compliance">
          <Card>
            <CardHeader>
              <CardTitle>Relatório de Compliance</CardTitle>
              <CardDescription>Visão detalhada do status de conformidade</CardDescription>
            </CardHeader>
            <CardContent>
              {complianceReport ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="font-semibold">Consentimentos</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total</span>
                        <span>{complianceReport.totalConsents}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Ativos</span>
                        <span className="text-green-600">{complianceReport.activeConsents}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Revogados</span>
                        <span className="text-red-600">{complianceReport.revokedConsents}</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold">Exportações</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total</span>
                        <span>{complianceReport.exportRequests.total}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Concluídas</span>
                        <span className="text-green-600">
                          {complianceReport.exportRequests.completed}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Pendentes</span>
                        <span className="text-yellow-600">
                          {complianceReport.exportRequests.pending}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold">Anonimizações</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total</span>
                        <span>{complianceReport.anonymizationLogs.total}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Último mês</span>
                        <span className="text-blue-600">
                          {complianceReport.anonymizationLogs.lastMonth}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="font-semibold">Dados</h4>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Usuários</span>
                        <span>{complianceReport.dataSubjects?.totalUsers || 0}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Pacientes</span>
                        <span>{complianceReport.dataSubjects?.totalPatients || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Activity className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900">Carregando relatório</h3>
                  <p className="text-gray-500">Aguarde...</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Consent Modal */}
      <ConsentModal
        isOpen={showConsentModal}
        onClose={() => setShowConsentModal(false)}
        consentType={selectedConsentType}
        onAccept={async (data) => {
          // Handle consent creation
          console.log('Consent accepted:', data)
        }}
      />
    </div>
  )
}
