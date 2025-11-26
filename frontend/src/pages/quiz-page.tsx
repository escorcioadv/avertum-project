import type React from 'react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { QuizPlayer } from '../features/education/components/quiz-player'
import { QuizResults } from '../features/education/components/quiz-results'
import { useCourse } from '../features/education/hooks/use-courses'
import type { QuizAttempt } from '../features/education/types'

export const QuizPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>()
  const navigate = useNavigate()
  const [quizAttempt, setQuizAttempt] = useState<QuizAttempt | null>(null)
  const [showResults, setShowResults] = useState(false)

  const { data: course } = useCourse(courseId || '')

  if (!courseId) {
    return <Navigate to="/education/catalog" replace />
  }

  const handleQuizComplete = (attempt: QuizAttempt) => {
    setQuizAttempt(attempt)
    setShowResults(true)
  }

  const handleRetry = () => {
    setQuizAttempt(null)
    setShowResults(false)
  }

  const handleContinue = () => {
    navigate(`/education/courses/${courseId}`)
  }

  const handleExit = () => {
    navigate(`/education/courses/${courseId}`)
  }

  if (showResults && quizAttempt && course) {
    return (
      <QuizResults
        attempt={quizAttempt}
        quiz={{
          id: 'quiz-id',
          lessonId: 'lesson-id',
          title: `Quiz - ${course.title}`,
          description: 'Teste seus conhecimentos sobre o curso',
          questions: [], // This would come from the quiz data
          passingScore: 70,
        }}
        onRetry={handleRetry}
        onContinue={handleContinue}
        canRetry={true}
      />
    )
  }

  return <QuizPlayer courseId={courseId} onComplete={handleQuizComplete} onExit={handleExit} />
}
