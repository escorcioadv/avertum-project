import { useMutation, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { courseService } from '../services/course-service'
import type { QuizAttempt, QuizQuestion } from '../types'

interface UseQuizProps {
  courseId: string
  onComplete?: (attempt: QuizAttempt) => void
}

interface QuizState {
  currentQuestionIndex: number
  answers: { [questionId: string]: string | number }
  timeRemaining: number // in seconds
  startTime: Date | null
  isSubmitted: boolean
  isTimerRunning: boolean
}

export const useQuiz = ({ courseId, onComplete }: UseQuizProps) => {
  const [quizState, setQuizState] = useState<QuizState>({
    currentQuestionIndex: 0,
    answers: {},
    timeRemaining: 0,
    startTime: null,
    isSubmitted: false,
    isTimerRunning: false,
  })

  // Fetch quiz data
  const {
    data: quiz,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['course-quiz', courseId],
    queryFn: () => courseService.getCourseQuiz(courseId),
    enabled: !!courseId,
  })

  // Submit quiz mutation
  const submitQuizMutation = useMutation({
    mutationFn: async (answers: { [questionId: string]: string | number }) =>
      (await courseService.submitQuiz(courseId, answers)) as QuizAttempt,
    onSuccess: (attempt: QuizAttempt) => {
      setQuizState((prev) => ({ ...prev, isSubmitted: true, isTimerRunning: false }))
      onComplete?.(attempt)

      if (attempt.isPassed) {
        toast.success(`Parabéns! Você passou no quiz com ${attempt.score}% de acerto!`)
      } else {
        toast.error(
          `Quiz não aprovado. Você obteve ${attempt.score}%. Nota mínima: ${quiz?.passingScore}%`
        )
      }
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      toast.error(error.response?.data?.message || 'Erro ao submeter quiz')
    },
  })

  // Initialize quiz when data is loaded
  useEffect(() => {
    if (quiz && !quizState.startTime) {
      setQuizState((prev) => ({
        ...prev,
        timeRemaining: quiz.timeLimit ? quiz.timeLimit * 60 : 0, // Convert minutes to seconds
        startTime: new Date(),
        isTimerRunning: !!quiz.timeLimit,
      }))
    }
  }, [quiz, quizState.startTime])

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout

    if (quizState.isTimerRunning && quizState.timeRemaining > 0) {
      interval = setInterval(() => {
        setQuizState((prev) => {
          const newTimeRemaining = prev.timeRemaining - 1

          if (newTimeRemaining <= 0) {
            // Auto-submit when time runs out
            submitQuiz()
            return { ...prev, timeRemaining: 0, isTimerRunning: false }
          }

          return { ...prev, timeRemaining: newTimeRemaining }
        })
      }, 1000)
    }

    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [quizState.isTimerRunning, quizState.timeRemaining])

  // Navigation methods
  const goToQuestion = useCallback(
    (index: number) => {
      if (quiz && index >= 0 && index < quiz.questions.length) {
        setQuizState((prev) => ({ ...prev, currentQuestionIndex: index }))
      }
    },
    [quiz]
  )

  const goToNextQuestion = useCallback(() => {
    setQuizState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.min(
        prev.currentQuestionIndex + 1,
        (quiz?.questions.length || 1) - 1
      ),
    }))
  }, [quiz])

  const goToPreviousQuestion = useCallback(() => {
    setQuizState((prev) => ({
      ...prev,
      currentQuestionIndex: Math.max(prev.currentQuestionIndex - 1, 0),
    }))
  }, [])

  // Answer management
  const setAnswer = useCallback((questionId: string, answer: string | number) => {
    setQuizState((prev) => ({
      ...prev,
      answers: {
        ...prev.answers,
        [questionId]: answer,
      },
    }))
  }, [])

  const getAnswer = useCallback(
    (questionId: string): string | number | undefined => {
      return quizState.answers[questionId]
    },
    [quizState.answers]
  )

  // Quiz submission
  const submitQuiz = useCallback(() => {
    if (!quiz) return

    const unansweredQuestions = quiz.questions.filter((q) => quizState.answers[q.id] === undefined)

    if (unansweredQuestions.length > 0) {
      const proceed = window.confirm(
        `Você tem ${unansweredQuestions.length} pergunta(s) não respondida(s). Deseja submeter mesmo assim?`
      )

      if (!proceed) return
    }

    submitQuizMutation.mutate(quizState.answers)
  }, [quiz, quizState.answers, submitQuizMutation])

  // Helper methods
  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const getProgress = (): number => {
    if (!quiz) return 0
    const answeredCount = Object.keys(quizState.answers).length
    return (answeredCount / quiz.questions.length) * 100
  }

  const canGoNext = (): boolean => {
    if (!quiz) return false
    return quizState.currentQuestionIndex < quiz.questions.length - 1
  }

  const canGoPrevious = (): boolean => {
    return quizState.currentQuestionIndex > 0
  }

  const isLastQuestion = (): boolean => {
    if (!quiz) return false
    return quizState.currentQuestionIndex === quiz.questions.length - 1
  }

  const getCurrentQuestion = (): QuizQuestion | undefined => {
    if (!quiz) return undefined
    return quiz.questions[quizState.currentQuestionIndex]
  }

  const getQuestionStatus = (questionIndex: number): 'answered' | 'current' | 'unanswered' => {
    if (!quiz) return 'unanswered'

    const question = quiz.questions[questionIndex]
    const hasAnswer = quizState.answers[question.id] !== undefined

    if (questionIndex === quizState.currentQuestionIndex) return 'current'
    if (hasAnswer) return 'answered'
    return 'unanswered'
  }

  return {
    quiz,
    quizState,
    isLoading,
    error,
    isSubmitting: submitQuizMutation.isPending,

    // Navigation
    goToQuestion,
    goToNextQuestion,
    goToPreviousQuestion,
    canGoNext,
    canGoPrevious,
    isLastQuestion,

    // Question management
    getCurrentQuestion,
    getQuestionStatus,

    // Answer management
    setAnswer,
    getAnswer,

    // Progress and timing
    getProgress,
    formatTime,

    // Actions
    submitQuiz,
  }
}
