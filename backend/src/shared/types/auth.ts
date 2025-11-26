// Tipos para Sistema de Autenticação

import type { UserRole, UserStatus } from '@/generated/prisma'

// ================================
// AUTHENTICATION TYPES
// ================================

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
  tenantId: string | null  // SUPER_ADMIN pode ter tenantId null
  lastLoginAt?: Date
}

export interface JWTPayload {
  userId: string
  email: string
  tenantId: string | null  // SUPER_ADMIN pode ter tenantId null
  role: UserRole
  iat?: number
  exp?: number
}

export interface RefreshTokenPayload {
  userId: string
  tokenId: string
  iat?: number
  exp?: number
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

// ================================
// REQUEST/RESPONSE TYPES
// ================================

export interface RegisterRequest {
  email: string
  password: string
  name: string
  phone?: string
  tenantId: string
  role?: UserRole
}

export interface RegisterResponse {
  user: Omit<AuthUser, 'tenantId'>
  message: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  user: AuthUser
  tokens: TokenPair
}

export interface RefreshTokenRequest {
  refreshToken: string
}

export interface RefreshTokenResponse {
  tokens: TokenPair
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ForgotPasswordResponse {
  message: string
}

// OTP System Types
export interface ForgotPasswordOTPRequest {
  email: string
  ipAddress?: string
  userAgent?: string
}

export interface ForgotPasswordOTPResponse {
  message: string
  email?: string // Masked email (jo**@example.com)
}

export interface ResetPasswordOTPRequest {
  code: string
  password: string
  confirmPassword: string
}

export interface ValidateOTPResponse {
  valid: boolean
  remainingTime?: number // in seconds
}

export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export interface ResetPasswordResponse {
  message: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface ChangePasswordResponse {
  message: string
}

// ================================
// ERROR TYPES
// ================================

export enum AuthErrorCode {
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  USER_ALREADY_EXISTS = 'USER_ALREADY_EXISTS',
  USER_INACTIVE = 'USER_INACTIVE',
  TENANT_INACTIVE = 'TENANT_INACTIVE',
  INVALID_TOKEN = 'INVALID_TOKEN',
  TOKEN_EXPIRED = 'TOKEN_EXPIRED',
  INVALID_REFRESH_TOKEN = 'INVALID_REFRESH_TOKEN',
  PASSWORD_TOO_WEAK = 'PASSWORD_TOO_WEAK',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
  RESET_TOKEN_INVALID = 'RESET_TOKEN_INVALID',
  RESET_TOKEN_EXPIRED = 'RESET_TOKEN_EXPIRED',
  INSUFFICIENT_PERMISSIONS = 'INSUFFICIENT_PERMISSIONS',
  // OTP System Error Codes
  INVALID_CODE = 'INVALID_CODE',
  CODE_EXPIRED = 'CODE_EXPIRED',
  CODE_ALREADY_USED = 'CODE_ALREADY_USED',
  MAX_ATTEMPTS_EXCEEDED = 'MAX_ATTEMPTS_EXCEEDED',
  WEAK_PASSWORD = 'WEAK_PASSWORD',
}

export interface AuthError extends Error {
  code: AuthErrorCode
  statusCode: number
  metadata?: Record<string, any> // Optional metadata (e.g., paymentId for USER_INACTIVE)
}

// ================================
// CONFIGURATION TYPES
// ================================

export interface JWTConfig {
  accessTokenSecret: string
  refreshTokenSecret: string
  accessTokenExpiresIn: string
  refreshTokenExpiresIn: string
}

export interface PasswordConfig {
  saltRounds: number
  minLength: number
  requireUppercase: boolean
  requireLowercase: boolean
  requireNumbers: boolean
  requireSpecialChars: boolean
}

export interface RateLimitConfig {
  max: number
  timeWindow: number // in milliseconds
}

// ================================
// DATABASE TYPES
// ================================

export interface RefreshTokenRecord {
  id: string
  userId: string
  token: string
  expiresAt: Date
  createdAt: Date
  isRevoked: boolean
}

export interface PasswordResetRecord {
  id: string
  userId: string
  token: string
  expiresAt: Date
  createdAt: Date
  isUsed: boolean
}

// ================================
// MIDDLEWARE TYPES
// ================================

export interface AuthenticatedRequest {
  user: AuthUser
}

export interface PermissionContext {
  user: AuthUser
  resource?: string
  action?: string
}

export enum Permission {
  // Complaint permissions
  COMPLAINT_CREATE = 'complaint:create',
  COMPLAINT_READ = 'complaint:read',
  COMPLAINT_UPDATE = 'complaint:update',
  COMPLAINT_DELETE = 'complaint:delete',
  COMPLAINT_ASSIGN = 'complaint:assign',

  // Document permissions
  DOCUMENT_CREATE = 'document:create',
  DOCUMENT_READ = 'document:read',
  DOCUMENT_UPDATE = 'document:update',
  DOCUMENT_DELETE = 'document:delete',
  DOCUMENT_SIGN = 'document:sign',

  // NPS permissions
  NPS_CREATE = 'nps:create',
  NPS_READ = 'nps:read',
  NPS_UPDATE = 'nps:update',
  NPS_DELETE = 'nps:delete',

  // Course permissions
  COURSE_CREATE = 'course:create',
  COURSE_READ = 'course:read',
  COURSE_UPDATE = 'course:update',
  COURSE_DELETE = 'course:delete',
  COURSE_ENROLL = 'course:enroll',

  // User management permissions
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',

  // Client management permissions
  CLIENT_CREATE = 'client:create',
  CLIENT_READ = 'client:read',
  CLIENT_UPDATE = 'client:update',
  CLIENT_DELETE = 'client:delete',

  // Tenant management permissions (super admin only)
  TENANT_CREATE = 'tenant:create',
  TENANT_READ = 'tenant:read',
  TENANT_UPDATE = 'tenant:update',
  TENANT_DELETE = 'tenant:delete',

  // Admin panel permissions
  ADMIN_TENANTS = 'admin:tenants',
  ADMIN_PLANS = 'admin:plans',
  ADMIN_AUDIT = 'admin:audit',
  ADMIN_DASHBOARD = 'admin:dashboard',
}

// ================================
// EMAIL TYPES
// ================================

export interface EmailTemplate {
  subject: string
  html: string
  text?: string
}

export interface WelcomeEmailData {
  userName: string
  clinicName: string
  loginUrl: string
}

export interface ResetPasswordEmailData {
  userName: string
  resetUrl: string
  expiresInHours: number
}

export interface EmailVerificationData {
  userName: string
  verificationUrl: string
  expiresInHours: number
}
