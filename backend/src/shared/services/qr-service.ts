// Serviço de Geração de QR Code

import type { QRCodeOptions } from '@/modules/document/document-types'

interface QRCodeConfig {
  defaultSize: number
  maxSize: number
  allowedFormats: ('png' | 'svg')[]
  cacheEnabled: boolean
  cacheTTL: number // seconds
}

interface QRCodeResult {
  data: string // base64 for PNG, SVG string for SVG
  format: 'png' | 'svg'
  size: number
  url?: string // if uploaded to storage
}

// Default configuration
const DEFAULT_CONFIG: QRCodeConfig = {
  defaultSize: 200,
  maxSize: 1000,
  allowedFormats: ['png', 'svg'],
  cacheEnabled: true,
  cacheTTL: 3600, // 1 hour
}

// Default QR options
const DEFAULT_QR_OPTIONS: QRCodeOptions = {
  size: 200,
  errorCorrectionLevel: 'M',
  margin: 2,
  format: 'png',
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
}

class QRService {
  private config: QRCodeConfig
  private cache: Map<string, { data: string; timestamp: number }> = new Map()

  constructor(config: Partial<QRCodeConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }

    // Clean cache periodically
    if (this.config.cacheEnabled) {
      setInterval(() => this.cleanCache(), 60000) // Clean every minute
    }
  }

  /**
   * Generate QR code for given data
   */
  async generateQRCode(data: string, options: Partial<QRCodeOptions> = {}): Promise<string> {
    const qrOptions = { ...DEFAULT_QR_OPTIONS, ...options }

    // Validate options
    this.validateOptions(qrOptions)

    // Check cache
    const cacheKey = this.getCacheKey(data, qrOptions)
    if (this.config.cacheEnabled) {
      const cached = this.cache.get(cacheKey)
      if (cached && Date.now() - cached.timestamp < this.config.cacheTTL * 1000) {
        console.log('📱 QR Code from cache:', { data: `${data.substring(0, 50)}...` })
        return cached.data
      }
    }

    try {
      let qrCodeData: string

      switch (qrOptions.format) {
        case 'png':
          qrCodeData = await this.generatePNG(data, qrOptions)
          break
        case 'svg':
          qrCodeData = await this.generateSVG(data, qrOptions)
          break
        default:
          throw new Error(`Unsupported QR code format: ${qrOptions.format}`)
      }

      // Cache result
      if (this.config.cacheEnabled) {
        this.cache.set(cacheKey, {
          data: qrCodeData,
          timestamp: Date.now(),
        })
      }

      console.log('📱 QR Code generated:', {
        format: qrOptions.format,
        size: qrOptions.size,
        dataLength: data.length,
      })

      return qrCodeData
    } catch (error) {
      console.error('QR code generation error:', error)
      throw new Error('Failed to generate QR code')
    }
  }

  /**
   * Generate PNG QR code
   */
  private async generatePNG(data: string, options: QRCodeOptions): Promise<string> {
    // Mock implementation - in production, use a library like 'qrcode'
    console.log('📱 [MOCK] Generating PNG QR Code:', {
      data: `${data.substring(0, 50)}...`,
      size: options.size,
      errorCorrection: options.errorCorrectionLevel,
    })

    // Simulate QR code generation
    await new Promise((resolve) => setTimeout(resolve, 100))

    // Return mock base64 PNG data
    const mockPngData = this.generateMockPNG(options)

    return `data:image/png;base64,${mockPngData}`
  }

  /**
   * Generate SVG QR code
   */
  private async generateSVG(data: string, options: QRCodeOptions): Promise<string> {
    // Mock implementation - in production, use a library like 'qrcode'
    console.log('📱 [MOCK] Generating SVG QR Code:', {
      data: `${data.substring(0, 50)}...`,
      size: options.size,
      colors: options.color,
    })

    // Simulate QR code generation
    await new Promise((resolve) => setTimeout(resolve, 100))

    // Return mock SVG data
    return this.generateMockSVG(options, data)
  }

  /**
   * Generate QR code with logo/branding
   */
  async generateBrandedQRCode(
    data: string,
    options: Partial<QRCodeOptions> = {},
    logoUrl?: string
  ): Promise<string> {
    console.log('📱 Generating branded QR Code with logo:', logoUrl)

    // For now, generate regular QR code
    // In production, this would overlay a logo on the QR code
    const qrCode = await this.generateQRCode(data, {
      ...options,
      errorCorrectionLevel: 'H', // Higher error correction for logo overlay
    })

    // TODO: Add logo overlay logic here
    return qrCode
  }

  /**
   * Validate QR code (verify it can be scanned)
   */
  async validateQRCode(
    qrCodeData: string
  ): Promise<{ isValid: boolean; decodedData?: string; error?: string }> {
    try {
      // Mock validation - in production, use a QR decoder library
      console.log('📱 [MOCK] Validating QR Code')

      // Simulate validation
      await new Promise((resolve) => setTimeout(resolve, 50))

      // For mock, assume it's valid if it's a data URL
      if (qrCodeData.startsWith('data:image/') || qrCodeData.startsWith('<svg')) {
        return {
          isValid: true,
          decodedData: 'https://example.com/document/fill/mock-token',
        }
      }

      return {
        isValid: false,
        error: 'Invalid QR code format',
      }
    } catch (error) {
      return {
        isValid: false,
        error: error.message,
      }
    }
  }

  /**
   * Generate QR code for document link with custom styling
   */
  async generateDocumentQRCode(
    documentUrl: string,
    _clinicName?: string,
    options: Partial<QRCodeOptions> = {}
  ): Promise<{ qrCode: string; downloadUrl?: string }> {
    const customOptions: Partial<QRCodeOptions> = {
      size: 300,
      errorCorrectionLevel: 'M',
      format: 'png',
      color: {
        dark: '#2563eb', // Brand blue
        light: '#ffffff',
      },
      ...options,
    }

    const qrCode = await this.generateQRCode(documentUrl, customOptions)

    // TODO: Upload to storage and return download URL
    // const downloadUrl = await this.uploadQRCode(qrCode, clinicName);

    return {
      qrCode,
      // downloadUrl
    }
  }

  /**
   * Generate multiple QR codes in batch
   */
  async generateBatchQRCodes(
    items: Array<{ data: string; id: string; options?: Partial<QRCodeOptions> }>
  ): Promise<Array<{ id: string; qrCode: string; error?: string }>> {
    const results = await Promise.allSettled(
      items.map(async (item) => ({
        id: item.id,
        qrCode: await this.generateQRCode(item.data, item.options),
      }))
    )

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value
      } else {
        return {
          id: items[index].id,
          qrCode: '',
          error: result.reason?.message || 'Generation failed',
        }
      }
    })
  }

  /**
   * Get QR code analytics (scan tracking)
   */
  async getQRCodeAnalytics(qrCodeId: string): Promise<{
    totalScans: number
    uniqueScans: number
    lastScanAt?: Date
    scansByDay: Array<{ date: string; scans: number }>
  }> {
    // Mock analytics - in production, integrate with analytics service
    console.log('📊 Getting QR code analytics for:', qrCodeId)

    return {
      totalScans: Math.floor(Math.random() * 100),
      uniqueScans: Math.floor(Math.random() * 50),
      lastScanAt: new Date(),
      scansByDay: Array.from({ length: 7 }, (_, i) => ({
        date: new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        scans: Math.floor(Math.random() * 10),
      })),
    }
  }

  // ================================
  // UTILITY METHODS
  // ================================

  private validateOptions(options: QRCodeOptions): void {
    if (options.size > this.config.maxSize) {
      throw new Error(`QR code size too large. Maximum: ${this.config.maxSize}`)
    }

    if (options.size < 50) {
      throw new Error('QR code size too small. Minimum: 50')
    }

    if (!this.config.allowedFormats.includes(options.format)) {
      throw new Error(`Unsupported format: ${options.format}`)
    }
  }

  private getCacheKey(data: string, options: QRCodeOptions): string {
    return Buffer.from(JSON.stringify({ data, options })).toString('base64')
  }

  private cleanCache(): void {
    const now = Date.now()
    const ttlMs = this.config.cacheTTL * 1000

    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > ttlMs) {
        this.cache.delete(key)
      }
    }
  }

  private generateMockPNG(options: QRCodeOptions): string {
    // Generate a simple base64 mock PNG
    // In production, this would be actual QR code image data
    const _size = options.size
    const mockData = `iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==`
    return mockData
  }

  private generateMockSVG(options: QRCodeOptions, data: string): string {
    const size = options.size
    const darkColor = options.color.dark
    const lightColor = options.color.light

    // Generate a simple mock SVG QR code
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${size}" height="${size}" fill="${lightColor}"/>
        <!-- Mock QR pattern -->
        <rect x="10" y="10" width="20" height="20" fill="${darkColor}"/>
        <rect x="40" y="10" width="20" height="20" fill="${darkColor}"/>
        <rect x="70" y="10" width="20" height="20" fill="${darkColor}"/>
        <rect x="10" y="40" width="20" height="20" fill="${darkColor}"/>
        <rect x="70" y="40" width="20" height="20" fill="${darkColor}"/>
        <rect x="10" y="70" width="20" height="20" fill="${darkColor}"/>
        <rect x="40" y="70" width="20" height="20" fill="${darkColor}"/>
        <rect x="70" y="70" width="20" height="20" fill="${darkColor}"/>
        <!-- Data representation -->
        <text x="${size / 2}" y="${size - 10}" text-anchor="middle" font-family="monospace" font-size="8" fill="${darkColor}">
          QR: ${data.substring(0, 20)}...
        </text>
      </svg>
    `.trim()
  }
}

// Export singleton instance and functions
const qrService = new QRService()

export const generateQRCode = (data: string, options?: Partial<QRCodeOptions>) =>
  qrService.generateQRCode(data, options)

export const generateBrandedQRCode = (
  data: string,
  options?: Partial<QRCodeOptions>,
  logoUrl?: string
) => qrService.generateBrandedQRCode(data, options, logoUrl)

export const generateDocumentQRCode = (
  documentUrl: string,
  clinicName?: string,
  options?: Partial<QRCodeOptions>
) => qrService.generateDocumentQRCode(documentUrl, clinicName, options)

export const validateQRCode = (qrCodeData: string) => qrService.validateQRCode(qrCodeData)

export const generateBatchQRCodes = (
  items: Array<{ data: string; id: string; options?: Partial<QRCodeOptions> }>
) => qrService.generateBatchQRCodes(items)

export const getQRCodeAnalytics = (qrCodeId: string) => qrService.getQRCodeAnalytics(qrCodeId)

export { qrService, QRService }
export type { QRCodeConfig, QRCodeResult }
