import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  QrCodeIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { documentService } from '../../services'
import {
  type DocumentField,
  DocumentFieldType,
  type DocumentLink,
  type DocumentPreview,
  type DocumentTemplate,
  type SubmitDocumentRequest,
} from '../../types'

export const PublicDocumentForm: React.FC = () => {
  const { token } = useParams<{ token: string }>()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [link, setLink] = useState<Pick<DocumentLink, 'id' | 'name' | 'description' | 'status' | 'expiresAt' | 'settings' | 'requiresSignature'> | null>(null)
  const [template, setTemplate] = useState<Pick<DocumentTemplate, 'id' | 'name' | 'fields'> | null>(null)
  const [formData, setFormData] = useState<Record<string, string | number | boolean>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [currentStep, setCurrentStep] = useState(0)
  const [showPreview, setShowPreview] = useState(false)
  const [preview, setPreview] = useState<DocumentPreview | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [showQRCode, setShowQRCode] = useState(false)
  const [qrCode, setQRCode] = useState<string | null>(null)
  const [loadingQR, setLoadingQR] = useState(false)

  const stepsPerPage = 5
  const totalSteps = template ? Math.ceil(template.fields.length / stepsPerPage) : 1
  const currentFields =
    template?.fields.slice(currentStep * stepsPerPage, (currentStep + 1) * stepsPerPage) || []

  useEffect(() => {
    if (token) {
      loadForm()
    }
  }, [token])

  const loadForm = async () => {
    try {
      setLoading(true)
      const response = await documentService.getPublicForm(token as string)
      setLink(response.link)
      setTemplate(response.template)

      // Initialize form data with default values
      const initialData: Record<string, string | number | boolean> = {}
      response.template.fields.forEach((field: DocumentField) => {
        initialData[field.name] = field.type === DocumentFieldType.CHECKBOX ? false : ''
      })
      setFormData(initialData)
    } catch (error) {
      console.error('Erro ao carregar formulário:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleFieldChange = async (fieldName: string, value: string | number | boolean) => {
    const newFormData = { ...formData, [fieldName]: value }
    setFormData(newFormData)

    // Clear previous error
    if (errors[fieldName]) {
      setErrors((prev) => ({ ...prev, [fieldName]: '' }))
    }

    // Real-time validation
    if (token) {
      try {
        const validation = await documentService.validateForm(token, newFormData)
        if (!validation.valid) {
          const fieldError = validation.errors.find((e) => e.field === fieldName)
          if (fieldError) {
            setErrors((prev) => ({ ...prev, [fieldName]: fieldError.message }))
          }
        }
      } catch (_error) {
        // Validation error is not critical
      }
    }
  }

  const validateCurrentStep = () => {
    const stepErrors: Record<string, string> = {}

    currentFields.forEach((field: DocumentField) => {
      const value = formData[field.name]

      if (field.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
        stepErrors[field.name] = `${field.label} é obrigatório`
        return
      }

      if (value && field.validation) {
        const { min, max, pattern } = field.validation

        if (min && typeof value === 'string' && value.length < min) {
          stepErrors[field.name] = `${field.label} deve ter pelo menos ${min} caracteres`
        }

        if (max && typeof value === 'string' && value.length > max) {
          stepErrors[field.name] = `${field.label} deve ter no máximo ${max} caracteres`
        }

        if (pattern && typeof value === 'string' && !new RegExp(pattern).test(value)) {
          stepErrors[field.name] = field.validation.message || `${field.label} tem formato inválido`
        }
      }

      // Type-specific validations
      if (value && typeof value === 'string' && field.type === DocumentFieldType.EMAIL) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(value)) {
          stepErrors[field.name] = 'Email inválido'
        }
      }

      if (value && typeof value === 'string' && field.type === DocumentFieldType.PHONE) {
        const phoneRegex = /^\(\d{2}\)\s\d{4,5}-\d{4}$/
        if (!phoneRegex.test(value)) {
          stepErrors[field.name] = 'Telefone inválido. Use o formato (11) 99999-9999'
        }
      }
    })

    setErrors((prev) => ({ ...prev, ...stepErrors }))
    return Object.keys(stepErrors).length === 0
  }

  const handleNextStep = () => {
    if (validateCurrentStep()) {
      setCurrentStep((prev) => Math.min(prev + 1, totalSteps - 1))
    }
  }

  const handlePrevStep = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0))
  }

  const handlePreview = async () => {
    if (!token) return

    try {
      const previewData = await documentService.previewDocument(token, formData)
      setPreview(previewData)
      setShowPreview(true)
    } catch (error) {
      console.error('Erro ao gerar preview:', error)
    }
  }

  const handleShowQRCode = async () => {
    if (!token) return

    try {
      setLoadingQR(true)

      // If we don't have the QR code yet, request it from the API
      if (!qrCode) {
        const response = await documentService.getPublicForm(token)
        if (response.qrCode) {
          setQRCode(response.qrCode)
        } else {
          // Fallback: generate mock QR code with current URL
          const currentUrl = window.location.href
          setQRCode(`data:image/svg+xml;base64,${btoa(`
            <svg width="200" height="200" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
              <rect width="200" height="200" fill="#ffffff"/>
              <!-- Mock QR pattern -->
              <rect x="20" y="20" width="30" height="30" fill="#000000"/>
              <rect x="70" y="20" width="30" height="30" fill="#000000"/>
              <rect x="120" y="20" width="30" height="30" fill="#000000"/>
              <rect x="20" y="70" width="30" height="30" fill="#000000"/>
              <rect x="120" y="70" width="30" height="30" fill="#000000"/>
              <rect x="20" y="120" width="30" height="30" fill="#000000"/>
              <rect x="70" y="120" width="30" height="30" fill="#000000"/>
              <rect x="120" y="120" width="30" height="30" fill="#000000"/>
              <!-- Smaller pattern blocks -->
              <rect x="40" y="40" width="10" height="10" fill="#000000"/>
              <rect x="60" y="60" width="10" height="10" fill="#000000"/>
              <rect x="80" y="80" width="10" height="10" fill="#000000"/>
              <rect x="90" y="40" width="10" height="10" fill="#000000"/>
              <rect x="110" y="90" width="10" height="10" fill="#000000"/>
              <text x="100" y="180" text-anchor="middle" font-family="monospace" font-size="8" fill="#000000">
                ${currentUrl.substring(0, 40)}...
              </text>
            </svg>
          `)}`)
        }
      }
      setShowQRCode(true)
    } catch (error) {
      console.error('Erro ao carregar QR Code:', error)
      // Still show modal with error message
      setShowQRCode(true)
    } finally {
      setLoadingQR(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validateCurrentStep() || !acceptTerms || !token) return

    try {
      setSubmitting(true)

      const submitData: SubmitDocumentRequest = {
        submitterName: String(formData.submitterName || formData.name || ''),
        submitterEmail: String(formData.submitterEmail || formData.email || ''),
        submitterPhone: String(formData.submitterPhone || formData.phone || ''),
        formData,
        acceptTerms,
      }

      await documentService.submitPublicForm(token, submitData)
      setSubmitted(true)
    } catch (error) {
      console.error('Erro ao enviar formulário:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const renderField = (field: DocumentField) => {
    const value = formData[field.name]
    const error = errors[field.name]
    const fieldId = `field-${field.name}`

    const baseClasses = `w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
      error ? 'border-red-300' : 'border-gray-300'
    }`

    const formatPhoneNumber = (phone: string) => {
      const cleaned = phone.replace(/\D/g, '')
      const match = cleaned.match(/^(\d{2})(\d{4,5})(\d{4})$/)
      if (match) {
        return `(${match[1]}) ${match[2]}-${match[3]}`
      }
      return phone
    }

    switch (field.type) {
      case DocumentFieldType.TEXT:
        return (
          <input
            id={fieldId}
            type="text"
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            className={baseClasses}
          />
        )

      case DocumentFieldType.EMAIL:
        return (
          <input
            id={fieldId}
            type="email"
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder || 'email@exemplo.com'}
            className={baseClasses}
          />
        )

      case DocumentFieldType.PHONE:
        return (
          <input
            id={fieldId}
            type="tel"
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => {
              const formatted = formatPhoneNumber(e.target.value)
              handleFieldChange(field.name, formatted)
            }}
            placeholder={field.placeholder || '(11) 99999-9999'}
            className={baseClasses}
          />
        )

      case DocumentFieldType.NUMBER:
        return (
          <input
            id={fieldId}
            type="number"
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            min={field.validation?.min}
            max={field.validation?.max}
            className={baseClasses}
          />
        )

      case DocumentFieldType.DATE:
        return (
          <input
            id={fieldId}
            type="date"
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className={baseClasses}
          />
        )

      case DocumentFieldType.TEXTAREA:
        return (
          <textarea
            id={fieldId}
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            rows={4}
            className={baseClasses}
          />
        )

      case DocumentFieldType.SELECT:
        return (
          <select
            id={fieldId}
            value={typeof value === 'string' || typeof value === 'number' ? value : ''}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            className={baseClasses}
          >
            <option value="">Selecione uma opção</option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        )

      case DocumentFieldType.CHECKBOX:
        return (
          <div className="flex items-center gap-2">
            <input
              id={fieldId}
              type="checkbox"
              checked={Boolean(value)}
              onChange={(e) => handleFieldChange(field.name, e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor={fieldId} className="text-sm text-gray-700">
              {field.placeholder || 'Confirmar'}
            </label>
          </div>
        )

      case DocumentFieldType.FILE:
        return (
          <input
            id={fieldId}
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFieldChange(field.name, file.name)
            }}
            className={baseClasses}
          />
        )

      default:
        return null
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!link || !template) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-2 text-xl font-semibold text-gray-900">Link não encontrado</h2>
          <p className="mt-1 text-gray-600">Este link pode ter expirado ou não existe.</p>
        </div>
      </div>
    )
  }

  if (link.status !== 'ACTIVE') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ClockIcon className="mx-auto h-12 w-12 text-orange-500" />
          <h2 className="mt-2 text-xl font-semibold text-gray-900">Link indisponível</h2>
          <p className="mt-1 text-gray-600">
            Este link não está mais ativo ou atingiu o limite de submissões.
          </p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <CheckIcon className="mx-auto h-12 w-12 text-green-500" />
          <h2 className="mt-4 text-xl font-semibold text-gray-900">
            Documento enviado com sucesso!
          </h2>
          <p className="mt-2 text-gray-600">
            {link.settings.customSuccessMessage ||
              'Obrigado! Seu documento foi enviado e está sendo processado.'}
          </p>
          {link.requiresSignature && (
            <div className="mt-4 p-3 bg-blue-50 rounded-md">
              <ShieldCheckIcon className="h-5 w-5 text-blue-600 mx-auto" />
              <p className="text-sm text-blue-800 mt-1">
                Você receberá um email para assinatura digital em breve.
              </p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-start gap-4">
            <DocumentTextIcon className="h-8 w-8 text-blue-600 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">{link.name}</h1>
              {link.description && <p className="text-gray-600 mt-1">{link.description}</p>}
              <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                <span>Template: {template.name}</span>
                {link.expiresAt && (
                  <span>Expira em: {new Date(link.expiresAt).toLocaleDateString('pt-BR')}</span>
                )}
              </div>
            </div>
            <div className="flex-shrink-0">
              <button
                type="button"
                onClick={handleShowQRCode}
                disabled={loadingQR}
                className="flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 border border-blue-200 transition-colors"
              >
                {loadingQR ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent" />
                ) : (
                  <QrCodeIcon className="h-4 w-4" />
                )}
                <span className="text-sm font-medium">Visualizar QR Code</span>
              </button>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        {link.settings.showProgress && totalSteps > 1 && (
          <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                Etapa {currentStep + 1} de {totalSteps}
              </span>
              <span className="text-sm text-gray-500">
                {Math.round(((currentStep + 1) / totalSteps) * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all"
                style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6">
          <div className="space-y-6">
            {currentFields.map((field: DocumentField) => (
              <div key={field.id}>
                <label
                  htmlFor={`field-${field.name}`}
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </label>
                {renderField(field)}
                {errors[field.name] && (
                  <p className="mt-1 text-sm text-red-600 flex items-center gap-1">
                    <ExclamationTriangleIcon className="h-4 w-4" />
                    {errors[field.name]}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Terms */}
          {currentStep === totalSteps - 1 && (
            <div className="mt-8 p-4 bg-gray-50 rounded-md">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">
                  Eu aceito os termos e condições e autorizo o uso dos dados fornecidos para
                  processamento do documento. *
                </span>
              </label>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-between items-center mt-8 pt-6 border-t border-gray-200">
            <div>
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handlePrevStep}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                >
                  <ArrowLeftIcon className="h-4 w-4" />
                  Anterior
                </button>
              )}
            </div>

            <div className="flex gap-3">
              {currentStep === totalSteps - 1 && (
                <button
                  type="button"
                  onClick={handlePreview}
                  className="flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100"
                >
                  <EyeIcon className="h-4 w-4" />
                  Preview
                </button>
              )}

              {currentStep < totalSteps - 1 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Próximo
                  <ArrowRightIcon className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || !acceptTerms}
                  className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  {submitting ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <CheckIcon className="h-4 w-4" />
                  )}
                  Enviar Documento
                </button>
              )}
            </div>
          </div>
        </form>

        {/* QR Code Modal */}
        {showQRCode && qrCode && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg max-w-md w-full mx-4">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold">QR Code - Acesso Móvel</h3>
                <button
                  type="button"
                  onClick={() => setShowQRCode(false)}
                  className="text-gray-400 hover:text-gray-600 text-xl"
                >
                  ×
                </button>
              </div>
              <div className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                    <img
                      src={qrCode}
                      alt="QR Code para acesso mobile"
                      className="w-48 h-48 object-contain"
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="text-lg font-medium text-gray-900">
                    Acesse pelo celular
                  </h4>
                  <p className="text-sm text-gray-600">
                    Escaneie este QR Code com a câmera do seu celular para abrir este formulário
                    no dispositivo móvel.
                  </p>
                  <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                    <QrCodeIcon className="h-4 w-4" />
                    <span>QR Code para {link.name}</span>
                  </div>
                </div>
              </div>
              <div className="border-t border-gray-200 px-6 py-3">
                <button
                  type="button"
                  onClick={() => setShowQRCode(false)}
                  className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 font-medium"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Preview Modal */}
        {showPreview && preview && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold">Preview do Documento</h3>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </button>
              </div>
              <div className="p-4 overflow-auto max-h-[calc(90vh-120px)]">
                <iframe
                  src={preview.previewUrl}
                  className="w-full h-[600px] border rounded"
                  title="Preview do documento"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
