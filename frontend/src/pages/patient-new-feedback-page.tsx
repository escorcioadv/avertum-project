import {
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  StarIcon,
  HandThumbUpIcon,
  FaceSmileIcon,
  FaceFrownIcon,
  TagIcon,
  EnvelopeIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import type React from 'react'
import { useId, useState } from 'react'
import { useAuth } from '../contexts/auth-context'
import { useNavigate } from 'react-router-dom'
import { DashboardLayout } from '../layouts/dashboard-layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { npsService } from '../services/nps'
import { toast } from 'react-hot-toast'

interface FeedbackData {
  rating: number
  category: string
  subject: string
  message: string
}

export const PatientNewFeedbackPage: React.FC = () => {
  const { user, tenant } = useAuth()
  const navigate = useNavigate()
  const [feedback, setFeedback] = useState<FeedbackData>({
    rating: 0,
    category: '',
    subject: '',
    message: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  // Generate unique IDs for form elements
  const categoryId = useId()
  const subjectId = useId()
  const messageId = useId()

  const handleRatingClick = (rating: number) => {
    setFeedback(prev => ({ ...prev, rating }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const response = await npsService.submitMyFeedback({
        rating: feedback.rating,
        category: feedback.category,
        subject: feedback.subject,
        message: feedback.message,
        anonymous: false,
      })

      console.log('Feedback enviado com sucesso:', response)
      toast.success('Feedback enviado com sucesso!')

      setSubmitted(true)
      setFeedback({
        rating: 0,
        category: '',
        subject: '',
        message: '',
      })
    } catch (error) {
      console.error('Erro ao enviar feedback:', error)
      toast.error('Erro ao enviar feedback. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const categories = [
    { value: 'atendimento', label: 'Atendimento' },
    { value: 'qualidade', label: 'Qualidade do Serviço' },
    { value: 'instalacoes', label: 'Instalações' },
    { value: 'pontualidade', label: 'Pontualidade' },
    { value: 'comunicacao', label: 'Comunicação' },
    { value: 'preco', label: 'Preço/Valor' },
    { value: 'geral', label: 'Geral' },
    { value: 'outro', label: 'Outro' },
  ]

  if (submitted) {
    return (
      <DashboardLayout>
        <div className="max-w-md mx-auto">
          <div className="group relative w-full h-full">
            {/* Rotating blur background */}
            <div className="absolute inset-0 rounded-2xl overflow-hidden">
              <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40"></div>
              <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
            </div>

            {/* Border gradient */}
            <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60"></div>

            {/* Card */}
            <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 bg-white dark:bg-gray-800/95 backdrop-blur-sm">
              <div className="relative p-8 flex flex-col h-full">
                <div className="text-center">
                  <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-gradient-to-r from-green-100 to-green-200 mb-4">
                    <HandThumbUpIcon className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
                    Feedback enviado com sucesso!
                  </h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-8">
                    Agradecemos sua avaliação. Ela nos ajuda a melhorar nossos serviços continuamente.
                  </p>
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSubmitted(false)}
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg py-2.5 px-4 items-center justify-center ring-blue-600 hover:ring-blue-700 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                    >
                      <PaperAirplaneIcon className="h-4 w-4" />
                      Enviar outro feedback
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/patient')}
                      className="w-full inline-flex gap-2 ring-1 hover:shadow transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 text-sm font-medium rounded-lg py-2.5 px-4 items-center justify-center ring-gray-300 hover:ring-gray-400 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
                    >
                      Voltar ao Portal
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <div className="group relative w-full h-full">
          {/* Rotating blur background */}
          <div className="absolute inset-0 rounded-2xl overflow-hidden">
            <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-500/20"></div>
            <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-500/20 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
          </div>

          {/* Border gradient */}
          <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 via-blue-300/40 to-indigo-300/60 dark:from-blue-500/40 dark:via-blue-600/30 dark:to-indigo-600/40"></div>

          {/* Card */}
          <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 hover:ring-blue-300/60 dark:ring-blue-700/50 dark:hover:ring-blue-600/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
            <div className="relative p-8 flex flex-col h-full">
                {/* Header */}
                <div className="mb-6">
                  <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                    <span>{tenant?.name || 'Avertum'} / Avaliação</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                    Avaliação e Feedback
                  </h2>
                  <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                    Sua opinião é importante para nós. Compartilhe sua experiência.
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Avaliação por Estrelas */}
                  <div>
                    <label className="block text-xs font-medium mb-2 text-gray-700">
                      Como você avalia nossa clínica? *
                    </label>
                    <div className="flex items-center space-x-2">
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <button
                          key={rating}
                          type="button"
                          onClick={() => handleRatingClick(rating)}
                          className="focus:outline-none transition-transform hover:scale-110"
                        >
                          {rating <= feedback.rating ? (
                            <StarIconSolid className="h-10 w-10 text-yellow-400 hover:text-yellow-500" />
                          ) : (
                            <StarIcon className="h-10 w-10 text-gray-300 hover:text-yellow-400" />
                          )}
                        </button>
                      ))}
                    </div>
                    {feedback.rating > 0 && (
                      <p className="mt-2 text-sm text-gray-600">
                        {feedback.rating === 1 && '⭐ Muito insatisfeito'}
                        {feedback.rating === 2 && '⭐⭐ Insatisfeito'}
                        {feedback.rating === 3 && '⭐⭐⭐ Neutro'}
                        {feedback.rating === 4 && '⭐⭐⭐⭐ Satisfeito'}
                        {feedback.rating === 5 && '⭐⭐⭐⭐⭐ Muito satisfeito'}
                      </p>
                    )}
                  </div>

                  {/* Categoria */}
                  <div>
                    <label
                      htmlFor={categoryId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Categoria do feedback *
                    </label>
                    <div className="relative">
                      <Select
                        value={feedback.category}
                        onValueChange={(value) => setFeedback(prev => ({ ...prev, category: value }))}
                        disabled={isSubmitting}
                      >
                        <SelectTrigger
                          id={categoryId}
                          className="rounded-lg ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition py-2.5 px-3 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        >
                          <span className="flex items-center gap-2">
                            <TagIcon className="h-4 w-4 text-gray-500 dark:text-gray-400 flex-shrink-0" />
                            <SelectValue placeholder="Selecione uma categoria" />
                          </span>
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map((category) => (
                            <SelectItem key={category.value} value={category.value}>
                              {category.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Assunto */}
                  <div>
                    <label
                      htmlFor={subjectId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Assunto *
                    </label>
                    <div className="relative group/subject">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                        <EnvelopeIcon className="h-4 w-4" />
                      </div>
                      <input
                        id={subjectId}
                        type="text"
                        value={feedback.subject}
                        onChange={(e) => setFeedback(prev => ({ ...prev, subject: e.target.value }))}
                        required
                        disabled={isSubmitting}
                        maxLength={100}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        placeholder="Resuma seu feedback em poucas palavras"
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {feedback.subject.length}/100 caracteres
                    </p>
                  </div>

                  {/* Mensagem */}
                  <div>
                    <label
                      htmlFor={messageId}
                      className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                    >
                      Sua mensagem *
                    </label>
                    <div className="relative group/message">
                      <div className="absolute top-3 left-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                        <ChatBubbleLeftRightIcon className="h-4 w-4" />
                      </div>
                      <textarea
                        id={messageId}
                        value={feedback.message}
                        onChange={(e) => setFeedback(prev => ({ ...prev, message: e.target.value }))}
                        required
                        disabled={isSubmitting}
                        rows={5}
                        maxLength={1000}
                        className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition pl-10 pr-3 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                        placeholder="Conte-nos mais sobre sua experiência. Seu feedback nos ajuda a melhorar nossos serviços."
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {feedback.message.length}/1000 caracteres
                    </p>
                  </div>

                  {/* Submit */}
                  <div className="flex items-center gap-4 pt-6">
                    <button
                      type="button"
                      onClick={() => navigate('/patient')}
                      disabled={isSubmitting}
                      className="w-full inline-flex gap-2 ring-1 transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400 dark:focus-visible:outline-gray-500 text-sm font-medium rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-gray-300 hover:ring-gray-400 dark:ring-gray-600 dark:hover:ring-gray-500 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || feedback.rating === 0 || !feedback.category || !feedback.subject || !feedback.message}
                      className="w-full inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400 text-sm font-medium bg-gradient-to-r rounded-lg pt-2.5 pr-4 pb-2.5 pl-4 items-center justify-center ring-blue-600 hover:ring-blue-700 dark:ring-blue-500 dark:hover:ring-blue-600 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 dark:from-blue-500 dark:to-blue-600 dark:hover:from-blue-600 dark:hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                          Enviando...
                        </>
                      ) : (
                        <>
                          <PaperAirplaneIcon className="h-4 w-4" />
                          Enviar Feedback
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }
