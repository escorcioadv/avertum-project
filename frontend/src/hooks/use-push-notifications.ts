import { useState, useEffect, useCallback } from 'react'
import { toast } from 'react-hot-toast'
import { useAuth } from '@/contexts/auth-context'

export interface PushSubscriptionInfo {
  endpoint: string
  keys: {
    p256dh: string
    auth: string
  }
  userAgent: string
  userId?: string
  tenantId?: string
}

export interface NotificationPermissionState {
  permission: NotificationPermission
  isSupported: boolean
  canRequestPermission: boolean
}

interface UsePushNotificationsReturn {
  // Permission state
  permissionState: NotificationPermissionState

  // Subscription state
  isSubscribed: boolean
  subscription: PushSubscription | null
  isLoading: boolean

  // Actions
  requestPermission: () => Promise<boolean>
  subscribe: () => Promise<boolean>
  unsubscribe: () => Promise<boolean>

  // Service Worker state
  serviceWorkerRegistered: boolean
  serviceWorkerError: string | null

  // Test functions
  testNotification: () => void
  sendTestPushNotification: () => Promise<boolean>
}

// VAPID public key - should be stored in environment variables
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || 'BEl62iUYgUivxIkv69yViEuiBIa40HI8TQjdHUoMh8l8uFV5s5_lAR8OcWNe8Jh1UCUCUlpASL8g5Rzi7nXvgGI'

