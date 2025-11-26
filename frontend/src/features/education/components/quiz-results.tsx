import {
  CheckCircleIcon,
  ClockIcon,
  DocumentTextIcon,
  TrophyIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline'
import { motion } from 'framer-motion'
import type React from 'react'
import type { Quiz, QuizAttempt } from '../types'

interface QuizResultsProps {
  attempt: QuizAttempt
  quiz: Quiz
  onRetry?: () => void
  onContinue?: () => void
  canRetry?: boolean
}

export const QuizResults: React.FC<QuizResultsProps> = ({
  attempt,
  quiz,
  onRetry,
  onContinue,
  canRetry = true,
}) => {
  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}:${secs.toString().padStart(2, '0')}`
  }

  const getScoreColor = (score: number, passingScore: number): string => {
    if (score >= passingScore) return 'text-green-600'
    if (score >= passingScore * 0.8) return 'text-yellow-600'
    return 'text-red-600'
  }

  const getScoreBgColor = (score: number, passingScore: number): string => {
    if (score >= passingScore) return 'bg-green-100'
    if (score >= passingScore * 0.8) return 'bg-yellow-100'
    return 'bg-red-100'
  }

  const correctAnswers = attempt.answers.filter((answer) => answer.isCorrect).length
  const totalQuestions = quiz.questions.length

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div
            className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${
              attempt.isPassed ? 'bg-green-100' : 'bg-red-100'
            }`}
          >
            {attempt.isPassed ? (
              <TrophyIcon className="h-8 w-8 text-green-600" />
            ) : (
              <XCircleIcon className="h-8 w-8 text-red-600" />
            )}
          </div>

          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {attempt.isPassed ? 'Parabéns!' : 'Quiz Não Aprovado'}
          </h1>

          <p className="text-lg text-gray-600">
            {attempt.isPassed
              ? 'Você passou no quiz com sucesso!'
              : `Você precisa de pelo menos ${quiz.passingScore}% para passar.`}
          </p>
        </motion.div>

        {/* Score Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className={`bg-white rounded-lg border border-gray-200 p-6 mb-6 ${getScoreBgColor(attempt.score, quiz.passingScore)}`}
        >
          <div className="text-center">
            <div
              className={`text-4xl font-bold mb-2 ${getScoreColor(attempt.score, quiz.passingScore)}`}
            >
              {attempt.score}%
            </div>
            <div className="text-gray-600 mb-4">
              {correctAnswers} de {totalQuestions} perguntas corretas
            </div>

            <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
              <div
                className={`h-3 rounded-full transition-all duration-1000 ${
                  attempt.isPassed ? 'bg-green-500' : 'bg-red-500'
                }`}
                style={{ width: `${attempt.score}%` }}
              />
            </div>

            <div className="text-sm text-gray-500">
              Nota mínima para aprovação: {quiz.passingScore}%
            </div>
          </div>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
        >
          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <ClockIcon className="h-8 w-8 text-blue-600 mx-auto mb-2" />
            <div className="text-lg font-semibold text-gray-900">
              {formatTime(attempt.timeSpent || 0)}
            </div>
            <div className="text-sm text-gray-600">Tempo gasto</div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <CheckCircleIcon className="h-8 w-8 text-green-600 mx-auto mb-2" />
            <div className="text-lg font-semibold text-gray-900">{correctAnswers}</div>
            <div className="text-sm text-gray-600">Respostas corretas</div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
            <DocumentTextIcon className="h-8 w-8 text-gray-600 mx-auto mb-2" />
            <div className="text-lg font-semibold text-gray-900">{totalQuestions}</div>
            <div className="text-sm text-gray-600">Total de perguntas</div>
          </div>
        </motion.div>

        {/* Detailed Results */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="bg-white rounded-lg border border-gray-200 p-6 mb-6"
        >
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Resultados Detalhados</h3>

          <div className="space-y-4">
            {quiz.questions.map((question, index) => {
              const userAnswer = attempt.answers.find((a) => a.questionId === question.id)
              const isCorrect = userAnswer?.isCorrect || false

              return (
                <div
                  key={question.id}
                  className={`p-4 rounded-lg border-2 ${
                    isCorrect ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900 mb-2">
                        {index + 1}. {question.question}
                      </h4>

                      {question.type === 'multiple-choice' && question.options && (
                        <div className="space-y-1 text-sm">
                          {question.options.map((option, optionIndex) => {
                            const isUserAnswer = userAnswer?.answer === optionIndex.toString()
                            const isCorrectAnswer =
                              question.correctAnswer === optionIndex.toString()

                            return (
                              <div
                                key={`option-${optionIndex}-${option}`}
                                className={`p-2 rounded ${
                                  isCorrectAnswer
                                    ? 'bg-green-100 text-green-800'
                                    : isUserAnswer
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                <span className="font-medium">
                                  {String.fromCharCode(65 + optionIndex)}:
                                </span>{' '}
                                {option}
                                {isCorrectAnswer && (
                                  <span className="ml-2 text-xs font-medium">✓ Correta</span>
                                )}
                                {isUserAnswer && !isCorrectAnswer && (
                                  <span className="ml-2 text-xs font-medium">Sua resposta</span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}

                      {question.explanation && (
                        <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded">
                          <div className="text-sm font-medium text-blue-900 mb-1">Explicação:</div>
                          <div className="text-sm text-blue-800">{question.explanation}</div>
                        </div>
                      )}
                    </div>

                    <div
                      className={`ml-4 flex-shrink-0 ${
                        isCorrect ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircleIcon className="h-6 w-6" />
                      ) : (
                        <XCircleIcon className="h-6 w-6" />
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          {!attempt.isPassed && canRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
            >
              Tentar Novamente
            </button>
          )}

          <button
            type="button"
            onClick={onContinue}
            className={`px-6 py-3 rounded-lg font-medium transition-colors ${
              attempt.isPassed
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-gray-600 hover:bg-gray-700 text-white'
            }`}
          >
            {attempt.isPassed ? 'Continuar Curso' : 'Voltar ao Curso'}
          </button>
        </motion.div>
      </div>
    </div>
  )
}
