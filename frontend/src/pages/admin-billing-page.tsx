import React, { useState, useEffect } from 'react'
import { DashboardLayout } from '../layouts/dashboard-layout'
import {
  getBillingAnalytics,
  getCostOptimization,
  getCostPredictions,
  getPlanRecommendations,
  formatCurrency,
  formatPercentage,
  getPriorityColor,
  getPlanDisplayName,
  getFeatureDisplayName,
  calculateUsagePercentage,
  getUsageColor,
  exportCostPredictions,
  exportCostOptimization,
  downloadFile,
  BillingAnalytics,
  CostOptimization,
  CostPredictionData,
  PlanRecommendation
} from '../services/billing'

export const AdminBillingPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'predictions' | 'recommendations' | 'optimization'>('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Data states
  const [analytics, setAnalytics] = useState<BillingAnalytics | null>(null)
  const [predictions, setPredictions] = useState<CostPredictionData[]>([])
  const [recommendations, setRecommendations] = useState<PlanRecommendation[]>([])
  const [optimization, setOptimization] = useState<CostOptimization | null>(null)

  // Loading states
  const [exportingPredictions, setExportingPredictions] = useState(false)
  const [exportingOptimization, setExportingOptimization] = useState(false)

  useEffect(() => {
    loadData()
  }, [activeTab])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)

      if (activeTab === 'overview') {
        const analyticsData = await getBillingAnalytics()
        setAnalytics(analyticsData)
      } else if (activeTab === 'predictions') {
        const predictionsData = await getCostPredictions({ limit: 20 })
        setPredictions(predictionsData.predictions)
      } else if (activeTab === 'recommendations') {
        const recommendationsData = await getPlanRecommendations({ onlyWithRecommendations: true })
        setRecommendations(recommendationsData.recommendations)
      } else if (activeTab === 'optimization') {
        const optimizationData = await getCostOptimization()
        setOptimization(optimizationData)
      }
    } catch (error: any) {
      setError(error.message || 'Erro ao carregar dados de billing')
      console.error('Error loading billing data:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleExportPredictions = async (format: 'csv' | 'json') => {
    try {
      setExportingPredictions(true)
      const blob = await exportCostPredictions({ format })
      const filename = `cost-predictions-${new Date().toISOString().split('T')[0]}.${format}`
      downloadFile(blob, filename)
    } catch (error) {
      console.error('Error exporting predictions:', error)
    } finally {
      setExportingPredictions(false)
    }
  }

  const handleExportOptimization = async (format: 'csv' | 'json') => {
    try {
      setExportingOptimization(true)
      const blob = await exportCostOptimization({ format })
      const filename = `cost-optimization-${new Date().toISOString().split('T')[0]}.${format}`
      downloadFile(blob, filename)
    } catch (error) {
      console.error('Error exporting optimization:', error)
    } finally {
      setExportingOptimization(false)
    }
  }

  const renderOverview = () => {
    if (!analytics) return <div className="text-center py-8">Carregando analytics...</div>

    return (
      <div className="space-y-6">
        {/* KPIs principais */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm font-medium text-gray-500">Receita Total</div>
            <div className="text-3xl font-bold text-gray-900">
              {formatCurrency(analytics.totalRevenue)}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm font-medium text-gray-500">MRR</div>
            <div className="text-3xl font-bold text-gray-900">
              {formatCurrency(analytics.monthlyRecurringRevenue)}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm font-medium text-gray-500">ARPU</div>
            <div className="text-3xl font-bold text-gray-900">
              {formatCurrency(analytics.averageRevenuePerUser)}
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="text-sm font-medium text-gray-500">Churn Rate</div>
            <div className="text-3xl font-bold text-red-600">
              {formatPercentage(analytics.churnRate)}
            </div>
          </div>
        </div>

        {/* Distribuição de planos */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-medium text-gray-900">Distribuição de Planos</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                {analytics.planDistribution.map((plan) => (
                  <div key={plan.plan} className="flex items-center justify-between py-2">
                    <div className="flex items-center">
                      <div className={`w-3 h-3 rounded-full mr-3 ${
                        plan.plan === 'basic' ? 'bg-blue-500' :
                        plan.plan === 'professional' ? 'bg-green-500' :
                        plan.plan === 'enterprise' ? 'bg-purple-500' : 'bg-gray-500'
                      }`} />
                      <span className="text-sm font-medium">
                        {getPlanDisplayName(plan.plan)}
                      </span>
                    </div>
                    <div className="text-sm text-gray-500">
                      {plan.count} ({plan.percentage}%)
                    </div>
                  </div>
                ))}
              </div>
              <div>
                {analytics.planDistribution.map((plan) => (
                  <div key={plan.plan} className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium">
                      {getPlanDisplayName(plan.plan)}
                    </span>
                    <span className="text-sm text-gray-900">
                      {formatCurrency(plan.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const renderPredictions = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Previsões de Custos</h3>
        <div className="flex space-x-2">
          <button
            onClick={() => handleExportPredictions('csv')}
            disabled={exportingPredictions}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {exportingPredictions ? 'Exportando...' : 'Exportar CSV'}
          </button>
          <button
            onClick={() => handleExportPredictions('json')}
            disabled={exportingPredictions}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
          >
            {exportingPredictions ? 'Exportando...' : 'Exportar JSON'}
          </button>
        </div>
      </div>

      <div className="grid gap-6">
        {predictions.map((prediction) => (
          <div key={prediction.tenantId} className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex justify-between items-center">
                <h4 className="text-lg font-medium text-gray-900">
                  {prediction.tenantName}
                </h4>
                <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
                  {getPlanDisplayName(prediction.currentPlan)}
                </span>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Uso atual */}
                <div>
                  <h5 className="text-sm font-medium text-gray-900 mb-3">Uso Atual</h5>
                  <div className="space-y-2">
                    {Object.entries(prediction.currentMonthUsage).map(([feature, usage]) => {
                      const limit = prediction.planLimits[feature as keyof typeof prediction.planLimits]
                      const percentage = calculateUsagePercentage(usage, limit)
                      const colorClass = getUsageColor(percentage)

                      return (
                        <div key={feature} className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">
                            {getFeatureDisplayName(feature)}
                          </span>
                          <div className="flex items-center space-x-2">
                            <span className="text-sm font-medium">{usage}</span>
                            {limit !== -1 && (
                              <span className={`text-xs px-2 py-1 rounded ${colorClass}`}>
                                {percentage}%
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Custos projetados */}
                <div>
                  <h5 className="text-sm font-medium text-gray-900 mb-3">Custos Projetados</h5>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Próximo mês</span>
                      <span className="text-sm font-medium">
                        {formatCurrency(prediction.projectedCosts.nextMonth)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Próximos 3 meses</span>
                      <span className="text-sm font-medium">
                        {formatCurrency(prediction.projectedCosts.next3Months)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Próximo ano</span>
                      <span className="text-sm font-medium">
                        {formatCurrency(prediction.projectedCosts.nextYear)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recomendações */}
                <div>
                  <h5 className="text-sm font-medium text-gray-900 mb-3">Recomendações</h5>
                  <div className="space-y-2">
                    {prediction.recommendations.map((recommendation, index) => (
                      <div key={index} className="text-sm text-gray-600 p-2 bg-gray-50 rounded">
                        {recommendation}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const renderRecommendations = () => (
    <div className="space-y-6">
      <h3 className="text-lg font-medium text-gray-900">Recomendações de Planos</h3>

      <div className="grid gap-4">
        {recommendations.map((recommendation) => (
          <div key={recommendation.tenantId} className="bg-white rounded-lg shadow border-l-4 border-yellow-400">
            <div className="p-6">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <span className="px-3 py-1 bg-gray-100 text-gray-800 text-sm rounded-full">
                      {getPlanDisplayName(recommendation.currentPlan)}
                    </span>
                    <span className="text-gray-400">→</span>
                    <span className="px-3 py-1 bg-green-100 text-green-800 text-sm rounded-full">
                      {getPlanDisplayName(recommendation.recommendedPlan)}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-2">{recommendation.reason}</p>
                  {recommendation.expectedSavings && (
                    <p className="text-green-600 font-medium">
                      Economia estimada: {formatCurrency(recommendation.expectedSavings)}/mês
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-500">Confiança</div>
                  <div className="text-lg font-medium">{recommendation.confidence}%</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                <div>
                  <div className="text-gray-500 mb-1">Irá Exceder</div>
                  <div className="space-y-1">
                    {recommendation.features.will_exceed.map((feature) => (
                      <span key={feature} className="inline-block px-2 py-1 bg-red-100 text-red-800 rounded text-xs mr-1">
                        {getFeatureDisplayName(feature)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 mb-1">Subutilizado</div>
                  <div className="space-y-1">
                    {recommendation.features.underutilized.map((feature) => (
                      <span key={feature} className="inline-block px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-xs mr-1">
                        {getFeatureDisplayName(feature)}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-gray-500 mb-1">Ideal</div>
                  <div className="space-y-1">
                    {recommendation.features.optimal.map((feature) => (
                      <span key={feature} className="inline-block px-2 py-1 bg-green-100 text-green-800 rounded text-xs mr-1">
                        {getFeatureDisplayName(feature)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  const renderOptimization = () => {
    if (!optimization) return <div className="text-center py-8">Carregando otimizações...</div>

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Otimização de Custos</h3>
            <p className="text-green-600 font-medium">
              Economia potencial total: {formatCurrency(optimization.totalPotentialSavings)}
            </p>
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => handleExportOptimization('csv')}
              disabled={exportingOptimization}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {exportingOptimization ? 'Exportando...' : 'Exportar CSV'}
            </button>
            <button
              onClick={() => handleExportOptimization('json')}
              disabled={exportingOptimization}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {exportingOptimization ? 'Exportando...' : 'Exportar JSON'}
            </button>
          </div>
        </div>

        {/* Recomendações específicas */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h4 className="text-lg font-medium text-gray-900">Oportunidades de Economia</h4>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {optimization.recommendations.map((rec, index) => (
                <div key={index} className={`border rounded-lg p-4 ${getPriorityColor(rec.priority)} border`}>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900">{rec.tenantName}</h5>
                      <p className="text-sm text-gray-600 mt-1">{rec.reason}</p>
                      <div className="flex items-center space-x-2 mt-2">
                        <span className="text-xs px-2 py-1 bg-gray-100 rounded">
                          {getPlanDisplayName(rec.currentPlan)}
                        </span>
                        <span className="text-gray-400">→</span>
                        <span className="text-xs px-2 py-1 bg-green-100 rounded">
                          {getPlanDisplayName(rec.recommendedPlan)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-green-600">
                        {formatCurrency(rec.potentialSavings)}
                      </div>
                      <div className="text-sm text-gray-500">por mês</div>
                      <span className={`inline-block px-2 py-1 text-xs rounded mt-1 ${getPriorityColor(rec.priority)}`}>
                        {rec.priority === 'high' ? 'Alta' : rec.priority === 'medium' ? 'Média' : 'Baixa'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recomendações do sistema */}
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h4 className="text-lg font-medium text-gray-900">Recomendações do Sistema</h4>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {optimization.systemWideRecommendations.map((rec, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900">{rec.category}</h5>
                      <p className="text-sm text-gray-600 mt-1">{rec.description}</p>
                      <p className="text-sm text-green-600 mt-1">{rec.impact}</p>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded ${
                      rec.effort === 'low' ? 'bg-green-100 text-green-800' :
                      rec.effort === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      Esforço: {rec.effort === 'low' ? 'Baixo' : rec.effort === 'medium' ? 'Médio' : 'Alto'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <DashboardLayout title="Billing & Custos" subtitle="Previsões e otimizações">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600" />
        </div>
      </DashboardLayout>
    )
  }

  if (error) {
    return (
      <DashboardLayout title="Billing & Custos" subtitle="Previsões e otimizações">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="text-red-800">{error}</div>
          <button
            onClick={loadData}
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Tentar Novamente
          </button>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout title="Billing & Custos" subtitle="Previsões e otimizações">
      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { key: 'overview', label: 'Visão Geral' },
            { key: 'predictions', label: 'Previsões' },
            { key: 'recommendations', label: 'Recomendações' },
            { key: 'optimization', label: 'Otimização' }
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.key
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      {activeTab === 'overview' && renderOverview()}
      {activeTab === 'predictions' && renderPredictions()}
      {activeTab === 'recommendations' && renderRecommendations()}
      {activeTab === 'optimization' && renderOptimization()}
    </DashboardLayout>
  )
}

export default AdminBillingPage