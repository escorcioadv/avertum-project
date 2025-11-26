import { Turnstile } from '@marsidev/react-turnstile'
import React, { useEffect, useState } from 'react'

interface CaptchaWidgetProps {
  onVerify: (token: string) => void
  onError?: (error: Error | string | unknown) => void
  onExpire?: () => void
  theme?: 'light' | 'dark' | 'auto'
  size?: 'normal' | 'compact'
  action?: string
  className?: string
  required?: boolean
  id?: string
}

interface CaptchaConfig {
  provider: 'turnstile' | 'hcaptcha' | 'recaptcha' | 'mock'
  siteKey?: string
  enabled: boolean
}

export const CaptchaWidget: React.FC<CaptchaWidgetProps> = ({
  onVerify,
  onError,
  onExpire,
  theme = 'light',
  size = 'normal',
  action = 'submit-form',
  className = '',
  required = true,
  id,
}) => {
  const [config, setConfig] = useState<CaptchaConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchCaptchaConfig()
  }, [])

  const fetchCaptchaConfig = async () => {
    try {
      const response = await fetch('/config/captcha')
      if (response.ok) {
        const configData = await response.json() as CaptchaConfig
        setConfig(configData)
      } else {
        // Fallback configuration
        setConfig({
          provider: 'turnstile',
          siteKey:
            import.meta.env.VITE_TURNSTILE_SITE_KEY ||
            import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
            import.meta.env.VITE_HCAPTCHA_SITE_KEY,
          enabled: true,
        })
      }
    } catch (err) {
      console.error('Failed to fetch captcha config:', err)
      setError('Falha ao carregar configuração do captcha')
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = (token: string) => {
    console.log('🤖 Captcha verified:', { token: `${token.substring(0, 20)}...` })
    onVerify(token)
  }

  const handleError = (error: Error | string | unknown) => {
    console.error('🚨 Captcha error:', error)
    setError('Erro na verificação do captcha')
    onError?.(error)
  }

  const handleExpire = () => {
    console.log('⏰ Captcha expired')
    setError('Captcha expirou, por favor refaça a verificação')
    onExpire?.()
  }

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-4 ${className}`}>
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-sm text-gray-600">Carregando captcha...</span>
      </div>
    )
  }

  if (!config?.enabled) {
    return null
  }

  if (!config.siteKey) {
    return (
      <div className={`p-4 bg-yellow-50 border border-yellow-200 rounded-md ${className}`}>
        <p className="text-sm text-yellow-800">⚠️ Captcha não configurado</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-md ${className}`}>
        <p className="text-sm text-red-800">{error}</p>
        <button
          type="button"
          onClick={() => {
            setError(null)
            fetchCaptchaConfig()
          }}
          className="mt-2 text-xs text-red-600 hover:text-red-800 underline"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  // Render different captcha providers
  switch (config.provider) {
    case 'turnstile':
      return (
        <div className={`captcha-widget ${className}`} id={id}>
          {React.createElement(Turnstile as any, {
            sitekey: config.siteKey,
            onVerify: handleVerify,
            onError: handleError,
            onExpire: handleExpire,
            options: {
              theme,
              size,
              action,
              retry: 'auto',
            }
          })}
          {required && <p className="text-xs text-gray-500 mt-1">* Verificação obrigatória</p>}
        </div>
      )

    case 'hcaptcha':
      return (
        <div className={`captcha-widget ${className}`} id={id}>
          <div
            className="h-captcha"
            data-sitekey={config.siteKey}
            data-theme={theme}
            data-size={size}
            data-callback="hcaptchaCallback"
            data-error-callback="hcaptchaError"
            data-expired-callback="hcaptchaExpired"
          ></div>
          {required && <p className="text-xs text-gray-500 mt-1">* Verificação obrigatória</p>}
        </div>
      )

    case 'recaptcha':
      return (
        <div className={`captcha-widget ${className}`} id={id}>
          <div
            className="g-recaptcha"
            data-sitekey={config.siteKey}
            data-theme={theme}
            data-size={size}
            data-callback="recaptchaCallback"
            data-error-callback="recaptchaError"
            data-expired-callback="recaptchaExpired"
          ></div>
          {required && <p className="text-xs text-gray-500 mt-1">* Verificação obrigatória</p>}
        </div>
      )

    case 'mock':
      if (import.meta.env.DEV) {
        return (
          <div
            className={`captcha-widget p-4 bg-gray-100 border-2 border-dashed border-gray-300 rounded-md ${className}`}
            id={id}
          >
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-2">🤖 Mock Captcha (Development)</p>
              <button
                type="button"
                onClick={() => handleVerify(`mock-token-${Date.now()}`)}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
              >
                Verificar (Mock)
              </button>
            </div>
            {required && (
              <p className="text-xs text-gray-500 mt-1 text-center">* Verificação obrigatória</p>
            )}
          </div>
        )
      }
      return null

    default:
      return (
        <div className={`p-4 bg-gray-50 border border-gray-200 rounded-md ${className}`}>
          <p className="text-sm text-gray-600">
            Provider de captcha não suportado: {config.provider}
          </p>
        </div>
      )
  }
}

export default CaptchaWidget
