import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { toast } from 'react-hot-toast'
import { authService } from '../services/auth'
import type {
  ForgotPasswordData,
  LoginCredentials,
  RegisterData,
  ResetPasswordData,
  Tenant,
  User,
  VerifyEmailData,
} from '../types/auth'

interface AuthState {
  // State
  user: User | null
  tenant: Tenant | null
  token: string | null
  refreshToken: string | null
  isLoading: boolean
  error: string | null
  isAuthenticated: boolean

  // Actions
  setLoading: (loading: boolean) => void
  setUser: (user: User, tenant: Tenant, token: string, refreshToken: string) => void
  setError: (error: string) => void
  clearError: () => void
  logout: () => Promise<void>
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  forgotPassword: (data: ForgotPasswordData) => Promise<void>
  resetPassword: (data: ResetPasswordData) => Promise<void>
  verifyEmail: (data: VerifyEmailData) => Promise<void>
  refreshAuthToken: () => Promise<void>
  initializeAuth: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Initial state
      user: null,
      tenant: null,
      token: null,
      refreshToken: null,
      isLoading: true,
      error: null,
      isAuthenticated: false,

      // Actions
      setLoading: (isLoading) => set({ isLoading }),

      setUser: (user, tenant, token, refreshToken) =>
        set({
          user,
          tenant,
          token,
          refreshToken,
          isLoading: false,
          error: null,
          isAuthenticated: true,
        }),

      setError: (error) => set({ error, isLoading: false }),

      clearError: () => set({ error: null }),

      logout: async () => {
        try {
          set({ isLoading: true })
          await authService.logout()
        } catch (error) {
          console.error('Logout error:', error)
        } finally {
          set({
            user: null,
            tenant: null,
            token: null,
            refreshToken: null,
            isLoading: false,
            error: null,
            isAuthenticated: false,
          })
          toast.success('Logout realizado com sucesso!')
        }
      },

      login: async (credentials) => {
        try {
          set({ isLoading: true, error: null })

          const response = await authService.login(credentials)

          // Save token to localStorage
          if (response.token) {
            localStorage.setItem('token', response.token)
            console.log('[AUTH] Token salvo no localStorage')
          }

          set({
            user: response.user,
            tenant: response.tenant,
            token: response.token,
            refreshToken: response.refreshToken,
            isLoading: false,
            error: null,
            isAuthenticated: true,
          })

          toast.success('Login realizado com sucesso!')
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.message || 'Erro ao fazer login'
          set({ error: errorMessage, isLoading: false })
          toast.error(errorMessage)
          throw error
        }
      },

      register: async (data) => {
        try {
          set({ isLoading: true, error: null })

          const response = await authService.register(data)

          set({
            user: response.user,
            tenant: response.tenant,
            token: response.token,
            refreshToken: response.refreshToken,
            isLoading: false,
            error: null,
            isAuthenticated: true,
          })

          toast.success('Cadastro realizado com sucesso!')
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.message || 'Erro ao fazer cadastro'
          set({ error: errorMessage, isLoading: false })
          toast.error(errorMessage)
          throw error
        }
      },

      forgotPassword: async (data) => {
        try {
          set({ isLoading: true, error: null })

          await authService.forgotPassword(data)
          toast.success('Email de recuperação enviado!')
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.message || 'Erro ao enviar email de recuperação'
          set({ error: errorMessage })
          toast.error(errorMessage)
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      resetPassword: async (data) => {
        try {
          set({ isLoading: true, error: null })

          await authService.resetPassword(data)
          toast.success('Senha redefinida com sucesso!')
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.message || 'Erro ao redefinir senha'
          set({ error: errorMessage })
          toast.error(errorMessage)
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      verifyEmail: async (data) => {
        try {
          set({ isLoading: true, error: null })

          await authService.verifyEmail(data)

          // Refresh user data after email verification
          const state = get()
          if (state.token) {
            const response = await authService.getCurrentUser()
            set({
              user: response.user,
              tenant: response.tenant,
            })
          }

          toast.success('Email verificado com sucesso!')
        } catch (error: any) {
          const errorMessage =
            error?.response?.data?.message || 'Erro ao verificar email'
          set({ error: errorMessage })
          toast.error(errorMessage)
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      refreshAuthToken: async () => {
        try {
          const response = await authService.refreshToken()
          set({ token: response.token })
        } catch (error) {
          // If refresh fails, logout user
          const { logout } = get()
          await logout()
          throw error
        }
      },

      initializeAuth: async () => {
        try {
          const state = get()

          if (state.token && state.refreshToken) {
            // Verify token is still valid by fetching current user
            try {
              const response = await authService.getCurrentUser()
              set({
                user: response.user,
                tenant: response.tenant,
                isLoading: false,
                isAuthenticated: true,
              })
            } catch (_error) {
              // Token is invalid, clear state
              set({
                user: null,
                tenant: null,
                token: null,
                refreshToken: null,
                isLoading: false,
                isAuthenticated: false,
              })
            }
          } else {
            set({ isLoading: false })
          }
        } catch (error) {
          console.error('Failed to initialize auth:', error)
          set({ isLoading: false })
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        tenant: state.tenant,
        token: state.token,
        refreshToken: state.refreshToken,
        _timestamp: Date.now(), // Add timestamp for expiration check
      }),
      version: 1,
      // Add custom merge function to check expiration (7 days = 604800000 ms)
      merge: (persistedState: any, currentState: any) => {
        const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000
        const now = Date.now()

        // Check if stored data is expired (older than 7 days)
        if (persistedState?._timestamp && (now - persistedState._timestamp) > sevenDaysInMs) {
          console.log('[AUTH STORE] Persisted data expired (older than 7 days), clearing...')
          return currentState // Return clean state if expired
        }

        // Merge persisted state with current state
        return {
          ...currentState,
          ...persistedState,
        }
      },
    }
  )
)

// Hook for easy access to auth state and actions
export const useAuth = () => {
  const {
    user,
    tenant,
    token,
    isLoading,
    isAuthenticated,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    verifyEmail,
    refreshToken,
    initializeAuth,
  } = useAuthStore()

  return {
    user,
    tenant,
    token,
    isLoading,
    isAuthenticated,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    verifyEmail,
    refreshToken,
    initializeAuth,
  }
}
