import { StarIcon } from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import toast from 'react-hot-toast'

interface NPSFormData {
  score: number
  feedback: string
  customAnswers: Record<string, any>
}

interface SurveyInfo {
  id: string
  name: string
  description?: string
  customQuestions?: Array<{
    id?: string
    type: string
    question: string
    isRequired: boolean
    order: number
    options?: string[]
  }>
  tenant: {
    id: string
    name: string
    logo?: string
  }
}

export const PublicNPSPage: React.FC = () => {
  const { token } = useParams<{ token: string }>()
  const [survey, setSurvey] = useState<SurveyInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState<NPSFormData>({
    score: 0,
    feedback: '',
    customAnswers: {},
  })

  // Verificar token e buscar informações da pesquisa
  useEffect(() => {
    if (!token) {
      setError('Link inválido ou expirado')
      setIsLoading(false)
      return
    }

    const fetchSurveyInfo = async () => {
      try {
        const response = await fetch(`/api/public/nps/${token}`)
        if (!response.ok) {
          throw new Error('Token inválido ou expirado')
        }
        const data = await response.json()

        setSurvey(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar informações')
      } finally {
        setIsLoading(false)
      }
    }

    fetchSurveyInfo()
  }, [token])

  const handleScoreClick = (score: number) => {
    setFormData(prev => ({ ...prev, score }))
  }

  const handleCustomAnswer = (questionId: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      customAnswers: {
        ...prev.customAnswers,
        [questionId]: value,
      },
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.score === 0) {
      toast.error('Por favor, selecione uma nota de 0 a 10')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch(`/api/public/nps/${token}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          score: formData.score,
          comment: formData.feedback,
          anonymous: false,
          customAnswers: formData.customAnswers,
        }),
      })

      if (!response.ok) {
        throw new Error('Erro ao enviar avaliação')
      }

      setSubmitted(true)
      toast.success('Avaliação enviada com sucesso!')
    } catch (error) {
      console.error('Erro ao enviar NPS:', error)
      toast.error('Erro ao enviar avaliação. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">Link Inválido</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    )
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="text-green-500 text-6xl mb-4">✅</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">
            Obrigado pela sua avaliação!
          </h1>
          <p className="text-gray-600 mb-4">
            Sua opinião é muito importante para nós e nos ajuda a melhorar nossos serviços.
          </p>
          <div className="text-sm text-gray-500">
            {survey?.tenant?.name}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl w-full">
        <div className="bg-white rounded-lg shadow-lg">
          {/* Header */}
          <div className="bg-blue-600 rounded-t-lg px-8 py-6 text-center">
            {survey?.tenant?.logo && (
              <img
                src={survey.tenant.logo}
                alt={survey.tenant.name}
                className="h-12 w-auto mx-auto mb-4"
              />
            )}
            <h1 className="text-2xl font-bold text-white">
              {survey?.name || 'Como foi sua experiência?'}
            </h1>
            {survey?.description && (
              <p className="text-blue-100 mt-2">
                {survey.description}
              </p>
            )}
            <p className="text-blue-100 mt-2 text-sm">
              {survey?.tenant?.name}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-8 space-y-8">
            {/* NPS Score */}
            <div>
              <label className="block text-lg font-medium text-gray-900 mb-4 text-center">
                Em uma escala de 0 a 10, o quanto você recomendaria nossa clínica para um amigo ou familiar?
              </label>

              <div className="flex justify-between items-center mb-4">
                <span className="text-sm text-gray-500">
                  Muito improvável
                </span>
                <span className="text-sm text-gray-500">
                  Extremamente provável
                </span>
              </div>

              <div className="grid grid-cols-11 gap-2 mb-4">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => handleScoreClick(score)}
                    className={`
                      h-12 w-full rounded-lg border-2 font-medium transition-all
                      ${formData.score === score
                        ? 'border-blue-500 bg-blue-500 text-white shadow-lg'
                        : 'border-gray-300 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50'
                      }
                    `}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>

            {/* Feedback */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Gostaria de nos contar o motivo da sua nota? (Opcional)
              </label>
              <textarea
                value={formData.feedback}
                onChange={(e) => setFormData(prev => ({ ...prev, feedback: e.target.value }))}
                rows={4}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Seu feedback nos ajuda a melhorar nossos serviços..."
              />
            </div>

            {/* Custom Questions */}
            {survey?.customQuestions && survey.customQuestions.length > 0 && (
              <div className="space-y-6">
                <div className="border-t border-gray-200 pt-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Perguntas Adicionais</h3>
                  {survey.customQuestions
                    .sort((a, b) => a.order - b.order)
                    .map((question, index) => {
                      const questionId = question.id || `question-${index}`
                      return (
                        <div key={questionId} className="mb-6">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            {question.question}
                            {question.isRequired && <span className="text-red-500 ml-1">*</span>}
                          </label>

                          {/* SCALE (0-10) */}
                          {question.type === 'SCALE' && (
                            <>
                              <div className="flex justify-between items-center mb-2 text-xs text-gray-500">
                                <span>0 - Nada</span>
                                <span>10 - Muito</span>
                              </div>
                              <div className="grid grid-cols-11 gap-2">
                                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() => handleCustomAnswer(questionId, value)}
                                    className={`
                                      h-10 w-full rounded-lg border-2 font-medium transition-all text-sm
                                      ${formData.customAnswers[questionId] === value
                                        ? 'border-blue-500 bg-blue-500 text-white shadow-lg'
                                        : 'border-gray-300 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50'
                                      }
                                    `}
                                  >
                                    {value}
                                  </button>
                                ))}
                              </div>
                            </>
                          )}

                          {/* TEXT */}
                          {question.type === 'TEXT' && (
                            <textarea
                              value={formData.customAnswers[questionId] || ''}
                              onChange={(e) => handleCustomAnswer(questionId, e.target.value)}
                              rows={3}
                              required={question.isRequired}
                              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="Sua resposta..."
                            />
                          )}

                          {/* YES_NO */}
                          {question.type === 'YES_NO' && (
                            <div className="flex gap-3">
                              <button
                                type="button"
                                onClick={() => handleCustomAnswer(questionId, 'yes')}
                                className={`
                                  flex-1 px-6 py-3 border-2 rounded-lg font-medium transition-all
                                  ${formData.customAnswers[questionId] === 'yes'
                                    ? 'border-green-500 bg-green-500 text-white shadow-lg'
                                    : 'border-gray-300 bg-white text-gray-700 hover:border-green-300 hover:bg-green-50'
                                  }
                                `}
                              >
                                Sim
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCustomAnswer(questionId, 'no')}
                                className={`
                                  flex-1 px-6 py-3 border-2 rounded-lg font-medium transition-all
                                  ${formData.customAnswers[questionId] === 'no'
                                    ? 'border-red-500 bg-red-500 text-white shadow-lg'
                                    : 'border-gray-300 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50'
                                  }
                                `}
                              >
                                Não
                              </button>
                            </div>
                          )}

                          {/* MULTIPLE_CHOICE */}
                          {question.type === 'MULTIPLE_CHOICE' && question.options && (
                            <div className="space-y-2">
                              {question.options.map((option, optionIndex) => (
                                <label
                                  key={optionIndex}
                                  className="flex items-center p-3 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
                                >
                                  <input
                                    type="radio"
                                    name={questionId}
                                    value={option}
                                    checked={formData.customAnswers[questionId] === option}
                                    onChange={(e) => handleCustomAnswer(questionId, e.target.value)}
                                    required={question.isRequired}
                                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                                  />
                                  <span className="ml-3 text-gray-700">{option}</span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-center">
              <button
                type="submit"
                disabled={isSubmitting || formData.score === 0}
                className="w-full max-w-xs px-6 py-3 border border-transparent rounded-md shadow-sm text-base font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin h-4 w-4 mr-2 border-2 border-white border-t-transparent rounded-full" />
                    Enviando...
                  </>
                ) : (
                  'Enviar Avaliação'
                )}
              </button>
            </div>
          </form>

          {/* Footer */}
          <div className="bg-gray-50 rounded-b-lg px-8 py-4 text-center text-xs text-gray-500">
            Sua privacidade é importante para nós. Esta avaliação nos ajuda a melhorar nossos serviços.
          </div>
        </div>
      </div>
    </div>
  )
}