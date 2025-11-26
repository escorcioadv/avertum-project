import { ChatBubbleLeftRightIcon, PaperAirplaneIcon, StarIcon } from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import { yupResolver } from '@hookform/resolvers/yup'
import type React from 'react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'react-hot-toast'
import * as yup from 'yup'

import { npsService } from '../../services'
import type { NPSResponseSubmit, NPSSurvey } from '../../types'
import { getNPSCategory, NPS_CATEGORY_CONFIG } from '../../types'

// Form validation schema
const schema = yup.object({
  score: yup
    .number()
    .required('Por favor, selecione uma nota')
    .min(0, 'Nota deve ser entre 0 e 10')
    .max(10, 'Nota deve ser entre 0 e 10'),
  comment: yup.string().max(1000, 'Comentário deve ter no máximo 1000 caracteres'),
  respondentName: yup.string().max(100, 'Nome deve ter no máximo 100 caracteres'),
  respondentEmail: yup
    .string()
    .email('Email inválido')
    .max(100, 'Email deve ter no máximo 100 caracteres'),
})

type FormData = yup.InferType<typeof schema>

interface NPSFormProps {
  survey: NPSSurvey
  onSubmit: () => void
  className?: string
}

interface ScoreButtonProps {
  score: number
  isSelected: boolean
  onSelect: (score: number) => void
  category: 'detractor' | 'neutral' | 'promoter'
}

const ScoreButton: React.FC<ScoreButtonProps> = ({ score, isSelected, onSelect, category }) => {
  const config = NPS_CATEGORY_CONFIG[category]

  return (
    <button
      type="button"
      onClick={() => onSelect(score)}
      className={`
        relative flex items-center justify-center w-12 h-12 rounded-full border-2
        transition-all duration-300 transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2
        ${
          isSelected
            ? `border-${config.color} bg-${config.color} text-white shadow-lg`
            : `border-gray-300 bg-white text-gray-700 hover:border-${config.color} hover:bg-${config.bgColor}`
        }
      `}
      style={{
        borderColor: isSelected ? config.color : undefined,
        backgroundColor: isSelected ? config.color : undefined,
        color: isSelected ? 'white' : undefined,
      }}
    >
      <span className="text-lg font-bold">{score}</span>
      {isSelected && (
        <div className="absolute -top-1 -right-1">
          <StarIconSolid className="w-5 h-5 text-yellow-400" />
        </div>
      )}
    </button>
  )
}

export const NPSForm: React.FC<NPSFormProps> = ({ survey, onSubmit, className = '' }) => {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedScore, setSelectedScore] = useState<number | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      score: undefined,
      comment: '',
      respondentName: '',
      respondentEmail: '',
    },
  })

  const _scoreValue = watch('score')

  useEffect(() => {
    if (selectedScore !== null) {
      setValue('score', selectedScore)
    }
  }, [selectedScore, setValue])

  const handleScoreSelect = (score: number) => {
    setSelectedScore(score)
  }

  const onFormSubmit = async (data: FormData) => {
    try {
      setIsSubmitting(true)

      const submitData: NPSResponseSubmit = {
        score: data.score,
        comment: data.comment || undefined,
        respondentName: data.respondentName || undefined,
        respondentEmail: data.respondentEmail || undefined,
      }

      await npsService.submitPublicResponse(survey.token, submitData)

      toast.success('Sua avaliação foi enviada com sucesso!')
      onSubmit()
    } catch (error) {
      console.error('Error submitting NPS response:', error)
      toast.error('Erro ao enviar avaliação. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const currentCategory = selectedScore !== null ? getNPSCategory(selectedScore) : null
  const categoryConfig = currentCategory ? NPS_CATEGORY_CONFIG[currentCategory] : null

  const getScoreLabels = () => {
    if (selectedScore === null) return { left: 'Pouco provável', right: 'Muito provável' }

    switch (currentCategory) {
      case 'detractor':
        return { left: 'Não recomenda', right: 'Pode melhorar' }
      case 'neutral':
        return { left: 'Neutro', right: 'Pode recomendar' }
      case 'promoter':
        return { left: 'Recomenda', right: 'Promotor ativo' }
      default:
        return { left: 'Pouco provável', right: 'Muito provável' }
    }
  }

  const labels = getScoreLabels()

  return (
    <div className={`max-w-2xl mx-auto ${className}`}>
      <div className="bg-white rounded-lg shadow-lg p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{survey.title}</h2>
          {survey.description && <p className="text-gray-600">{survey.description}</p>}
        </div>

        <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-8">
          {/* NPS Question */}
          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-900 mb-6">
              Em uma escala de 0 a 10, o quanto você recomendaria nossos serviços para um amigo ou
              colega?
            </h3>

            {/* Score Scale */}
            <div className="mb-6">
              <div className="flex justify-center items-center space-x-2 mb-4">
                {Array.from({ length: 11 }, (_, index) => {
                  const score = index
                  const category = getNPSCategory(score)
                  return (
                    <ScoreButton
                      key={score}
                      score={score}
                      isSelected={selectedScore === score}
                      onSelect={handleScoreSelect}
                      category={category}
                    />
                  )
                })}
              </div>

              {/* Scale Labels */}
              <div className="flex justify-between text-sm text-gray-500 mb-2">
                <span>{labels.left}</span>
                <span>{labels.right}</span>
              </div>

              {/* Category Display */}
              {categoryConfig && (
                <div
                  className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium"
                  style={{
                    backgroundColor: categoryConfig.bgColor,
                    color: categoryConfig.color,
                  }}
                >
                  <StarIcon className="w-4 h-4 mr-1" />
                  {categoryConfig.label} ({categoryConfig.range})
                </div>
              )}

              {errors.score && <p className="text-red-500 text-sm mt-2">{errors.score.message}</p>}
            </div>
          </div>

          {/* Comment Section */}
          <div>
            <label
              htmlFor="comment"
              className="flex items-center text-sm font-medium text-gray-700 mb-2"
            >
              <ChatBubbleLeftRightIcon className="w-4 h-4 mr-1" />
              Conte-nos mais sobre sua experiência (opcional)
            </label>
            <textarea
              {...register('comment')}
              id="comment"
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="Seu feedback nos ajuda a melhorar nossos serviços..."
            />
            {errors.comment && (
              <p className="text-red-500 text-sm mt-1">{errors.comment.message}</p>
            )}
          </div>

          {/* Optional Contact Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="respondentName"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Nome (opcional)
              </label>
              <input
                {...register('respondentName')}
                type="text"
                id="respondentName"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Seu nome"
              />
              {errors.respondentName && (
                <p className="text-red-500 text-sm mt-1">{errors.respondentName.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="respondentEmail"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Email (opcional)
              </label>
              <input
                {...register('respondentEmail')}
                type="email"
                id="respondentEmail"
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="seu@email.com"
              />
              {errors.respondentEmail && (
                <p className="text-red-500 text-sm mt-1">{errors.respondentEmail.message}</p>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <div className="text-center">
            <button
              type="submit"
              disabled={isSubmitting || selectedScore === null}
              className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Enviando...
                </>
              ) : (
                <>
                  <PaperAirplaneIcon className="w-5 h-5 mr-2" />
                  Enviar Avaliação
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
