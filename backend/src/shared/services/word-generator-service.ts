/**
 * Word Generator Service
 *
 * Gera documentos Word (.docx) profissionais e elegantes a partir de templates
 * para que os usuários possam preencher manualmente de forma offline
 */

import {
	Document,
	Packer,
	Paragraph,
	TextRun,
	HeadingLevel,
	AlignmentType,
	UnderlineType,
	Table,
	TableRow,
	TableCell,
	WidthType,
	BorderStyle,
	convertInchesToTwip,
} from 'docx'
import type { DocumentField } from '@/modules/document/document-types'

interface WordTemplate {
	id: string
	name: string
	description?: string
	category: string
	fields: DocumentField[]
	version: string
	content?: string
}

export class WordGeneratorService {
	/**
	 * Gera um documento Word a partir de um template
	 */
	async generateWordFromTemplate(template: WordTemplate): Promise<Buffer> {
		const doc = new Document({
			sections: [
				{
					properties: {
						page: {
							margin: {
								top: convertInchesToTwip(1), // 2.5cm
								right: convertInchesToTwip(1),
								bottom: convertInchesToTwip(1),
								left: convertInchesToTwip(1),
							},
						},
					},
					children: [
						// Cabeçalho do documento
						...this.createHeader(template),

						// Espaço
						new Paragraph({ text: '' }),

						// Título do template
						new Paragraph({
							text: template.name,
							heading: HeadingLevel.HEADING_1,
							alignment: AlignmentType.CENTER,
							spacing: {
								before: 200,
								after: 400,
							},
						}),

						// Descrição (se houver)
						...(template.description
							? [
									new Paragraph({
										text: template.description,
										alignment: AlignmentType.CENTER,
										spacing: { after: 400 },
										style: 'description',
									}),
								]
							: []),

						// Divider
						new Paragraph({
							border: {
								bottom: {
									color: 'E5E7EB',
									space: 1,
									style: BorderStyle.SINGLE,
									size: 6,
								},
							},
							spacing: { after: 400 },
						}),

						// Informações do template
						...this.createTemplateInfo(template),

						// Espaço
						new Paragraph({
							text: '',
							spacing: { before: 400, after: 200 },
						}),

						// Conteúdo do template (se houver)
						...(template.content
							? [
									new Paragraph({
										text: 'Conteúdo do Documento',
										heading: HeadingLevel.HEADING_2,
										spacing: { before: 400, after: 200 },
									}),
									new Paragraph({
										text: template.content,
										spacing: { after: 400 },
									}),
									new Paragraph({
										text: '',
										spacing: { after: 200 },
									}),
								]
							: []),

						// Seção de campos para preenchimento
						new Paragraph({
							text: 'Campos para Preenchimento',
							heading: HeadingLevel.HEADING_2,
							spacing: { before: 400, after: 300 },
						}),

						...(template.fields.length > 0
							? this.createFieldsSection(template.fields)
							: [
									new Paragraph({
										children: [
											new TextRun({
												text: 'Este template não possui campos de preenchimento definidos.',
												italics: true,
												color: '6B7280',
											}),
										],
										spacing: { after: 200 },
									}),
								]),

						// Rodapé com instruções
						new Paragraph({ text: '', spacing: { before: 600 } }),
						new Paragraph({
							border: {
								top: {
									color: 'E5E7EB',
									space: 1,
									style: BorderStyle.SINGLE,
									size: 6,
								},
							},
							spacing: { before: 400, after: 200 },
						}),
						...this.createFooter(template),
					],
				},
			],
			styles: {
				paragraphStyles: [
					{
						id: 'description',
						name: 'Description',
						basedOn: 'Normal',
						run: {
							size: 24, // 12pt
							color: '6B7280',
							italics: true,
						},
					},
				],
			},
		})

		// Gerar buffer do documento
		const buffer = await Packer.toBuffer(doc)
		return buffer
	}

