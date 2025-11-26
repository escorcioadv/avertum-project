import React from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { XMarkIcon, BuildingOfficeIcon } from '@heroicons/react/24/outline'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog'

interface QRCodeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  url: string
  title?: string
  description?: string
  clinicName?: string
}

export const QRCodeDialog: React.FC<QRCodeDialogProps> = ({
  open,
  onOpenChange,
  url,
  title = 'QR Code de Cadastro',
  description = 'Escaneie o QR Code abaixo para acessar o formulário de cadastro',
  clinicName,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {/* Close button */}
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-white transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-gray-100 dark:ring-offset-gray-950 dark:focus:ring-blue-400 dark:data-[state=open]:bg-gray-800"
          aria-label="Fechar"
        >
          <XMarkIcon className="h-5 w-5 text-gray-500 dark:text-gray-400" />
        </button>

        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {/* Clinic Indicator */}
        {clinicName && (
          <div className="mx-6 mb-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg">
                <BuildingOfficeIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-blue-900 dark:text-blue-100">
                  Cadastro para:
                </p>
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                  {clinicName}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center p-6">
          <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <QRCodeSVG
              value={url}
              size={256}
              level="H"
              bgColor="#ffffff"
              fgColor="#000000"
            />
          </div>

          {/* URL Display */}
          <div className="mt-6 w-full">
            <p className="text-xs text-gray-500 dark:text-gray-400 text-center mb-2">
              Ou copie o link:
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={url}
                className="flex-1 text-xs px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(url)
                  // Optional: show feedback
                }}
                className="px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Copiar
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
