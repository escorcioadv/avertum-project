// Device Tracking Types

export interface DeviceInfo {
  userAgent: string
  ip: string
  fingerprint: string
  browser?: string
  os?: string
  device?: string
  country?: string
  city?: string
  isMobile?: boolean
  isTablet?: boolean
  isDesktop?: boolean
}

export interface DeviceSession {
  id: string
  userId: string
  tenantId: string
  deviceFingerprint: string
  deviceInfo: DeviceInfo
  isActive: boolean
  isTrusted: boolean
  lastActiveAt: Date
  createdAt: Date
  expiresAt: Date
}

export interface CreateDeviceSessionRequest {
  userId: string
  tenantId: string
  deviceInfo: DeviceInfo
  trustedDevice?: boolean
}

export interface DeviceAlert {
  id: string
  userId: string
  tenantId: string
  alertType: DeviceAlertType
  deviceInfo: DeviceInfo
  message: string
  isRead: boolean
  createdAt: Date
}

export interface DeviceSecurityEvent {
  eventType: DeviceEventType
  deviceInfo: DeviceInfo
  userId?: string
  tenantId?: string
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  description: string
  metadata?: Record<string, any>
}

export interface DeviceStatsResponse {
  totalDevices: number
  activeDevices: number
  trustedDevices: number
  suspiciousDevices: number
  recentLogins: DeviceSession[]
  alertsCount: number
  topCountries: Array<{ country: string; count: number }>
  topBrowsers: Array<{ browser: string; count: number }>
}

// Enums
export enum DeviceAlertType {
  NEW_DEVICE_LOGIN = 'NEW_DEVICE_LOGIN',
  SUSPICIOUS_LOCATION = 'SUSPICIOUS_LOCATION',
  UNUSUAL_ACTIVITY = 'UNUSUAL_ACTIVITY',
  CONCURRENT_SESSIONS = 'CONCURRENT_SESSIONS',
  DEVICE_CHANGE = 'DEVICE_CHANGE'
}

export enum DeviceEventType {
  NEW_DEVICE_DETECTED = 'NEW_DEVICE_DETECTED',
  DEVICE_APPROVED = 'DEVICE_APPROVED',
  DEVICE_BLOCKED = 'DEVICE_BLOCKED',
  SUSPICIOUS_LOGIN = 'SUSPICIOUS_LOGIN',
  SESSION_CREATED = 'SESSION_CREATED',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  MULTIPLE_CONCURRENT_SESSIONS = 'MULTIPLE_CONCURRENT_SESSIONS'
}

export interface DeviceFilters {
  userId?: string
  tenantId?: string
  isActive?: boolean
  isTrusted?: boolean
  startDate?: Date
  endDate?: Date
  country?: string
  browser?: string
  page?: number
  limit?: number
}

export interface TrustDeviceRequest {
  deviceFingerprint: string
  trusted: boolean
}

export interface BlockDeviceRequest {
  deviceFingerprint: string
  reason?: string
}

// Device fingerprinting configuration
export interface FingerprintComponents {
  userAgent: boolean
  screen: boolean
  timezone: boolean
  language: boolean
  platform: boolean
  plugins: boolean
  canvas: boolean
  webgl: boolean
  fonts: boolean
  audio: boolean
}

export const DEFAULT_FINGERPRINT_CONFIG: FingerprintComponents = {
  userAgent: true,
  screen: true,
  timezone: true,
  language: true,
  platform: true,
  plugins: false, // Can be privacy-invasive
  canvas: true,
  webgl: false, // Can be performance-heavy
  fonts: false, // Can be privacy-invasive
  audio: false // Can be privacy-invasive
}