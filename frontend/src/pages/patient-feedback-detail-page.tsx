import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  UserIcon,
  StarIcon,
} from '@heroicons/react/24/outline'
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid'
import type React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { DashboardLayout } from '../layouts/dashboard-layout'

// Mock data - seria vindo da API
const mockFeedback = {
  id: 1,
  rating: 5,
  category: 'Atendimento',
  subject: 'Excelente atendimento',
  message: 'Fui muito bem atendido pela equipe. Todos foram muito educados e prestativos. A recepcionista foi extremamente atenciosa e me ajudou com todas as minhas dúvidas. O dentista também foi muito cuidadoso e explicou cada procedimento detalhadamente.',
  anonymous: false,
  createdAt: '2024-09-20T10:30:00Z',
  response: {
    message: 'Olá! Muito obrigado pelo seu feedback positivo. Ficamos muito felizes em saber que você teve uma experiência excelente com nossa equipe. Continuaremos trabalhando para manter esse padrão de atendimento. Conte sempre conosco!',
    author: 'Equipe de Atendimento',
    createdAt: '2024-09-21T14:20:00Z',
  },
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const PatientFeedbackDetailPage: React.FC = () => {
  const navigate = useNavigate()
  const { tenant } = useAuth()
  const { id } = useParams<{ id: string }>()

  // TODO: Buscar feedback da API usando o id
  const feedback = mockFeedback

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
                  <span>{tenant?.name || 'Avertum'} / Avaliações / Detalhes</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <StarIconSolid
                        key={star}
                        className={`h-6 w-6 ${
                          star <= feedback.rating
                            ? 'text-yellow-400'
                            : 'text-gray-300 dark:text-gray-600'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300">
                    {feedback.category}
                  </span>
                  {feedback.anonymous && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold shadow-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      Anônimo
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white mb-4">
                  {feedback.subject}
                </h2>

                <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400 mb-6">
                  <span className="flex items-center gap-1.5">
                    <ClockIcon className="h-3.5 w-3.5" />
                    Enviado em {formatDate(feedback.createdAt)}
                  </span>
                </div>

                <div className="bg-gray-50 dark:bg-gray-900/30 rounded-lg p-6 ring-1 ring-gray-200 dark:ring-gray-700">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
                    Sua Avaliação
                  </h3>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    {feedback.message}
                  </p>
                </div>
              </div>

              {/* Resposta */}
              {feedback.response && (
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <CheckCircleIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    Resposta da Equipe
                  </h3>

                  <div className="bg-white dark:bg-gray-900/50 rounded-xl p-5 ring-1 ring-gray-200 dark:ring-gray-700 hover:ring-blue-300 dark:hover:ring-blue-600 transition-all">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0">
                        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                          <UserIcon className="h-5 w-5 text-white" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">
                            {feedback.response.author}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                          {formatDate(feedback.response.createdAt)}
                        </p>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                          {feedback.response.message}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-xl p-6 ring-1 ring-blue-200 dark:ring-blue-700">
                    <div className="flex items-start gap-3">
                      <CheckCircleIcon className="h-6 w-6 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-1">
                          Agradecemos seu feedback!
                        </h4>
                        <p className="text-xs text-blue-700 dark:text-blue-300">
                          Sua opinião é muito importante para nós e nos ajuda a melhorar continuamente nossos serviços.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!feedback.response && (
                <div className="bg-gradient-to-r from-yellow-50 to-yellow-100 dark:from-yellow-900/20 dark:to-yellow-800/20 rounded-xl p-6 ring-1 ring-yellow-200 dark:ring-yellow-700">
                  <div className="flex items-start gap-3">
                    <ClockIcon className="h-6 w-6 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-semibold text-yellow-900 dark:text-yellow-100 mb-1">
                        Aguardando resposta
                      </h4>
                      <p className="text-xs text-yellow-700 dark:text-yellow-300">
                        Nossa equipe irá analisar sua avaliação e responderá em breve. Agradecemos seu feedback!
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
