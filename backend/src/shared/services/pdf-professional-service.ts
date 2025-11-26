/**
 * PDF Professional Service
 *
 * Gera documentos PDF profissionais formatados para clínicas odontológicas
 * com logo, informações completas e layout elegante
 */

import PDFDocument from 'pdfkit'
import type { DocumentField } from '@/modules/document/document-types'

interface ProfessionalTemplate {
	id: string
	name: string
	description?: string | null
	category: string
	version: string
	fields: DocumentField[]
	content?: string | null
	createdAt: Date
	updatedAt: Date
}

export class PDFProfessionalService {
	/**
	 * Gera um PDF profissional a partir de um template
	 */
	async generateProfessionalPDF(
		template: ProfessionalTemplate,
		clinicName: string
	): Promise<Buffer> {
		return new Promise((resolve, reject) => {
			try {
				const doc = new PDFDocument({
					size: 'A4',
					margins: {
						top: 50,
						bottom: 50,
						left: 50,
						right: 50,
					},
					info: {
						Title: template.name,
						Author: 'Avertum Jurídico SaaS',
						Subject: `Template - ${template.category}`,
						Keywords: 'template, documento, juridico',
						Creator: 'Avertum',
					},
				})

				const chunks: Buffer[] = []

				doc.on('data', (chunk: Buffer) => {
					chunks.push(chunk)
				})

				doc.on('end', () => {
					const buffer = Buffer.concat(chunks)
					resolve(buffer)
				})

				doc.on('error', (error: Error) => {
					reject(error)
				})

				// Renderizar conteúdo
				this.renderHeader(doc, clinicName)
				this.renderTitle(doc, template)
				this.renderTemplateInfo(doc, template)

				if (template.content) {
					this.renderContent(doc, template.content)
				}

				this.renderFields(doc, template.fields)
				this.renderFooter(doc)

				// Finalizar documento
				doc.end()
			} catch (error) {
				reject(error)
			}
		})
	}

	/**
	 * Renderiza o cabeçalho com logo e nome da clínica
	 */
	private renderHeader(doc: typeof PDFDocument.prototype, clinicName: string): void {
		// Logo Avertum (texto estilizado - pode ser substituído por imagem)
		doc
			.fontSize(20)
			.fillColor('#2563EB')
			.font('Helvetica-Bold')
			.text('AVERTUM', 50, 50)

		doc
			.fontSize(10)
			.fillColor('#6B7280')
			.font('Helvetica')
			.text('Jurídico SaaS', 50, 73)

		// Nome da clínica (direita)
		doc
			.fontSize(14)
			.fillColor('#1F2937')
			.font('Helvetica-Bold')
			.text(clinicName, 300, 50, {
				width: 250,
				align: 'right',
			})

		doc
			.fontSize(9)
			.fillColor('#9CA3AF')
			.font('Helvetica')
			.text('Gestão Preventiva Odontológica', 300, 68, {
				width: 250,
				align: 'right',
			})

		// Linha divisória
		doc
			.moveTo(50, 100)
			.lineTo(545, 100)
			.strokeColor('#E5E7EB')
			.lineWidth(1)
			.stroke()

		doc.moveDown(2)
	}

	/**
	 * Renderiza título e descrição do template
	 */
	private renderTitle(doc: typeof PDFDocument.prototype, template: ProfessionalTemplate): void {
		doc.y = 120

		// Título
		doc
			.fontSize(22)
			.fillColor('#1F2937')
			.font('Helvetica-Bold')
			.text(template.name, 50, doc.y, {
				width: 495,
				align: 'center',
			})

		doc.moveDown(0.5)

		// Descrição
		if (template.description) {
			doc
				.fontSize(11)
				.fillColor('#6B7280')
				.font('Helvetica-Oblique')
				.text(template.description, 50, doc.y, {
					width: 495,
					align: 'center',
				})

			doc.moveDown(1)
		}

		doc.moveDown(1)
	}

	/**
	 * Renderiza informações do template em caixa
	 */
	private renderTemplateInfo(
		doc: typeof PDFDocument.prototype,
		template: ProfessionalTemplate
	): void {
		const startY = doc.y

		// Caixa de informações
		doc
			.rect(50, startY, 495, 80)
			.fillAndStroke('#F9FAFB', '#E5E7EB')

		doc.y = startY + 15

		// Informações em 2 colunas
		const leftX = 65
		const rightX = 310

		// Coluna esquerda
		this.renderInfoLine(doc, 'Categoria:', template.category, leftX)
		this.renderInfoLine(doc, 'Versão:', template.version, leftX)

		// Voltar para topo da segunda coluna
		doc.y = startY + 15

		// Coluna direita
		this.renderInfoLine(doc, 'Campos:', `${template.fields.length} campo(s)`, rightX)
		this.renderInfoLine(
			doc,
			'Gerado em:',
			new Date().toLocaleDateString('pt-BR', {
				day: '2-digit',
				month: '2-digit',
				year: 'numeric',
				hour: '2-digit',
				minute: '2-digit',
			}),
			rightX
		)

		doc.y = startY + 90
		doc.moveDown(1)
	}

	/**
	 * Renderiza uma linha de informação (label: valor)
	 */
	private renderInfoLine(
		doc: typeof PDFDocument.prototype,
		label: string,
		value: string,
		x: number
	): void {
		const currentY = doc.y

		doc
			.fontSize(9)
			.fillColor('#6B7280')
			.font('Helvetica-Bold')
			.text(label, x, currentY, { continued: true })

		doc
			.fontSize(9)
			.fillColor('#1F2937')
			.font('Helvetica')
			.text(` ${value}`, { width: 200 })

		doc.moveDown(0.8)
	}

	/**
	 * Renderiza conteúdo do template
	 */
	private renderContent(doc: typeof PDFDocument.prototype, content: string): void {
		// Título da seção
		doc
			.fontSize(14)
			.fillColor('#1F2937')
			.font('Helvetica-Bold')
			.text('Conteúdo do Documento', 50, doc.y)

		doc.moveDown(0.5)

		// Caixa de conteúdo
		const contentStartY = doc.y

		doc
			.fontSize(10)
			.fillColor('#374151')
			.font('Helvetica')
			.text(content, 60, doc.y, {
				width: 475,
				align: 'justify',
			})

		doc.moveDown(1.5)
	}

	/**
	 * Renderiza tabela de campos
	 */
	private renderFields(doc: typeof PDFDocument.prototype, fields: DocumentField[]): void {
		// Título da seção
		doc
			.fontSize(14)
			.fillColor('#1F2937')
			.font('Helvetica-Bold')
			.text('Campos do Formulário', 50, doc.y)

		doc.moveDown(1)

		if (fields.length === 0) {
			doc
				.fontSize(10)
				.fillColor('#9CA3AF')
				.font('Helvetica-Oblique')
				.text('Este template não possui campos de formulário.', 50, doc.y)
			return
		}

		// Cabeçalho da tabela
		const tableTop = doc.y
		const colWidths = {
			label: 180,
			type: 90,
			required: 70,
			placeholder: 155,
		}

		// Fundo do cabeçalho
		doc
			.rect(50, tableTop, 495, 25)
			.fillAndStroke('#F3F4F6', '#E5E7EB')

		// Textos do cabeçalho
		doc
			.fontSize(9)
			.fillColor('#6B7280')
			.font('Helvetica-Bold')
			.text('CAMPO', 55, tableTop + 8, { width: colWidths.label })
			.text('TIPO', 240, tableTop + 8, { width: colWidths.type })
			.text('OBRIGATÓRIO', 335, tableTop + 8, { width: colWidths.required })
			.text('EXEMPLO', 410, tableTop + 8, { width: colWidths.placeholder })

		doc.y = tableTop + 25

		// Linhas de campos
		for (const field of fields) {
			const rowHeight = 30
			const rowY = doc.y

			// Verificar se precisa de nova página
			if (rowY > 720) {
				doc.addPage()
				doc.y = 50
			}

			// Fundo alternado
			if (fields.indexOf(field) % 2 === 0) {
				doc.rect(50, rowY, 495, rowHeight).fill('#FAFAFA')
			}

			// Conteúdo da linha
			doc
				.fontSize(9)
				.fillColor('#1F2937')
				.font('Helvetica')
				.text(field.label, 55, rowY + 10, {
					width: colWidths.label - 10,
					ellipsis: true,
				})

			doc
				.fontSize(8)
				.fillColor('#6B7280')
				.font('Helvetica')
				.text(this.getFieldTypeLabel(field.type), 240, rowY + 10, {
					width: colWidths.type - 10,
				})

			doc
				.fontSize(8)
				.fillColor(field.required ? '#DC2626' : '#9CA3AF')
				.font('Helvetica-Bold')
				.text(field.required ? 'Sim' : 'Não', 335, rowY + 10, {
					width: colWidths.required - 10,
				})

			doc
				.fontSize(8)
				.fillColor('#9CA3AF')
				.font('Helvetica-Oblique')
				.text(field.placeholder || '-', 410, rowY + 10, {
					width: colWidths.placeholder - 10,
					ellipsis: true,
				})

			doc.y = rowY + rowHeight
		}

		doc.moveDown(2)
	}

	/**
	 * Renderiza rodapé profissional
	 */
	private renderFooter(doc: typeof PDFDocument.prototype): void {
		// Garantir que estamos no final da página
		const footerY = 750

		// Linha divisória
		doc
			.moveTo(50, footerY)
			.lineTo(545, footerY)
			.strokeColor('#E5E7EB')
			.lineWidth(1)
			.stroke()

		// Texto do rodapé
		doc
			.fontSize(8)
			.fillColor('#9CA3AF')
			.font('Helvetica-Oblique')
			.text(
				'Este documento foi gerado automaticamente pelo sistema Avertum Jurídico SaaS.',
				50,
				footerY + 10,
				{
					width: 495,
					align: 'center',
				}
			)

		doc
			.fontSize(7)
			.fillColor('#D1D5DB')
			.font('Helvetica')
			.text(
				'Documento confidencial. O uso, distribuição ou reprodução não autorizada é proibido.',
				50,
				footerY + 22,
				{
					width: 495,
					align: 'center',
				}
			)

		// Número da página
		doc
			.fontSize(7)
			.fillColor('#D1D5DB')
			.font('Helvetica')
			.text(`Página 1 de 1`, 50, footerY + 34, {
				width: 495,
				align: 'center',
			})
	}

	/**
	 * Retorna o label amigável do tipo de campo
	 */
	private getFieldTypeLabel(fieldType: string): string {
		const labels: Record<string, string> = {
			TEXT: 'Texto',
			TEXTAREA: 'Texto Longo',
			NUMBER: 'Número',
			EMAIL: 'E-mail',
			PHONE: 'Telefone',
			DATE: 'Data',
			SELECT: 'Seleção',
			CHECKBOX: 'Caixa de Seleção',
			FILE: 'Arquivo',
		}
		return labels[fieldType] || fieldType
	}
}

export const pdfProfessionalService = new PDFProfessionalService()
