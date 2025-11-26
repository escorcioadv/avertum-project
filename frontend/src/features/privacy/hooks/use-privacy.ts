/**
 * Hook personalizado para gerenciar estado de privacidade e LGPD
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'

import { PrivacyApiService } from '../services/privacy-api'
import type { ConsentRequest, ExportRequest, PrivacyUIState } from '../types'

// ================================
// CONSENT HOOKS
// ================================

export const useConsents = () => {
  return useQuery({
    queryKey: ['privacy', 'consents'],
    queryFn: PrivacyApiService.getUserConsents,
    staleTime: 5 * 60 * 1000, // 5 minutos
  })
}

export const useCreateConsent = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.createConsent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy', 'consents'] })
      toast.success('Consentimento registrado com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao registrar consentimento')
    },
  })
}

export const useRevokeConsent = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.revokeConsent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy', 'consents'] })
      toast.success('Consentimento revogado com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao revogar consentimento')
    },
  })
}

// ================================
// RETENTION POLICY HOOKS
// ================================

export const useRetentionPolicies = () => {
  return useQuery({
    queryKey: ['privacy', 'retention-policies'],
    queryFn: PrivacyApiService.getRetentionPolicies,
    staleTime: 10 * 60 * 1000, // 10 minutos
  })
}

export const useCreateRetentionPolicy = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.createRetentionPolicy,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy', 'retention-policies'] })
      toast.success('Política de retenção criada com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao criar política de retenção')
    },
  })
}

export const useExecuteRetentionPolicies = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.executeRetentionPolicies,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy'] })
      toast.success('Políticas de retenção executadas com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao executar políticas de retenção')
    },
  })
}

// ================================
// EXPORT REQUEST HOOKS
// ================================

export const useExportRequests = () => {
  return useQuery({
    queryKey: ['privacy', 'export-requests'],
    queryFn: PrivacyApiService.getExportRequests,
    staleTime: 2 * 60 * 1000, // 2 minutos
  })
}

export const useCreateExportRequest = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.createExportRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy', 'export-requests'] })
      toast.success('Solicitação de exportação criada com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao criar solicitação de exportação')
    },
  })
}

export const useProcessExportRequest = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      requestId,
      options,
    }: {
      requestId: string
      options: { includeCategories: string[]; format?: 'json' | 'csv' | 'pdf' }
    }) => PrivacyApiService.processExportRequest(requestId, options),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['privacy', 'export-requests'] })
      toast.success('Solicitação processada com sucesso')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao processar solicitação')
    },
  })
}

// ================================
// ANONYMIZATION HOOKS
// ================================

export const useAnonymizeData = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: PrivacyApiService.anonymizeData,
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['privacy'] })
      toast.success(`${result.recordsAffected} registros anonimizados com sucesso`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao anonimizar dados')
    },
  })
}

export const useAnonymizeTenantData = () => {
  const queryClient = useQueryClient()
  const [isConfirming, setIsConfirming] = useState(false)

  const mutation = useMutation({
    mutationFn: PrivacyApiService.anonymizeTenantData,
    onSuccess: (results: any[]) => {
      queryClient.invalidateQueries({ queryKey: ['privacy'] })
      const totalRecords = results.reduce((sum: number, r: any) => sum + r.recordsAffected, 0)
      toast.success(`${totalRecords} registros anonimizados em ${results.length} tabelas`)
      setIsConfirming(false)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Erro ao anonimizar dados do tenant')
      setIsConfirming(false)
    },
  })

  const anonymizeWithConfirmation = useCallback(
    (options: { preserveStats?: boolean; reason?: string } = {}) => {
      if (!isConfirming) {
        setIsConfirming(true)
        return
      }

      mutation.mutate(options as any)
    },
    [isConfirming, mutation]
  )

  const cancelConfirmation = useCallback(() => {
    setIsConfirming(false)
  }, [])

  return {
    ...mutation,
    anonymizeWithConfirmation,
    cancelConfirmation,
    isConfirming,
  }
}

// ================================
// COMPLIANCE HOOKS
// ================================

export const useComplianceReport = () => {
  return useQuery({
    queryKey: ['privacy', 'compliance-report'],
    queryFn: PrivacyApiService.getComplianceReport,
    staleTime: 15 * 60 * 1000, // 15 minutos
  })
}

// ================================
// COMBINED PRIVACY HOOK
// ================================

export const usePrivacy = () => {
  const [uiState, setUiState] = useState<PrivacyUIState>({
    loading: false,
    error: null,
    success: null,
  })

  const consentsQuery = useConsents()
  const retentionPoliciesQuery = useRetentionPolicies()
  const exportRequestsQuery = useExportRequests()
  const complianceReportQuery = useComplianceReport()

  const createConsent = useCreateConsent()
  const revokeConsent = useRevokeConsent()
  const createRetentionPolicy = useCreateRetentionPolicy()
  const createExportRequest = useCreateExportRequest()
  const processExportRequest = useProcessExportRequest()
  const anonymizeData = useAnonymizeData()
  const anonymizeTenant = useAnonymizeTenantData()

  // Calcula loading geral
  const loading =
    consentsQuery.isLoading ||
    retentionPoliciesQuery.isLoading ||
    exportRequestsQuery.isLoading ||
    complianceReportQuery.isLoading ||
    createConsent.isPending ||
    revokeConsent.isPending ||
    createRetentionPolicy.isPending ||
    createExportRequest.isPending ||
    processExportRequest.isPending ||
    anonymizeData.isPending ||
    anonymizeTenant.isPending

  // Calcula erro geral
  const error =
    consentsQuery.error ||
    retentionPoliciesQuery.error ||
    exportRequestsQuery.error ||
    complianceReportQuery.error ||
    createConsent.error ||
    revokeConsent.error ||
    createRetentionPolicy.error ||
    createExportRequest.error ||
    processExportRequest.error ||
    anonymizeData.error ||
    anonymizeTenant.error

  // Atualiza UI state
  useEffect(() => {
    setUiState({
      loading,
      error: error ? (error as Error).message : null,
      success: null,
    })
  }, [loading, error])

  // Dashboard data
  const dashboardData = {
    complianceScore: complianceReportQuery.data
      ? PrivacyApiService.calculateComplianceScore(complianceReportQuery.data)
      : 0,
    statistics: {
      consents: {
        active: (complianceReportQuery.data as any)?.activeConsents || 0,
        revoked: (complianceReportQuery.data as any)?.revokedConsents || 0,
      },
      exports: {
        pending: (complianceReportQuery.data as any)?.exportRequests?.pending || 0,
        completed: (complianceReportQuery.data as any)?.exportRequests?.completed || 0,
      },
      policies: {
        active: (complianceReportQuery.data as any)?.retentionPolicies?.active || 0,
        total: (complianceReportQuery.data as any)?.retentionPolicies?.total || 0,
      },
    },
  }

  return {
    // Estado da UI
    uiState,
    loading,
    error: uiState.error,

    // Dados
    consents: consentsQuery.data || [],
    retentionPolicies: retentionPoliciesQuery.data || [],
    exportRequests: exportRequestsQuery.data || [],
    complianceReport: complianceReportQuery.data,
    dashboardData,

    // Ações
    createConsent: createConsent.mutate,
    revokeConsent: revokeConsent.mutate,
    createRetentionPolicy: createRetentionPolicy.mutate,
    createExportRequest: createExportRequest.mutate,
    processExportRequest: processExportRequest.mutate,
    anonymizeData: anonymizeData.mutate,
    anonymizeTenant: anonymizeTenant.anonymizeWithConfirmation,
    cancelAnonymizationConfirmation: anonymizeTenant.cancelConfirmation,

    // Estados das ações
    isCreatingConsent: createConsent.isPending,
    isRevokingConsent: revokeConsent.isPending,
    isCreatingRetentionPolicy: createRetentionPolicy.isPending,
    isCreatingExportRequest: createExportRequest.isPending,
    isProcessingExportRequest: processExportRequest.isPending,
    isAnonymizingData: anonymizeData.isPending,
    isAnonymizingTenant: anonymizeTenant.isPending,
    isConfirmingTenantAnonymization: anonymizeTenant.isConfirming,

    // Funções de refresh
    refreshConsents: consentsQuery.refetch,
    refreshRetentionPolicies: retentionPoliciesQuery.refetch,
    refreshExportRequests: exportRequestsQuery.refetch,
    refreshComplianceReport: complianceReportQuery.refetch,

    // Funções utilitárias
    downloadExportFile: PrivacyApiService.downloadExportFile,
    formatFileSize: PrivacyApiService.formatFileSize,
    formatRelativeDate: PrivacyApiService.formatRelativeDate,
  }
}

// ================================
// PUBLIC CONSENT HOOK (sem autenticação)
// ================================

export const usePublicConsent = (tenantId: string) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submitConsent = useCallback(
    async (data: ConsentRequest) => {
      setIsSubmitting(true)
      setError(null)

      try {
        await PrivacyApiService.createPublicConsent(tenantId, data)
        setSuccess(true)
        toast.success('Consentimento registrado com sucesso')
      } catch (err) {
        const errorMessage = (err as Error).message
        setError(errorMessage)
        toast.error(errorMessage)
      } finally {
        setIsSubmitting(false)
      }
    },
    [tenantId]
  )

  return {
    submitConsent,
    isSubmitting,
    success,
    error,
    reset: () => {
      setSuccess(false)
      setError(null)
    },
  }
}

// ================================
// PUBLIC EXPORT REQUEST HOOK
// ================================

export const usePublicExportRequest = (tenantId: string) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [requestId, setRequestId] = useState<string | null>(null)

  const submitExportRequest = useCallback(
    async (data: ExportRequest) => {
      setIsSubmitting(true)
      setError(null)

      try {
        const response = await PrivacyApiService.createPublicExportRequest(tenantId, data)
        setRequestId(response.request.id)
        setSuccess(true)
        toast.success(
          'Solicitação de exportação criada. Você receberá um email quando estiver pronta.'
        )
      } catch (err) {
        const errorMessage = (err as Error).message
        setError(errorMessage)
        toast.error(errorMessage)
      } finally {
        setIsSubmitting(false)
      }
    },
    [tenantId]
  )

  return {
    submitExportRequest,
    isSubmitting,
    success,
    error,
    requestId,
    reset: () => {
      setSuccess(false)
      setError(null)
      setRequestId(null)
    },
  }
}
