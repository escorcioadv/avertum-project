import {
  ArrowPathIcon,
  CheckBadgeIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import { motion, AnimatePresence } from 'framer-motion'
import type React from 'react'
import { useState } from 'react'
import type { Certificate, Course } from '../types'

interface CertificateRenewalModalProps {
  isOpen: boolean
  onClose: () => void
  certificate: Certificate
  course: Course
  onRenew: () => Promise<void>
}

export const CertificateRenewalModal: React.FC<CertificateRenewalModalProps> = ({
  isOpen,
  onClose,
  certificate,
  course,
  onRenew,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [step, setStep] = useState<'confirm' | 'processing' | 'success' | 'error'>('confirm')
  const [error, setError] = useState<string | null>(null)

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  // Determinar se certificado está expirado
  const isExpired = certificate.expiresAt ? new Date(certificate.expiresAt) < new Date() : false

  const handleRenewal = async () => {
    setIsLoading(true)
    setStep('processing')
    setError(null)

    try {
      await onRenew()
      setStep('success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao renovar certificado')
      setStep('error')
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      setStep('confirm')
      setError(null)
      onClose()
    }
  }

  const handleRetry = () => {
    setStep('confirm')
    setError(null)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-y-auto">
        <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
          {/* Background overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
            onClick={handleClose}
          />

          {/* Modal content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative transform overflow-hidden rounded-lg bg-white px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6"
          >
            {/* Close button */}
            <div className="absolute right-0 top-0 hidden pr-4 pt-4 sm:block">
              <button
                type="button"
                onClick={handleClose}
                disabled={isLoading}
                className="rounded-md bg-white text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
              >
                <span className="sr-only">Fechar</span>
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            {/* Content based on step */}
            {step === 'confirm' && (
              <div>
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-orange-100">
                  <ArrowPathIcon className="h-6 w-6 text-orange-600" />
                </div>

                <div className="mt-3 text-center sm:mt-5">
                  <h3 className="text-lg font-medium leading-6 text-gray-900">
                    Renovar Certificado
                  </h3>

                  <div className="mt-2">
                    <p className="text-sm text-gray-500">
                      Você está prestes a renovar o certificado do curso "{course.title}".
                    </p>
                  </div>

                  {/* Certificate info */}
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg text-left">
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <dt className="font-medium text-gray-500">Curso:</dt>
                        <dd className="text-gray-900">{course.title}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="font-medium text-gray-500">Emitido em:</dt>
                        <dd className="text-gray-900">{formatDate(certificate.issuedAt)}</dd>
                      </div>
                      {certificate.expiresAt && (
                        <div className="flex justify-between">
                          <dt className="font-medium text-gray-500">
                            {isExpired ? 'Expirou em:' : 'Expira em:'}
                          </dt>
                          <dd className={isExpired ? 'text-red-600' : 'text-gray-900'}>
                            {formatDate(certificate.expiresAt)}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  {/* Requirements */}
                  <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                    <h4 className="text-sm font-medium text-blue-900 mb-2">
                      Requisitos para Renovação:
                    </h4>
                    <ul className="text-sm text-blue-800 text-left space-y-1">
                      <li>• Re-fazer o quiz do curso</li>
                      <li>• Obter nota mínima para aprovação</li>
                      <li>• O novo certificado será válido por 12 meses</li>
                    </ul>
                  </div>

                  {/* Warning for expired certificates */}
                  {isExpired && (
                    <div className="mt-4 p-4 bg-red-50 rounded-lg border-l-4 border-red-400">
                      <div className="flex">
                        <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
                        <div className="ml-3">
                          <p className="text-sm text-red-700">
                            <strong>Certificado Expirado:</strong> Seu certificado atual não é mais válido.
                            A renovação gerará um novo certificado com validade de 12 meses.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 sm:mt-6 sm:grid sm:grid-flow-row-dense sm:grid-cols-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={handleRenewal}
                    disabled={isLoading}
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-orange-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed sm:col-start-2 sm:text-sm"
                  >
                    Renovar Certificado
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isLoading}
                    className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed sm:col-start-1 sm:mt-0 sm:text-sm"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {step === 'processing' && (
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
                  <ArrowPathIcon className="h-6 w-6 text-blue-600 animate-spin" />
                </div>

                <div className="mt-3 sm:mt-5">
                  <h3 className="text-lg font-medium leading-6 text-gray-900">
                    Processando Renovação
                  </h3>

                  <div className="mt-2">
                    <p className="text-sm text-gray-500">
                      Aguarde enquanto processamos a renovação do seu certificado...
                    </p>
                  </div>

                  {/* Progress steps */}
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center text-sm text-blue-600">
                      <div className="w-2 h-2 bg-blue-600 rounded-full mr-2 animate-pulse" />
                      Verificando elegibilidade para renovação
                    </div>
                    <div className="flex items-center text-sm text-gray-400">
                      <div className="w-2 h-2 bg-gray-300 rounded-full mr-2" />
                      Gerando novo certificado
                    </div>
                    <div className="flex items-center text-sm text-gray-400">
                      <div className="w-2 h-2 bg-gray-300 rounded-full mr-2" />
                      Atualizando registros
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 'success' && (
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
                  <CheckBadgeIcon className="h-6 w-6 text-green-600" />
                </div>

                <div className="mt-3 sm:mt-5">
                  <h3 className="text-lg font-medium leading-6 text-gray-900">
                    Certificado Renovado com Sucesso!
                  </h3>

                  <div className="mt-2">
                    <p className="text-sm text-gray-500">
                      Seu certificado foi renovado e agora é válido por mais 12 meses.
                    </p>
                  </div>

                  <div className="mt-4 p-4 bg-green-50 rounded-lg">
                    <p className="text-sm text-green-700">
                      <strong>Próximos passos:</strong>
                    </p>
                    <ul className="mt-2 text-sm text-green-600 text-left space-y-1">
                      <li>• Faça o download do seu novo certificado</li>
                      <li>• O certificado anterior foi marcado como expirado</li>
                      <li>• Você receberá uma notificação por email</li>
                    </ul>
                  </div>
                </div>

                <div className="mt-5 sm:mt-6">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 sm:text-sm"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            )}

            {step === 'error' && (
              <div className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
                  <ExclamationTriangleIcon className="h-6 w-6 text-red-600" />
                </div>

                <div className="mt-3 sm:mt-5">
                  <h3 className="text-lg font-medium leading-6 text-gray-900">
                    Erro na Renovação
                  </h3>

                  <div className="mt-2">
                    <p className="text-sm text-gray-500">
                      Ocorreu um erro ao tentar renovar o certificado.
                    </p>
                    {error && (
                      <div className="mt-2 p-3 bg-red-50 rounded-md">
                        <p className="text-sm text-red-700">{error}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 p-4 bg-yellow-50 rounded-lg">
                    <p className="text-sm text-yellow-700">
                      <strong>Possíveis causas:</strong>
                    </p>
                    <ul className="mt-2 text-sm text-yellow-600 text-left space-y-1">
                      <li>• Você não completou o curso novamente</li>
                      <li>• O certificado não está elegível para renovação</li>
                      <li>• Problema temporário no servidor</li>
                    </ul>
                  </div>
                </div>

                <div className="mt-5 sm:mt-6 sm:grid sm:grid-flow-row-dense sm:grid-cols-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex w-full justify-center rounded-md border border-transparent bg-orange-600 px-4 py-2 text-base font-medium text-white shadow-sm hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 sm:col-start-2 sm:text-sm"
                  >
                    Tentar Novamente
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-3 inline-flex w-full justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-base font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 sm:col-start-1 sm:mt-0 sm:text-sm"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  )
}