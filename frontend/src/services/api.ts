import type { AxiosInstance, AxiosResponse } from 'axios'
import axios from 'axios'

// Resolve API base URL prioritizing runtime env (env.js), then Vite env, then same-origin proxy
const runtimeEnvApiUrl = (typeof window !== 'undefined' && (window as any).ENV && (window as any).ENV.VITE_API_URL)
const viteEnvApiUrl = import.meta.env.VITE_API_URL
const API_BASE_URL = (runtimeEnvApiUrl ?? viteEnvApiUrl ?? '/api') as string

class ApiClient {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 90000, // 90 second timeout (ASAAS sandbox credit card is slow)
      headers: {
        'Content-Type': 'application/json',
      },
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor - Add Authorization header with JWT
    this.client.interceptors.request.use(
      (config) => {
        // Get token from localStorage and add to Authorization header
        const token = localStorage.getItem('auth_token')
        if (token) {
          config.headers.Authorization = `Bearer ${token}`
        }

        return config
      },
      (error) => {
        return Promise.reject(error)
      }
    )

    // Response interceptor - Handle errors
    this.client.interceptors.response.use(
      (response) => {
        return response
      },
      async (error) => {
        // If 401, clear auth and redirect to login
        if (error.response?.status === 401) {
          // Don't redirect if:
          // 1. Already on auth pages
          // 2. Request is to a public endpoint
          // 3. Current page is a public page
          // 4. Request is to checkout endpoint (public registration flow)
          const isPublicEndpoint = error.config?.url?.includes('/public/')
          const isPublicPage = typeof window !== 'undefined' && window.location.pathname.includes('/public/')
          const isAuthPage = error.config?.url?.includes('/auth/')
          const isCheckoutEndpoint = error.config?.url?.includes('/checkout')

          if (!isAuthPage && !isPublicEndpoint && !isPublicPage && !isCheckoutEndpoint) {
            localStorage.removeItem('auth_token')
            localStorage.removeItem('auth_refresh_token')
            localStorage.removeItem('auth_user')
            localStorage.removeItem('auth_tenant')

            if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
              window.location.href = '/login'
            }
          }
        }

        // If 402 Payment Required, redirect to billing page
        if (error.response?.status === 402) {
          const { redirectTo, message } = error.response.data?.metadata || {}

          // Redirect to billing page if not already there
          if (typeof window !== 'undefined' && window.location.pathname !== '/clinic/billing') {
            window.location.href = redirectTo || '/clinic/billing'
          }

          // Show toast notification via import (will be handled by app-level toast provider)
          console.error('402 Payment Required:', message || 'Pagamento pendente')
        }

        return Promise.reject(error)
      }
    )
  }

  get<T = unknown>(url: string, config = {}): Promise<AxiosResponse<T>> {
    return this.client.get(url, config)
  }

  post<T = unknown>(url: string, data = {}, config = {}): Promise<AxiosResponse<T>> {
    return this.client.post(url, data, config)
  }

  put<T = unknown>(url: string, data = {}, config = {}): Promise<AxiosResponse<T>> {
    return this.client.put(url, data, config)
  }

  patch<T = unknown>(url: string, data = {}, config = {}): Promise<AxiosResponse<T>> {
    return this.client.patch(url, data, config)
  }

  delete<T = unknown>(url: string, config = {}): Promise<AxiosResponse<T>> {
    return this.client.delete(url, config)
  }

  // Teste com fetch puro (sem Axios)
  async testFetch(url: string) {
    try {
      const fullUrl = `${API_BASE_URL}${url}`

      const response = await fetch(fullUrl, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      return response
    } catch (error) {
      throw error
    }
  }

}

export const apiClient = new ApiClient()

// Expor globalmente para debug no console (apenas em desenvolvimento)
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  ;(window as any).testAPI = {
    testFetch: (url: string) => apiClient.testFetch(url),
    testAxios: (url: string) => apiClient.get(url),
  }
}
