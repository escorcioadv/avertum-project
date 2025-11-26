import type React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'

interface PrivateRouteProps {
  children: React.ReactNode
  requireEmailVerification?: boolean
  allowedRoles?: Array<'super_admin' | 'admin' | 'equipe' | 'SUPER_ADMIN' | 'ADMIN' | 'EQUIPE' | 'PACIENTE' | 'paciente'>
}

export function PrivateRoute({
  children,
  requireEmailVerification = false,
  allowedRoles,
}: PrivateRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  // Wait for auth to initialize before redirecting
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    )
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Check email verification if required
  if (requireEmailVerification && user && !user.emailVerified) {
    return <Navigate to="/verify-email" replace />
  }

  // Check user role if specified (normalize to lowercase for comparison)
  // Only check roles if allowedRoles is explicitly provided
  if (user && allowedRoles && allowedRoles.length > 0) {
    const normalizedUserRole = user.role.toLowerCase().trim()
    const normalizedAllowedRoles = allowedRoles.map(role => role.toLowerCase().trim())

    if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
      console.warn('[PrivateRoute] Role mismatch detected', {
        userRole: user.role,
        normalizedUserRole,
        allowedRoles,
        normalizedAllowedRoles,
        currentPath: location.pathname,
      })
      // Preserve current route when redirecting to login
      return <Navigate to="/login" state={{ from: location.pathname }} replace />
    }
  }

  return <>{children}</>
}

// Higher-order component version for route configuration
export function withPrivateRoute<TProps extends Record<string, unknown>>(
  Component: React.ComponentType<TProps>,
  options: Omit<PrivateRouteProps, 'children'> = {}
) {
  return function PrivateRouteWrapper(props: TProps) {
    return (
      <PrivateRoute {...options}>
        <Component {...props} />
      </PrivateRoute>
    )
  }
}
