import { useCallback, useState } from 'react'

export interface CaptchaData {
  challenge: string
  answer: string
}

export const useCaptcha = () => {
  const [captchaData, setCaptchaData] = useState<CaptchaData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generateCaptcha = useCallback(() => {
    setIsLoading(true)
    setError(null)

    // Simple math captcha for now
    const num1 = Math.floor(Math.random() * 10) + 1
    const num2 = Math.floor(Math.random() * 10) + 1
    const operation = Math.random() > 0.5 ? '+' : '-'

    let challenge: string
    let answer: string

    if (operation === '+') {
      challenge = `${num1} + ${num2} = ?`
      answer = (num1 + num2).toString()
    } else {
      // Ensure positive result for subtraction
      const larger = Math.max(num1, num2)
      const smaller = Math.min(num1, num2)
      challenge = `${larger} - ${smaller} = ?`
      answer = (larger - smaller).toString()
    }

    setCaptchaData({ challenge, answer })
    setIsLoading(false)
  }, [])

  const verifyCaptcha = useCallback(
    (userAnswer: string): boolean => {
      if (!captchaData) return false

      const isValid = userAnswer.trim() === captchaData.answer

      if (!isValid) {
        setError('Resposta incorreta. Tente novamente.')
        generateCaptcha() // Generate new captcha
      } else {
        setError(null)
      }

      return isValid
    },
    [captchaData, generateCaptcha]
  )

  const getCaptchaToken = useCallback((): string => {
    if (!captchaData) return ''

    // Simple token for now - in production this would be more secure
    return btoa(
      JSON.stringify({
        challenge: captchaData.challenge,
        answer: captchaData.answer,
        timestamp: Date.now(),
      })
    )
  }, [captchaData])

  return {
    captchaData,
    isLoading,
    error,
    generateCaptcha,
    verifyCaptcha,
    getCaptchaToken,
  }
}
