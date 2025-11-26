import { useQuery } from '@tanstack/react-query'
import { complaintReportsService, type TimeframeType } from '../services/complaint-reports'

/**
 * Hook to fetch complaint statistics for a given timeframe
 * @param timeframe - 'week', 'month', or 'year'
 */
export function useComplaintStats(timeframe: TimeframeType = 'month') {
  return useQuery({
    queryKey: ['complaint-stats', timeframe],
    queryFn: () => complaintReportsService.getComplaintStats(timeframe),
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}