export function usePushNotifications(): UsePushNotificationsReturn {
  const { user, token } = useAuth()

  const [permissionState, setPermissionState] = useState<NotificationPermissionState>({
    permission: 'default',
    isSupported: false,
    canRequestPermission: false
  })

  const [isSubscribed, setIsSubscribed] = useState(false)
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [serviceWorkerRegistered, setServiceWorkerRegistered] = useState(false)
  const [serviceWorkerError, setServiceWorkerError] = useState<string | null>(null)

  // Check if push notifications are supported
  const isPushSupported = useCallback(() => {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    )
  }, [])

  // Convert VAPID key to Uint8Array
  const urlBase64ToUint8Array = useCallback((base64String: string) => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4)
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/')

    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
  }, [])

  // Initialize permission state
  useEffect(() => {
    const supported = isPushSupported()

    setPermissionState({
      permission: supported ? Notification.permission : 'denied',
      isSupported: supported,
      canRequestPermission: supported && Notification.permission === 'default'
    })
  }, [isPushSupported])

  // Register service worker
  useEffect(() => {
    if (!isPushSupported()) return

    const registerServiceWorker = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        })

        console.log('Service Worker registered:', registration)
        setServiceWorkerRegistered(true)

        // Check if already subscribed
        const existingSubscription = await registration.pushManager.getSubscription()
        if (existingSubscription) {
          setSubscription(existingSubscription)
          setIsSubscribed(true)
        }

        // Listen for service worker updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                toast('Nova versão disponível! Recarregue a página para atualizar.', {
                  duration: 10000,
                  position: 'bottom-center'
                })
              }
            })
          }
        })

      } catch (error) {
        console.error('Service Worker registration failed:', error)
        setServiceWorkerError(error instanceof Error ? error.message : 'Registration failed')
      }
    }

    registerServiceWorker()
  }, [isPushSupported])

  // Request notification permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isPushSupported()) {
      toast.error('Notificações push não são suportadas neste navegador')
      return false
    }

    if (Notification.permission === 'denied') {
      toast.error('Permissão para notificações foi negada. Habilite nas configurações do navegador.')
      return false
    }

    if (Notification.permission === 'granted') {
      return true
    }

    try {
      const permission = await Notification.requestPermission()

      setPermissionState(prev => ({
        ...prev,
        permission,
        canRequestPermission: permission === 'default'
      }))

      if (permission === 'granted') {
        toast.success('Permissão para notificações concedida!')
        return true
      } else {
        toast.error('Permissão para notificações negada')
        return false
      }
    } catch (error) {
      console.error('Error requesting notification permission:', error)
      toast.error('Erro ao solicitar permissão para notificações')
      return false
    }
  }, [isPushSupported])

  // Subscribe to push notifications
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!isPushSupported() || !serviceWorkerRegistered) {
      toast.error('Service Worker não está registrado')
      return false
    }

    if (!user || !token) {
      toast.error('Usuário não autenticado')
      return false
    }

    setIsLoading(true)

    try {
      // Request permission first
      const hasPermission = await requestPermission()
      if (!hasPermission) {
        setIsLoading(false)
        return false
      }

      const registration = await navigator.serviceWorker.ready

      // Subscribe to push notifications
      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      })

      // Send subscription to server
      const subscriptionData: PushSubscriptionInfo = {
        endpoint: pushSubscription.endpoint,
        keys: {
          p256dh: btoa(String.fromCharCode(...new Uint8Array(pushSubscription.getKey('p256dh')!))),
          auth: btoa(String.fromCharCode(...new Uint8Array(pushSubscription.getKey('auth')!)))
        },
        userAgent: navigator.userAgent,
        userId: user.id,
        tenantId: user.tenantId ?? undefined
      }

      // Send to backend
      const response = await fetch('/push-notifications/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(subscriptionData)
      })

      if (!response.ok) {
        throw new Error(`Server error: ${response.status}`)
      }

      setSubscription(pushSubscription)
      setIsSubscribed(true)
      toast.success('Notificações push ativadas com sucesso!')

      return true

    } catch (error) {
      console.error('Error subscribing to push notifications:', error)
      toast.error('Erro ao ativar notificações push')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [isPushSupported, serviceWorkerRegistered, user, token, requestPermission, urlBase64ToUint8Array])

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!subscription || !token) {
      return false
    }

    setIsLoading(true)

    try {
      // Unsubscribe from browser
      const unsubscribed = await subscription.unsubscribe()

      if (unsubscribed) {
        // Remove from server
        await fetch('/push-notifications/unsubscribe', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            endpoint: subscription.endpoint
          })
        })

        setSubscription(null)
        setIsSubscribed(false)
        toast.success('Notificações push desativadas')

        return true
      }

      return false

    } catch (error) {
      console.error('Error unsubscribing from push notifications:', error)
      toast.error('Erro ao desativar notificações push')
      return false
    } finally {
      setIsLoading(false)
    }
  }, [subscription, token])

  // Test local notification
  const testNotification = useCallback(() => {
    if (Notification.permission === 'granted') {
      new Notification('Jurídico SaaS - Teste', {
        body: 'Esta é uma notificação de teste local',
        icon: '/icon-192.png',
        badge: '/badge-72.png',
        tag: 'test'
      })
    } else {
      toast.error('Permissão para notificações não concedida')
    }
  }, [])

  // Send test push notification via server
  const sendTestPushNotification = useCallback(async (): Promise<boolean> => {
    if (!isSubscribed || !token) {
      toast.error('Não inscrito em notificações push')
      return false
    }

    try {
      const response = await fetch('/push-notifications/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: 'Teste - Jurídico SaaS',
          message: 'Esta é uma notificação push de teste',
          data: {
            type: 'test',
            timestamp: Date.now()
          }
        })
      })

      if (response.ok) {
        toast.success('Notificação push de teste enviada!')
        return true
      } else {
        throw new Error(`Server error: ${response.status}`)
      }

    } catch (error) {
      console.error('Error sending test push notification:', error)
      toast.error('Erro ao enviar notificação push de teste')
      return false
    }
  }, [isSubscribed, token])

  return {
    permissionState,
    isSubscribed,
    subscription,
    isLoading,
    requestPermission,
    subscribe,
    unsubscribe,
    serviceWorkerRegistered,
    serviceWorkerError,
    testNotification,
    sendTestPushNotification
  }
}

// Component hook for managing notification preferences
export function useNotificationPreferences() {
  const [preferences, setPreferences] = useState({
    complaints: true,
    documents: true,
    education: true,
    system: true,
    urgent: true
  })

  const { token } = useAuth()

  // Load preferences from server
  useEffect(() => {
    const loadPreferences = async () => {
      if (!token) return

      try {
        const response = await fetch('/user/notification-preferences', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })

        if (response.ok) {
          const data = await response.json() as { preferences: typeof preferences }
          setPreferences(data.preferences)
        }
      } catch (error) {
        console.error('Failed to load notification preferences:', error)
      }
    }

    loadPreferences()
  }, [token])

  // Save preferences to server
  const updatePreferences = useCallback(async (newPreferences: typeof preferences) => {
    if (!token) return false

    try {
      const response = await fetch('/user/notification-preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ preferences: newPreferences })
      })

      if (response.ok) {
        setPreferences(newPreferences)
        toast.success('Preferências de notificação salvas')
        return true
      }

      return false
    } catch (error) {
      console.error('Failed to save notification preferences:', error)
      toast.error('Erro ao salvar preferências')
      return false
    }
  }, [token])

  return {
    preferences,
    updatePreferences
  }
}