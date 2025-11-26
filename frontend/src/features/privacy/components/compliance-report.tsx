/**
 * Relatório de Compliance LGPD
 * Componente detalhado para visualização e exportação de relatórios de conformidade
 */

import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Database,
  Download,
  FileText,
  RefreshCw,
  Shield,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs'

import { usePrivacy } from '../hooks/use-privacy'
import { CONSENT_TYPE_LABELS, ConsentType, ExportRequestStatus } from '../types'

interface ComplianceReportProps {
  className?: string
}

const CHART_COLORS = {
  green: '#22c55e',
  blue: '#3b82f6',
  yellow: '#f59e0b',
  red: '#ef4444',
  purple: '#8b5cf6',
  gray: '#6b7280',
}

export function ComplianceReport({ className = '' }: ComplianceReportProps) {
  const privacyData = usePrivacy()
  const {
    loading,
    error,
    refreshComplianceReport,
    formatRelativeDate,
  } = privacyData

  // Explicitly type cast to avoid type inference issues
  const complianceReport = privacyData.complianceReport as any
  const consents = (privacyData.consents || []) as any[]
  const exportRequests = (privacyData.exportRequests || []) as any[]

  const [selectedPeriod, setSelectedPeriod] = useState('30')
  const [_showExportModal, _setShowExportModal] = useState(false)

  // Dados computados para gráficos
  const chartData = useMemo(() => {
    if (!complianceReport) return null

    const consentsByType = Object.values(ConsentType).map((type) => ({
      name: CONSENT_TYPE_LABELS[type],
      value: consents.filter((c: any) => c.consentType === type && !c.revokedAt).length,
    }))

    const exportsByStatus = Object.values(ExportRequestStatus).map((status) => ({
      name: status,
      value: exportRequests.filter((r: any) => r.status === status).length,
    }))

    // Simular dados históricos (em uma implementação real, viriam da API)
    const monthlyData = [
      { month: 'Jan', consentimentos: 45, exportacoes: 12, anonimizacoes: 8 },
      { month: 'Fev', consentimentos: 52, exportacoes: 15, anonimizacoes: 12 },
      { month: 'Mar', consentimentos: 48, exportacoes: 18, anonimizacoes: 15 },
      { month: 'Abr', consentimentos: 61, exportacoes: 22, anonimizacoes: 18 },
      { month: 'Mai', consentimentos: 55, exportacoes: 19, anonimizacoes: 14 },
      { month: 'Jun', consentimentos: 67, exportacoes: 24, anonimizacoes: 21 },
    ]

    return {
      consentsByType,
      exportsByStatus,
      monthlyData,
    }
  }, [complianceReport, consents, exportRequests])

  const complianceScore = useMemo(() => {
    if (!complianceReport) return 0

    let score = 100

    // Penaliza por exportações pendentes há muito tempo
    const oldPendingExports = exportRequests.filter(
      (r: any) =>
        r.status === ExportRequestStatus.PENDING &&
        Date.now() - new Date(r.createdAt).getTime() > 7 * 24 * 60 * 60 * 1000
    ).length

    score -= oldPendingExports * 5

    // Penaliza por falta de consentimentos ativos
    const consentRatio =
      complianceReport.activeConsents / Math.max(complianceReport.totalConsents, 1)
    if (consentRatio < 0.8) score -= 15

    // Penaliza por políticas inativas
    const policyRatio =
      complianceReport.retentionPolicies.active /
      Math.max(complianceReport.retentionPolicies.total, 1)
    if (policyRatio < 0.9) score -= 10

    // Bonus por anonimizações recentes
    if (complianceReport.anonymizationLogs.lastMonth > 0) score += 5

    return Math.max(0, Math.min(100, score))
  }, [complianceReport, exportRequests])

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600'
    if (score >= 70) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreBadgeVariant = (
    score: number
  ): 'default' | 'secondary' | 'destructive' | 'outline' => {
    if (score >= 90) return 'default'
    if (score >= 70) return 'secondary'
    return 'destructive'
  }

  const generateReportData = () => {
    const reportData = {
      generatedAt: new Date().toISOString(),
      period: selectedPeriod,
      complianceScore,
      summary: complianceReport,
      details: {
        consents: consents.map((c) => ({
          type: c.consentType,
          accepted: c.accepted,
          createdAt: c.createdAt,
          revokedAt: c.revokedAt,
          status: c.revokedAt ? 'Revogado' : 'Ativo',
        })),
        exportRequests: exportRequests.map((r) => ({
          requester: r.requesterName,
          type: r.requestType,
          status: r.status,
          createdAt: r.createdAt,
          processedAt: r.processedAt,
        })),
      },
      recommendations: getComplianceRecommendations(),
    }

    return reportData
  }

  const getComplianceRecommendations = () => {
    const recommendations = []

    if (complianceScore < 70) {
      recommendations.push({
        priority: 'high',
        title: 'Score de compliance baixo',
        description: 'Implemente melhorias urgentes para aumentar a conformidade',
        actions: [
          'Revisar políticas de retenção',
          'Processar exportações pendentes',
          'Atualizar consentimentos',
        ],
      })
    }

    if (exportRequests.filter((r) => r.status === ExportRequestStatus.PENDING).length > 5) {
      recommendations.push({
        priority: 'medium',
        title: 'Muitas exportações pendentes',
        description: 'Processe as solicitações de exportação em atraso',
        actions: ['Processar exportações', 'Automatizar processamento', 'Definir SLA'],
      })
    }

    if (complianceReport && complianceReport.retentionPolicies.active === 0) {
      recommendations.push({
        priority: 'medium',
        title: 'Sem políticas de retenção ativas',
        description: 'Configure políticas para gestão automática de dados',
        actions: [
          'Criar políticas de retenção',
          'Definir períodos de retenção',
          'Automatizar limpeza',
        ],
      })
    }

    return recommendations
  }

  const exportReport = async (format: 'pdf' | 'csv' | 'json') => {
    const reportData = generateReportData()

    let content: string
    let filename: string
    let mimeType: string

    switch (format) {
      case 'json':
        content = JSON.stringify(reportData, null, 2)
        filename = `compliance-report-${new Date().toISOString().split('T')[0]}.json`
        mimeType = 'application/json'
        break
      case 'csv':
        content = convertToCSV(reportData)
        filename = `compliance-report-${new Date().toISOString().split('T')[0]}.csv`
        mimeType = 'text/csv'
        break
      default:
        // Para PDF, seria necessário uma biblioteca como jsPDF ou gerar no backend
        console.log('PDF export não implementado ainda')
        return
    }

    const blob = new Blob([content], { type: mimeType })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const convertToCSV = (data: {
    complianceScore: number
    summary?: {
      activeConsents?: number
      revokedConsents?: number
      exportRequests: { completed?: number; pending?: number }
      retentionPolicies: { active?: number }
    }
  }): string => {
    // Implementação simples de conversão CSV
    const headers = ['Métrica', 'Valor']
    const rows = [
      ['Score de Compliance', data.complianceScore],
      ['Consentimentos Ativos', data.summary?.activeConsents || 0],
      ['Consentimentos Revogados', data.summary?.revokedConsents || 0],
      ['Exportações Concluídas', data.summary?.exportRequests.completed || 0],
      ['Exportações Pendentes', data.summary?.exportRequests.pending || 0],
      ['Políticas Ativas', data.summary?.retentionPolicies.active || 0],
      ['Total de Usuários', (data.summary as any)?.dataSubjects?.totalUsers || 0],
    ]

    return [headers, ...rows].map((row) => row.join(',')).join('\n')
  }

  if (loading && !complianceReport) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2">Carregando relatório...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center p-8">
        <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900">Erro ao carregar relatório</h3>
        <p className="text-gray-600 mb-4">{error}</p>
        <Button onClick={() => refreshComplianceReport()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Relatório de Compliance</h2>
          <p className="text-gray-600">Análise detalhada da conformidade com a LGPD</p>
        </div>
        <div className="flex items-center space-x-3">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 dias</SelectItem>
              <SelectItem value="30">30 dias</SelectItem>
              <SelectItem value="90">90 dias</SelectItem>
              <SelectItem value="365">1 ano</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => exportReport('json')}>
            <Download className="h-4 w-4 mr-2" />
            Exportar
          </Button>
          <Button onClick={() => refreshComplianceReport()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Score Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Score de Compliance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className={`text-4xl font-bold ${getScoreColor(complianceScore)}`}>
                {complianceScore}%
              </div>
              <Badge variant={getScoreBadgeVariant(complianceScore)} className="mt-2">
                {complianceScore >= 90 ? 'Excelente' : complianceScore >= 70 ? 'Bom' : 'Crítico'}
              </Badge>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-500">Última atualização</div>
              <div className="text-sm font-medium">
                {complianceReport?.reportDate
                  ? formatRelativeDate(complianceReport.reportDate)
                  : 'Agora'}
              </div>
            </div>
          </div>
          <Progress value={complianceScore} className="w-full h-3" />
        </CardContent>
      </Card>

      {/* Charts and Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Consent Distribution */}
        {chartData?.consentsByType && (
          <Card>
            <CardHeader>
              <CardTitle>Distribuição de Consentimentos</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={chartData.consentsByType}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {chartData.consentsByType.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}`}
                        fill={
                          Object.values(CHART_COLORS)[index % Object.values(CHART_COLORS).length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Export Status */}
        {chartData?.exportsByStatus && (
          <Card>
            <CardHeader>
              <CardTitle>Status das Exportações</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData.exportsByStatus}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill={CHART_COLORS.blue} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Detailed Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="trends">Tendências</TabsTrigger>
          <TabsTrigger value="recommendations">Recomendações</TabsTrigger>
          <TabsTrigger value="export">Exportar</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Metrics Cards */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Consentimentos</p>
                    <p className="text-2xl font-bold">{complianceReport?.totalConsents || 0}</p>
                    <p className="text-xs text-gray-500">
                      {complianceReport?.activeConsents || 0} ativos
                    </p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Exportações</p>
                    <p className="text-2xl font-bold">
                      {complianceReport?.exportRequests.total || 0}
                    </p>
                    <p className="text-xs text-gray-500">
                      {complianceReport?.exportRequests.pending || 0} pendentes
                    </p>
                  </div>
                  <Download className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Políticas</p>
                    <p className="text-2xl font-bold">
                      {complianceReport?.retentionPolicies.total || 0}
                    </p>
                    <p className="text-xs text-gray-500">
                      {complianceReport?.retentionPolicies.active || 0} ativas
                    </p>
                  </div>
                  <FileText className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="trends">
          <Card>
            <CardHeader>
              <CardTitle>Tendências Mensais</CardTitle>
              <CardDescription>
                Evolução das atividades de compliance ao longo do tempo
              </CardDescription>
            </CardHeader>
            <CardContent>
              {chartData?.monthlyData && (
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={chartData.monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="consentimentos"
                      stroke={CHART_COLORS.green}
                      strokeWidth={2}
                      name="Consentimentos"
                    />
                    <Line
                      type="monotone"
                      dataKey="exportacoes"
                      stroke={CHART_COLORS.blue}
                      strokeWidth={2}
                      name="Exportações"
                    />
                    <Line
                      type="monotone"
                      dataKey="anonimizacoes"
                      stroke={CHART_COLORS.purple}
                      strokeWidth={2}
                      name="Anonimizações"
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recommendations">
          <div className="space-y-4">
            {getComplianceRecommendations().map((recommendation, _index) => (
              <Card key={recommendation.title}>
                <CardContent className="p-6">
                  <div className="flex items-start space-x-4">
                    <div
                      className={`p-2 rounded-full ${
                        recommendation.priority === 'high'
                          ? 'bg-red-100'
                          : recommendation.priority === 'medium'
                            ? 'bg-yellow-100'
                            : 'bg-blue-100'
                      }`}
                    >
                      {recommendation.priority === 'high' ? (
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                      ) : (
                        <Clock className="h-5 w-5 text-yellow-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2">
                        <h4 className="font-semibold">{recommendation.title}</h4>
                        <Badge
                          variant={
                            recommendation.priority === 'high'
                              ? 'destructive'
                              : recommendation.priority === 'medium'
                                ? 'secondary'
                                : 'default'
                          }
                        >
                          {recommendation.priority === 'high'
                            ? 'Alta'
                            : recommendation.priority === 'medium'
                              ? 'Média'
                              : 'Baixa'}
                        </Badge>
                      </div>
                      <p className="text-gray-600 mb-3">{recommendation.description}</p>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-gray-700">Ações recomendadas:</p>
                        <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                          {recommendation.actions.map((action, _actionIndex) => (
                            <li key={action}>{action}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {getComplianceRecommendations().length === 0 && (
              <Card>
                <CardContent className="p-6 text-center">
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900">Tudo em ordem!</h3>
                  <p className="text-gray-600">
                    Não há recomendações de melhoria no momento. Continue monitorando.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle>Exportar Relatório</CardTitle>
              <CardDescription>
                Escolha o formato para exportar o relatório de compliance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Button
                  variant="outline"
                  className="h-24 flex-col"
                  onClick={() => exportReport('json')}
                >
                  <Database className="h-8 w-8 mb-2" />
                  <span>JSON</span>
                  <span className="text-xs text-gray-500">Dados estruturados</span>
                </Button>

                <Button
                  variant="outline"
                  className="h-24 flex-col"
                  onClick={() => exportReport('csv')}
                >
                  <FileText className="h-8 w-8 mb-2" />
                  <span>CSV</span>
                  <span className="text-xs text-gray-500">Planilha Excel</span>
                </Button>

                <Button variant="outline" className="h-24 flex-col" disabled>
                  <FileText className="h-8 w-8 mb-2" />
                  <span>PDF</span>
                  <span className="text-xs text-gray-500">Em breve</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
