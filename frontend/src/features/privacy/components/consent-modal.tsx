/**
 * Modal de Consentimento LGPD
 * Componente para solicitar e gerenciar consentimentos do usuário
 */

import { AlertTriangle, CheckCircle, Eye, Lock, Shield, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { Checkbox } from '../../../components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'

import { CONSENT_TYPE_LABELS, type ConsentRequest, ConsentType } from '../types'

interface ConsentModalProps {
  isOpen: boolean
  onClose: () => void
  consentType: ConsentType
  onAccept: (data: ConsentRequest) => Promise<void>
  title?: string
  description?: string
  termsText?: string
  requiresPersonalData?: boolean
  isPublic?: boolean
}

const DEFAULT_TERMS_TEXT: Record<ConsentType, string> = {
  [ConsentType.TERMS_OF_USE]: `
    Ao aceitar estes termos, você concorda com o uso da plataforma conforme nossas diretrizes.
    Seus dados serão tratados com segurança e em conformidade com a LGPD.
  `,
  [ConsentType.PRIVACY_POLICY]: `
    Nossa política de privacidade descreve como coletamos, usamos e protegemos seus dados pessoais.
    Você tem direito ao acesso, retificação, portabilidade e exclusão dos seus dados.
  `,
  [ConsentType.DATA_PROCESSING]: `
    Solicitamos seu consentimento para processar seus dados pessoais para as finalidades descritas.
    Este consentimento pode ser revogado a qualquer momento.
  `,
  [ConsentType.MARKETING]: `
    Gostaríamos de enviar comunicações de marketing personalizadas.
    Você pode cancelar a inscrição a qualquer momento.
  `,
  [ConsentType.COOKIES]: `
    Utilizamos cookies para melhorar sua experiência de navegação.
    Alguns cookies são essenciais para o funcionamento do sistema.
  `,
  [ConsentType.ANALYTICS]: `
    Utilizamos ferramentas de analytics para entender melhor como você utiliza nosso sistema.
    Estes dados nos ajudam a melhorar sua experiência.
  `,
  [ConsentType.FUNCTIONAL]: `
    Cookies e dados funcionais são necessários para o correto funcionamento da plataforma.
    Sem estes, algumas funcionalidades podem não estar disponíveis.
  `,
  [ConsentType.NECESSARY]: `
    Dados essenciais são necessários para o funcionamento básico do sistema.
    Estes dados são coletados automaticamente.
  `,
  [ConsentType.THIRD_PARTY]: `
    Compartilhamos alguns dados com parceiros terceiros para melhorar nossos serviços.
    Você pode gerenciar essas permissões a qualquer momento.
  `,
}

export function ConsentModal({
  isOpen,
  onClose,
  consentType,
  onAccept,
  title,
  description,
  termsText,
  requiresPersonalData = false,
}: ConsentModalProps) {
  const [isAccepted, setIsAccepted] = useState(false)
  const [dataSubjectName, setDataSubjectName] = useState('')
  const [dataSubjectEmail, setDataSubjectEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showFullTerms, setShowFullTerms] = useState(false)

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setIsAccepted(false)
      setDataSubjectName('')
      setDataSubjectEmail('')
      setIsSubmitting(false)
      setShowFullTerms(false)
    }
  }, [isOpen])

  const handleSubmit = async () => {
    if (!isAccepted) return

    if (requiresPersonalData) {
      if (!dataSubjectName.trim() || !dataSubjectEmail.trim()) {
        return
      }

      // Validação básica de email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(dataSubjectEmail)) {
        return
      }
    }

    setIsSubmitting(true)

    try {
      const consentData: ConsentRequest = {
        consentType,
        accepted: isAccepted,
        ...(requiresPersonalData && {
          dataSubjectName: dataSubjectName.trim(),
          dataSubjectEmail: dataSubjectEmail.trim(),
        }),
      }

      await onAccept(consentData)
      onClose()
    } catch (error) {
      console.error('Erro ao processar consentimento:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const modalTitle = title || `Consentimento - ${CONSENT_TYPE_LABELS[consentType]}`
  const modalDescription = description || 'Por favor, leia e aceite os termos abaixo.'
  const displayTerms = termsText || DEFAULT_TERMS_TEXT[consentType]

  const getConsentIcon = () => {
    switch (consentType) {
      case ConsentType.PRIVACY_POLICY:
        return <Shield className="h-6 w-6 text-blue-600" />
      case ConsentType.DATA_PROCESSING:
        return <Lock className="h-6 w-6 text-green-600" />
      case ConsentType.MARKETING:
        return <Eye className="h-6 w-6 text-purple-600" />
      case ConsentType.COOKIES:
        return <AlertTriangle className="h-6 w-6 text-orange-600" />
      default:
        return <CheckCircle className="h-6 w-6 text-blue-600" />
    }
  }

  const canSubmit =
    isAccepted && (!requiresPersonalData || (dataSubjectName.trim() && dataSubjectEmail.trim()))

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            {getConsentIcon()}
            <DialogTitle className="text-xl">{modalTitle}</DialogTitle>
          </div>
          <DialogDescription className="text-base">{modalDescription}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Dados pessoais (se necessário) */}
          {requiresPersonalData && (
            <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
              <h4 className="font-semibold text-gray-900">Dados Pessoais</h4>

              <div className="space-y-2">
                <Label htmlFor="dataSubjectName">Nome Completo *</Label>
                <Input
                  id="dataSubjectName"
                  value={dataSubjectName}
                  onChange={(e) => setDataSubjectName(e.target.value)}
                  placeholder="Seu nome completo"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="dataSubjectEmail">Email *</Label>
                <Input
                  id="dataSubjectEmail"
                  type="email"
                  value={dataSubjectEmail}
                  onChange={(e) => setDataSubjectEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                />
              </div>
            </div>
          )}

          {/* Termos e condições */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-900">Termos e Condições</h4>
              <Button variant="ghost" size="sm" onClick={() => setShowFullTerms(!showFullTerms)}>
                {showFullTerms ? 'Ocultar' : 'Ver todos'} os termos
              </Button>
            </div>

            <div
              className={`border rounded-lg p-4 ${showFullTerms ? 'max-h-64 overflow-y-auto' : 'max-h-32 overflow-hidden'}`}
            >
              <div className="text-sm text-gray-700 whitespace-pre-line">{displayTerms}</div>
              {!showFullTerms && (
                <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-white to-transparent pointer-events-none" />
              )}
            </div>
          </div>

          {/* Checkbox de consentimento */}
          <div className="flex items-start space-x-3">
            <Checkbox
              id="consent-checkbox"
              checked={isAccepted}
              onCheckedChange={(checked) => setIsAccepted(checked as boolean)}
            />
            <div className="space-y-1">
              <Label
                htmlFor="consent-checkbox"
                className="text-sm font-medium leading-5 cursor-pointer"
              >
                Eu li e aceito os termos acima
              </Label>
              <p className="text-xs text-gray-500">
                Ao aceitar, você concorda com o processamento dos seus dados conforme descrito nos
                termos.
              </p>
            </div>
          </div>

          {/* Informações sobre direitos LGPD */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h5 className="font-semibold text-blue-900 mb-2">Seus Direitos pela LGPD</h5>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Direito de acesso aos seus dados</li>
              <li>• Direito de retificação e atualização</li>
              <li>• Direito de exclusão dos dados</li>
              <li>• Direito de portabilidade</li>
              <li>• Direito de revogar o consentimento</li>
            </ul>
            <p className="text-xs text-blue-700 mt-2">
              Para exercer seus direitos, entre em contato conosco.
            </p>
          </div>
        </div>

        <DialogFooter>
          <div className="flex gap-3 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit || isSubmitting}
              className="flex-1 sm:flex-initial"
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processando...
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Aceitar e Continuar
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ================================
// COMPONENTE DE CONSENTIMENTO RÁPIDO
// ================================

interface QuickConsentProps {
  consentType: ConsentType
  onAccept: (data: ConsentRequest) => Promise<void>
  className?: string
}

export function QuickConsent({ consentType, onAccept, className = '' }: QuickConsentProps) {
  const [isAccepted, setIsAccepted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleQuickAccept = async () => {
    if (!isAccepted) return

    setIsSubmitting(true)
    try {
      await onAccept({
        consentType,
        accepted: true,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={`border rounded-lg p-4 ${className}`}>
      <div className="flex items-start space-x-3">
        {getConsentIcon()}
        <div className="flex-1">
          <h4 className="font-semibold text-gray-900">{CONSENT_TYPE_LABELS[consentType]}</h4>
          <p className="text-sm text-gray-600 mt-1">
            {DEFAULT_TERMS_TEXT[consentType].substring(0, 100)}...
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center space-x-2">
          <Checkbox
            id={`quick-consent-${consentType}`}
            checked={isAccepted}
            onCheckedChange={(checked) => setIsAccepted(checked as boolean)}
          />
          <Label htmlFor={`quick-consent-${consentType}`} className="text-sm cursor-pointer">
            Eu aceito os termos
          </Label>
        </div>

        <Button size="sm" onClick={handleQuickAccept} disabled={!isAccepted || isSubmitting}>
          {isSubmitting ? 'Salvando...' : 'Aceitar'}
        </Button>
      </div>
    </div>
  )

  function getConsentIcon() {
    switch (consentType) {
      case ConsentType.PRIVACY_POLICY:
        return <Shield className="h-5 w-5 text-blue-600" />
      case ConsentType.DATA_PROCESSING:
        return <Lock className="h-5 w-5 text-green-600" />
      case ConsentType.MARKETING:
        return <Eye className="h-5 w-5 text-purple-600" />
      case ConsentType.COOKIES:
        return <AlertTriangle className="h-5 w-5 text-orange-600" />
      default:
        return <CheckCircle className="h-5 w-5 text-blue-600" />
    }
  }
}
