export interface User {
  id: string
  email: string
  name: string
  tenantId: string | null  // null para SUPER_ADMIN
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EQUIPE' | 'PACIENTE' | 'super_admin' | 'admin' | 'equipe' | 'paciente'
  emailVerified?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface Tenant {
  id: string
  name: string
  domain: string
  plan: 'basic' | 'pro' | 'enterprise'
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  email: string
  password: string
  name: string
  clinicName: string
  phone?: string
}

export interface AuthResponse {
  user: User
  tenant: Tenant | null  // null para SUPER_ADMIN
  token: string
  refreshToken: string
}

export interface ForgotPasswordData {
  email: string
}

export interface ResetPasswordData {
  token: string
  password: string
  confirmPassword: string
}

export interface ResetPasswordOTPData {
  code: string
  password: string
  confirmPassword: string
}

export interface ForgotPasswordResponse {
  message: string
  email?: string
}

export interface ValidateOTPResponse {
  valid: boolean
  remainingTime?: number
}

export interface VerifyEmailData {
  token: string
}

export interface AuthContextType {
  user: User | null
  tenant: Tenant | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  logout: () => void
  forgotPassword: (data: ForgotPasswordData) => Promise<void>
  resetPassword: (data: ResetPasswordData) => Promise<void>
  verifyEmail: (data: VerifyEmailData) => Promise<void>
  refreshToken: () => Promise<void>
}

export interface AuthState {
  user: User | null
  tenant: Tenant | null
  token: string | null
  refreshToken: string | null
  isLoading: boolean
  error: string | null
}
