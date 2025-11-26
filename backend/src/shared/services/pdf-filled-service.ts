/**
 * PDF Filled Document Service
 *
 * Gera documentos PDF profissionais preenchidos com dados do ADMIN
 * Layout de escritório de advocacia de alto padrão
 */

import PDFDocument from 'pdfkit'
import * as path from 'node:path'
import * as fs from 'node:fs'
import type { DocumentField } from '@/modules/document/document-types'

interface FilledTemplate {
	id: string
	name: string
	description?: string | null
	category: string
	version: string
	fields: DocumentField[]
}

interface FillData {
	[fieldName: string]: string | number | boolean | string[]
}

export class PDFFilledService {
	/**
	 * Gera um PDF profissional com dados preenchidos
	 */
	async generateFilledPDF(
		template: FilledTemplate,
		fillData: FillData,
		clinicName: string
	): Promise<Buffer> {
		return new Promise((resolve, reject) => {
			try {
				const doc = new PDFDocument({
					size: 'A4',
					margins: {
						top: 70,
						bottom: 70,
						left: 60,
						right: 60,
					},
					info: {
						Title: template.name,
						Author: 'Avertum Jurídico SaaS',
						Subject: `${template.category} - Documento Preenchido`,
						Keywords: 'juridico, documento, preenchido',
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
				this.renderDocumentTitle(doc, template)
				this.renderFilledFields(doc, template.fields, fillData)
				this.renderFooter(doc)

				// Finalizar documento
				doc.end()
			} catch (error) {
				reject(error)
			}
		})
	}

	/**
	 * Renderiza o cabeçalho profissional com logo Avertum
	 */
	private renderHeader(doc: typeof PDFDocument.prototype, clinicName: string): void {
		// Fundo com gradiente sutil (azul suave)
		doc
			.rect(0, 0, 595, 120)
			.fill('#F8FAFC')

		// Logo Avertum (esquerda)
		try {
			const logoPath = path.join(__dirname, '../../assets/logo.png')

			// Check if logo exists, if not skip
			if (fs.existsSync(logoPath)) {
				doc.image(logoPath, 60, 35, {
					height: 50, // Altura da logo
					fit: [150, 50], // Max width 150px, height 50px
					align: 'left',
				})
			} else {
				// Fallback: texto estilizado se logo não existir
				doc
					.fontSize(24)
					.fillColor('#1E40AF')
					.font('Helvetica-Bold')
					.text('AVERTUM', 60, 40, { lineBreak: false })
			}
		} catch (error) {
			// Fallback em caso de erro ao carregar logo
			doc
				.fontSize(24)
				.fillColor('#1E40AF')
				.font('Helvetica-Bold')
				.text('AVERTUM', 60, 40, { lineBreak: false })
		}

		// Tagline abaixo da logo
		doc
			.fontSize(8)
			.fillColor('#64748B')
			.font('Helvetica')
			.text('Jurídico SaaS | Gestão Preventiva Odontológica', 60, 88, { lineBreak: false })

		// Nome da clínica (direita) - em destaque
		doc
			.fontSize(16)
			.fillColor('#1E40AF')
			.font('Helvetica-Bold')
			.text(clinicName, 320, 42, {
				width: 215,
				align: 'right',
				lineBreak: false,
			})

		doc
			.fontSize(9)
			.fillColor('#64748B')
			.font('Helvetica')
			.text('Clínica Odontológica', 320, 64, {
				width: 215,
				align: 'right',
				lineBreak: false,
			})

		// Linha divisória sofisticada (azul degradê)
		doc
			.moveTo(60, 115)
			.lineTo(535, 115)
			.strokeColor('#1E40AF')
			.lineWidth(2)
			.stroke()

		doc
			.moveTo(60, 118)
			.lineTo(535, 118)
			.strokeColor('#93C5FD')
			.lineWidth(1)
			.stroke()

		doc.y = 140
	}

	/**
	 * Renderiza título do documento e data de preenchimento
	 */
	private renderDocumentTitle(
		doc: typeof PDFDocument.prototype,
		template: FilledTemplate
	): void {
		// Título do documento - mais sofisticado
		doc
			.fontSize(22)
			.fillColor('#1E3A8A')
			.font('Helvetica-Bold')
			.text(template.name.toUpperCase(), 60, doc.y, {
				width: 475,
				align: 'center',
				lineBreak: false,
			})

		doc.moveDown(0.5)

		// Categoria com badge visual
		const catY = doc.y
		const categoryText = template.category.toUpperCase()
		const categoryWidth = doc.widthOfString(categoryText) + 20

		// Badge background
		doc
			.roundedRect(297.5 - categoryWidth / 2, catY - 2, categoryWidth, 18, 4)
			.fill('#EFF6FF')

		doc
			.fontSize(9)
			.fillColor('#1E40AF')
			.font('Helvetica-Bold')
			.text(categoryText, 60, catY + 2, {
				width: 475,
				align: 'center',
				lineBreak: false,
			})

		doc.moveDown(1.2)

		// Caixa com data de preenchimento - design moderno
		const boxY = doc.y
		doc
			.roundedRect(60, boxY, 475, 40, 6)
			.fillAndStroke('#DBEAFE', '#93C5FD')

		doc.y = boxY + 12

		doc
			.fontSize(9)
			.fillColor('#1E40AF')
			.font('Helvetica-Bold')
			.text('DOCUMENTO PREENCHIDO EM:', 70, doc.y, {
				width: 200,
				continued: true,
				lineBreak: false,
			})

		doc
			.fontSize(9)
			.fillColor('#1E3A8A')
			.font('Helvetica-Bold')
			.text(
				` ${new Date().toLocaleDateString('pt-BR', {
					day: '2-digit',
					month: 'long',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				})}`,
				{
					width: 455,
					lineBreak: false,
				}
			)

		doc.y = boxY + 50
		doc.moveDown(1.5)
	}

	/**
	 * Renderiza campos preenchidos em formato profissional
	 */
	private renderFilledFields(
		doc: typeof PDFDocument.prototype,
		fields: DocumentField[],
		fillData: FillData
	): void {
		// Título da seção com design sofisticado
		const titleY = doc.y
		doc
			.roundedRect(60, titleY, 475, 30, 5)
			.fill('#1E3A8A')

		doc
			.fontSize(14)
			.fillColor('#FFFFFF')
			.font('Helvetica-Bold')
			.text('INFORMAÇÕES PREENCHIDAS', 70, titleY + 8, {
				width: 455,
				lineBreak: false,
			})

		doc.y = titleY + 35
		doc.moveDown(1)

		// Renderizar cada campo
		for (const field of fields) {
			// Verificar se precisa de nova página
			if (doc.y > 680) {
				doc.addPage()
				doc.y = 60
			}

			const fieldValue = fillData[field.name]
			const displayValue = this.formatFieldValue(field, fieldValue)

			// Caixa do campo com design moderno
			const startY = doc.y
			const minHeight = 55

			// Fundo alternado com bordas arredondadas
			const bgColor = fields.indexOf(field) % 2 === 0 ? '#F8FAFC' : '#FFFFFF'
			const borderColor = fields.indexOf(field) % 2 === 0 ? '#E2E8F0' : '#F1F5F9'

			doc
				.roundedRect(60, startY, 475, minHeight, 5)
				.fillAndStroke(bgColor, borderColor)

			// Label do campo (esquerda)
			doc.y = startY + 12
			doc
				.fontSize(9)
				.fillColor('#475569')
				.font('Helvetica-Bold')
				.text(field.label, 70, doc.y, {
					width: 180,
					lineBreak: false,
				})

			// Badge "OBRIGATÓRIO" se necessário - design melhorado
			if (field.required) {
				const badgeY = doc.y + 15
				doc
					.roundedRect(70, badgeY, 55, 12, 3)
					.fill('#FEE2E2')

				doc
					.fontSize(6)
					.fillColor('#DC2626')
					.font('Helvetica-Bold')
					.text('OBRIGATÓRIO', 72, badgeY + 3, {
						width: 51,
						lineBreak: false,
					})
			}

			// Valor preenchido (direita) - destaque
			doc.y = startY + 12
			doc
				.fontSize(10)
				.fillColor('#1E293B')
				.font('Helvetica-Bold')
				.text(displayValue, 270, doc.y, {
					width: 255,
					align: 'left',
					lineBreak: false,
				})

			// Tipo do campo (abaixo do valor, pequeno)
			doc.y = startY + 35
			doc
				.fontSize(7)
				.fillColor('#94A3B8')
				.font('Helvetica-Oblique')
				.text(`Tipo: ${this.getFieldTypeLabel(field.type)}`, 270, doc.y, {
					width: 255,
					lineBreak: false,
				})

			doc.y = startY + minHeight + 10
		}

		doc.moveDown(2)
	}

	/**
	 * Formata o valor do campo para exibição
	 */
	private formatFieldValue(field: DocumentField, value: any): string {
		if (value === null || value === undefined || value === '') {
			return '(não preenchido)'
		}

		switch (field.type) {
			case 'checkbox':
				return value ? 'Sim' : 'Não'

			case 'date':
				try {
					const date = new Date(value)
					return date.toLocaleDateString('pt-BR')
				} catch {
					return String(value)
				}

			case 'select':
				if (Array.isArray(value)) {
					return value.join(', ')
				}
				return String(value)

			case 'phone':
				// Format phone if needed
				return String(value)

			case 'email':
				return String(value)

			case 'number':
				return String(value)

			case 'textarea':
				// Limitar tamanho para não quebrar layout
				const text = String(value)
				return text.length > 200 ? text.substring(0, 200) + '...' : text

			default:
				return String(value)
		}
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
		return labels[fieldType.toUpperCase()] || fieldType
	}

	/**
	 * Renderiza assinaturas e rodapé profissional
	 * IMPORTANTE: Renderiza apenas na última página atual para evitar criar páginas em branco
	 */
	private renderFooter(doc: typeof PDFDocument.prototype): void {
		// Verificar se há espaço para assinaturas na página atual
		// Se não houver, mover para seção final sem criar páginas extras
		if (doc.y > 650) {
			// Sem espaço suficiente, mas não adicionar nova página
			// Assinaturas serão omitidas neste caso raro
		} else {
			// Renderizar seção de assinaturas
			const sigY = doc.y

			// Caixa de título de assinaturas
			doc
				.roundedRect(60, sigY, 475, 28, 5)
				.fill('#F1F5F9')

			doc
				.fontSize(12)
				.fillColor('#1E3A8A')
				.font('Helvetica-Bold')
				.text('ASSINATURAS', 60, sigY + 8, {
					width: 475,
					align: 'center',
					lineBreak: false,
				})

			// Linha de assinatura do Paciente - design moderno
			const patientSigY = sigY + 50
			doc
				.roundedRect(60, patientSigY - 5, 215, 55, 4)
				.fillAndStroke('#FAFAFA', '#E2E8F0')

			doc
				.moveTo(75, patientSigY + 20)
				.lineTo(260, patientSigY + 20)
				.strokeColor('#94A3B8')
				.lineWidth(1.5)
				.dash(5, { space: 3 })
				.stroke()
				.undash()

			doc
				.fontSize(9)
				.fillColor('#475569')
				.font('Helvetica-Bold')
				.text('Paciente', 75, patientSigY + 28, {
					width: 185,
					align: 'left',
					lineBreak: false,
				})

			doc
				.fontSize(7)
				.fillColor('#94A3B8')
				.font('Helvetica')
				.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 75, patientSigY + 40, {
					width: 185,
					align: 'left',
					lineBreak: false,
				})

			// Linha de assinatura do Responsável da Clínica - design moderno
			const clinicSigY = patientSigY
			doc
				.roundedRect(320, clinicSigY - 5, 215, 55, 4)
				.fillAndStroke('#FAFAFA', '#E2E8F0')

			doc
				.moveTo(335, clinicSigY + 20)
				.lineTo(520, clinicSigY + 20)
				.strokeColor('#94A3B8')
				.lineWidth(1.5)
				.dash(5, { space: 3 })
				.stroke()
				.undash()

			doc
				.fontSize(9)
				.fillColor('#475569')
				.font('Helvetica-Bold')
				.text('Responsável pela Clínica', 335, clinicSigY + 28, {
					width: 185,
					align: 'left',
					lineBreak: false,
				})

			doc
				.fontSize(7)
				.fillColor('#94A3B8')
				.font('Helvetica')
				.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 335, clinicSigY + 40, {
					width: 185,
					align: 'left',
					lineBreak: false,
				})
		}

		// Rodapé simples na última página apenas
		const footerY = 750

		// Linha divisória com gradiente visual
		doc
			.moveTo(60, footerY)
			.lineTo(535, footerY)
			.strokeColor('#1E40AF')
			.lineWidth(1.5)
			.stroke()

		doc
			.moveTo(60, footerY + 2)
			.lineTo(535, footerY + 2)
			.strokeColor('#93C5FD')
			.lineWidth(0.5)
			.stroke()

		// Texto do rodapé - usar lineBreak: false para não criar páginas extras
		doc
			.fontSize(8)
			.fillColor('#64748B')
			.font('Helvetica-Oblique')
			.text(
				'Este documento foi gerado e preenchido através do sistema Avertum Jurídico SaaS.',
				60,
				footerY + 10,
				{
					width: 475,
					align: 'center',
					lineBreak: false,
				}
			)

		doc
			.fontSize(7)
			.fillColor('#94A3B8')
			.font('Helvetica')
			.text(
				'Documento confidencial. O uso, distribuição ou reprodução não autorizada é proibido.',
				60,
				footerY + 22,
				{
					width: 475,
					align: 'center',
					lineBreak: false,
				}
			)

		// Número da página (página única na maioria dos casos)
		doc
			.fontSize(7)
			.fillColor('#64748B')
			.font('Helvetica-Bold')
			.text('Página 1 de 1', 60, footerY + 34, {
				width: 475,
				align: 'center',
				lineBreak: false,
			})
	}
}

export const pdfFilledService = new PDFFilledService()
