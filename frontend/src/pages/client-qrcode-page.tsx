import { ArrowLeftIcon, BuildingOfficeIcon, QrCodeIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline'
import { CheckIcon } from '@heroicons/react/24/solid'
import type React from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'react-hot-toast'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { useAuth } from '../contexts/auth-context'

export const ClientQRCodePage: React.FC = () => {
  const navigate = useNavigate()
  const { tenant } = useAuth()
  const [copied, setCopied] = useState(false)

  if (!tenant) {
    return (
      <DashboardLayout showBreadcrumbs={false}>
        <div className="max-w-7xl mx-auto p-8">
          <div className="text-center">
            <p className="text-red-600 dark:text-red-400">Erro: Informações da clínica não disponíveis</p>
            <button
              type="button"
              onClick={() => navigate('/clients')}
              className="mt-4 text-sm text-blue-600 hover:text-blue-700"
            >
              Voltar para clientes
            </button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const qrCodeUrl = `${window.location.origin}/public/register/${tenant.id}`

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(qrCodeUrl)
    setCopied(true)
    toast.success('Link copiado!')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownloadQR = () => {
    const svg = document.getElementById('qr-code-svg')
    if (!svg) return

    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()

    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx?.drawImage(img, 0, 0)

      const pngFile = canvas.toDataURL('image/png')
      const downloadLink = document.createElement('a')
      const fileName = 'qrcode-cadastro-' + tenant.name.toLowerCase().replace(/\s+/g, '-') + '.png'
      downloadLink.download = fileName
      downloadLink.href = pngFile
      downloadLink.click()

      toast.success('QR Code baixado!')
    }

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }

  return (
    <DashboardLayout showBreadcrumbs={false}>
      <div className="max-w-5xl mx-auto p-8">
        <div className="group relative w-full h-full">
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="space-y-6 p-8">
              <div className="mb-6">
                <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                  <span>Clientes / QR Code de Cadastro</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                      <QrCodeIcon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                        QR Code de Cadastro
                      </h2>
                      <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                        Compartilhe este QR Code para cadastro de novos pacientes
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
                    <BuildingOfficeIcon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                      Cadastro para:
                    </p>
                    <p className="text-lg font-semibold text-blue-700 dark:text-blue-300">
                      {tenant.name}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col items-center justify-center">
                  <div className="bg-white p-8 rounded-lg shadow-sm border-2 border-gray-200 dark:border-gray-700">
                    <QRCodeSVG
                      id="qr-code-svg"
                      value={qrCodeUrl}
                      size={320}
                      level="H"
                      bgColor="#ffffff"
                      fgColor="#000000"
                    />
                  </div>
                  <p className="mt-4 text-sm text-center text-gray-600 dark:text-gray-400 max-w-sm">
                    Escaneie este código com a câmera do celular
                  </p>
                </div>

                <div className="flex flex-col justify-center space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                      Como usar?
                    </h3>
                    <ol className="space-y-3">
                      <li className="flex items-start gap-3">
                        <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-sm font-semibold">
                          1
                        </span>
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          <strong>Imprima ou exiba</strong> este QR Code na recepção
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-sm font-semibold">
                          2
                        </span>
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          <strong>Pacientes escaneiam</strong> com a câmera do celular
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-sm font-semibold">
                          3
                        </span>
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          <strong>Preenchem o cadastro</strong> com dados pessoais
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="flex-shrink-0 flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 text-sm font-semibold">
                          4
                        </span>
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          <strong>Login imediato</strong> no painel de paciente
                        </span>
                      </li>
                    </ol>
                  </div>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={handleDownloadQR}
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700"
                    >
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Baixar QR Code (PNG)
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 dark:focus-visible:outline-gray-400 text-sm font-medium rounded-lg py-2.5 px-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-300 dark:border-gray-600"
                    >
                      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                      Imprimir QR Code
                    </button>
                  </div>

                  <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Link de cadastro:
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={qrCodeUrl}
                        className="flex-1 text-xs px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 flex items-center gap-1"
                      >
                        {copied ? (
                          <>
                            <CheckIcon className="h-4 w-4" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <DocumentDuplicateIcon className="h-4 w-4" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-100 mb-2">
                  💡 Dicas:
                </h4>
                <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-200">
                  <li>• Coloque o QR Code em locais de fácil acesso</li>
                  <li>• Você pode imprimir em diferentes tamanhos</li>
                  <li>• Compartilhe o link por WhatsApp ou Email</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
