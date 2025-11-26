import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'

export function RoleBasedRedirect() {
  const { user, isLoading } = useAuth()

  // MUDANÇA CRÍTICA: Redireciona para home ao invés de renderizar diretamente
  // Isso preserva o lazy loading da LandingPage

  // Se não tem usuário, redireciona para a landing page
  if (!user) {
    return <Navigate to="/" replace />
  }

  // Redireciona baseado no role do usuário
  const userRole = user.role

  // Verifica SUPER_ADMIN (maiúsculo ou minúsculo)
  if (userRole === 'SUPER_ADMIN' || userRole === 'super_admin') {
    return <Navigate to="/admin" replace />
  }

  // Verifica PACIENTE
  if (userRole === 'PACIENTE' || userRole === 'paciente') {
    return <Navigate to="/patient" replace />
  }

  // Outros roles (admin, equipe) vão para dashboard
  return <Navigate to="/dashboard" replace />
}