import {
  ArrowDownTrayIcon,
  CalendarIcon,
  CheckBadgeIcon,
  ClockIcon,
  DocumentArrowDownIcon,
  DocumentCheckIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  PaperAirplaneIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  XCircleIcon,
  CloudArrowUpIcon,
  ArrowTopRightOnSquareIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'
import { documentService } from '../../services'
import { type DocumentSubmission, type SignatureRequest, SignatureStatus } from '../../types'

interface SignatureWorkflowProps {
  submission: DocumentSubmission
  onStatusUpdate?: () => void
  allowActions?: boolean
}

const statusColors = {
  [SignatureStatus.PENDING]: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  [SignatureStatus.SIGNED]: 'bg-green-100 text-green-800 border-green-200',
  [SignatureStatus.DECLINED]: 'bg-red-100 text-red-800 border-red-200',
  [SignatureStatus.EXPIRED]: 'bg-gray-100 text-gray-800 border-gray-200',
}

const statusIcons = {
  [SignatureStatus.PENDING]: ClockIcon,
  [SignatureStatus.SIGNED]: CheckBadgeIcon,
  [SignatureStatus.DECLINED]: XCircleIcon,
  [SignatureStatus.EXPIRED]: ExclamationTriangleIcon,
}

const statusLabels = {
  [SignatureStatus.PENDING]: 'Aguardando',
  [SignatureStatus.SIGNED]: 'Assinado',
  [SignatureStatus.DECLINED]: 'Recusado',
  [SignatureStatus.EXPIRED]: 'Expirado',
}

export const SignatureWorkflow: React.FC<SignatureWorkflowProps> = ({
  submission,
  onStatusUpdate,
  allowActions = true,
}) => {
  const [loading, setLoading] = useState(false)
  const [sendingReminder, setSendingReminder] = useState<string | null>(null)

  useEffect(() => {
    if (submission.link?.requiresSignature) {
      loadSignatureStatus()
    }
  }, [submission.id])

  const loadSignatureStatus = async () => {
    try {
      await documentService.getSignatureStatus(submission.id)
    } catch (error) {
      console.error('Erro ao carregar status das assinaturas:', error)
    }
  }

  const handleSendSignatureRequest = async (signatoryEmail: string) => {
    try {
      setLoading(true)
      const request: SignatureRequest = {
        submissionId: submission.id,
        signatoryEmail,
        message: `Solicitação de assinatura digital para o documento: ${submission.link.name}`,
      }

      await documentService.sendSignatureRequest(request)
      onStatusUpdate?.()
      loadSignatureStatus()
    } catch (error) {
      console.error('Erro ao enviar solicitação de assinatura:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSendReminder = async (signatoryEmail: string) => {
    try {
      setSendingReminder(signatoryEmail)
      // Same as sending signature request - can be used as reminder
      await handleSendSignatureRequest(signatoryEmail)
    } catch (error) {
      console.error('Erro ao enviar lembrete:', error)
    } finally {
      setSendingReminder(null)
    }
  }

  const handleDownloadDocument = async (_type: 'original' | 'signed') => {
    try {
      const result = await documentService.downloadDocument(submission.id)
      // Open download URL in new tab
      window.open(result.downloadUrl, '_blank')
    } catch (error) {
      console.error('Erro ao baixar documento:', error)
    }
  }

  const isAllSigned =
    submission.signatories?.every((s) => s.status === SignatureStatus.SIGNED) || false
  const hasDeclined =
    submission.signatories?.some((s) => s.status === SignatureStatus.DECLINED) || false
  const pendingSignatures =
    submission.signatories?.filter((s) => s.status === SignatureStatus.PENDING) || []

  const getOverallStatus = () => {
    if (hasDeclined)
      return { status: 'declined', label: 'Assinatura recusada', color: 'text-red-600' }
    if (isAllSigned)
      return { status: 'completed', label: 'Totalmente assinado', color: 'text-green-600' }
    if (pendingSignatures.length > 0)
      return { status: 'pending', label: 'Aguardando assinaturas', color: 'text-yellow-600' }
    return { status: 'unknown', label: 'Status desconhecido', color: 'text-gray-600' }
  }

  const overallStatus = getOverallStatus()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheckIcon className="h-8 w-8 text-blue-600" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Fluxo de Assinatura Digital</h2>
              <p className="text-gray-600">Acompanhe o progresso das assinaturas do documento</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-sm font-medium ${overallStatus.color}`}>
              {overallStatus.label}
            </span>
            <div
              className={`h-3 w-3 rounded-full ${
                overallStatus.status === 'completed'
                  ? 'bg-green-500'
                  : overallStatus.status === 'declined'
                    ? 'bg-red-500'
                    : overallStatus.status === 'pending'
                      ? 'bg-yellow-500'
                      : 'bg-gray-500'
              }`}
            />
          </div>
        </div>

        {/* Document Info */}
        <div className="mt-4 p-4 bg-gray-50 rounded-md">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <DocumentCheckIcon className="h-4 w-4 text-gray-500" />
              <span className="text-gray-700">Documento: {submission.link.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-gray-500" />
              <span className="text-gray-700">
                Enviado: {new Date(submission.submittedAt).toLocaleDateString('pt-BR')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <UserGroupIcon className="h-4 w-4 text-gray-500" />
              <span className="text-gray-700">
                {submission.signatories?.length || 0} signatário(s)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Signatories List */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Signatários</h3>
          <p className="text-sm text-gray-600">Status e ações para cada signatário</p>
        </div>

        <div className="divide-y divide-gray-200">
          {submission.signatories?.map((signatory, index) => {
            const StatusIcon = statusIcons[signatory.status]

            return (
              <div key={signatory.id} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {/* Order Badge */}
                    <div className="flex-shrink-0">
                      <div className="flex items-center justify-center w-8 h-8 bg-blue-100 text-blue-600 rounded-full text-sm font-medium">
                        {index + 1}
                      </div>
                    </div>

                    {/* Signatory Info */}
                    <div className="flex-1">
                      <h4 className="text-base font-medium text-gray-900">{signatory.name}</h4>
                      <p className="text-sm text-gray-600">{signatory.email}</p>
                      {signatory.role && <p className="text-sm text-gray-500">{signatory.role}</p>}
                    </div>

                    {/* Status Badge */}
                    <div
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${statusColors[signatory.status]}`}
                    >
                      <StatusIcon className="h-4 w-4" />
                      {statusLabels[signatory.status]}
                    </div>
                  </div>

                  {/* Actions */}
                  {allowActions && (
                    <div className="flex items-center gap-2 ml-4">
                      {signatory.status === SignatureStatus.PENDING && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSendSignatureRequest(signatory.email)}
                            disabled={loading}
                            className="flex items-center gap-1 px-3 py-1 text-sm text-blue-600 bg-blue-50 rounded hover:bg-blue-100 disabled:opacity-50"
                          >
                            <PaperAirplaneIcon className="h-4 w-4" />
                            Enviar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendReminder(signatory.email)}
                            disabled={sendingReminder === signatory.email}
                            className="flex items-center gap-1 px-3 py-1 text-sm text-gray-600 bg-gray-50 rounded hover:bg-gray-100 disabled:opacity-50"
                          >
                            {sendingReminder === signatory.email ? (
                              <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-600 border-t-transparent" />
                            ) : (
                              <EnvelopeIcon className="h-4 w-4" />
                            )}
                            Lembrete
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Details */}
                <div className="mt-3 ml-12">
                  {signatory.signedAt && (
                    <p className="text-sm text-green-600">
                      Assinado em:{' '}
                      {new Date(signatory.signedAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}

                  {signatory.declinedAt && (
                    <div className="text-sm text-red-600">
                      <p>
                        Recusado em: {new Date(signatory.declinedAt).toLocaleDateString('pt-BR')}
                      </p>
                      {signatory.declineReason && (
                        <p className="mt-1">Motivo: {signatory.declineReason}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Document Downloads */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Downloads</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Original Document */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <DocumentArrowDownIcon className="h-6 w-6 text-gray-600" />
                <div>
                  <h4 className="font-medium text-gray-900">Documento Original</h4>
                  <p className="text-sm text-gray-600">Documento preenchido sem assinaturas</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadDocument('original')}
                className="flex items-center gap-2 px-3 py-2 text-blue-600 bg-blue-50 rounded hover:bg-blue-100"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                Baixar
              </button>
            </div>
          </div>

          {/* Signed Document */}
          <div
            className={`border rounded-lg p-4 ${
              isAllSigned ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckBadgeIcon
                  className={`h-6 w-6 ${isAllSigned ? 'text-green-600' : 'text-gray-400'}`}
                />
                <div>
                  <h4 className={`font-medium ${isAllSigned ? 'text-green-900' : 'text-gray-500'}`}>
                    Documento Assinado
                  </h4>
                  <p className={`text-sm ${isAllSigned ? 'text-green-700' : 'text-gray-500'}`}>
                    {isAllSigned
                      ? 'Documento com todas as assinaturas'
                      : 'Aguardando todas as assinaturas'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadDocument('signed')}
                disabled={!isAllSigned}
                className={`flex items-center gap-2 px-3 py-2 rounded ${
                  isAllSigned
                    ? 'text-green-600 bg-green-100 hover:bg-green-200'
                    : 'text-gray-400 bg-gray-200 cursor-not-allowed'
                }`}
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                Baixar
              </button>
            </div>
          </div>
        </div>

        {/* Document Hash */}
        {submission.hash && (
          <div className="mt-4 p-3 bg-gray-50 rounded-md">
            <h5 className="text-sm font-medium text-gray-700 mb-1">
              Hash de Integridade (SHA-256)
            </h5>
            <code className="text-xs text-gray-600 break-all">{submission.hash}</code>
            <p className="text-xs text-gray-500 mt-1">
              Este hash garante a integridade e autenticidade do documento
            </p>
          </div>
        )}

        {/* External Drive Status */}
        {isAllSigned && submission.externalStorage && (
          <div className="mt-4">
            <h5 className="text-sm font-medium text-gray-700 mb-3">
              Backup em Drives Externos
            </h5>
            <div className="space-y-2">
              {Object.entries(submission.externalStorage).map(([provider, storage]) => (
                <div key={provider} className="flex items-center justify-between p-3 bg-blue-50 rounded-md">
                  <div className="flex items-center gap-3">
                    <div className={`w-6 h-6 flex items-center justify-center rounded ${
                      provider === 'GOOGLE_DRIVE' ? 'bg-red-100' : 'bg-blue-100'
                    }`}>
                      <CloudArrowUpIcon className={`h-4 w-4 ${
                        provider === 'GOOGLE_DRIVE' ? 'text-red-600' : 'text-blue-600'
                      }`} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {provider === 'GOOGLE_DRIVE' ? 'Google Drive' : 'OneDrive'}
                      </p>
                      <p className="text-xs text-gray-600">
                        Salvo em: {new Date(storage.uploadedAt).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <CheckBadgeIcon className="h-4 w-4 text-green-600" />
                    <span className="text-xs text-green-700">Salvo</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              O documento assinado foi automaticamente salvo nos drives externos configurados
            </p>
          </div>
        )}

        {/* External Drive Setup Link - Only show if not configured and document is signed */}
        {isAllSigned && !submission.externalStorage && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <div className="flex items-start gap-3">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-yellow-800">
                  Configure drives externos para backup automático de documentos assinados
                </p>
                <button
                  type="button"
                  onClick={() => window.location.href = '/admin?tab=integrations'}
                  className="mt-2 text-xs text-yellow-700 hover:text-yellow-900 underline flex items-center gap-1"
                >
                  <ArrowTopRightOnSquareIcon className="h-3 w-3" />
                  Configurar integrações
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Progress Summary */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Resumo do Progresso</h3>

        <div className="space-y-4">
          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-sm text-gray-600 mb-2">
              <span>Assinaturas Coletadas</span>
              <span>
                {submission.signatories?.filter((s) => s.status === SignatureStatus.SIGNED)
                  .length || 0}{' '}
                / {submission.signatories?.length || 0}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-green-500 h-2 rounded-full transition-all"
                style={{
                  width: `${
                    submission.signatories?.length
                      ? (
                          submission.signatories.filter((s) => s.status === SignatureStatus.SIGNED)
                            .length / submission.signatories.length
                        ) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Status Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-yellow-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-600">{pendingSignatures.length}</div>
              <div className="text-sm text-yellow-700">Pendentes</div>
            </div>

            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {submission.signatories?.filter((s) => s.status === SignatureStatus.SIGNED)
                  .length || 0}
              </div>
              <div className="text-sm text-green-700">Assinados</div>
            </div>

            <div className="text-center p-3 bg-red-50 rounded-lg">
              <div className="text-2xl font-bold text-red-600">
                {submission.signatories?.filter((s) => s.status === SignatureStatus.DECLINED)
                  .length || 0}
              </div>
              <div className="text-sm text-red-700">Recusados</div>
            </div>

            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">
                {submission.signatories?.length || 0}
              </div>
              <div className="text-sm text-blue-700">Total</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
