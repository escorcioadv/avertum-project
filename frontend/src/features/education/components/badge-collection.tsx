import {
  AcademicCapIcon,
  CheckBadgeIcon,
  FireIcon,
  InformationCircleIcon,
  LightBulbIcon,
  StarIcon,
  TrophyIcon,
} from '@heroicons/react/24/outline'
import { CheckBadgeIcon as CheckBadgeIconSolid } from '@heroicons/react/24/solid'
import { AnimatePresence, motion } from 'framer-motion'
import React, { useState } from 'react'
import type { Badge } from '../types'

interface BadgeCollectionProps {
  badges: Badge[]
  earnedBadges?: Badge[]
  onBadgeClick?: (badge: Badge) => void
}

interface BadgeCardProps {
  badge: Badge
  isEarned: boolean
  onClick?: () => void
}

const badgeIcons: { [key: string]: React.ComponentType<{ className?: string }> } = {
  trophy: TrophyIcon,
  check: CheckBadgeIcon,
  star: StarIcon,
  fire: FireIcon,
  lightbulb: LightBulbIcon,
  academic: AcademicCapIcon,
  default: TrophyIcon,
}

const BadgeCard: React.FC<BadgeCardProps> = ({ badge, isEarned, onClick }) => {
  const IconComponent = badgeIcons[badge.icon] || badgeIcons.default

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`relative p-6 rounded-lg border-2 cursor-pointer transition-all duration-200 ${
        isEarned
          ? 'border-yellow-300 bg-yellow-50 shadow-lg'
          : 'border-gray-200 bg-gray-50 opacity-60'
      }`}
    >
      {/* Badge Icon */}
      <div
        className={`flex items-center justify-center w-16 h-16 rounded-full mx-auto mb-4 ${
          isEarned ? 'bg-yellow-400 text-white' : 'bg-gray-300 text-gray-500'
        }`}
      >
        <IconComponent className="h-8 w-8" />
      </div>

      {/* Earned Badge Indicator */}
      {isEarned && (
        <div className="absolute top-2 right-2">
          <CheckBadgeIconSolid className="h-6 w-6 text-green-500" />
        </div>
      )}

      {/* Badge Info */}
      <div className="text-center">
        <h3 className={`font-semibold mb-2 ${isEarned ? 'text-gray-900' : 'text-gray-500'}`}>
          {badge.name}
        </h3>
        <p className={`text-sm mb-3 line-clamp-2 ${isEarned ? 'text-gray-600' : 'text-gray-400'}`}>
          {badge.description}
        </p>

        {/* Criteria */}
        <div
          className={`text-xs px-3 py-1 rounded-full ${
            isEarned ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-200 text-gray-500'
          }`}
        >
          {badge.criteria}
        </div>

        {/* Earned Date */}
        {isEarned && badge.issuedAt && (
          <div className="mt-3 text-xs text-gray-500">
            Conquistado em {formatDate(badge.issuedAt)}
          </div>
        )}
      </div>

      {/* Locked Overlay */}
      {!isEarned && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100/80 rounded-lg">
          <div className="text-center">
            <svg
              className="h-8 w-8 text-gray-400 mx-auto mb-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <title>Conquista Bloqueada</title>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
            <span className="text-xs text-gray-500 font-medium">Bloqueado</span>
          </div>
        </div>
      )}
    </motion.div>
  )
}

export const BadgeCollection: React.FC<BadgeCollectionProps> = ({
  badges,
  earnedBadges = [],
  onBadgeClick,
}) => {
  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all')
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null)

  const earnedBadgeIds = new Set(earnedBadges.map((badge) => badge.id))

  const filteredBadges = badges.filter((badge) => {
    const isEarned = earnedBadgeIds.has(badge.id)
    switch (filter) {
      case 'earned':
        return isEarned
      case 'locked':
        return !isEarned
      default:
        return true
    }
  })

  const stats = {
    total: badges.length,
    earned: earnedBadges.length,
    locked: badges.length - earnedBadges.length,
  }

  const progressPercentage = stats.total > 0 ? (stats.earned / stats.total) * 100 : 0

  const handleBadgeClick = (badge: Badge) => {
    setSelectedBadge(badge)
    onBadgeClick?.(badge)
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Coleção de Badges</h1>
        <p className="text-gray-600">Complete cursos e desafios para conquistar badges especiais</p>
      </div>

      {/* Stats */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.earned}</div>
            <div className="text-sm text-gray-600">Badges Conquistados</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.locked}</div>
            <div className="text-sm text-gray-600">Badges Bloqueados</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
            <div className="text-sm text-gray-600">Total de Badges</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">
              {Math.round(progressPercentage)}%
            </div>
            <div className="text-sm text-gray-600">Progresso</div>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
            <span>Progresso da Coleção</span>
            <span>
              {stats.earned} de {stats.total}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercentage}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex justify-center mb-8">
        <div className="bg-gray-100 rounded-lg p-1 flex">
          {[
            { key: 'all', label: 'Todos', count: stats.total },
            { key: 'earned', label: 'Conquistados', count: stats.earned },
            { key: 'locked', label: 'Bloqueados', count: stats.locked },
          ].map(({ key, label, count }) => (
            <button
              type="button"
              key={key}
              onClick={() => setFilter(key as 'all' | 'earned' | 'locked')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                filter === key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {label} ({count})
            </button>
          ))}
        </div>
      </div>

      {/* Badges Grid */}
      <motion.div
        layout
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      >
        <AnimatePresence>
          {filteredBadges.map((badge) => (
            <BadgeCard
              key={badge.id}
              badge={badge}
              isEarned={earnedBadgeIds.has(badge.id)}
              onClick={() => handleBadgeClick(badge)}
            />
          ))}
        </AnimatePresence>
      </motion.div>

      {filteredBadges.length === 0 && (
        <div className="text-center py-12">
          <TrophyIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum badge encontrado</h3>
          <p className="text-gray-600">
            {filter === 'earned'
              ? 'Você ainda não conquistou nenhum badge. Complete cursos para ganhar seus primeiros badges!'
              : filter === 'locked'
                ? 'Parabéns! Você conquistou todos os badges disponíveis!'
                : 'Não há badges disponíveis no momento.'}
          </p>
        </div>
      )}

      {/* Badge Detail Modal */}
      {selectedBadge && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedBadge(null)}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="bg-white rounded-lg max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div
                className={`inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 ${
                  earnedBadgeIds.has(selectedBadge.id)
                    ? 'bg-yellow-400 text-white'
                    : 'bg-gray-300 text-gray-500'
                }`}
              >
                {React.createElement(badgeIcons[selectedBadge.icon] || badgeIcons.default, {
                  className: 'h-10 w-10',
                })}
              </div>

              <h3 className="text-xl font-bold text-gray-900 mb-2">{selectedBadge.name}</h3>

              <p className="text-gray-600 mb-4">{selectedBadge.description}</p>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                <div className="flex items-start">
                  <InformationCircleIcon className="h-5 w-5 text-blue-600 mr-2 mt-0.5" />
                  <div className="text-left">
                    <div className="text-sm font-medium text-blue-900 mb-1">Como conquistar:</div>
                    <div className="text-sm text-blue-800">{selectedBadge.criteria}</div>
                  </div>
                </div>
              </div>

              {earnedBadgeIds.has(selectedBadge.id) && selectedBadge.issuedAt && (
                <div className="text-sm text-gray-500">
                  Conquistado em {new Date(selectedBadge.issuedAt).toLocaleDateString('pt-BR')}
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                className="mt-4 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              >
                Fechar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  )
}
