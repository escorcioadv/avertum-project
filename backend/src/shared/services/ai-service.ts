// Serviço de IA para Classificação de Reclamações

interface AIConfig {
  provider: 'openai' | 'anthropic' | 'mock'
  apiKey?: string
  model?: string
  temperature?: number
  maxTokens?: number
}

interface ClassificationRequest {
  description: string
  title?: string
}

interface ClassificationResult {
  category: string
  confidence: number
  reasoning: string
  suggestedPriority: 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE'
  suggestedActions: string[]
  sentiment: 'positive' | 'neutral' | 'negative'
  keywords: string[]
}

// Default configuration
const DEFAULT_CONFIG: AIConfig = {
  provider: (process.env.AI_PROVIDER as unknown) || 'mock',
  apiKey: process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY,
  model: process.env.AI_MODEL || 'gpt-3.5-turbo',
  temperature: parseFloat(process.env.AI_TEMPERATURE || '0.3'),
  maxTokens: parseInt(process.env.AI_MAX_TOKENS || '500', 10),
}

// Classification categories specific to dental clinics
const CLASSIFICATION_CATEGORIES = {
  ATENDIMENTO: {
    keywords: ['atendimento', 'recepção', 'agendamento', 'espera', 'demora', 'horário'],
    description: 'Problemas relacionados ao atendimento, recepção e agendamento',
  },
  TRATAMENTO: {
    keywords: ['dor', 'procedimento', 'dente', 'canal', 'extração', 'implante', 'prótese'],
    description: 'Questões sobre procedimentos odontológicos e tratamentos',
  },
  FINANCEIRO: {
    keywords: ['preço', 'valor', 'pagamento', 'plano', 'convênio', 'cobrança', 'desconto'],
    description: 'Questões financeiras, pagamentos e convênios',
  },
  ESTRUTURA: {
    keywords: ['limpeza', 'equipamento', 'sala', 'banheiro', 'ar condicionado', 'cadeira'],
    description: 'Problemas com a estrutura física da clínica',
  },
  PROFISSIONAL: {
    keywords: ['dentista', 'doutor', 'auxiliar', 'higienista', 'comportamento', 'educação'],
    description: 'Questões relacionadas aos profissionais da clínica',
  },
  GERAL: {
    keywords: ['sugestão', 'elogio', 'informação', 'dúvida'],
    description: 'Outras questões gerais',
  },
}

// Urgency indicators
const URGENCY_INDICATORS = {
  URGENTE: ['dor forte', 'sangramento', 'emergência', 'urgente', 'dor insuportável', 'inchaço'],
  ALTA: [
    'dor',
    'problema grave',
    'insatisfeito',
    'reclamação formal',
    'cancelar',
    'procon',
    'judicial',
    'advogado',
    'processo',
    'inadmissível',
    'absurdo',
    'inaceitável',
    'indignado',
    'reclame aqui',
    'vou processar',
  ],
  MEDIA: ['desconforto', 'melhoria', 'sugestão', 'questão'],
  BAIXA: ['elogio', 'agradecimento', 'informação', 'dúvida simples', 'seria interessante', 'poderia melhorar'],
}

class AIService {
  private config: AIConfig

  constructor(config: Partial<AIConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /**
   * Classify complaint using AI
   */
  async classifyComplaint(request: ClassificationRequest): Promise<ClassificationResult> {
    try {
      switch (this.config.provider) {
        case 'openai':
          return await this.classifyWithOpenAI(request)
        case 'anthropic':
          return await this.classifyWithAnthropic(request)
        default:
          return await this.classifyWithMock(request)
      }
    } catch (error) {
      console.error('AI classification error:', error)
      // Fallback to rule-based classification
      return this.classifyWithRules(request)
    }
  }

  /**
   * Classify using OpenAI
   */
  private async classifyWithOpenAI(request: ClassificationRequest): Promise<ClassificationResult> {
    const prompt = this.buildClassificationPrompt(request)

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.config.model,
        messages: [
          {
            role: 'system',
            content:
              'Você é um especialista em classificação de reclamações para clínicas odontológicas. Analise e classifique as reclamações de forma precisa e útil.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      }),
    })

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0].message.content

    console.log('🤖 [OpenAI] Classification result:', content)

    return this.parseAIResponse(content)
  }

  /**
   * Classify using Anthropic Claude
   */
  private async classifyWithAnthropic(
    request: ClassificationRequest
  ): Promise<ClassificationResult> {
    const prompt = this.buildClassificationPrompt(request)

    if (!this.config.apiKey) {
      throw new Error('Anthropic API key is not configured')
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': this.config.apiKey,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.config.model || 'claude-3-haiku-20240307',
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    })

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.content[0].text

