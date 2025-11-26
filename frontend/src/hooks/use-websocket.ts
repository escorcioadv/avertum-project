import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'

// Resolve WebSocket URL prioritizing runtime env (env.js), then Vite env, then same-origin proxy
const runtimeEnvWsUrl = (typeof window !== 'undefined' && (window as any).ENV && (window as any).ENV.VITE_WEBSOCKET_URL)
const viteEnvWsUrl = import.meta.env.VITE_WEBSOCKET_URL
const WEBSOCKET_URL = (runtimeEnvWsUrl ?? viteEnvWsUrl ?? window.location.origin) as string

export const useWebSocket = () => {
  const [isConnected, setIsConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    // Get auth token from localStorage
    const token = localStorage.getItem('auth_token')

    if (!token) {
      console.log('[WebSocket] No auth token found, skipping connection')
      return
    }

    // Initialize socket connection
    const socket = io(WEBSOCKET_URL, {
      auth: {
        token
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    })

    socket.on('connect', () => {
      console.log('[WebSocket] Connected:', socket.id)
      setIsConnected(true)
    })

    socket.on('disconnect', (reason) => {
      console.log('[WebSocket] Disconnected:', reason)
      setIsConnected(false)
    })

    socket.on('connect_error', (error) => {
      console.error('[WebSocket] Connection error:', error)
      setIsConnected(false)
    })

    socketRef.current = socket

    return () => {
      if (socket) {
        console.log('[WebSocket] Cleaning up connection')
        socket.disconnect()
      }
    }
  }, [])

  return {
    socket: socketRef.current,
    isConnected
  }
}
