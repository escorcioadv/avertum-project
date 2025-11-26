import {
  ArrowDownTrayIcon,
  CheckBadgeIcon,
  DocumentTextIcon,
  EyeIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  QrCodeIcon,
  ShareIcon,
} from '@heroicons/react/24/outline'
import { motion } from 'framer-motion'
import type React from 'react'
import { useState } from 'react'
import type { Certificate, Course } from '../types'

interface CertificateViewerProps {
  certificate: Certificate
  course: Course
  onDownload?: () => void
  onShare?: () => void
  onViewPDF?: () => void
  onRenew?: () => void
}

export const CertificateViewer: React.FC<CertificateViewerProps> = ({
  certificate,
  course,
  onDownload,
  onViewPDF,
  onRenew,
}) => {
  const [isQRVisible, setIsQRVisible] = useState(false)

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const generateVerificationURL = (): string => {
    return `${window.location.origin}/certificates/verify/${certificate.verificationCode}`
  }

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Certificado - ${course.title}`,
          text: `Confira meu certificado do curso "${course.title}"`,
          url: generateVerificationURL(),
        })
      } catch (error) {
        console.error('Error sharing:', error)
        copyToClipboard()
      }
    } else {
      copyToClipboard()
    }
  }

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generateVerificationURL())
      // You could show a toast here
      console.log('Link copied to clipboard')
    } catch (error) {
      console.error('Failed to copy to clipboard:', error)
    }
  }

  // Determinar status do certificado
  const now = new Date()
  const expiryDate = certificate.expiresAt ? new Date(certificate.expiresAt) : null
  const isExpired = expiryDate ? expiryDate < now : false

  // Calcular dias para expiração
  const daysUntilExpiry = expiryDate ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null
  const isExpiringSoon = daysUntilExpiry !== null && daysUntilExpiry <= 30 && daysUntilExpiry > 0
  const canRenew = isExpired || isExpiringSoon

  // Função para obter texto do status
  const getStatusInfo = () => {
    if (isExpired) {
      return {
        text: 'Expirado',
        color: 'bg-red-100 text-red-800',
        icon: ExclamationTriangleIcon,
      }
    }
    if (isExpiringSoon) {
      return {
        text: `Expira em ${daysUntilExpiry} dias`,
        color: 'bg-yellow-100 text-yellow-800',
        icon: ExclamationTriangleIcon,
      }
    }
    return {
      text: 'Válido',
      color: 'bg-green-100 text-green-800',
      icon: CheckBadgeIcon,
    }
  }

  const statusInfo = getStatusInfo()

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Certificate Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-lg shadow-lg border border-gray-200 overflow-hidden mb-6"
      >
        {/* Certificate Preview */}
        <div className="relative">
          <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-8 text-white">
            <div className="text-center">
              <CheckBadgeIcon className="h-16 w-16 mx-auto mb-4 text-blue-200" />
              <h1 className="text-3xl font-bold mb-2">Certificado de Conclusão</h1>
              <div className="text-blue-200 text-lg">Este certificado comprova que</div>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-6 mt-6 border border-white/20">
              <div className="text-center">
                <div className="text-2xl font-bold mb-4 text-blue-100">[Nome do Usuário]</div>
                <div className="text-blue-200 mb-2">concluiu com sucesso o curso</div>
                <div className="text-xl font-semibold mb-4">{course.title}</div>
                <div className="text-blue-200 text-sm">Instrutor: {course.instructor}</div>
              </div>
            </div>

            <div className="flex justify-between items-end mt-6 text-sm text-blue-200">
              <div>
                <div>Data de Emissão</div>
                <div className="font-semibold text-white">{formatDate(certificate.issuedAt)}</div>
              </div>
              <div className="text-right">
                <div>Código de Verificação</div>
                <div className="font-mono font-semibold text-white">
                  {certificate.verificationCode}
                </div>
              </div>
            </div>
          </div>

          {/* Status Badge */}
          <div className="absolute top-4 right-4">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${statusInfo.color}`}>
              <statusInfo.icon className="h-4 w-4 mr-1" />
              {statusInfo.text}
            </span>
          </div>
        </div>

        {/* Alert for Expiry/Renewal */}
        {canRenew && (
          <div className={`p-4 border-l-4 ${isExpired ? 'border-red-400 bg-red-50' : 'border-yellow-400 bg-yellow-50'}`}>
            <div className="flex items-center">
              <ExclamationTriangleIcon className={`h-5 w-5 ${isExpired ? 'text-red-400' : 'text-yellow-400'}`} />
              <div className="ml-3">
                <p className={`text-sm font-medium ${isExpired ? 'text-red-800' : 'text-yellow-800'}`}>
                  {isExpired
                    ? 'Certificado Expirado'
                    : `Certificado expira em ${daysUntilExpiry} ${daysUntilExpiry === 1 ? 'dia' : 'dias'}`
                  }
                </p>
                <p className={`text-sm ${isExpired ? 'text-red-700' : 'text-yellow-700'}`}>
                  {isExpired
                    ? 'Seu certificado expirou e não é mais válido. Clique em "Renovar Certificado" para obter um novo.'
                    : 'Seu certificado está próximo do vencimento. Renove agora para manter sua certificação válida.'
                  }
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Certificate Details */}
        <div className="p-6 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Detalhes do Certificado</h3>
              <dl className="space-y-3">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Curso</dt>
                  <dd className="text-sm text-gray-900">{course.title}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Instrutor</dt>
                  <dd className="text-sm text-gray-900">{course.instructor}</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">Data de Emissão</dt>
                  <dd className="text-sm text-gray-900">{formatDate(certificate.issuedAt)}</dd>
                </div>
                {certificate.expiresAt && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Data de Expiração</dt>
                    <dd className={`text-sm ${isExpired ? 'text-red-600' : isExpiringSoon ? 'text-yellow-600' : 'text-gray-900'}`}>
                      {formatDate(certificate.expiresAt)}
                      {daysUntilExpiry !== null && (
                        <span className="ml-2 text-xs font-medium">
                          {isExpired ? '(Expirado)' : `(${daysUntilExpiry} dias restantes)`}
                        </span>
                      )}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-sm font-medium text-gray-500">Status</dt>
                  <dd className="text-sm">
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${statusInfo.color}`}>
                      <statusInfo.icon className="h-3 w-3 mr-1" />
                      {statusInfo.text}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Verificação</h3>
              <div className="space-y-3">
                <div>
                  <dt className="text-sm font-medium text-gray-500">Código de Verificação</dt>
                  <dd className="text-sm font-mono text-gray-900 bg-gray-100 px-3 py-2 rounded">
                    {certificate.verificationCode}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">URL de Verificação</dt>
                  <dd className="text-sm text-blue-600 break-all">
                    <a
                      href={generateVerificationURL()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {generateVerificationURL()}
                    </a>
                  </dd>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsQRVisible(!isQRVisible)}
                className="mt-4 inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                <QrCodeIcon className="h-4 w-4 mr-2" />
                {isQRVisible ? 'Ocultar' : 'Mostrar'} QR Code
              </button>

              {isQRVisible && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 p-4 bg-white border border-gray-200 rounded-lg text-center"
                >
                  {/* QR Code would be generated here */}
                  <div className="w-32 h-32 bg-gray-200 mx-auto flex items-center justify-center rounded">
                    <QrCodeIcon className="h-12 w-12 text-gray-400" />
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    Escaneie para verificar o certificado
                  </p>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex flex-wrap gap-4 justify-center"
      >
        <button
          type="button"
          onClick={onViewPDF}
          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <EyeIcon className="h-4 w-4 mr-2" />
          Visualizar PDF
        </button>

        <button
          type="button"
          onClick={onDownload}
          disabled={isExpired}
          className={`inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium ${
            isExpired
              ? 'text-gray-400 bg-gray-200 cursor-not-allowed'
              : 'text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500'
          }`}
        >
          <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
          Baixar PDF
        </button>

        {/* Botão de Renovação - aparece apenas quando pode renovar */}
        {canRenew && onRenew && (
          <button
            type="button"
            onClick={onRenew}
            className={`inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white ${
              isExpired
                ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
                : 'bg-orange-600 hover:bg-orange-700 focus:ring-orange-500'
            } focus:outline-none focus:ring-2 focus:ring-offset-2`}
          >
            <ArrowPathIcon className="h-4 w-4 mr-2" />
            Renovar Certificado
          </button>
        )}

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <ShareIcon className="h-4 w-4 mr-2" />
          Compartilhar
        </button>

        <button
          type="button"
          onClick={copyToClipboard}
          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <DocumentTextIcon className="h-4 w-4 mr-2" />
          Copiar Link
        </button>
      </motion.div>
    </div>
  )
}
