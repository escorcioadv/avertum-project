import { Tab } from '@headlessui/react'
import {
  ChartBarIcon,
  DocumentChartBarIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useEffect, useState } from 'react'

import { NPSDashboard, NPSResponsesAnalysis, NPSSurveysManager } from '../features/nps'
import { DashboardLayout } from '../layouts/dashboard-layout'

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

export const NPSPage: React.FC = () => {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <DashboardLayout
        title="Net Promoter Score (NPS)"
        subtitle="Monitore e analise a satisfação dos seus clientes"
      >
        <div className="flex items-center justify-center py-20">
          <div className="text-gray-500">Carregando...</div>
        </div>
      </DashboardLayout>
    )
  }

  const tabs = [
    {
      name: 'Dashboard',
      icon: ChartBarIcon,
      content: <NPSDashboard />,
    },
    {
      name: 'Análise de Respostas',
      icon: DocumentChartBarIcon,
      content: <NPSResponsesAnalysis />,
    },
    {
      name: 'Pesquisas',
      icon: Squares2X2Icon,
      content: <NPSSurveysManager />,
    },
  ]

  return (
    <DashboardLayout
      title="Net Promoter Score (NPS)"
      subtitle="Monitore e analise a satisfação dos seus clientes"
      showBreadcrumbs={false}
    >
      <div className="flex flex-col overflow-x-hidden -mx-4 sm:-mx-6 lg:-mx-8">
        <Tab.Group>
          <Tab.List className="flex-shrink-0 flex bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 lg:px-8">
            {tabs.map((tab) => (
              <Tab
                key={tab.name}
                className={({ selected }) =>
                  classNames(
                    'flex-1 py-3 text-sm font-medium leading-5 focus:outline-none transition-colors',
                    selected
                      ? 'bg-white dark:bg-gray-800 text-blue-700 dark:text-blue-400 border-b-2 border-blue-500'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  )
                }
              >
                <div className="flex items-center justify-center space-x-2">
                  <tab.icon className="h-5 w-5" />
                  <span>{tab.name}</span>
                </div>
              </Tab>
            ))}
          </Tab.List>

          <Tab.Panels className="bg-gray-50 dark:bg-gray-900 overflow-x-hidden">
            {tabs.map((tab) => (
              <Tab.Panel key={tab.name} className="overflow-x-hidden">
                {tab.content}
              </Tab.Panel>
            ))}
          </Tab.Panels>
        </Tab.Group>
      </div>
    </DashboardLayout>
  )
}