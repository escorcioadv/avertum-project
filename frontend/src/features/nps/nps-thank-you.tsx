import {
  ArrowLeftIcon,
  CheckCircleIcon,
  HeartIcon,
  ShareIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import type React from 'react'
import { useEffect, useState } from 'react'
import type { NPSSurvey } from '../../types'
import { getNPSCategory, NPS_CATEGORY_CONFIG } from '../../types'

interface NPSThankYouProps {
  survey: NPSSurvey
  submittedScore: number
  onReset?: () => void
  showBackButton?: boolean
  className?: string
}

export const NPSThankYou: React.FC<NPSThankYouProps> = ({
  submittedScore,
  onReset,
  showBackButton = false,
  className = '',
}) => {
  const [showConfetti, setShowConfetti] = useState(true)

  useEffect(() => {
    // Hide confetti animation after 3 seconds
    const timer = setTimeout(() => setShowConfetti(false), 3000)
    return () => clearTimeout(timer)
  }, [])

  const category = getNPSCategory(submittedScore)
  const categoryConfig = NPS_CATEGORY_CONFIG[category]

  const getThankYouMessage = () => {
    switch (category) {
      case 'promoter':
        return {
          title: 'Obrigado por sua avaliação!',
          subtitle: 'Ficamos felizes em saber que você nos recomendaria!',
          message:
            'Sua opinião é muito importante para nós. Continue contando com nossos serviços de qualidade.',
          icon: HeartIcon,
          iconColor: 'text-red-500',
        }
      case 'neutral':
        return {
          title: 'Obrigado pelo seu feedback!',
          subtitle: 'Agradecemos sua avaliação honesta.',
          message:
            'Estamos sempre trabalhando para melhorar. Suas sugestões nos ajudam a evoluir constantemente.',
          icon: StarIcon,
          iconColor: 'text-yellow-500',
        }
      case 'detractor':
        return {
          title: 'Obrigado por sua sinceridade!',
          subtitle: 'Valorizamos sua opinião e queremos melhorar.',
          message:
            'Seu feedback é essencial para nossa evolução. Em breve, nossa equipe entrará em contato para entender melhor sua experiência.',
          icon: CheckCircleIcon,
          iconColor: 'text-blue-500',
        }
    }
  }

  const messageData = getThankYouMessage()
  const IconComponent = messageData.icon

  const handleShare = async () => {
    if (navigator.share && submittedScore >= 9) {
      try {
        await navigator.share({
          title: 'Recomendo este serviço!',
          text: `Acabei de avaliar este serviço com nota ${submittedScore}/10. Recomendo!`,
          url: window.location.origin,
        })
      } catch (error) {
        console.log('Error sharing:', error)
      }
    }
  }

  return (
    <div className={`max-w-2xl mx-auto ${className}`}>
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        {/* Confetti Animation */}
        {showConfetti && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="confetti-container">
              {Array.from({ length: 50 }).map((_, i) => (
                <div
                  key={`confetti-${i}-${Math.random()}`}
                  className="confetti-piece"
                  style={{
                    left: `${Math.random() * 100}%`,
                    animationDelay: `${Math.random() * 3}s`,
                    backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'][
                      Math.floor(Math.random() * 5)
                    ],
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Header with animation */}
        <div className="text-center p-8 relative">
          <div className="animate-bounce-slow mb-6">
            <div
              className="inline-flex items-center justify-center w-20 h-20 rounded-full mx-auto mb-4"
              style={{ backgroundColor: categoryConfig.bgColor }}
            >
              <IconComponent className={`w-10 h-10 ${messageData.iconColor}`} />
            </div>
          </div>

          <div className="animate-fade-in">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">{messageData.title}</h2>
            <p className="text-xl text-gray-600 mb-4">{messageData.subtitle}</p>
          </div>

          {/* Score Display */}
          <div className="animate-slide-up mb-6">
            <div
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full"
              style={{ backgroundColor: categoryConfig.bgColor }}
            >
              <span className="text-2xl font-bold" style={{ color: categoryConfig.color }}>
                {submittedScore}
              </span>
              <span className="text-sm font-medium text-gray-600">/10</span>
              <div className="flex space-x-1">
                {Array.from({ length: Math.min(5, Math.ceil(submittedScore / 2)) }, (_, i) => ({
                  id: `star-${submittedScore}-${i}`,
                })).map((star) => (
                  <StarIconSolid key={star.id} className="w-4 h-4 text-yellow-400" />
                ))}
              </div>
            </div>
            <p className="text-sm text-gray-500 mt-2">
              {categoryConfig.label} • {categoryConfig.range}
            </p>
          </div>

          <div className="animate-fade-in-delayed">
            <p className="text-gray-700 max-w-md mx-auto leading-relaxed">{messageData.message}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="bg-gray-50 px-8 py-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            {/* Share Button for Promoters */}
            {category === 'promoter' && (
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors duration-200"
              >
                <ShareIcon className="w-4 h-4 mr-2" />
                Compartilhar Experiência
              </button>
            )}

            {/* Back Button */}
            {showBackButton && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors duration-200"
              >
                <ArrowLeftIcon className="w-4 h-4 mr-2" />
                Fazer Nova Avaliação
              </button>
            )}
          </div>

          {/* Additional Info */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Sua avaliação foi registrada em {new Date().toLocaleDateString('pt-BR')}
            </p>
            {category === 'detractor' && (
              <p className="text-sm text-blue-600 mt-2">
                💬 Nossa equipe entrará em contato em até 24 horas para melhor atendê-lo
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Custom Styles */}
      <style>{`
        .confetti-container {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          pointer-events: none;
        }

        .confetti-piece {
          position: absolute;
          width: 8px;
          height: 8px;
          animation: confetti-fall 3s linear forwards;
        }

        @keyframes confetti-fall {
          0% {
            transform: translateY(-100vh) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(360deg);
            opacity: 0;
          }
        }

        .animate-bounce-slow {
          animation: bounce-slow 2s infinite;
        }

        @keyframes bounce-slow {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-10px);
          }
        }

        .animate-fade-in {
          animation: fade-in 1s ease-out;
        }

        .animate-fade-in-delayed {
          animation: fade-in 1s ease-out 0.5s both;
        }

        .animate-slide-up {
          animation: slide-up 1s ease-out 0.3s both;
        }

        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes slide-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  )
}
