// Complaint Reports Service - API client for complaint statistics and reports
import { apiClient } from './api'

export type TimeframeType = 'week' | 'month' | 'year'

export interface PeriodInfo {
  start: string
  end: string
  type: TimeframeType
}

export interface ComplaintStats {
  totalComplaints: number
  openComplaints: number
  resolvedComplaints: number
  closedComplaints: number
  slaViolations: number
  averageResponseTime: number // in hours
  averageResolutionTime: number // in hours
  resolutionRate: number // percentage
  slaComplianceRate: number // percentage
}

export interface ComparisonMetric {
  value: number
  percentChange: number
}

export interface StatsComparison {
  totalComplaints: ComparisonMetric
  resolutionRate: ComparisonMetric
  averageResponseTime: ComparisonMetric
  slaComplianceRate: ComparisonMetric
}

export interface DistributionItem {
  name: string
  value: number
}

export interface MonthlyTrendItem {
  month: string
  total: number
  resolved: number
  slaViolated: number
}

export interface ComplaintStatsResponse {
  period: PeriodInfo
  stats: ComplaintStats
  comparison: StatsComparison
  byType: DistributionItem[]
  byStatus: DistributionItem[]
  byPriority: DistributionItem[]
  monthlyTrend: MonthlyTrendItem[]
}

export class ComplaintReportsService {
  /**
   * Get complaint statistics for a given timeframe
   * @param timeframe - 'week', 'month', or 'year'
   */
  async getComplaintStats(timeframe: TimeframeType = 'month'): Promise<ComplaintStatsResponse> {
    const response = await apiClient.get<ComplaintStatsResponse>('/complaints/stats', {
      params: { timeframe },
    })
    return response.data
  }
}

export const complaintReportsService = new ComplaintReportsService()
