// Tipos para Dashboard Administrativo

// ================================
// DASHBOARD OVERVIEW TYPES
// ================================

export interface DashboardOverview {
  tenants: {
    total: number
    active: number
    suspended: number
    cancelled: number
    trial: number
    newThisMonth: number
    churnRate: number
  }
  revenue: {
    mrr: number // Monthly Recurring Revenue
    arr: number // Annual Recurring Revenue
    totalRevenue: number
    avgRevenuePerTenant: number
    revenueGrowth: number // Percentage
  }
  usage: {
    totalUsers: number
    totalComplaints: number
    totalDocuments: number
    totalNpsSurveys: number
    totalStorageGB: number
  }
  activity: {
    activeTenantsToday: number
    totalActionsToday: number
    avgDailyActions: number
    peakUsageHour: number
  }
}

export interface TenantMetrics {
  tenantId: string
  tenantName: string
  status: string
  plan: string
  users: number
  complaints: number
  documents: number
  npsSurveys: number
  storageGB: number
  lastActivity: Date
  healthScore: number // 0-100
  riskLevel: 'low' | 'medium' | 'high'
}

export interface PlanMetrics {
  planName: string
  totalTenants: number
  activeTenants: number
  trialTenants: number
  monthlyRevenue: number
  averageUsage: {
    users: number
    complaints: number
    documents: number
    storage: number
  }
  utilizationRate: number // Percentage of plan limits used
  churnRate: number
  conversionRate: number // Trial to paid
}

// ================================
// REAL-TIME METRICS TYPES
// ================================

export interface RealTimeMetrics {
  timestamp: Date
  activeUsers: number
  activeTenantsNow: number
  queueSizes: {
    emails: number
    notifications: number
    pdfGeneration: number
    dataExport: number
  }
  systemHealth: {
    cpu: number
    memory: number
    disk: number
    database: {
      connections: number
      avgQueryTime: number
    }
  }
  alerts: SystemAlert[]
}

export interface SystemAlert {
  id: string
  type: 'ERROR' | 'WARNING' | 'INFO'
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  title: string
  message: string
  source: string
  createdAt: Date
  acknowledged: boolean
  resolvedAt?: Date
}

// ================================
// ANALYTICS TYPES
// ================================

export interface DashboardAnalytics {
  timeframe: 'hour' | 'day' | 'week' | 'month' | 'year'
  data: {
    timestamp: Date
    tenants: {
      new: number
      cancelled: number
      upgraded: number
      downgraded: number
    }
    revenue: {
      amount: number
      growth: number
    }
    usage: {
      complaints: number
      documents: number
      nps: number
      activeUsers: number
    }
    performance: {
      avgResponseTime: number
      errorRate: number
      uptime: number
    }
  }[]
}

export interface TopPerformers {
  tenants: {
    byRevenue: {
      tenantId: string
      tenantName: string
      monthlyRevenue: number
      plan: string
    }[]
    byUsage: {
      tenantId: string
      tenantName: string
      totalActions: number
      activeUsers: number
    }[]
    byGrowth: {
      tenantId: string
      tenantName: string
      growthRate: number
      newUsers: number
    }[]
  }
  plans: {
    byRevenue: PlanMetrics[]
    byAdoption: PlanMetrics[]
    byRetention: PlanMetrics[]
  }
}

// ================================
// GEOGRAPHIC ANALYTICS
// ================================

export interface GeographicMetrics {
  regions: {
    country: string
    state?: string
    city?: string
    tenantCount: number
    userCount: number
    revenue: number
    avgHealthScore: number
  }[]
  heatmap: {
    lat: number
    lng: number
    intensity: number
    tenantCount: number
  }[]
}

// ================================
// FINANCIAL ANALYTICS
// ================================

