import {
  AcademicCapIcon,
  CheckBadgeIcon,
  DocumentTextIcon,
  TrophyIcon,
} from '@heroicons/react/24/outline'
import { AnimatePresence, motion } from 'framer-motion'
import type React from 'react'
import { useState } from 'react'
import type { Badge, Certificate, Course } from '../types'
import { BadgeCollection } from './badge-collection'
import { CertificateViewer } from './certificate-viewer'

interface AchievementsPageProps {
  certificates: Certificate[]
  badges: Badge[]
  earnedBadges: Badge[]
  courses: Course[]
  onDownloadCertificate?: (certificate: Certificate) => void
  onShareCertificate?: (certificate: Certificate) => void
  onViewCertificatePDF?: (certificate: Certificate) => void
}

type TabType = 'overview' | 'certificates' | 'badges'

export const AchievementsPage: React.FC<AchievementsPageProps> = ({
  certificates,
  badges,
  earnedBadges,
  courses,
  onDownloadCertificate,
  onShareCertificate,
  onViewCertificatePDF,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview')
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null)

  const getCourseById = (courseId: string): Course | undefined => {
    return courses.find((course) => course.id === courseId)
  }

  const stats = {
    totalCertificates: certificates.length,
    validCertificates: certificates.filter((cert) => cert.isValid).length,
    totalBadges: badges.length,
    earnedBadges: earnedBadges.length,
    completedCourses: courses.filter((course) =>
      certificates.some((cert) => cert.courseId === course.id)
    ).length,
  }

  const recentAchievements = [
    ...certificates.map((cert) => ({
      type: 'certificate' as const,
      title: getCourseById(cert.courseId)?.title || 'Curso Desconhecido',
      date: cert.issuedAt,
      data: cert,
    })),
    ...earnedBadges
      .filter((badge) => badge.issuedAt)
      .map((badge) => ({
        type: 'badge' as const,
        title: badge.name,
        date: badge.issuedAt as string,
        data: badge,
      })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)

  const tabs = [
    { id: 'overview', label: 'Visão Geral', icon: AcademicCapIcon },
    {
      id: 'certificates',
      label: 'Certificados',
      icon: DocumentTextIcon,
      count: certificates.length,
    },
    { id: 'badges', label: 'Badges', icon: TrophyIcon, count: earnedBadges.length },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <h1 className="text-3xl font-bold text-gray-900">Minhas Conquistas</h1>
            <p className="mt-2 text-gray-600">
              Acompanhe seu progresso e celebre suas conquistas educacionais
            </p>
          </div>

          {/* Tabs */}
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {tabs.map((tab) => {
                const IconComponent = tab.icon
                const isActive = activeTab === tab.id

                return (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as TabType)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm flex items-center ${
                      isActive
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <IconComponent className="h-5 w-5 mr-2" />
                    {tab.label}
                    {tab.count !== undefined && (
                      <span
                        className={`ml-2 py-0.5 px-2 rounded-full text-xs ${
                          isActive ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8"
            >
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                  <DocumentTextIcon className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-gray-900">{stats.totalCertificates}</div>
                  <div className="text-sm text-gray-600">Certificados</div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                  <TrophyIcon className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-gray-900">{stats.earnedBadges}</div>
                  <div className="text-sm text-gray-600">Badges Conquistados</div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                  <AcademicCapIcon className="h-8 w-8 text-green-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-gray-900">{stats.completedCourses}</div>
                  <div className="text-sm text-gray-600">Cursos Concluídos</div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
                  <CheckBadgeIcon className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                  <div className="text-2xl font-bold text-gray-900">
                    {Math.round((stats.earnedBadges / stats.totalBadges) * 100)}%
                  </div>
                  <div className="text-sm text-gray-600">Progresso de Badges</div>
                </div>
              </div>

              {/* Recent Achievements */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-6">Conquistas Recentes</h2>

                {recentAchievements.length > 0 ? (
                  <div className="space-y-4">
                    {recentAchievements.map((achievement, index) => (
                      <motion.div
                        key={`${achievement.type}-${index}`}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex items-center p-4 bg-gray-50 rounded-lg"
                      >
                        <div
                          className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                            achievement.type === 'certificate'
                              ? 'bg-blue-100 text-blue-600'
                              : 'bg-yellow-100 text-yellow-600'
                          }`}
                        >
                          {achievement.type === 'certificate' ? (
                            <DocumentTextIcon className="h-5 w-5" />
                          ) : (
                            <TrophyIcon className="h-5 w-5" />
                          )}
                        </div>

                        <div className="ml-4 flex-1">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-sm font-medium text-gray-900">
                                {achievement.type === 'certificate'
                                  ? 'Certificado Obtido'
                                  : 'Badge Conquistado'}
                              </h3>
                              <p className="text-sm text-gray-600">{achievement.title}</p>
                            </div>
                            <div className="text-sm text-gray-500">
                              {new Date(achievement.date).toLocaleDateString('pt-BR')}
                            </div>
                          </div>
                        </div>

                        {achievement.type === 'certificate' && (
                          <button
                            type="button"
                            onClick={() => setSelectedCertificate(achievement.data as Certificate)}
                            className="ml-4 px-3 py-1 text-xs font-medium text-blue-700 bg-blue-100 rounded-full hover:bg-blue-200"
                          >
                            Ver
                          </button>
                        )}
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <TrophyIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">
                      Você ainda não possui conquistas. Complete cursos para ganhar certificados e
                      badges!
                    </p>
                  </div>
                )}
              </div>

              {/* Progress Overview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Progresso de Badges</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Conquistados</span>
                      <span className="font-medium">
                        {stats.earnedBadges} de {stats.totalBadges}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-yellow-500 h-2 rounded-full transition-all duration-1000"
                        style={{ width: `${(stats.earnedBadges / stats.totalBadges) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Certificados</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Válidos</span>
                      <span className="font-medium">
                        {stats.validCertificates} de {stats.totalCertificates}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all duration-1000"
                        style={{
                          width: `${stats.totalCertificates > 0 ? (stats.validCertificates / stats.totalCertificates) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'certificates' && (
            <motion.div
              key="certificates"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              {selectedCertificate ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedCertificate(null)}
                    className="mb-6 inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    ← Voltar à lista
                  </button>
                  <CertificateViewer
                    certificate={selectedCertificate}
                    course={getCourseById(selectedCertificate.courseId) as Course}
                    onDownload={() => onDownloadCertificate?.(selectedCertificate)}
                    onShare={() => onShareCertificate?.(selectedCertificate)}
                    onViewPDF={() => onViewCertificatePDF?.(selectedCertificate)}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {certificates.map((certificate) => {
                    const course = getCourseById(certificate.courseId)
                    return (
                      <motion.div
                        key={certificate.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        whileHover={{ scale: 1.02 }}
                        className="bg-white rounded-lg border border-gray-200 p-6 cursor-pointer"
                        onClick={() => setSelectedCertificate(certificate)}
                      >
                        <div className="text-center">
                          <DocumentTextIcon className="h-12 w-12 text-blue-600 mx-auto mb-4" />
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">
                            {course?.title || 'Curso Desconhecido'}
                          </h3>
                          <p className="text-sm text-gray-600 mb-4">
                            Emitido em {new Date(certificate.issuedAt).toLocaleDateString('pt-BR')}
                          </p>
                          <span
                            className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                              certificate.isValid
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {certificate.isValid ? 'Válido' : 'Inválido'}
                          </span>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              )}

              {certificates.length === 0 && (
                <div className="text-center py-12">
                  <DocumentTextIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    Nenhum certificado encontrado
                  </h3>
                  <p className="text-gray-600">Complete cursos para receber seus certificados.</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'badges' && (
            <motion.div
              key="badges"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <BadgeCollection badges={badges} earnedBadges={earnedBadges} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
