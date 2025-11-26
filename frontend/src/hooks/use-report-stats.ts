import { useQuery } from '@tanstack/react-query'
import { reportsService } from '../services/reports'

export function useReportStats(filters?: {
  startDate?: string
  endDate?: string
  period?: '7d' | '30d' | '90d' | 'custom'
}) {
  return useQuery({
    queryKey: ['report-stats', filters],
    queryFn: () => reportsService.getReportStats(filters),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1
  })
}
