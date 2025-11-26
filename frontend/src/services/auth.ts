import type {
  AuthResponse,
  ForgotPasswordData,
  ForgotPasswordResponse,
  LoginCredentials,
  RegisterData,
  ResetPasswordData,
  ResetPasswordOTPData,
  ValidateOTPResponse,
  VerifyEmailData,
} from '../types/auth'
import { apiClient } from './api'

export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await apiClient.post('/auth/login', credentials)

    // Backend returns tokens in response body (localStorage auth)
    const { user, tenant, token, refreshToken } = response.data as {
      user: any
      tenant: any
      token: string
      refreshToken: string
    }

    return {
      user,
      tenant: tenant ? {
        id: tenant.id,
        name: tenant.name,
        domain: '',
        plan: 'basic',
        isActive: tenant.status === 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } : null, // Para SUPER_ADMIN, tenant é null
      token, // JWT access token from backend
      refreshToken, // JWT refresh token from backend
    }
  },

  async register(data: RegisterData): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/register-clinic', data)
    return response.data
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout', {})
    } catch (error) {
      console.warn('Logout request failed:', error)
    } finally {
      // Clear all auth data from localStorage
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_refresh_token')
      localStorage.removeItem('auth_user')
      localStorage.removeItem('auth_tenant')
    }
  },

  async forgotPassword(data: ForgotPasswordData): Promise<ForgotPasswordResponse> {
    const response = await apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', data)
    return response.data
  },

  async resetPassword(data: ResetPasswordData): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/auth/reset-password', data)
    return response.data
  },

  async resetPasswordOTP(data: ResetPasswordOTPData): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/auth/reset-password-otp', data)
    return response.data
  },

  async validateOTP(code: string): Promise<ValidateOTPResponse> {
    const response = await apiClient.post<ValidateOTPResponse>('/auth/validate-otp', { code })
    return response.data
  },

  async verifyEmail(data: VerifyEmailData): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/auth/verify-email', data)
    return response.data
  },

  async refreshToken(): Promise<{ token: string; refreshToken: string }> {
    const response = await apiClient.post('/auth/refresh', {})

    // Backend returns new tokens in response body
    const { token, refreshToken } = response.data as { token: string; refreshToken: string }

    // Update tokens in localStorage
    localStorage.setItem('auth_token', token)
    localStorage.setItem('auth_refresh_token', refreshToken)

    return { token, refreshToken }
  },

  async getCurrentUser(): Promise<AuthResponse> {
    const response = await apiClient.get('/auth/me')

    // Map backend response to expected frontend structure
    const data = response.data as { user: any; tenant: any }
    const tenant = data.tenant

    // Get tokens from localStorage
    const token = localStorage.getItem('auth_token') || ''
    const refreshToken = localStorage.getItem('auth_refresh_token') || ''

    return {
      user: data.user,
      tenant: tenant ? {
        id: tenant.id,
        name: tenant.name,
        domain: '',
        plan: 'basic',
        isActive: tenant.status === 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } : null, // Para SUPER_ADMIN, tenant é null
      token,
      refreshToken
    }
  },

  async resendVerificationEmail(): Promise<{ message: string }> {
    const response = await apiClient.post<{ message: string }>('/auth/resend-verification')
    return response.data
  },
}
