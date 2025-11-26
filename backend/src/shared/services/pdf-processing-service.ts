// Serviço de Processamento de PDF

import { PDFCheckBox, PDFDocument, PDFDropdown, PDFRadioGroup, PDFTextField } from 'pdf-lib'
import type {
  PDFAnalysisResult,
  PDFFieldInfo,
  PDFProcessingResult,
} from '@/modules/document/document-types'

interface PDFProcessingConfig {
  maxFileSize: number // bytes
  allowedFormats: string[]
  compressionLevel: number
}

// Default configuration
const DEFAULT_CONFIG: PDFProcessingConfig = {
  maxFileSize: 50 * 1024 * 1024, // 50MB
  allowedFormats: ['application/pdf'],
  compressionLevel: 0.7,
}

class PDFProcessingService {
  private config: PDFProcessingConfig

  constructor(config: Partial<PDFProcessingConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Analyze PDF to extract form fields and metadata
   */
  async analyzePDF(
    pdfBuffer: Buffer
  ): Promise<PDFAnalysisResult & { success: boolean; extractedFields: Record<string, unknown>[] }> {
    try {
      // Validate file size
      if (pdfBuffer.length > this.config.maxFileSize) {
        throw new Error(
          `PDF file too large. Maximum size: ${this.config.maxFileSize / 1024 / 1024}MB`
        )
      }

      // Load PDF document
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      const form = pdfDoc.getForm()

      // Get basic metadata
      const pageCount = pdfDoc.getPageCount()
      const title = pdfDoc.getTitle()
      const author = pdfDoc.getAuthor()
      const creator = pdfDoc.getCreator()
      const producer = pdfDoc.getProducer()
      const creationDate = pdfDoc.getCreationDate()
      const modificationDate = pdfDoc.getModificationDate()

      // Extract form fields
      const fields: PDFFieldInfo[] = []
      const extractedFields: Record<string, unknown>[] = []
      let hasSignatureFields = false

      try {
        const formFields = form.getFields()

        for (const field of formFields) {
          const fieldName = field.getName()
          let fieldType = 'text'
          let options: string[] = []
          const required = false
          let readonly = false

          // Determine field type and properties
          if (field instanceof PDFTextField) {
            fieldType = field.isMultiline() ? 'textarea' : 'text'
            readonly = field.isReadOnly()
          } else if (field instanceof PDFCheckBox) {
            fieldType = 'checkbox'
            readonly = field.isReadOnly()
          } else if (field instanceof PDFDropdown) {
            fieldType = 'select'
            options = field.getOptions()
            readonly = field.isReadOnly()
          } else if (field instanceof PDFRadioGroup) {
            fieldType = 'radio'
            options = field.getOptions()
            readonly = field.isReadOnly()
          }

          // Check if it's a signature field
          if (
            fieldName.toLowerCase().includes('signature') ||
            fieldName.toLowerCase().includes('assinatura')
          ) {
            hasSignatureFields = true
          }

          // Get field position (approximate - PDF-lib doesn't provide exact coordinates)
          const fieldInfo: PDFFieldInfo = {
            name: fieldName,
            type: fieldType,
            value: field.defaultValue || '',
            options,
            required,
            readonly,
            page: 1, // Default to page 1 - would need more complex logic for multi-page
            coordinates: {
              x: 0,
              y: 0,
              width: 100,
              height: 20,
            },
          }

          fields.push(fieldInfo)

          // Also create simplified version for service
          extractedFields.push({
            name: fieldName,
            type: fieldType,
            required,
            coordinates: fieldInfo.coordinates,
          })
        }
      } catch (formError) {
        console.warn('Could not extract form fields:', formError)
        // Continue without form fields
      }

      // Determine form type
      let formType: 'acroform' | 'xfa' | 'none' = 'none'
      if (fields.length > 0) {
        formType = 'acroform' // Assume AcroForm if we found fields
      }

      const result: PDFAnalysisResult & {
        success: boolean
        extractedFields: Record<string, unknown>[]
      } = {
        success: true,
        fields,
        extractedFields,
        pageCount,
        hasSignatureFields,
        formType,
        metadata: {
          title,
          author,
          creator,
          producer,
          creationDate,
          modificationDate,
        },
      }

      console.log('📄 PDF Analysis completed:', {
        pages: pageCount,
        fields: fields.length,
        formType,
        hasSignatureFields,
      })

      return result
    } catch (error) {
      console.error('PDF analysis error:', error)
      return {
        success: false,
        fields: [],
        extractedFields: [],
        pageCount: 0,
        hasSignatureFields: false,
        formType: 'none',
        metadata: {},
      }
    }
  }

  /**
   * Fill PDF form with provided data
   */
  async fillPDFForm(
    pdfUrl: string,
    formData: Record<string, unknown>,
    options: {
      flatten?: boolean
      addWatermark?: boolean
      watermarkText?: string
      addQRCode?: boolean
      qrCodeData?: string
      qrCodePosition?: { x: number; y: number; size: number }
    } = {}
  ): Promise<PDFProcessingResult> {
    try {
      // Fetch PDF from URL
      const pdfBuffer = await this.fetchPDFFromUrl(pdfUrl)

      // Load PDF document
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      const form = pdfDoc.getForm()

      // Fill form fields
      let filledFieldCount = 0

      for (const [fieldName, value] of Object.entries(formData)) {
        if (!value && value !== 0 && value !== false) continue

        try {
          // Try to get the field
          const field = form.getField(fieldName)

          if (field instanceof PDFTextField) {
            field.setText(String(value))
            filledFieldCount++
          } else if (field instanceof PDFCheckBox) {
            if (value === true || value === 'true' || value === 'on' || value === '1') {
              field.check()
            } else {
              field.uncheck()
            }
            filledFieldCount++
          } else if (field instanceof PDFDropdown) {
            const options = field.getOptions()
            if (options.includes(String(value))) {
              field.select(String(value))
              filledFieldCount++
            }
          } else if (field instanceof PDFRadioGroup) {
            const options = field.getOptions()
            if (options.includes(String(value))) {
              field.select(String(value))
              filledFieldCount++
            }
          }
        } catch (fieldError) {
          console.warn(`Could not fill field "${fieldName}":`, fieldError)
          // Continue with other fields
        }
      }

      // Add QR code if requested
      if (options.addQRCode && options.qrCodeData) {
        await this.addQRCodeToPDF(pdfDoc, options.qrCodeData, options.qrCodePosition)
      }

      // Add watermark if requested
      if (options.addWatermark) {
        await this.addWatermark(pdfDoc, options.watermarkText || 'PROCESSED')
      }

      // Flatten form if requested (makes fields non-editable)
      if (options.flatten) {
        form.flatten()
      }

      // Generate output buffer
      const outputBuffer = await pdfDoc.save()

      console.log('📄 PDF Form filled:', {
        totalFields: Object.keys(formData).length,
        filledFields: filledFieldCount,
        outputSize: `${(outputBuffer.length / 1024).toFixed(2)}KB`,
        flattened: options.flatten,
      })

      return {
        success: true,
        outputBuffer: Buffer.from(outputBuffer),
        fieldCount: filledFieldCount,
        pageCount: pdfDoc.getPageCount(),
      }
    } catch (error) {
      console.error('PDF form filling error:', error)
      return {
        success: false,
        error: error.message,
      }
    }
  }

  /**
   * Add QR code to PDF
   */
  private async addQRCodeToPDF(
    pdfDoc: PDFDocument,
    qrCodeData: string,
    position?: { x: number; y: number; size: number }
  ): Promise<void> {
    try {
      const { generateQRCode } = await import('@/shared/services/qr-service')

      // Generate QR code as PNG
      const qrCodeBase64 = await generateQRCode(qrCodeData, {
        size: position?.size || 100,
        format: 'png',
        errorCorrectionLevel: 'M',
      })

      // Convert base64 to buffer (remove data:image/png;base64, prefix)
      const base64Data = qrCodeBase64.replace(/^data:image\/png;base64,/, '')
      const qrCodeBuffer = Buffer.from(base64Data, 'base64')

      // Embed QR code image in PDF
      const qrCodeImage = await pdfDoc.embedPng(qrCodeBuffer)

      // Get the first page (or could add to all pages)
      const pages = pdfDoc.getPages()
      const firstPage = pages[0]
      const { width, height } = firstPage.getSize()

      // Default position: bottom right corner
      const defaultPosition = {
        x: width - (position?.size || 100) - 20,
        y: 20,
        size: position?.size || 100,
      }

      const finalPosition = position || defaultPosition

      // Draw QR code on the page
      firstPage.drawImage(qrCodeImage, {
        x: finalPosition.x,
        y: finalPosition.y,
        width: finalPosition.size,
        height: finalPosition.size,
      })

      // Add a small text label below QR code for context
      firstPage.drawText('Acesso digital', {
        x: finalPosition.x,
        y: finalPosition.y - 15,
        size: 8,
        opacity: 0.7,
      })

      console.log('📱 QR code added to PDF:', {
        position: finalPosition,
        data: qrCodeData.substring(0, 50) + '...',
      })
    } catch (error) {
      console.warn('Could not add QR code to PDF:', error)
    }
  }

  /**
   * Add watermark to PDF
   */
  private async addWatermark(pdfDoc: PDFDocument, text: string): Promise<void> {
    try {
      const pages = pdfDoc.getPages()

      for (const page of pages) {
        const { width, height } = page.getSize()

        // Add semi-transparent watermark
        page.drawText(text, {
          x: width / 2,
          y: height / 2,
          size: 72,
          opacity: 0.1,
          rotate: { angle: -45 * (Math.PI / 180) }, // 45 degrees
        })
      }
    } catch (error) {
      console.warn('Could not add watermark:', error)
    }
  }

  /**
   * Fetch PDF from URL
   */
  private async fetchPDFFromUrl(url: string): Promise<Buffer> {
    try {
      // If it's a local file path, read from file system
      if (url.startsWith('./') || url.startsWith('/')) {
        const fs = await import('node:fs').then((m) => m.promises)
        return await fs.readFile(url)
      }

      // If it's a URL, fetch it
      if (url.startsWith('http')) {
        const response = await fetch(url)
        if (!response.ok) {
          throw new Error(`Failed to fetch PDF: ${response.statusText}`)
        }
        const arrayBuffer = await response.arrayBuffer()
        return Buffer.from(arrayBuffer)
      }

      // For other cases, assume it's a file path
      const fs = await import('node:fs').then((m) => m.promises)
      return await fs.readFile(url)
    } catch (error) {
      console.error('Failed to fetch PDF:', error)
      throw new Error('Could not load PDF file')
    }
  }

  /**
   * Optimize PDF for web delivery
   */
  async optimizePDF(pdfBuffer: Buffer): Promise<Buffer> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBuffer)

