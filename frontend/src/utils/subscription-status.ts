/**
 * Configuração de status de assinatura para exibição
 * Usado para exibir badges e mensagens de status de assinatura
 */

export type SubscriptionStatus = 'ACTIVE' | 'TRIAL' | 'OVERDUE' | 'SUSPENDED' | 'CANCELLED' | 'PENDING'

interface SubscriptionStatusConfig {
  label: string
  color: string
  icon: string
  description: string
}

/**
 * Mapeamento de status de assinatura para configuração de exibição
 */
export const getSubscriptionStatusConfig = (status: SubscriptionStatus): SubscriptionStatusConfig => {
  const statusMap: Record<SubscriptionStatus, SubscriptionStatusConfig> = {
    TRIAL: {
      label: 'Aguardando Pagamento',
      color: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200 border border-yellow-200 dark:border-yellow-700',
      icon: '⏳',
      description: 'Complete o pagamento para ativar sua assinatura'
    },
    ACTIVE: {
      label: 'Ativa',
      color: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-700',
      icon: '✓',
      description: 'Assinatura ativa e funcionando normalmente'
    },
    OVERDUE: {
      label: 'Pagamento Atrasado',
      color: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700',
      icon: '⚠️',
      description: 'Pagamento em atraso. Regularize para continuar usando o sistema'
    },
    SUSPENDED: {
      label: 'Suspensa',
      color: 'bg-gray-100 dark:bg-gray-900/50 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700',
      icon: '⏸️',
      description: 'Assinatura suspensa. Entre em contato com o suporte'
    },
    CANCELLED: {
      label: 'Cancelada',
      color: 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-700',
      icon: '✕',
      description: 'Assinatura cancelada'
    },
    PENDING: {
      label: 'Pendente',
      color: 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-700',
      icon: '🔄',
      description: 'Aguardando confirmação de pagamento'
    }
  }

  return statusMap[status] || statusMap.TRIAL
}
