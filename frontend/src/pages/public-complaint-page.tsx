import { Tab } from '@headlessui/react'
import { DocumentPlusIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline'
import type React from 'react'
import { useState } from 'react'

import { PublicComplaintForm, PublicComplaintTracker } from '../features/complaints'

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(' ')
}

// This would typically come from URL params or env variables
const TENANT_ID = 'demo-tenant-id' // TODO: Get from URL or context

export const PublicComplaintPage: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [newProtocol, setNewProtocol] = useState<string>('')

  const handleComplaintSuccess = (protocol: string) => {
    setNewProtocol(protocol)
    setSelectedIndex(1) // Switch to tracker tab
  }

  const tabs = [
    {
      name: 'Enviar Reclamação',
      icon: DocumentPlusIcon,
      content: <PublicComplaintForm tenantId={TENANT_ID} onSuccess={handleComplaintSuccess} />,
    },
    {
      name: 'Consultar Protocolo',
      icon: MagnifyingGlassIcon,
      content: <PublicComplaintTracker initialProtocol={newProtocol} />,
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">Portal de Reclamações</h1>
          <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
            Registre sua reclamação ou consulte o andamento usando o protocolo. Sua opinião é
            importante para melhorarmos nossos serviços.
          </p>
        </div>

        {/* Tabs */}
        <div className="w-full">
          <Tab.Group selectedIndex={selectedIndex} onChange={setSelectedIndex}>
            <Tab.List className="flex space-x-1 rounded-xl bg-blue-900/20 p-1 mb-8 max-w-md mx-auto">
              {tabs.map((tab) => (
                <Tab
                  key={tab.name}
                  className={({ selected }) =>
                    classNames(
                      'w-full rounded-lg py-2.5 text-sm font-medium leading-5',
                      'ring-white ring-opacity-60 ring-offset-2 ring-offset-blue-400 focus:outline-none focus:ring-2',
                      selected
                        ? 'bg-white text-blue-700 shadow'
                        : 'text-blue-100 hover:bg-white/[0.12] hover:text-white'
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
            <Tab.Panels>
              {tabs.map((tab) => (
                <Tab.Panel key={tab.name}>{tab.content}</Tab.Panel>
              ))}
            </Tab.Panels>
          </Tab.Group>
        </div>

        {/* Footer Info */}
        <div className="mt-12 bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Como funciona o processo?</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl font-bold">1</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Envie sua reclamação</h4>
              <p className="text-sm text-gray-600">
                Preencha o formulário com os detalhes da sua reclamação
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl font-bold">2</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Receba o protocolo</h4>
              <p className="text-sm text-gray-600">
                Um protocolo único será gerado para acompanhar sua reclamação
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-xl font-bold">3</span>
              </div>
              <h4 className="font-medium text-gray-900 mb-2">Acompanhe o progresso</h4>
              <p className="text-sm text-gray-600">
                Use o protocolo para consultar o andamento e resoluções
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
