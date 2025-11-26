import { apiClient as api } from './api'
import type { Plan as AdminPlan } from '@/types/admin'

export type Plan = AdminPlan

export interface PlansResponse {
  success: boolean
  data: Plan[]
}

// Service class for plans
export class PlansService {
  /**
   * Fetch all active plans for public display (landing page)
   */
  static async getPublicPlans(): Promise<Plan[]> {
    const response = await api.get<PlansResponse>('/plans/public')

    if (response.data.success && response.data.data) {
      return response.data.data
    }

    throw new Error('Failed to fetch plans from API')
  }

  /**
   * Format price for display
   */
  static formatPrice(price: number, currency: string = 'BRL'): string {
    if (price === 0) {
      return 'R$ 0'
    }

    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency
    }).format(price)
  }

  /**
   * Get billing cycle label in Portuguese
   */
  static getBillingCycleLabel(billingCycle: string): string {
    const labels: Record<string, string> = {
      MONTHLY: 'Mensal',
      QUARTERLY: 'Trimestral',
      SEMIANNUALLY: 'Semestral',
      YEARLY: 'Anual'
    }
    return labels[billingCycle] || billingCycle
  }

  /**
   * Get popular plan
   */
  static getPopularPlan(plans: Plan[]): Plan | null {
    return plans.find(plan => plan.popular) || null
  }

  /**
   * Get enterprise plan
   */
  static getEnterprisePlan(plans: Plan[]): Plan | null {
    return plans.find(plan => plan.enterprise) || null
  }

  /**
   * Sort plans by price (ascending)
   */
  static sortPlansByPrice(plans: Plan[]): Plan[] {
    return [...plans].sort((a, b) => a.price - b.price)
  }
}
