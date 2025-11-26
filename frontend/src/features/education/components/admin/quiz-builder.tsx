import {
  ArrowsUpDownIcon,
  ChevronUpDownIcon,
  PencilIcon,
  PlusIcon,
  QuestionMarkCircleIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import React, { useEffect, useMemo, useState } from 'react'
import { LoadingSpinner } from '../../../../components/ui/loading-spinner'

interface QuizQuestion {
  id: string
  courseId: string
  question: string
  options: string[]
  correctAnswer: string
  explanation?: string
  order?: number
  createdAt: string
  updatedAt: string
}

interface Course {
  id: string
  name: string
  type: 'MICROLEARNING' | 'EDUCATIVO'
}

interface QuizBuilderProps {
  questions: QuizQuestion[]
  courses: Course[]
  selectedCourseId?: string
  isLoading: boolean
  onCreateQuestion: (questionData: Omit<QuizQuestion, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  onUpdateQuestion: (questionId: string, questionData: Partial<QuizQuestion>) => Promise<void>
  onDeleteQuestion: (questionId: string) => Promise<void>
  onReorderQuestions?: (questions: QuizQuestion[]) => Promise<void>
}

export const QuizBuilder: React.FC<QuizBuilderProps> = ({
  questions,
  courses,
  selectedCourseId,
  isLoading,
  onCreateQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null)
  const [courseFilter, setCourseFilter] = useState(selectedCourseId || '')
  const [sortBy, setSortBy] = useState<keyof QuizQuestion>('order')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  // Filter courses to only show MICROLEARNING type
  const microlearningCourses = useMemo(() => {
    return courses.filter(course => course.type === 'MICROLEARNING')
  }, [courses])

  const filteredAndSortedQuestions = useMemo(() => {
    let filtered = questions

    if (courseFilter) {
      filtered = questions.filter((question) => question.courseId === courseFilter)
    }

    return filtered.sort((a, b) => {
      const aVal = a[sortBy] || 0
      const bVal = b[sortBy] || 0
      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0
      }
    })
  }, [questions, courseFilter, sortBy, sortOrder])

  const handleSort = (field: keyof QuizQuestion) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  const getCourseName = (courseId: string) => {
    return courses.find(c => c.id === courseId)?.name || 'Curso não encontrado'
  }

  const moveQuestion = (index: number, direction: 'up' | 'down') => {
    const newQuestions = [...filteredAndSortedQuestions]
    const targetIndex = direction === 'up' ? index - 1 : index + 1

    if (targetIndex >= 0 && targetIndex < newQuestions.length) {
      // Swap the questions
      const temp = newQuestions[index]
      newQuestions[index] = newQuestions[targetIndex]
      newQuestions[targetIndex] = temp

      // Update order numbers
      newQuestions.forEach((q, i) => {
        q.order = i + 1
      })

      if (onReorderQuestions) {
        onReorderQuestions(newQuestions)
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Constructor de Quiz
          </h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Crie e gerencie perguntas para cursos de microlearning
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
          >
            <option value="">Todos os cursos</option>
            {microlearningCourses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            disabled={!courseFilter}
            className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            Nova Pergunta
          </button>
        </div>
      </div>

      {!courseFilter && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                Selecione um curso de microlearning
              </h3>
              <div className="mt-2 text-sm text-blue-700 dark:text-blue-300">
                Apenas cursos do tipo "Microlearning" podem ter quiz. Escolha um curso acima para gerenciar suas perguntas.
              </div>
            </div>
          </div>
        </div>
      )}

      {microlearningCourses.length === 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                Nenhum curso de microlearning encontrado
              </h3>
              <div className="mt-2 text-sm text-yellow-700 dark:text-yellow-300">
                Crie primeiro um curso do tipo "Microlearning" para poder adicionar perguntas de quiz.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Questions List */}
      {courseFilter && (
        <div className="bg-white dark:bg-gray-800 shadow overflow-hidden sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
              Perguntas do Quiz - {getCourseName(courseFilter)}
            </h3>

            {isLoading ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner size="lg" />
              </div>
            ) : filteredAndSortedQuestions.length === 0 ? (
              <div className="text-center py-8">
                <QuestionMarkCircleIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">
                  Nenhuma pergunta encontrada
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Comece criando a primeira pergunta do quiz deste curso.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAndSortedQuestions.map((question, index) => (
                  <div
                    key={question.id}
                    className="border border-gray-200 dark:border-gray-600 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center mb-2">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 mr-3">
                            #{question.order || index + 1}
                          </span>
                          <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                            {question.question}
                          </h4>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mb-3">
                          {question.options.map((option, optionIndex) => (
                            <div
                              key={optionIndex}
                              className={`p-2 rounded text-sm ${
                                option === question.correctAnswer
                                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300 border border-green-200 dark:border-green-700'
                                  : 'bg-gray-100 text-gray-700 dark:bg-gray-600 dark:text-gray-300'
                              }`}
                            >
                              <span className="font-medium">
                                {String.fromCharCode(65 + optionIndex)}){' '}
                              </span>
                              {option}
                              {option === question.correctAnswer && (
                                <span className="ml-2 text-xs">✓ Correta</span>
                              )}
                            </div>
                          ))}
                        </div>

                        {question.explanation && (
                          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded p-2 mb-3">
                            <p className="text-sm text-blue-800 dark:text-blue-300">
                              <strong>Explicação:</strong> {question.explanation}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 ml-4">
                        {/* Move buttons */}
                        <div className="flex flex-col space-y-1">
                          <button
                            type="button"
                            onClick={() => moveQuestion(index, 'up')}
                            disabled={index === 0}
                            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <ArrowsUpDownIcon className="h-4 w-4 rotate-180" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveQuestion(index, 'down')}
                            disabled={index === filteredAndSortedQuestions.length - 1}
                            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <ArrowsUpDownIcon className="h-4 w-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditingQuestion(question)}
                          className="p-2 text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
                        >
                          <PencilIcon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteQuestion(question.id)}
                          className="p-2 text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <QuestionModal
        isOpen={showCreateModal || editingQuestion !== null}
        question={editingQuestion}
        courseId={courseFilter}
        questionCount={filteredAndSortedQuestions.length}
        onClose={() => {
          setShowCreateModal(false)
          setEditingQuestion(null)
        }}
        onSave={async (questionData) => {
          if (editingQuestion) {
            await onUpdateQuestion(editingQuestion.id, questionData)
          } else {
            await onCreateQuestion({ ...questionData, courseId: courseFilter } as any)
          }
          setShowCreateModal(false)
          setEditingQuestion(null)
        }}
      />
    </div>
  )
}

// Question Modal Component
interface QuestionModalProps {
  isOpen: boolean
  question?: QuizQuestion | null
  courseId: string
  questionCount: number
  onClose: () => void
  onSave: (questionData: Partial<QuizQuestion>) => Promise<void>
}

const QuestionModal: React.FC<QuestionModalProps> = ({
  isOpen,
  question,
  courseId,
  questionCount,
  onClose,
  onSave
}) => {
  const [formData, setFormData] = useState({
    question: '',
    options: ['', '', '', ''],
    correctAnswer: '',
    explanation: '',
    order: questionCount + 1,
  })
  const [isLoading, setIsLoading] = useState(false)

  // Update form when question changes
  useEffect(() => {
    if (question) {
      setFormData({
        question: question.question,
        options: [...question.options],
        correctAnswer: question.correctAnswer,
        explanation: question.explanation || '',
        order: question.order || questionCount + 1,
      })
    } else {
      setFormData({
        question: '',
        options: ['', '', '', ''],
        correctAnswer: '',
        explanation: '',
        order: questionCount + 1,
      })
    }
  }, [question, questionCount])

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...formData.options]
    newOptions[index] = value
    setFormData({ ...formData, options: newOptions })

    // If this was the correct answer, update it
    if (formData.correctAnswer === formData.options[index]) {
      setFormData({ ...formData, options: newOptions, correctAnswer: value })
    }
  }

  const addOption = () => {
    if (formData.options.length < 6) {
      setFormData({
        ...formData,
        options: [...formData.options, '']
      })
    }
  }

  const removeOption = (index: number) => {
    if (formData.options.length > 2) {
      const newOptions = formData.options.filter((_, i) => i !== index)
      setFormData({
        ...formData,
        options: newOptions,
        correctAnswer: formData.correctAnswer === formData.options[index] ? '' : formData.correctAnswer
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation
    if (!formData.question.trim()) {
      alert('Por favor, adicione uma pergunta.')
      return
    }

    const validOptions = formData.options.filter(opt => opt.trim())
    if (validOptions.length < 2) {
      alert('Por favor, adicione pelo menos 2 opções de resposta.')
      return
    }

    if (!formData.correctAnswer || !validOptions.includes(formData.correctAnswer)) {
      alert('Por favor, selecione uma resposta correta válida.')
      return
    }

    setIsLoading(true)

    try {
      await onSave({
        question: formData.question.trim(),
        options: validOptions,
        correctAnswer: formData.correctAnswer,
        explanation: formData.explanation.trim() || undefined,
        order: formData.order,
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" onClick={onClose} />

        <div className="inline-block align-bottom bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-3xl sm:w-full">
          <form onSubmit={handleSubmit}>
            <div className="bg-white dark:bg-gray-800 px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
              <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white mb-4">
                {question ? 'Editar Pergunta' : 'Nova Pergunta'}
              </h3>

              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Pergunta *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formData.question}
                    onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                    placeholder="Digite a pergunta do quiz..."
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Opções de Resposta *
                    </label>
                    <button
                      type="button"
                      onClick={addOption}
                      disabled={formData.options.length >= 6}
                      className="inline-flex items-center px-2 py-1 border border-transparent text-xs font-medium rounded text-blue-600 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900 dark:text-blue-300 dark:hover:bg-blue-800 disabled:opacity-50"
                    >
                      <PlusIcon className="h-3 w-3 mr-1" />
                      Adicionar
                    </button>
                  </div>

                  <div className="space-y-3">
                    {formData.options.map((option, index) => (
                      <div key={index} className="flex items-center space-x-3">
                        <div className="flex items-center">
                          <input
                            type="radio"
                            name="correctAnswer"
                            value={option}
                            checked={formData.correctAnswer === option && option.trim() !== ''}
                            onChange={(e) => setFormData({ ...formData, correctAnswer: e.target.value })}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600"
                          />
                          <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                            {String.fromCharCode(65 + index)}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={option}
                          onChange={(e) => handleOptionChange(index, e.target.value)}
                          placeholder={`Opção ${String.fromCharCode(65 + index)}`}
                          className="flex-1 rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white text-sm"
                        />
                        {formData.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeOption(index)}
                            className="p-1 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                          >
                            <XMarkIcon className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Selecione o botão de rádio ao lado da resposta correta. Mínimo 2 opções, máximo 6.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Explicação (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={formData.explanation}
                    onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
                    placeholder="Explique por que esta é a resposta correta..."
                    className="block w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Ordem
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.order}
                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) })}
                    className="block w-24 rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-blue-600 text-base font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">Salvando...</span>
                  </>
                ) : (
                  question ? 'Atualizar' : 'Criar'
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 dark:border-gray-600 shadow-sm px-4 py-2 bg-white dark:bg-gray-700 text-base font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}