	/**
	 * Cria o cabeçalho do documento
	 */
	private createHeader(template: WordTemplate): Paragraph[] {
		return [
			new Paragraph({
				children: [
					new TextRun({
						text: 'Avertum Jurídico SaaS',
						bold: true,
						size: 28, // 14pt
						color: '2563EB',
					}),
				],
				alignment: AlignmentType.LEFT,
				spacing: { after: 100 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: `Categoria: ${template.category} | Versão: ${template.version}`,
						size: 20, // 10pt
						color: '9CA3AF',
					}),
				],
				alignment: AlignmentType.LEFT,
				spacing: { after: 200 },
			}),
		]
	}

	/**
	 * Cria a seção de informações do template
	 */
	private createTemplateInfo(template: WordTemplate): Paragraph[] {
		const info = [
			{ label: 'ID do Template', value: template.id },
			{ label: 'Categoria', value: template.category },
			{ label: 'Versão', value: template.version },
			{ label: 'Total de Campos', value: template.fields.length.toString() },
			{
				label: 'Data de Geração',
				value: new Date().toLocaleDateString('pt-BR', {
					day: '2-digit',
					month: 'long',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit',
				}),
			},
		]

		// Criar tabela de informações
		const rows = info.map(
			(item) =>
				new TableRow({
					children: [
						new TableCell({
							children: [
								new Paragraph({
									children: [
										new TextRun({
											text: item.label,
											bold: true,
											color: '374151',
											size: 22, // 11pt
										}),
									],
								}),
							],
							width: {
								size: 35,
								type: WidthType.PERCENTAGE,
							},
						}),
						new TableCell({
							children: [
								new Paragraph({
									children: [
										new TextRun({
											text: item.value,
											color: '6B7280',
											size: 22, // 11pt
										}),
									],
								}),
							],
							width: {
								size: 65,
								type: WidthType.PERCENTAGE,
							},
						}),
					],
				})
		)

		return [
			new Table({
				width: {
					size: 100,
					type: WidthType.PERCENTAGE,
				},
				rows,
				borders: {
					top: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
					bottom: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
					left: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
					right: { style: BorderStyle.SINGLE, size: 1, color: 'E5E7EB' },
					insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'F3F4F6' },
					insideVertical: { style: BorderStyle.SINGLE, size: 1, color: 'F3F4F6' },
				},
			}),
		]
	}

	/**
	 * Cria a seção de campos para preenchimento
	 */
	private createFieldsSection(fields: DocumentField[]): Paragraph[] {
		const paragraphs: Paragraph[] = []

		for (const field of fields) {
			// Label do campo
			paragraphs.push(
				new Paragraph({
					children: [
						new TextRun({
							text: field.label,
							bold: true,
							size: 24, // 12pt
							color: '1F2937',
						}),
						...(field.required
							? [
									new TextRun({
										text: ' *',
										bold: true,
										color: 'DC2626',
										size: 24,
									}),
								]
							: []),
					],
					spacing: { before: 300, after: 100 },
				})
			)

			// Tipo e placeholder
			const fieldInfo: string[] = []
			fieldInfo.push(`Tipo: ${this.getFieldTypeLabel(field.type)}`)
			if (field.placeholder) {
				fieldInfo.push(`Ex: ${field.placeholder}`)
			}
			if (field.options && field.options.length > 0) {
				fieldInfo.push(`Opções: ${field.options.join(', ')}`)
			}

			paragraphs.push(
				new Paragraph({
					children: [
						new TextRun({
							text: fieldInfo.join(' | '),
							italics: true,
							size: 20, // 10pt
							color: '9CA3AF',
						}),
					],
					spacing: { after: 100 },
				})
			)

			// Campo de preenchimento (linha pontilhada)
			paragraphs.push(
				new Paragraph({
					children: [
						new TextRun({
							text: this.createFillLine(field.type),
							underline: {
								type: UnderlineType.DOTTED,
								color: 'D1D5DB',
							},
							size: 24, // 12pt
							color: '9CA3AF',
						}),
					],
					spacing: { after: 200 },
				})
			)

			// Separador visual
			paragraphs.push(
				new Paragraph({
					text: '',
					spacing: { after: 100 },
				})
			)
		}

		return paragraphs
	}

	/**
	 * Cria linha de preenchimento baseada no tipo do campo
	 */
	private createFillLine(fieldType: string): string {
		switch (fieldType) {
			case 'textarea':
				return '_'.repeat(120) // Linha maior para texto longo
			case 'checkbox':
				return '[ ] Sim  [ ] Não'
			case 'date':
				return '___/___/_______'
			case 'email':
				return '________________________@________________________'
			case 'phone':
				return '(___) _____-______'
			default:
				return '_'.repeat(80) // Linha padrão
		}
	}

	/**
	 * Retorna o label amigável do tipo de campo
	 */
	private getFieldTypeLabel(fieldType: string): string {
		const labels: Record<string, string> = {
			text: 'Texto',
			textarea: 'Texto Longo',
			number: 'Número',
			email: 'E-mail',
			phone: 'Telefone',
			date: 'Data',
			select: 'Seleção',
			checkbox: 'Caixa de Seleção',
		}
		return labels[fieldType] || fieldType
	}

	/**
	 * Cria o rodapé do documento
	 */
	private createFooter(template: WordTemplate): Paragraph[] {
		return [
			new Paragraph({
				children: [
					new TextRun({
						text: '📋 Instruções de Preenchimento',
						bold: true,
						size: 22, // 11pt
						color: '374151',
					}),
				],
				spacing: { after: 200 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: '• Preencha todos os campos marcados com ',
						size: 20,
						color: '6B7280',
					}),
					new TextRun({
						text: '*',
						bold: true,
						color: 'DC2626',
						size: 20,
					}),
					new TextRun({
						text: ' (obrigatórios)',
						size: 20,
						color: '6B7280',
					}),
				],
				spacing: { after: 100 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: '• Siga os exemplos fornecidos para cada tipo de campo',
						size: 20,
						color: '6B7280',
					}),
				],
				spacing: { after: 100 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: '• Para campos de seleção, escolha uma das opções listadas',
						size: 20,
						color: '6B7280',
					}),
				],
				spacing: { after: 100 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: '• Após preenchimento, salve e envie o documento conforme orientação',
						size: 20,
						color: '6B7280',
					}),
				],
				spacing: { after: 300 },
			}),
			new Paragraph({
				children: [
					new TextRun({
						text: '🤖 Documento gerado automaticamente por ',
						size: 18,
						color: 'ADADADAD',
						italics: true,
					}),
					new TextRun({
						text: 'Avertum Jurídico SaaS',
						size: 18,
						color: '2563EB',
						bold: true,
						italics: true,
					}),
				],
				alignment: AlignmentType.CENTER,
				spacing: { before: 200 },
			}),
		]
	}
}

export const wordGeneratorService = new WordGeneratorService()
