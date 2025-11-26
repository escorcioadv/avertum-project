import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { useState } from 'react'
import { toast } from 'react-hot-toast'

interface ExportPDFOptions {
  filename?: string
  orientation?: 'portrait' | 'landscape'
  format?: 'a4' | 'letter'
}

export const useExportReportPDF = () => {
  const [isExporting, setIsExporting] = useState(false)

  const exportToPDF = async (
    elementId: string,
    options: ExportPDFOptions = {}
  ): Promise<boolean> => {
    const {
      filename = `relatorio-${new Date().toISOString().split('T')[0]}.pdf`,
      orientation = 'portrait',
      format = 'a4',
    } = options

    setIsExporting(true)
    const toastId = toast.loading('Gerando PDF...')

    try {
      // Get the element to export
      const element = document.getElementById(elementId)
      if (!element) {
        throw new Error('Elemento não encontrado')
      }

      // Clone the element to modify styles without affecting the original
      const clonedElement = element.cloneNode(true) as HTMLElement
      clonedElement.style.width = '1200px'
      clonedElement.style.background = 'white'

      // Temporarily append to body (hidden)
      const container = document.createElement('div')
      container.style.position = 'absolute'
      container.style.left = '-9999px'
      container.style.top = '0'
      container.appendChild(clonedElement)
      document.body.appendChild(container)

      // Capture as canvas
      const canvas = await html2canvas(clonedElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 1200,
      })

      // Remove temporary element
      document.body.removeChild(container)

      // Calculate dimensions
      const imgWidth = orientation === 'portrait' ? 210 : 297
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      // Create PDF
      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format,
      })

      // Add image to PDF
      const imgData = canvas.toDataURL('image/png')

      // If content is too tall, split into multiple pages
      let heightLeft = imgHeight
      let position = 0
      const pageHeight = orientation === 'portrait' ? 297 : 210

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      while (heightLeft > 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      // Add metadata
      pdf.setProperties({
        title: 'Relatório de Reclamações',
        subject: 'Estatísticas e Métricas',
        author: 'Avertum - Jurídico SaaS',
        creator: 'Avertum System',
      })

      // Save
      pdf.save(filename)

      toast.success('PDF gerado com sucesso!', { id: toastId })
      return true
    } catch (error) {
      console.error('Error exporting PDF:', error)
      toast.error('Erro ao gerar PDF. Tente novamente.', { id: toastId })
      return false
    } finally {
      setIsExporting(false)
    }
  }

  return {
    exportToPDF,
    isExporting,
  }
}
