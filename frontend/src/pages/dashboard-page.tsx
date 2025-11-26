import { StatsGrid } from '../components/ui/stats-grid'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'

export function DashboardPage() {
  const { user } = useAuth()

  return (
    <DashboardLayout
      title={`Bem-vindo, ${user?.name?.split(' ')[0]}`}
      subtitle="Acompanhe as métricas e atividades do seu sistema jurídico"
    >
      {/* Stats Grid - Dados reais do backend */}
      <StatsGrid />
    </DashboardLayout>
  )
}
