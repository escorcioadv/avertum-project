import type { ReactNode } from 'react'
import { createContext, useContext, useReducer, useCallback, useMemo, useEffect, useRef } from 'react'
import { toast } from 'react-hot-toast'
import { authService } from '../services/auth'
import { apiClient } from '../services/api'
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
      payload: { user: User; tenant: Tenant | null; token: string; refreshToken: string }
    }
  | { type: 'SET_ERROR'; payload: string }
  | { type: 'CLEAR_ERROR' }
  | { type: 'LOGOUT' }

const initialState: AuthState = {
  user: null,
  tenant: null,
  token: null,
  refreshToken: null,
  isLoading: false, // MUDANÇA CRÍTICA: Iniciamos com false para evitar loading infinito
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
        token: action.payload.token,
        refreshToken: action.payload.refreshToken,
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
  const hasInitialized = useRef(false)

  // Inicializar usuário do localStorage
  // Não fazemos validação inicial com /auth/me para evitar logout desnecessário
  // A validação acontece naturalmente nas próximas requisições através do interceptor
  useEffect(() => {
    if (hasInitialized.current) return
    hasInitialized.current = true

    // Tentar carregar usuário do localStorage
    const userData = localStorage.getItem('auth_user')
    const tenantData = localStorage.getItem('auth_tenant')
    const token = localStorage.getItem('auth_token')
    const refreshToken = localStorage.getItem('auth_refresh_token')

    if (userData && token) {
      try {
        const user = JSON.parse(userData)
        const tenant = tenantData && tenantData !== 'null' ? JSON.parse(tenantData) : null

        console.log('[AuthContext] Carregando usuário do localStorage')
        dispatch({
          type: 'SET_USER',
          payload: { user, tenant, token, refreshToken: refreshToken || '' },
        })

        // Auth validation will happen automatically on the first API call
        // If tokens are expired, the interceptor will handle logout
      } catch (error) {
        console.error('[AuthContext] Erro ao carregar usuário do localStorage:', error)
        clearAuthData()
      }
    }
  }, [])

  const clearAuthData = () => {
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_refresh_token')
    localStorage.removeItem('auth_user')
    localStorage.removeItem('auth_tenant')
  }

  const saveAuthData = (user: User, tenant: Tenant | null, token: string, refreshToken: string) => {
    localStorage.setItem('auth_token', token)
    localStorage.setItem('auth_refresh_token', refreshToken)
    localStorage.setItem('auth_user', JSON.stringify(user))
    localStorage.setItem('auth_tenant', tenant ? JSON.stringify(tenant) : 'null')
  }

  const login = useCallback(async (credentials: LoginCredentials) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      const response = await authService.login(credentials)

      // Save tokens and user data to localStorage
      saveAuthData(response.user, response.tenant, response.token, response.refreshToken)

      dispatch({
        type: 'SET_USER',
        payload: {
          user: response.user,
          tenant: response.tenant,
          token: response.token,
          refreshToken: response.refreshToken,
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

  const register = useCallback(async (data: RegisterData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      const response = await authService.register(data)

      // Save tokens and user data to localStorage
      saveAuthData(response.user, response.tenant, response.token, response.refreshToken)

      dispatch({
        type: 'SET_USER',
        payload: {
          user: response.user,
          tenant: response.tenant,
          token: response.token,
          refreshToken: response.refreshToken,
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

  const verifyEmail = useCallback(async (data: VerifyEmailData) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true })
      dispatch({ type: 'CLEAR_ERROR' })

      await authService.verifyEmail(data)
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

  const refreshToken = useCallback(async () => {
    try {
      await authService.refreshToken()
    } catch (error) {
      clearAuthData()
      dispatch({ type: 'LOGOUT' })
      throw error
    }
  }, [])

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.user,
    state.tenant,
    state.token,
    state.isLoading
    // Callbacks NÃO incluídos nas dependências intencionalmente para evitar loop infinito
    // Os callbacks são estáveis via useCallback e não precisam estar aqui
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