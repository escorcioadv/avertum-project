import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, ExternalLink, CheckCircle, AlertCircle, Trash2 } from 'lucide-react'
import { apiClient } from '@/services/api'

interface DriveIntegrationStatus {
  provider: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface DriveStatus {
  googleDrive: DriveIntegrationStatus | null
  oneDrive: DriveIntegrationStatus | null
}

interface DriveSettingsProps {
  onSettingsChange?: () => void
}

export default function DriveSettings({ onSettingsChange }: DriveSettingsProps) {
  const [driveStatus, setDriveStatus] = useState<DriveStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [connectingProvider, setConnectingProvider] = useState<string | null>(null)
  const [disconnectingProvider, setDisconnectingProvider] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    fetchDriveStatus()
  }, [])

  const fetchDriveStatus = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await apiClient.get('/integrations/drive/status')
      setDriveStatus((response.data as { status: DriveStatus }).status)
    } catch (error: any) {
      console.error('Error fetching drive status:', error)
      setError('Erro ao carregar status das integrações')
    } finally {
      setLoading(false)
    }
  }

  const connectDrive = async (provider: 'google' | 'onedrive') => {
    try {
      setConnectingProvider(provider)
      setError(null)

      const endpoint = provider === 'google'
        ? '/integrations/drive/google/auth'
        : '/integrations/drive/onedrive/auth'

      const response = await apiClient.get(endpoint)

      // Open OAuth URL in new window
      const authWindow = window.open(
        (response.data as { authUrl: string }).authUrl,
        'drive_auth',
        'width=600,height=700,scrollbars=yes,resizable=yes'
      )

      // Listen for OAuth callback
      const messageHandler = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return

        if (event.data.type === 'OAUTH_SUCCESS' && event.data.code) {
          try {
            const callbackEndpoint = provider === 'google'
              ? '/integrations/drive/google/callback'
              : '/integrations/drive/onedrive/callback'

            await apiClient.post(callbackEndpoint, { code: event.data.code })

            setSuccess(`${provider === 'google' ? 'Google Drive' : 'OneDrive'} conectado com sucesso!`)
            await fetchDriveStatus()
            onSettingsChange?.()

            authWindow?.close()
            window.removeEventListener('message', messageHandler)
          } catch (error: any) {
            console.error('OAuth callback error:', error)
            setError(`Erro ao conectar ${provider === 'google' ? 'Google Drive' : 'OneDrive'}`)
          }
        } else if (event.data.type === 'OAUTH_ERROR') {
          setError('Erro na autenticação. Tente novamente.')
          authWindow?.close()
          window.removeEventListener('message', messageHandler)
        }
      }

      window.addEventListener('message', messageHandler)

      // Check if window was closed manually
      const checkClosed = window.setInterval(() => {
        if (authWindow?.closed) {
          clearInterval(checkClosed)
          window.removeEventListener('message', messageHandler)
        }
      }, 1000)

      // Safety cleanup on component unmount or provider change
      const abortController = new AbortController()
      const cleanup = () => {
        try {
          window.removeEventListener('message', messageHandler)
          clearInterval(checkClosed)
          authWindow?.close()
        } catch { }
      }
      abortController.signal.addEventListener('abort', cleanup)
        // Store controller on window to allow GC if needed (no-op if not used)
        ; (window as any).__driveAuthAbortController = abortController

    } catch (error: any) {
      console.error('Error initiating OAuth:', error)
      setError(`Erro ao iniciar conexão com ${provider === 'google' ? 'Google Drive' : 'OneDrive'}`)
    } finally {
      setConnectingProvider(null)
    }
  }

  const disconnectDrive = async (provider: 'google' | 'onedrive') => {
    try {
      setDisconnectingProvider(provider)
      setError(null)

      await apiClient.delete(`/integrations/drive/${provider}`)

      setSuccess(`${provider === 'google' ? 'Google Drive' : 'OneDrive'} desconectado com sucesso!`)
      await fetchDriveStatus()
      onSettingsChange?.()

    } catch (error: any) {
      console.error('Error disconnecting drive:', error)
      setError(`Erro ao desconectar ${provider === 'google' ? 'Google Drive' : 'OneDrive'}`)
    } finally {
      setDisconnectingProvider(null)
    }
  }

  const clearMessages = () => {
    setError(null)
    setSuccess(null)
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Integrações com Drives Externos</CardTitle>
          <CardDescription>
            Configure o salvamento automático de documentos assinados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Carregando...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Integrações com Drives Externos</CardTitle>
        <CardDescription>
          Configure o salvamento automático de documentos assinados em serviços de nuvem externos.
          Os documentos serão organizados em pastas específicas da sua clínica.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="error" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearMessages}
              className="ml-auto"
            >
              ×
            </Button>
          </Alert>
        )}

        {success && (
          <Alert className="mb-4 border-green-200 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">{success}</AlertDescription>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearMessages}
              className="ml-auto"
            >
              ×
            </Button>
          </Alert>
        )}

        {/* Google Drive Integration */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6.28 7.22L7.22 6.28c.39-.39 1.02-.39 1.41 0L12 9.66l3.37-3.38c.39-.39 1.02-.39 1.41 0l.94.94c.39.39.39 1.02 0 1.41L14.34 12l3.38 3.37c.39.39.39 1.02 0 1.41l-.94.94c-.39.39-1.02.39-1.41 0L12 14.34l-3.37 3.38c-.39.39-1.02.39-1.41 0l-.94-.94c-.39-.39-.39-1.02 0-1.41L9.66 12L6.28 8.63c-.39-.39-.39-1.02 0-1.41z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-medium">Google Drive</h3>
                <p className="text-sm text-gray-600">
                  {driveStatus?.googleDrive?.isActive
                    ? 'Conectado e ativo'
                    : 'Não conectado'
                  }
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {driveStatus?.googleDrive?.isActive ? (
                <>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm text-green-600">Ativo</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => disconnectDrive('google')}
                    disabled={disconnectingProvider === 'google'}
                  >
                    {disconnectingProvider === 'google' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Desconectar
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => connectDrive('google')}
                  disabled={connectingProvider === 'google'}
                >
                  {connectingProvider === 'google' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-2" />
                  )}
                  Conectar
                </Button>
              )}
            </div>
          </div>

          {driveStatus?.googleDrive?.isActive && (
            <div className="ml-11 text-sm text-gray-600">
              Conectado em: {new Date(driveStatus.googleDrive.createdAt).toLocaleDateString('pt-BR')}
            </div>
          )}
        </div>

        {/* OneDrive Integration */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.79 13.38c-.18 0-.36 0-.54-.02-.41-2.56-2.63-4.49-5.25-4.49-2.62 0-4.84 1.93-5.25 4.49-.18.02-.36.02-.54.02-2.42 0-4.37 1.95-4.37 4.37s1.95 4.37 4.37 4.37h11.58c2.42 0 4.37-1.95 4.37-4.37s-1.95-4.37-4.37-4.37z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-medium">Microsoft OneDrive</h3>
                <p className="text-sm text-gray-600">
                  {driveStatus?.oneDrive?.isActive
                    ? 'Conectado e ativo'
                    : 'Não conectado'
                  }
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {driveStatus?.oneDrive?.isActive ? (
                <>
                  <div className="flex items-center space-x-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm text-green-600">Ativo</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => disconnectDrive('onedrive')}
                    disabled={disconnectingProvider === 'onedrive'}
                  >
                    {disconnectingProvider === 'onedrive' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Desconectar
                  </Button>
                </>
              ) : (
                <Button
                  onClick={() => connectDrive('onedrive')}
                  disabled={connectingProvider === 'onedrive'}
                >
                  {connectingProvider === 'onedrive' ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-2" />
                  )}
                  Conectar
                </Button>
              )}
            </div>
          </div>

          {driveStatus?.oneDrive?.isActive && (
            <div className="ml-11 text-sm text-gray-600">
              Conectado em: {new Date(driveStatus.oneDrive.createdAt).toLocaleDateString('pt-BR')}
            </div>
          )}
        </div>

        {/* Information Section */}
        <div className="mt-8 p-4 bg-gray-50 rounded-lg">
          <h4 className="text-sm font-medium text-gray-800 mb-2">Como funciona:</h4>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• Documentos assinados são automaticamente salvos nos drives configurados</li>
            <li>• Uma pasta específica da sua clínica é criada automaticamente</li>
            <li>• Os arquivos são organizados por data de assinatura</li>
            <li>• As credenciais são armazenadas de forma segura e criptografada</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}