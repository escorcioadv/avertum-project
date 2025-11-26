import type { Usage } from '@/types/billing'

interface UsageLimitsCardProps {
  usage: Usage
}

export const UsageLimitsCard: React.FC<UsageLimitsCardProps> = ({ usage }) => {
  const limits = [
    { key: 'users', label: 'Usuários', current: usage.users.current, max: usage.users.max },
    { key: 'complaints', label: 'Reclamações', current: usage.complaints.current, max: usage.complaints.max },
    { key: 'documents', label: 'Documentos', current: usage.documents.current, max: usage.documents.max },
    { key: 'nps', label: 'Pesquisas NPS', current: usage.nps.current, max: usage.nps.max },
    {
      key: 'storage',
      label: 'Armazenamento',
      current: usage.storage.current / 1024, // MB → GB
      max: usage.storage.max / 1024,
      suffix: 'GB'
    },
  ]

  const getProgressColor = (percentage: number) => {
    if (percentage >= 91) return 'bg-red-600'
    if (percentage >= 71) return 'bg-yellow-600'
    return 'bg-green-600'
  }

  // Check if all limits are 0 (no plan assigned)
  const hasNoLimits = limits.every(limit => limit.max === 0)

  return (
    <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
        Uso do Plano
      </h3>

      {hasNoLimits ? (
        <div className="text-center py-8">
          <p className="text-gray-500 dark:text-gray-400">
            Nenhum limite de uso configurado.
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-2">
            Os limites serão exibidos quando um plano for ativado.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {limits.map((limit) => {
            // Skip limits with max = 0
            if (limit.max === 0) return null

            const percentage = (limit.current / limit.max) * 100
            const color = getProgressColor(percentage)

            return (
              <div key={limit.key}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {limit.label}
                  </span>
                  <span className="text-gray-500 dark:text-gray-400">
                    {limit.suffix
                      ? `${limit.current.toFixed(1)} / ${limit.max.toFixed(1)} ${limit.suffix}`
                      : `${limit.current} / ${limit.max}`}
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${color}`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                    role="progressbar"
                    aria-valuenow={limit.current}
                    aria-valuemin={0}
                    aria-valuemax={limit.max}
                    aria-label={`${limit.label}: ${limit.current} de ${limit.max}`}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
