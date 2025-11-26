import { CheckCircleIcon, ClockIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import type { Complaint } from '../../../types'

interface SLAStatusBadgeProps {
  complaint: Complaint
  size?: 'sm' | 'md'
}

export const SLAStatusBadge: React.FC<SLAStatusBadgeProps> = ({ complaint, size = 'sm' }) => {
  const getSLAStatus = (): 'OK' | 'WARNING' | 'VIOLATED' => {
    // Se não tem deadline configurado, considera OK
    if (!complaint.slaDeadline) return 'OK'

    const now = new Date()
    const deadline = new Date(complaint.slaDeadline)
    const created = new Date(complaint.createdAt)

    // Verificação 1: Se passou do prazo (prazo expirado)
    if (now >= deadline) return 'VIOLATED'

    // Verificação 2: Calcular porcentagem do tempo decorrido
    const totalTime = deadline.getTime() - created.getTime()
    const elapsed = now.getTime() - created.getTime()
    const percentageElapsed = (elapsed / totalTime) * 100

    // Verificação 3: Se já usou 80%+ do prazo = WARNING
    if (percentageElapsed >= 80) return 'WARNING'

    // Caso contrário, ainda está no prazo
    return 'OK'
  }

  const slaStatus = getSLAStatus()

  const colors = {
    OK: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
    WARNING: 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300',
    VIOLATED: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  }

  const icons = {
    OK: CheckCircleIcon,
    WARNING: ClockIcon,
    VIOLATED: ExclamationTriangleIcon,
  }

  const labels = {
    OK: 'No prazo',
    WARNING: complaint.slaDeadline
      ? `${Math.floor((new Date(complaint.slaDeadline).getTime() - Date.now()) / (1000 * 60 * 60))}h restantes`
      : 'Próximo do prazo',
    VIOLATED: 'Vencido',
  }

  const Icon = icons[slaStatus]
  const sizeClasses = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1'

  return (
    <div
      className={`flex items-center gap-1 rounded-full font-medium ${colors[slaStatus]} ${sizeClasses}`}
      role="status"
      aria-live="polite"
      aria-label={`Status do SLA: ${labels[slaStatus]}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{labels[slaStatus]}</span>
    </div>
  )
}