export interface FinancialMetrics {
  revenue: {
    current: {
      monthly: number
      quarterly: number
      yearly: number
    }
    projected: {
      monthly: number
      quarterly: number
      yearly: number
    }
    growth: {
      mom: number // Month over Month
      qoq: number // Quarter over Quarter
      yoy: number // Year over Year
    }
  }
  churn: {
    rate: number
    value: number // Revenue lost due to churn
    reasons: {
      reason: string
      count: number
      revenueImpact: number
    }[]
  }
  ltv: {
    average: number // Lifetime Value
    byPlan: Record<string, number>
    trend: {
      month: string
      value: number
    }[]
  }
  cac: {
    average: number // Customer Acquisition Cost
    byChannel: Record<string, number>
    trend: {
      month: string
      value: number
    }[]
  }
}

// ================================
// OPERATIONAL METRICS
// ================================

export interface OperationalMetrics {
  support: {
    totalTickets: number
    openTickets: number
    avgResolutionTime: number
    satisfactionScore: number
    ticketsByPriority: Record<string, number>
  }
  system: {
    uptime: number
    avgResponseTime: number
    errorRate: number
    throughput: number // Requests per second
    concurrentUsers: number
  }
  features: {
    adoption: {
      feature: string
      usageCount: number
      tenantCount: number
      adoptionRate: number
    }[]
    popular: {
      feature: string
      usageCount: number
      avgTimeSpent: number
    }[]
  }
}

// ================================
// DASHBOARD CONFIGURATION
// ================================

export interface DashboardConfig {
  userId: string
  layout: {
    widgets: {
      id: string
      type: string
      position: { x: number; y: number; w: number; h: number }
      config: Record<string, unknown>
    }[]
  }
  refreshInterval: number // seconds
  theme: 'light' | 'dark'
  timezone: string
  defaultTimeframe: 'hour' | 'day' | 'week' | 'month'
  alerts: {
    enabled: boolean
    thresholds: {
      metric: string
      value: number
      condition: 'gt' | 'lt' | 'eq'
    }[]
  }
}

// ================================
// REQUEST TYPES
// ================================

export interface DashboardRequest {
  timeframe?: 'hour' | 'day' | 'week' | 'month' | 'year'
  startDate?: Date
  endDate?: Date
  tenantId?: string
  planName?: string
  region?: string
}

export interface TopPerformersRequest {
  metric: 'revenue' | 'usage' | 'growth'
  limit?: number
  timeframe?: 'day' | 'week' | 'month' | 'year'
}

export interface AlertsRequest {
  type?: 'ERROR' | 'WARNING' | 'INFO'
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  acknowledged?: boolean
  limit?: number
}

// ================================
// RESPONSE TYPES
// ================================

export interface DashboardResponse {
  overview: DashboardOverview
  realTime: RealTimeMetrics
  analytics: DashboardAnalytics
  topPerformers: TopPerformers
  geographic?: GeographicMetrics
  financial: FinancialMetrics
  operational: OperationalMetrics
  lastUpdated: Date
}

export interface WidgetDataResponse {
  widgetId: string
  type: string
  data: unknown
  lastUpdated: Date
  nextUpdate?: Date
}

// ================================
// EXPORT TYPES
// ================================

export interface DashboardExport {
  format: 'pdf' | 'excel' | 'csv'
  sections: string[]
  timeframe: {
    start: Date
    end: Date
  }
  includeCharts: boolean
  includeRawData: boolean
}

export interface ExportResponse {
  downloadUrl: string
  fileName: string
  format: string
  generatedAt: Date
  expiresAt: Date
}

// ================================
// ERROR TYPES
// ================================

export enum DashboardErrorCode {
  INVALID_TIMEFRAME = 'INVALID_TIMEFRAME',
  INVALID_METRIC = 'INVALID_METRIC',
  DATA_NOT_AVAILABLE = 'DATA_NOT_AVAILABLE',
  EXPORT_FAILED = 'EXPORT_FAILED',
  UNAUTHORIZED_ACCESS = 'UNAUTHORIZED_ACCESS',
}

export interface DashboardError extends Error {
  code: DashboardErrorCode
  statusCode: number
}
