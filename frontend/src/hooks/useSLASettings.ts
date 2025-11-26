import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'react-hot-toast'
import type {
  BulkUpdateRulesRequest,
  SLASettingsData,
  UpdateSLASettingsRequest,
} from '../services/sla'
import { slaService } from '../services/sla'

/**
 * Hook to fetch SLA settings
 */
export function useSLASettings() {
  return useQuery({
    queryKey: ['sla-settings'],
    queryFn: () => slaService.getSLASettings(),
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}

/**
 * Hook to update SLA settings
 */
export function useUpdateSLASettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateSLASettingsRequest) => slaService.updateSLASettings(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['sla-settings'] })
      toast.success(response.message || 'Configurações atualizadas com sucesso!')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Erro ao atualizar configurações'
      toast.error(message)
    },
  })
}

/**
 * Hook to bulk update SLA rules
 */
export function useBulkUpdateRules() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: BulkUpdateRulesRequest) => slaService.bulkUpdateRules(data),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['sla-settings'] })
      toast.success(response.message || 'Regras atualizadas com sucesso!')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Erro ao atualizar regras'
      toast.error(message)
    },
  })
}

/**
 * Hook to save complete SLA configuration (settings + rules)
 */
export function useSaveSLAConfiguration() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: {
      settings: UpdateSLASettingsRequest
      rules: BulkUpdateRulesRequest['rules']
    }) => slaService.saveSLAConfiguration(data.settings, data.rules),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['sla-settings'] })
      toast.success(response.message || 'Configurações SLA salvas com sucesso!')
    },
    onError: (error: any) => {
      const message = error?.response?.data?.error || 'Erro ao salvar configurações'
      toast.error(message)
    },
  })
}
