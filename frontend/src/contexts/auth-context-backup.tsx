import type { ReactNode } from 'react'
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { toast } from 'react-hot-toast'
import { authService } from '../services/auth'
import type {
  AuthContextType,
  AuthState,
  ForgotPasswordData,
  LoginCredentials,
  RegisterData,
  ResetPasswordData,
  Tenant,
  User,
  VerifyEmailData,
} from '../types/auth'

const AuthContext = createContext<AuthContextType | undefined>(undefined)

type AuthAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | {
      type: 'SET_USER'
      payload: { user: User; tenant: Tenant | null }
    }
  | { type: 'SET_ERROR'; payload: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'LOGOUT' }

const initialState: AuthState = {
  user: null,
  tenant: null,
  token: null,
  refreshToken: null,
  isLoading: true,
  error: null,
}

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload }
    case 'SET_USER':
      return {
        ...state,
        user: action.payload.user,
        tenant: action.payload.tenant,
        token: 'cookie-based',
        refreshToken: 'cookie-based',
        isLoading: false,
        error: null,
      }
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false }
    case 'CLEAR_ERROR':
      return { ...state, error: null }
    case 'LOGOUT':
      return { ...initialState, isLoading: false }
    default:
      return state
  }
}

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, dispatch] = useReducer(authReducer, initialState)

  // Initialize auth state by checking if user is authenticated via cookies - only once
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      if (!mounted) return;

      try {

        // Lista de rotas públicas que não precisam de autenticação
        const publicRoutes = ['/', '/login', '/register', '/forgot-password', '/reset-password', '/reset-password-otp', '/verify-email', '/survey/nps', '/public', '/checkout']
        const currentPath = window.location.pathname
        const isPublicRoute = publicRoutes.some(route => {
          // Verifica exatamente ou com /
          if (route === '/') {
            return currentPath === '/'
          }
          return currentPath === route || currentPath.startsWith(route + '/')
        })

        const userData = localStorage.getItem('auth_user')
        const tenantData = localStorage.getItem('auth_tenant')

        if (userData) {
          // If we already have user data, use it first without calling API
          const user = JSON.parse(userData)
          const tenant = tenantData && tenantData !== 'null' ? JSON.parse(tenantData) : null

          // Set user immediately to avoid logout
          dispatch({
            type: 'SET_USER',
            payload: { user, tenant },
          })

          // Não validar com servidor se já temos dados locais
          // Isso evita loops infinitos
        } else {
          // No local data - não fazer nada, apenas parar o loading
          dispatch({ type: 'SET_LOADING', payload: false })
        }
      } catch (error) {
        console.error('[AUTH-CONTEXT] Erro ao inicializar auth:', error)
        dispatch({ type: 'SET_LOADING', payload: false })
      }
    }

    initializeAuth()

    return () => {
      mounted = false;
    }
  }, []) // Execute only once on mount

  const clearAuthData = () => {
    localStorage.removeItem('auth_user')
    localStorage.removeItem('auth_tenant')
  }

  const saveAuthData = (user: User, tenant: Tenant | null) => {
    localStorage.setItem('auth_user', JSON.stringify(user))
    localStorage.setItem('auth_tenant', tenant ? JSON.stringify(tenant) : 'null')
  }

  // ✅ CORRIGIDO (BUG #8): Wrap login with useCallback for stable reference
  const login = useCallback(async (credentials: LoginCredentials) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      const response = await authService.login(credentials)

      saveAuthData(response.user, response.tenant)

      dispatch({
        type: 'SET_USER',
        payload: {
          user: response.user,
          tenant: response.tenant,
        },
      })

      toast.success('Login realizado com sucesso!')
    } catch (error: unknown) {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao fazer login'
      dispatch({ type: 'SET_ERROR', payload: errorMessage })
      toast.error(errorMessage)
      throw error
    }
  }, [])

  // ✅ CORRIGIDO: Wrap register with useCallback
  const register = useCallback(async (data: RegisterData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      const response = await authService.register(data)

      saveAuthData(response.user, response.tenant)

      dispatch({
        type: 'SET_USER',
        payload: {
          user: response.user,
          tenant: response.tenant,
        },
      })

      toast.success('Cadastro realizado com sucesso!')
    } catch (error: unknown) {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao fazer cadastro'
      dispatch({ type: 'SET_ERROR', payload: errorMessage })
      toast.error(errorMessage)
      throw error
    }
  }, [])

  // ✅ CORRIGIDO: Wrap logout with useCallback
  const logout = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      await authService.logout()
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      clearAuthData()
      dispatch({ type: 'LOGOUT' })
      toast.success('Logout realizado com sucesso!')
    }
  }, [])

  // ✅ CORRIGIDO: Wrap forgotPassword with useCallback
  const forgotPassword = useCallback(async (data: ForgotPasswordData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      await authService.forgotPassword(data)
      toast.success('Email de recuperação enviado!')
    } catch (error: unknown) {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao enviar email de recuperação'
      dispatch({ type: 'SET_ERROR', payload: errorMessage })
      toast.error(errorMessage)
      throw error
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }, [])

  // ✅ CORRIGIDO: Wrap resetPassword with useCallback
  const resetPassword = useCallback(async (data: ResetPasswordData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      await authService.resetPassword(data)
      toast.success('Senha redefinida com sucesso!')
    } catch (error: unknown) {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao redefinir senha'
      dispatch({ type: 'SET_ERROR', payload: errorMessage })
      toast.error(errorMessage)
      throw error
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }, [])

  // ✅ CORRIGIDO: Wrap verifyEmail with useCallback
  const verifyEmail = useCallback(async (data: VerifyEmailData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      await authService.verifyEmail(data)

      // Refresh user data after email verification
      if (state.user) {
        const response = await authService.getCurrentUser()
        saveAuthData(response.user, response.tenant)
        dispatch({
          type: 'SET_USER',
          payload: {
            user: response.user,
            tenant: response.tenant,
          },
        })
      }

      toast.success('Email verificado com sucesso!')
    } catch (error: unknown) {
      const errorMessage =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Erro ao verificar email'
      dispatch({ type: 'SET_ERROR', payload: errorMessage })
      toast.error(errorMessage)
      throw error
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false })
    }
  }, [])

  // ✅ CORRIGIDO: Wrap refreshToken with useCallback
  const refreshToken = useCallback(async () => {
    try {
      await authService.refreshToken()
      // No need to update state as tokens are in httpOnly cookies
    } catch (error) {
      // If refresh fails, clear auth data
      clearAuthData()
      dispatch({ type: 'LOGOUT' })
      throw error
    }
  }, [])

  // Memoize context value to prevent unnecessary re-renders
  const value: AuthContextType = useMemo(() => {
    return {
      user: state.user,
      tenant: state.tenant,
      token: state.token,
      isLoading: state.isLoading,
      isAuthenticated: !!state.user,
      login,
      register,
      logout,
      forgotPassword,
      resetPassword,
      verifyEmail,
      refreshToken,
    }
  }, [
    state.user,
    state.tenant,
    state.token,
    state.isLoading,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    verifyEmail,
    refreshToken
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
