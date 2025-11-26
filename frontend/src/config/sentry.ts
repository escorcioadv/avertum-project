// TODO: Install @sentry/react and implement proper Sentry error tracking
// This is a stub implementation to allow the build to pass
// See: Task "Setup Sentry monitoring (12h)" in ROADMAP.md

import type React from 'react'

type SeverityLevel = 'fatal' | 'error' | 'warning' | 'info' | 'debug'

export function initSentry() {
  console.warn('⚠️  Sentry not installed - error tracking disabled')
}

export function captureError(_error: Error, _context?: Record<string, unknown>) {
  // No-op stub
}

export function captureMessage(_message: string, _level: SeverityLevel = 'info') {
  // No-op stub
}

export function setUser(_user: { id?: string; email?: string; name?: string; tenant?: string }) {
  // No-op stub
}

export function setTag(_key: string, _value: string) {
  // No-op stub
}

export function setContext(_key: string, _context: Record<string, unknown>) {
  // No-op stub
}

export function addBreadcrumb(_breadcrumb: {
  message: string
  category?: string
  level?: SeverityLevel
  data?: Record<string, unknown>
}) {
  // No-op stub
}

// React Error Boundary stub
export function SentryErrorBoundary<P>(
  _component: React.ComponentType<P>,
  _options?: unknown
): React.ComponentType<P> {
  return _component
}

// Performance monitoring stub
export function profiledComponent<P>(Component: React.ComponentType<P>) {
  return Component
}

// Custom hook for error reporting
export function useErrorReporting() {
  return {
    captureError,
    captureMessage,
    setUser,
    setTag,
    setContext,
    addBreadcrumb,
  }
}

// API error handler stub
export function handleApiError(error: unknown, endpoint: string) {
  if (import.meta.env.DEV) {
    console.error(`API Error at ${endpoint}:`, error)
  }
}

// Performance monitoring stub
export function monitorAsyncOperation<T>(
  operation: () => Promise<T>,
  _operationName: string
): Promise<T> {
  return operation()
}

export default {
  initSentry,
  captureError,
  captureMessage,
  setUser,
  setTag,
  setContext,
  addBreadcrumb,
}
