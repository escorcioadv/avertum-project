// Serviço de Geração de PDF

interface PDFConfig {
  engine: 'puppeteer' | 'playwright' | 'mock'
  headless: boolean
  timeout: number
  format: 'A4' | 'Letter'
  margin: {
    top: string
    right: string
    bottom: string
    left: string
  }
}

interface PDFGenerationRequest {
  template: string
  data: Record<string, unknown>
  options?: Partial<PDFConfig>
}

interface PDFGenerationResult {
  buffer: Buffer
  filename: string
  size: number
  hash: string
}

// Default configuration
const DEFAULT_CONFIG: PDFConfig = {
  engine: (process.env.PDF_ENGINE as unknown) || 'mock',
  headless: true,
  timeout: 30000,
  format: 'A4',
  margin: {
    top: '1in',
    right: '1in',
    bottom: '1in',
    left: '1in',
  },
}

// PDF Templates
const PDF_TEMPLATES = {
  'complaint-dossier': {
    title: 'Dossiê de Reclamação',
    template: `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Dossiê de Reclamação - {{complaint.protocol}}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          text-align: center;
          border-bottom: 2px solid #2563eb;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .header h1 {
          color: #2563eb;
          margin: 0;
        }
        .header .protocol {
          font-size: 18px;
          font-weight: bold;
          color: #6b7280;
          margin: 10px 0;
        }
        .section {
          margin-bottom: 30px;
        }
        .section h2 {
          color: #1f2937;
          border-bottom: 1px solid #e5e7eb;
          padding-bottom: 10px;
        }
        .info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 20px;
        }
        .info-item {
          background: #f9fafb;
          padding: 15px;
          border-radius: 8px;
        }
        .info-item label {
          font-weight: bold;
          color: #374151;
          display: block;
          margin-bottom: 5px;
        }
        .status-badge {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: bold;
          text-transform: uppercase;
        }
        .status-aberta { background: #fef3c7; color: #92400e; }
        .status-em_analise { background: #dbeafe; color: #1e40af; }
        .status-resolvida { background: #d1fae5; color: #065f46; }
        .status-encerrada { background: #f3f4f6; color: #374151; }
        .priority-baixa { background: #f3f4f6; color: #6b7280; }
        .priority-media { background: #fef3c7; color: #92400e; }
        .priority-alta { background: #fed7d7; color: #c53030; }
        .priority-urgente { background: #fee2e2; color: #dc2626; }
        .timeline {
          border-left: 3px solid #e5e7eb;
          padding-left: 20px;
        }
        .timeline-item {
          margin-bottom: 20px;
          position: relative;
        }
        .timeline-item::before {
          content: '';
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #2563eb;
          position: absolute;
          left: -27px;
          top: 5px;
        }
        .timeline-date {
          font-size: 12px;
          color: #6b7280;
          margin-bottom: 5px;
        }
        .timeline-content {
          background: #f9fafb;
          padding: 15px;
          border-radius: 8px;
        }
        .description {
          background: #f9fafb;
          padding: 20px;
          border-radius: 8px;
          border-left: 4px solid #2563eb;
        }
        .footer {
          margin-top: 50px;
          padding-top: 20px;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          font-size: 12px;
          color: #6b7280;
        }
        .signature {
          margin-top: 30px;
          text-align: center;
        }
        .signature-box {
          border: 1px solid #d1d5db;
          border-radius: 8px;
          padding: 20px;
          margin: 20px auto;
          max-width: 400px;
        }
        .watermark {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%) rotate(-45deg);
          font-size: 72px;
          color: rgba(0, 0, 0, 0.05);
          z-index: -1;
          pointer-events: none;
        }
        @media print {
          body { margin: 0; }
          .no-print { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="watermark">DOSSIÊ OFICIAL</div>

      <div class="header">
        <h1>Dossiê de Reclamação</h1>
        <div class="protocol">Protocolo: {{complaint.protocol}}</div>
        <div>Gerado em: {{generatedAt}}</div>
      </div>

      <div class="section">
        <h2>Informações da Reclamação</h2>
        <div class="info-grid">
          <div class="info-item">
            <label>Paciente:</label>
            {{complaint.patientName}}
          </div>
          <div class="info-item">
            <label>Email:</label>
            {{complaint.patientEmail}}
          </div>
          <div class="info-item">
            <label>Telefone:</label>
            {{complaint.patientPhone}}
          </div>
          <div class="info-item">
            <label>Tipo:</label>
            {{complaint.type}}
          </div>
          <div class="info-item">
            <label>Status:</label>
            <span class="status-badge status-{{complaint.status}}">{{complaint.status}}</span>
          </div>
          <div class="info-item">
            <label>Prioridade:</label>
            <span class="status-badge priority-{{complaint.priority}}">{{complaint.priority}}</span>
          </div>
          <div class="info-item">
            <label>Data de Criação:</label>
            {{complaint.createdAt}}
          </div>
          <div class="info-item">
            <label>Última Atualização:</label>
            {{complaint.updatedAt}}
          </div>
        </div>
      </div>

      {{#if complaint.title}}
      <div class="section">
        <h2>Título</h2>
        <div class="description">
          {{complaint.title}}
        </div>
      </div>
      {{/if}}

      <div class="section">
        <h2>Descrição da Reclamação</h2>
        <div class="description">
          {{complaint.description}}
        </div>
      </div>

      {{#if complaint.slaDeadline}}
      <div class="section">
        <h2>SLA (Acordo de Nível de Serviço)</h2>
        <div class="info-grid">
          <div class="info-item">
            <label>Prazo de Resposta:</label>
            {{complaint.slaDeadline}}
          </div>
          <div class="info-item">
            <label>Status do SLA:</label>
            {{#if complaint.slaViolated}}
              <span class="status-badge priority-urgente">VIOLADO</span>
            {{else}}
              <span class="status-badge status-resolvida">DENTRO DO PRAZO</span>
            {{/if}}
          </div>
        </div>
      </div>
      {{/if}}

      {{#if actions}}
      <div class="section">
        <h2>Histórico de Ações</h2>
        <div class="timeline">
          {{#each actions}}
          <div class="timeline-item">
            <div class="timeline-date">{{this.createdAt}}</div>
            <div class="timeline-content">
              <strong>{{this.type}}</strong>
              {{#if this.user}}
              <span style="color: #6b7280;">- {{this.user.name}}</span>
              {{/if}}
              {{#if this.message}}
              <p style="margin: 10px 0 0 0;">{{this.message}}</p>
              {{/if}}
            </div>
          </div>
          {{/each}}
        </div>
      </div>
      {{/if}}

      {{#if complaint.aiCategory}}
      <div class="section">
        <h2>Classificação por IA</h2>
        <div class="info-grid">
          <div class="info-item">
            <label>Categoria Sugerida:</label>
            {{complaint.aiCategory}}
          </div>
          <div class="info-item">
            <label>Confiança:</label>
            {{complaint.aiConfidence}}%
          </div>
        </div>
      </div>
      {{/if}}

      <div class="signature">
        <div class="signature-box">
          <p><strong>Documento Oficial</strong></p>
          <p>Sistema Jurídico Preventivo</p>
          <p>Hash SHA-256: {{hash}}</p>
          <p>Timestamp: {{generatedAt}}</p>
        </div>
      </div>

      <div class="footer">
        <p>Este documento foi gerado automaticamente pelo Sistema Jurídico Preventivo.</p>
        <p>{{generatedBy}} - {{generatedAt}}</p>
      </div>
    </body>
    </html>
    `,
  },
}

