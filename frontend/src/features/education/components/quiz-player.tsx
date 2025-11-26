import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'
import { AnimatePresence, motion } from 'framer-motion'
import type React from 'react'
import { useQuiz } from '../hooks/use-quiz'
import type { QuizAttempt, QuizQuestion } from '../types'

interface QuizPlayerProps {
  courseId: string
  onComplete?: (attempt: QuizAttempt) => void
  onExit?: () => void
}

interface QuestionRendererProps {
  question: QuizQuestion
  answer?: string | number
  onAnswerChange: (answer: string | number) => void
}

const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  answer,
  onAnswerChange,
}) => {
  const renderMultipleChoice = () => (
    <div className="space-y-3">
      {question.options?.map((option, index) => {
        const optionValue = index.toString()
        const isSelected = answer === optionValue

        return (
          <motion.button
            key={option}
            type="button"
            onClick={() => onAnswerChange(optionValue)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
              isSelected
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300 bg-white'
            }`}
          >
            <div className="flex items-center">
              <div
                className={`w-4 h-4 rounded-full border-2 mr-3 flex-shrink-0 ${
                  isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                }`}
              >
                {isSelected && <CheckIcon className="w-3 h-3 text-white m-0.5" />}
              </div>
              <span className="text-gray-900">{option}</span>
            </div>
          </motion.button>
        )
      })}
    </div>
  )

  const renderTrueFalse = () => (
    <div className="space-y-3">
      {['Verdadeiro', 'Falso'].map((option, index) => {
        const optionValue = index.toString()
        const isSelected = answer === optionValue

        return (
          <motion.button
            key={option}
            type="button"
            onClick={() => onAnswerChange(optionValue)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
              isSelected
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300 bg-white'
            }`}
          >
            <div className="flex items-center">
              <div
                className={`w-4 h-4 rounded-full border-2 mr-3 flex-shrink-0 ${
                  isSelected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'
                }`}
              >
                {isSelected && <CheckIcon className="w-3 h-3 text-white m-0.5" />}
              </div>
              <span className="text-gray-900">{option}</span>
            </div>
          </motion.button>
        )
      })}
    </div>
  )

  const renderEssay = () => (
    <textarea
      value={(answer as string) || ''}
      onChange={(e) => onAnswerChange(e.target.value)}
      placeholder="Digite sua resposta aqui..."
      className="w-full h-40 p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
    />
  )

  switch (question.type) {
    case 'multiple-choice':
      return renderMultipleChoice()
    case 'true-false':
      return renderTrueFalse()
    case 'essay':
      return renderEssay()
    default:
      return <div>Tipo de pergunta não suportado</div>
  }
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({ courseId, onComplete, onExit }) => {
  const {
    quiz,
    quizState,
    isLoading,
    error,
    isSubmitting,
    getCurrentQuestion,
    getQuestionStatus,
    goToQuestion,
    goToNextQuestion,
    goToPreviousQuestion,
    canGoNext,
    canGoPrevious,
    isLastQuestion,
    setAnswer,
    getAnswer,
    getProgress,
    formatTime,
    submitQuiz,
  } = useQuiz({ courseId, onComplete })

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Carregando quiz...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <ExclamationTriangleIcon className="h-12 w-12 text-red-500 mx-auto" />
          <h3 className="mt-2 text-lg font-medium text-gray-900">Erro ao carregar quiz</h3>
          <p className="mt-1 text-sm text-gray-500">
            Não foi possível carregar o quiz. Tente novamente mais tarde.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Voltar
          </button>
        </div>
      </div>
    )
  }

  if (!quiz) return null

  const currentQuestion = getCurrentQuestion()
  if (!currentQuestion) return null

  const progress = getProgress()
  const _timeIsRunning = quizState.timeRemaining > 0 && quiz.timeLimit

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{quiz.title}</h1>
              <p className="text-sm text-gray-600">{quiz.description}</p>
            </div>

            <div className="flex items-center space-x-4">
              {quiz.timeLimit && (
                <div
                  className={`flex items-center px-3 py-2 rounded-lg ${
                    quizState.timeRemaining <= 300
                      ? 'bg-red-100 text-red-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  <ClockIcon className="h-4 w-4 mr-2" />
                  <span className="font-mono">{formatTime(quizState.timeRemaining)}</span>
                </div>
              )}

              <button
                type="button"
                onClick={onExit}
                className="px-3 py-2 text-gray-600 hover:text-gray-800"
              >
                Sair
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
              <span>Progresso do Quiz</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Question Navigation */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-4 sticky top-6">
              <h3 className="font-medium text-gray-900 mb-4">Navegação</h3>
              <div className="grid grid-cols-5 lg:grid-cols-4 gap-2">
                {quiz.questions.map((question, index) => {
                  const status = getQuestionStatus(index)
                  return (
                    <button
                      type="button"
                      key={question.id}
                      onClick={() => goToQuestion(index)}
                      className={`w-8 h-8 rounded text-sm font-medium transition-colors ${
                        status === 'current'
                          ? 'bg-blue-600 text-white'
                          : status === 'answered'
                            ? 'bg-green-100 text-green-800 border border-green-300'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {index + 1}
                    </button>
                  )
                })}
              </div>

              <div className="mt-4 text-xs text-gray-500 space-y-1">
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-blue-600 rounded mr-2"></div>
                  Atual
                </div>
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-green-100 border border-green-300 rounded mr-2"></div>
                  Respondida
                </div>
                <div className="flex items-center">
                  <div className="w-3 h-3 bg-gray-100 rounded mr-2"></div>
                  Não respondida
                </div>
              </div>
            </div>
          </div>

          {/* Question Content */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="mb-6">
                <div className="text-sm text-gray-500 mb-2">
                  Pergunta {quizState.currentQuestionIndex + 1} de {quiz.questions.length}
                </div>
                <h2 className="text-lg font-medium text-gray-900 mb-4">
                  {currentQuestion.question}
                </h2>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentQuestion.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <QuestionRenderer
                    question={currentQuestion}
                    answer={getAnswer(currentQuestion.id)}
                    onAnswerChange={(answer) => setAnswer(currentQuestion.id, answer)}
                  />
                </motion.div>
              </AnimatePresence>

              {/* Navigation Buttons */}
              <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200">
                <button
                  type="button"
                  onClick={goToPreviousQuestion}
                  disabled={!canGoPrevious()}
                  className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
                    canGoPrevious()
                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      : 'bg-gray-50 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <ChevronLeftIcon className="h-4 w-4 mr-2" />
                  Anterior
                </button>

                <div className="flex space-x-3">
                  {isLastQuestion() ? (
                    <button
                      type="button"
                      onClick={submitQuiz}
                      disabled={isSubmitting}
                      className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                    >
                      {isSubmitting ? 'Enviando...' : 'Finalizar Quiz'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={goToNextQuestion}
                      disabled={!canGoNext()}
                      className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
                        canGoNext()
                          ? 'bg-blue-600 hover:bg-blue-700 text-white'
                          : 'bg-gray-50 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      Próxima
                      <ChevronRightIcon className="h-4 w-4 ml-2" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