      // Save with compression
      const optimizedBuffer = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
      })

      const originalSize = pdfBuffer.length
      const optimizedSize = optimizedBuffer.length
      const savings = (((originalSize - optimizedSize) / originalSize) * 100).toFixed(1)

      console.log('📄 PDF Optimized:', {
        originalSize: `${(originalSize / 1024).toFixed(2)}KB`,
        optimizedSize: `${(optimizedSize / 1024).toFixed(2)}KB`,
        savings: `${savings}%`,
      })

      return Buffer.from(optimizedBuffer)
    } catch (error) {
      console.error('PDF optimization error:', error)
      return pdfBuffer // Return original if optimization fails
    }
  }

  /**
   * Extract text from PDF
   */
  async extractText(pdfBuffer: Buffer): Promise<string> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      const _pages = pdfDoc.getPages()

      const extractedText = ''

      // Note: pdf-lib doesn't have built-in text extraction
      // In a real implementation, you'd use a library like pdf-parse or pdf2pic
      console.warn('Text extraction not fully implemented - would require additional library')

      return extractedText
    } catch (error) {
      console.error('PDF text extraction error:', error)
      return ''
    }
  }

  /**
   * Validate PDF structure
   */
  async validatePDF(pdfBuffer: Buffer): Promise<{ isValid: boolean; errors: string[] }> {
    const errors: string[] = []

    try {
      // Try to load the PDF
      await PDFDocument.load(pdfBuffer)

      // Check file size
      if (pdfBuffer.length > this.config.maxFileSize) {
        errors.push(
          `File too large (${(pdfBuffer.length / 1024 / 1024).toFixed(2)}MB). Maximum: ${this.config.maxFileSize / 1024 / 1024}MB`
        )
      }

      // Check if it's actually a PDF
      const header = pdfBuffer.subarray(0, 5).toString()
      if (!header.startsWith('%PDF-')) {
        errors.push('File is not a valid PDF')
      }

      return {
        isValid: errors.length === 0,
        errors,
      }
    } catch (error) {
      errors.push(`Invalid PDF structure: ${error.message}`)
      return {
        isValid: false,
        errors,
      }
    }
  }

  /**
   * Get PDF information
   */
  async getPDFInfo(pdfBuffer: Buffer): Promise<{
    pageCount: number
    size: number
    hasForm: boolean
    fieldCount: number
    version: string
  }> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBuffer)
      const form = pdfDoc.getForm()

      let fieldCount = 0
      try {
        fieldCount = form.getFields().length
      } catch {
        // No form fields
      }

      // Extract version from header
      const header = pdfBuffer.subarray(0, 10).toString()
      const versionMatch = header.match(/%PDF-(\d\.\d)/)
      const version = versionMatch ? versionMatch[1] : 'unknown'

      return {
        pageCount: pdfDoc.getPageCount(),
        size: pdfBuffer.length,
        hasForm: fieldCount > 0,
        fieldCount,
        version,
      }
    } catch (error) {
      console.error('PDF info extraction error:', error)
      return {
        pageCount: 0,
        size: pdfBuffer.length,
        hasForm: false,
        fieldCount: 0,
        version: 'unknown',
      }
    }
  }
}

// Export singleton instance and functions
const pdfProcessingService = new PDFProcessingService()

export const analyzePDF = (pdfBuffer: Buffer) => pdfProcessingService.analyzePDF(pdfBuffer)
export const fillPDFForm = (
  pdfUrl: string,
  formData: Record<string, unknown>,
  options?: Record<string, unknown>
) => pdfProcessingService.fillPDFForm(pdfUrl, formData, options)
export const optimizePDF = (pdfBuffer: Buffer) => pdfProcessingService.optimizePDF(pdfBuffer)
export const validatePDF = (pdfBuffer: Buffer) => pdfProcessingService.validatePDF(pdfBuffer)
export const getPDFInfo = (pdfBuffer: Buffer) => pdfProcessingService.getPDFInfo(pdfBuffer)

export { pdfProcessingService, PDFProcessingService }
export type { PDFProcessingConfig }