class PDFService {
  private config: PDFConfig

  constructor(config: Partial<PDFConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Generate PDF from template
   */
  async generatePDF(request: PDFGenerationRequest): Promise<Buffer> {
    try {
      switch (this.config.engine) {
        case 'puppeteer':
          return await this.generateWithPuppeteer(request)
        case 'playwright':
          return await this.generateWithPlaywright(request)
        default:
          return await this.generateWithMock(request)
      }
    } catch (error) {
      console.error('PDF generation error:', error)
      throw new Error('Failed to generate PDF')
    }
  }

  /**
   * Generate with Puppeteer
   */
  private async generateWithPuppeteer(request: PDFGenerationRequest): Promise<Buffer> {
    const puppeteer = require('puppeteer')

    const browser = await puppeteer.launch({
      headless: this.config.headless,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })

    try {
      const page = await browser.newPage()

      // Render template
      const html = this.renderTemplate(request.template, request.data)

      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: this.config.timeout,
      })

      const pdfBuffer = await page.pdf({
        format: this.config.format,
        margin: this.config.margin,
        printBackground: true,
      })

      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  /**
   * Generate with Playwright
   */
  private async generateWithPlaywright(request: PDFGenerationRequest): Promise<Buffer> {
    const { chromium } = require('playwright')

    const browser = await chromium.launch({
      headless: this.config.headless,
    })

    try {
      const page = await browser.newPage()

      // Render template
      const html = this.renderTemplate(request.template, request.data)

      await page.setContent(html, {
        waitUntil: 'networkidle',
        timeout: this.config.timeout,
      })

      const pdfBuffer = await page.pdf({
        format: this.config.format,
        margin: this.config.margin,
        printBackground: true,
      })

      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  /**
   * Mock PDF generation (for development)
   */
  private async generateWithMock(request: PDFGenerationRequest): Promise<Buffer> {
    console.log('📄 [MOCK] Generating PDF:', {
      template: request.template,
      dataKeys: Object.keys(request.data),
    })

    // Simulate PDF generation delay
    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Render template to HTML
    const _html = this.renderTemplate(request.template, request.data)

    // Create a simple PDF-like content (in reality, this would be binary PDF data)
    const mockPDFContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
72 720 Td
(Dossiê Gerado - ${request.data.complaint?.protocol || 'N/A'}) Tj
ET
endstream
endobj

xref
0 5
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000208 00000 n
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
321
%%EOF`

    return Buffer.from(mockPDFContent)
  }

  /**
   * Render template with data
   */
  private renderTemplate(templateName: string, data: Record<string, unknown>): string {
    const template = PDF_TEMPLATES[templateName]
    if (!template) {
      throw new Error(`Template not found: ${templateName}`)
    }

    let html = template.template

    // Simple template rendering (replace with proper template engine for production)
    // Handle {{variable}} replacements
    html = html.replace(/\{\{([^}]+)\}\}/g, (_match, key) => {
      const keys = key.trim().split('.')
      let value = data

      for (const k of keys) {
        value = value?.[k]
      }

      return value !== undefined ? String(value) : ''
    })

    // Handle {{#if condition}} blocks
    html = html.replace(
      /\{\{#if ([^}]+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
      (_match, condition, content) => {
        const keys = condition.trim().split('.')
        let value = data

        for (const k of keys) {
          value = value?.[k]
        }

        return value ? content : ''
      }
    )

    // Handle {{#each array}} blocks
    html = html.replace(
      /\{\{#each ([^}]+)\}\}([\s\S]*?)\{\{\/each\}\}/g,
      (_match, arrayPath, itemTemplate) => {
        const keys = arrayPath.trim().split('.')
        let array = data

        for (const k of keys) {
          array = array?.[k]
        }

        if (!Array.isArray(array)) {
          return ''
        }

        return array
          .map((item) => {
            return itemTemplate.replace(/\{\{this\.([^}]+)\}\}/g, (_match, key) => {
              return item[key] || ''
            })
          })
          .join('')
      }
    )

    // Format dates
    html = html.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
      if (key.includes('At') || key.includes('Date')) {
        const keys = key.trim().split('.')
        let value = data

        for (const k of keys) {
          value = value?.[k]
        }

        if (value) {
          return new Date(value).toLocaleString('pt-BR')
        }
      }

      return match
    })

    return html
  }

  /**
   * Get available templates
   */
  getAvailableTemplates(): string[] {
    return Object.keys(PDF_TEMPLATES)
  }

  /**
   * Validate template
   */
  validateTemplate(templateName: string): boolean {
    return templateName in PDF_TEMPLATES
  }

  /**
   * Validate PDF integrity using SHA-256 hash
   */
  validatePDFIntegrity(pdfBuffer: Buffer, expectedHash: string): boolean {
    const crypto = require('crypto')
    const actualHash = crypto.createHash('sha256').update(pdfBuffer).digest('hex')
    return actualHash === expectedHash
  }

  /**
   * Extract hash from PDF metadata (if stored)
   */
  extractHashFromPDF(pdfBuffer: Buffer): string | null {
    // This is a simplified implementation - in production you might want to
    // properly parse PDF metadata or use a PDF library to extract custom properties
    const pdfString = pdfBuffer.toString('utf8')

    // Look for hash pattern in the PDF content
    const hashRegex = /Hash SHA-256:\s*([a-f0-9]{64})/i
    const match = pdfString.match(hashRegex)

    return match ? match[1] : null
  }

  /**
   * Generate PDF with integrity validation
   */
  async generatePDFWithIntegrity(request: PDFGenerationRequest): Promise<PDFGenerationResult> {
    // Generate PDF first
    const buffer = await this.generatePDF(request)

    // Calculate hash
    const crypto = require('crypto')
    const hash = crypto.createHash('sha256').update(buffer).digest('hex')

    // Generate filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `${request.template}-${timestamp}.pdf`

    return {
      buffer,
      filename,
      size: buffer.length,
      hash
    }
  }
}

// Export singleton instance and functions
const pdfService = new PDFService()

export const generatePDF = (request: PDFGenerationRequest) => pdfService.generatePDF(request)
export const generatePDFWithIntegrity = (request: PDFGenerationRequest) => pdfService.generatePDFWithIntegrity(request)
export const validatePDFIntegrity = (pdfBuffer: Buffer, expectedHash: string) => pdfService.validatePDFIntegrity(pdfBuffer, expectedHash)
export const extractHashFromPDF = (pdfBuffer: Buffer) => pdfService.extractHashFromPDF(pdfBuffer)

export const getAvailableTemplates = () => pdfService.getAvailableTemplates()
export const validateTemplate = (templateName: string) => pdfService.validateTemplate(templateName)

export { pdfService, PDFService }
export type { PDFGenerationRequest, PDFGenerationResult, PDFConfig }