    console.log('🤖 [Anthropic] Classification result:', content)

    return this.parseAIResponse(content)
  }

  /**
   * Mock AI classification (for development)
   */
  private async classifyWithMock(request: ClassificationRequest): Promise<ClassificationResult> {
    console.log('🤖 [MOCK] Classifying complaint:', {
      title: request.title,
      description: `${request.description.substring(0, 100)}...`,
    })

    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 500))

    // Use rule-based classification for mock
    return this.classifyWithRules(request)
  }

  /**
   * Rule-based classification fallback
   */
  private classifyWithRules(request: ClassificationRequest): ClassificationResult {
    const text = `${request.title || ''} ${request.description}`.toLowerCase()

    // Determine category
    let bestCategory = 'GERAL'
    let bestScore = 0

    for (const [category, config] of Object.entries(CLASSIFICATION_CATEGORIES)) {
      const score = config.keywords.reduce((sum, keyword) => {
        return sum + (text.includes(keyword) ? 1 : 0)
      }, 0)

      if (score > bestScore) {
        bestScore = score
        bestCategory = category
      }
    }

    // Determine priority
    let priority: ClassificationResult['suggestedPriority'] = 'MEDIA'

    for (const [level, keywords] of Object.entries(URGENCY_INDICATORS)) {
      if (keywords.some((keyword) => text.includes(keyword))) {
        priority = level as ClassificationResult['suggestedPriority']
        break
      }
    }

    // Determine sentiment
    const positiveWords = ['ótimo', 'excelente', 'bom', 'satisfeito', 'recomendo', 'parabéns']
    const negativeWords = ['ruim', 'péssimo', 'insatisfeito', 'problema', 'reclamação', 'dor']

    const positiveCount = positiveWords.reduce(
      (sum, word) => sum + (text.includes(word) ? 1 : 0),
      0
    )
    const negativeCount = negativeWords.reduce(
      (sum, word) => sum + (text.includes(word) ? 1 : 0),
      0
    )

    let sentiment: ClassificationResult['sentiment'] = 'neutral'
    if (positiveCount > negativeCount) sentiment = 'positive'
    else if (negativeCount > positiveCount) sentiment = 'negative'

    // Extract keywords
    const allKeywords = Object.values(CLASSIFICATION_CATEGORIES).flatMap((cat) => cat.keywords)
    const foundKeywords = allKeywords.filter((keyword) => text.includes(keyword))

    return {
      category: bestCategory,
      confidence: Math.min(0.95, Math.max(0.3, bestScore / 3)), // Normalize to 0.3-0.95
      reasoning: `Classificado como ${bestCategory} baseado na presença de palavras-chave relacionadas.`,
      suggestedPriority: priority,
      suggestedActions: this.getSuggestedActions(bestCategory, priority),
      sentiment,
      keywords: foundKeywords.slice(0, 5), // Top 5 keywords
    }
  }

  /**
   * Build prompt for AI classification
   */
  private buildClassificationPrompt(request: ClassificationRequest): string {
    const categories = Object.keys(CLASSIFICATION_CATEGORIES).join(', ')

    return `
Analise a seguinte reclamação de uma clínica odontológica e forneça uma classificação estruturada:

TÍTULO: ${request.title || 'Não informado'}
DESCRIÇÃO: ${request.description}

Por favor, classifique esta reclamação e retorne APENAS um JSON válido com o seguinte formato:

{
  "category": "uma das categorias: ${categories}",
  "confidence": 0.85,
  "reasoning": "explicação breve da classificação",
  "suggestedPriority": "BAIXA|MEDIA|ALTA|URGENTE",
  "suggestedActions": ["ação 1", "ação 2"],
  "sentiment": "positive|neutral|negative",
  "keywords": ["palavra-chave1", "palavra-chave2"]
}

Considere:
- ATENDIMENTO: problemas com recepção, agendamento, espera
- TRATAMENTO: questões sobre procedimentos odontológicos
- FINANCEIRO: problemas com pagamento, valores, convênios
- ESTRUTURA: questões sobre instalações físicas
- PROFISSIONAL: problemas com dentistas ou funcionários
- GERAL: outras questões

CRITÉRIOS DE PRIORIDADE (seja assertivo na classificação):

🔴 URGENTE:
- Dor forte, sangramento, inchaço grave
- Emergências médicas/odontológicas
- Riscos à saúde ou segurança do paciente
- Palavras-chave: "dor insuportável", "emergência", "sangramento", "urgente"

🟠 ALTA:
- Ameaças judiciais ou de PROCON
- Menção a advogado, processo, Reclame Aqui
- Ameaça de cancelamento de serviço
- Tom indignado com palavras fortes
- Palavras-chave: "PROCON", "judicial", "advogado", "processo", "inadmissível", "absurdo", "inaceitável", "indignado"
- Exemplo: "vou abrir reclamação no PROCON" = ALTA

🟡 MEDIA:
- Reclamações sem urgência ou ameaças
- Insatisfação moderada
- Problemas que requerem investigação
- Tom neutro ou levemente negativo

🟢 BAIXA:
- Sugestões educadas e construtivas
- Feedbacks positivos com pequenas sugestões
- Comentários do tipo "seria interessante", "poderia melhorar"
- Elogios com pequenos apontamentos
- Perguntas simples ou dúvidas
- Tom positivo ou neutro-positivo
`
  }

  /**
   * Parse AI response to extract classification result
   */
  private parseAIResponse(response: string): ClassificationResult {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])

        // Validate and sanitize the response
        return {
          category: this.validateCategory(parsed.category),
          confidence: Math.max(0, Math.min(1, parsed.confidence || 0.5)),
          reasoning: (parsed.reasoning || '').substring(0, 200),
          suggestedPriority: this.validatePriority(parsed.suggestedPriority),
          suggestedActions: Array.isArray(parsed.suggestedActions)
            ? parsed.suggestedActions.slice(0, 3)
            : [],
          sentiment: ['positive', 'neutral', 'negative'].includes(parsed.sentiment)
            ? parsed.sentiment
            : 'neutral',
          keywords: Array.isArray(parsed.keywords) ? parsed.keywords.slice(0, 5) : [],
        }
      }
    } catch (error) {
      console.warn('Failed to parse AI response:', error)
    }

    // Fallback if parsing fails
    return {
      category: 'GERAL',
      confidence: 0.3,
      reasoning: 'Classificação automática baseada em IA não disponível',
      suggestedPriority: 'MEDIA',
      suggestedActions: ['Analisar manualmente'],
      sentiment: 'neutral',
      keywords: [],
    }
  }

  /**
   * Validate category
   */
  private validateCategory(category: string): string {
    const validCategories = Object.keys(CLASSIFICATION_CATEGORIES)
    return validCategories.includes(category) ? category : 'GERAL'
  }

  /**
   * Validate priority
   */
  private validatePriority(priority: string): ClassificationResult['suggestedPriority'] {
    const validPriorities = ['BAIXA', 'MEDIA', 'ALTA', 'URGENTE']
    return validPriorities.includes(priority) ? (priority as unknown) : 'MEDIA'
  }

  /**
   * Get suggested actions based on category and priority
   */
  private getSuggestedActions(category: string, priority: string): string[] {
    const actionMap: Record<string, string[]> = {
      ATENDIMENTO: [
        'Revisar processo de agendamento',
        'Treinar equipe de recepção',
        'Otimizar tempo de espera',
      ],
      TRATAMENTO: [
        'Revisar protocolo do procedimento',
        'Contatar paciente para esclarecimentos',
        'Avaliar necessidade de retorno',
      ],
      FINANCEIRO: [
        'Verificar plano de pagamento',
        'Esclarecer valores',
        'Revisar política de preços',
      ],
      ESTRUTURA: [
        'Verificar manutenção do local',
        'Avaliar necessidade de melhorias',
        'Agendar visita técnica',
      ],
      PROFISSIONAL: [
        'Conversar com profissional envolvido',
        'Revisar protocolos de atendimento',
        'Considerar treinamento',
      ],
      GERAL: ['Analisar solicitação', 'Responder ao paciente', 'Documentar feedback'],
    }

    const baseActions = actionMap[category] || actionMap.GERAL

    if (priority === 'URGENTE') {
      return ['Contatar paciente imediatamente', ...baseActions.slice(0, 2)]
    }

    return baseActions.slice(0, 3)
  }

  /**
   * Get model information
   */
  getModelInfo(): { provider: string; model: string; available: boolean } {
    return {
      provider: this.config.provider,
      model: this.config.model || 'unknown',
      available: this.config.provider === 'mock' || !!this.config.apiKey,
    }
  }
}

// Export singleton instance and functions
const aiService = new AIService()

export const classifyComplaint = (request: ClassificationRequest) =>
  aiService.classifyComplaint(request)

export const getAIModelInfo = () => aiService.getModelInfo()

export { aiService, AIService }
export type { ClassificationRequest, ClassificationResult, AIConfig }
