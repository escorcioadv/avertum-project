import {
  CheckIcon,
  PlusIcon,
  XMarkIcon,
  TagIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
  UserGroupIcon,
  DocumentDuplicateIcon,
  FolderIcon,
  CircleStackIcon,
} from '@heroicons/react/24/outline'
import type React from 'react'
import { useId, useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AdminLayout } from '../layouts'
import type { Plan } from '../types/admin'
import * as adminService from '../services/admin'
import { LoadingSpinner } from '../components/ui/loading-spinner'

// Format price as user types (Brazilian currency format)
const formatPrice = (value: string): string => {
  // Remove all non-digit characters
  const digits = value.replace(/\D/g, '')

  if (!digits) return ''

  // Convert to number and divide by 100 to get decimal
  const number = parseInt(digits, 10) / 100

  // Format as Brazilian currency
  return number.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

// Parse formatted price back to number
const parsePrice = (formattedValue: string): number => {
  if (!formattedValue) return 0

  const digits = formattedValue.replace(/\D/g, '')
  return parseInt(digits, 10) / 100
}

export const AdminEditPlanPage: React.FC = () => {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)

  // Generate unique IDs for form elements
  const nameId = useId()
  const priceId = useId()
  const descriptionId = useId()
  const usersId = useId()
  const complaintsId = useId()
  const documentsId = useId()
  const storageId = useId()

  const [formData, setFormData] = useState({
    name: '',
    displayName: '',
    description: '',
    monthlyPrice: 0,
    yearlyPrice: 0,
    monthlyPriceFormatted: '',
    yearlyPriceFormatted: '',
    features: [''],
    maxUsers: 1,
    maxComplaints: 10,
    maxDocuments: 5,
    maxStorageGB: 1,
    maxNpsSurveys: 5,
    maxWhatsappSends: 100,
    maxActiveCourses: 2,
    trialDays: 7,
    popular: false,
    enterprise: false,
  })

  const [isSubmitting, setIsSubmitting] = useState(false)

  // Load plan data
  useEffect(() => {
    const loadPlan = async () => {
      if (!id) {
        navigate('/admin/plans')
        return
      }

      try {
        setLoading(true)
        const response = await adminService.fetchPlans()
        const plan = response.data.find((p: any) => p.id === id)

        if (!plan) {
          toast.error('Plano não encontrado')
          navigate('/admin/plans')
          return
        }

        setFormData({
          name: plan.name,
          displayName: plan.displayName,
          description: plan.description || '',
          monthlyPrice: plan.monthlyPrice,
          yearlyPrice: plan.yearlyPrice,
          monthlyPriceFormatted: formatPrice((plan.monthlyPrice * 100).toString()),
          yearlyPriceFormatted: formatPrice((plan.yearlyPrice * 100).toString()),
          features: plan.features.length > 0 ? plan.features : [''],
          maxUsers: plan.maxUsers,
          maxComplaints: plan.maxComplaints,
          maxDocuments: plan.maxDocuments,
          maxStorageGB: plan.maxStorageGB,
          maxNpsSurveys: plan.maxNpsSurveys,
          maxWhatsappSends: plan.maxWhatsappSends,
          maxActiveCourses: plan.maxActiveCourses,
          trialDays: plan.trialDays,
          popular: plan.popular,
          enterprise: plan.enterprise,
        })
      } catch (error) {
        console.error('Erro ao carregar plano:', error)
        toast.error('Erro ao carregar plano')
        navigate('/admin/plans')
      } finally {
        setLoading(false)
      }
    }

    loadPlan()
  }, [id, navigate])

  const handleMonthlyPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPrice(e.target.value)
    const numericValue = parsePrice(formatted)

    setFormData((prev) => ({
      ...prev,
      monthlyPriceFormatted: formatted,
      monthlyPrice: numericValue,
    }))
  }

  const handleYearlyPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPrice(e.target.value)
    const numericValue = parsePrice(formatted)

    setFormData((prev) => ({
      ...prev,
      yearlyPriceFormatted: formatted,
      yearlyPrice: numericValue,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const cleanFeatures = formData.features.filter((f) => f.trim() !== '')

      if (cleanFeatures.length === 0) {
        toast.error('Adicione pelo menos um recurso ao plano')
        setIsSubmitting(false)
        return
      }

      if (!formData.name || !formData.displayName) {
        toast.error('Preencha o nome e nome de exibição do plano')
        setIsSubmitting(false)
        return
      }

      const updateData: adminService.UpdatePlanRequest = {
        displayName: formData.displayName,
        description: formData.description,
        monthlyPrice: formData.monthlyPrice,
        yearlyPrice: formData.yearlyPrice,
        currency: 'BRL',
        maxUsers: formData.maxUsers,
        maxComplaints: formData.maxComplaints,
        maxDocuments: formData.maxDocuments,
        maxNpsSurveys: formData.maxNpsSurveys,
        maxStorageGB: formData.maxStorageGB,
        maxWhatsappSends: formData.maxWhatsappSends,
        maxActiveCourses: formData.maxActiveCourses,
        features: cleanFeatures,
        trialDays: formData.trialDays,
        popular: formData.popular,
        enterprise: formData.enterprise,
      }

      await adminService.updatePlan(id!, updateData)

      toast.success('Plano atualizado com sucesso!')

      // Redirecionar de volta para a página de planos
      navigate('/admin/plans')
    } catch (error) {
      console.error('Erro ao atualizar plano:', error)
      toast.error('Erro ao atualizar plano. Tente novamente.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const addFeature = () => {
    setFormData((prev) => ({
      ...prev,
      features: [...prev.features, ''],
    }))
  }

  const removeFeature = (index: number) => {
    if (formData.features.length > 1) {
      setFormData((prev) => ({
        ...prev,
        features: prev.features.filter((_, i) => i !== index),
      }))
    }
  }

  const updateFeature = (index: number, value: string) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.map((f, i) => (i === index ? value : f)),
    }))
  }

  const handleCancel = () => {
    navigate('/admin/plans')
  }

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-12 px-4 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <section className="relative w-full">
            <div className="group relative w-full h-full">
              {/* Rotating blur background */}
              <div className="absolute inset-0 rounded-2xl overflow-hidden">
                <div className="pointer-events-none absolute -inset-10 rounded-full bg-gradient-to-r from-transparent to-transparent blur-xl opacity-30 animate-spin [animation-duration:10s] via-blue-200/40 dark:via-blue-900/40"></div>
                <div className="pointer-events-none absolute -inset-20 rounded-full bg-gradient-to-r from-transparent via-indigo-200/30 dark:via-indigo-900/30 to-transparent blur-2xl opacity-20 animate-spin [animation-duration:18s] [animation-direction:reverse]"></div>
              </div>

              {/* Border gradient */}
              <div className="absolute inset-0 rounded-2xl p-px bg-gradient-to-b transition-opacity duration-300 group-hover:opacity-100 from-blue-200/60 dark:from-blue-800/60 via-blue-300/40 dark:via-blue-900/40 to-indigo-300/60 dark:to-indigo-800/60"></div>

              {/* Card */}
              <div className="relative h-full overflow-hidden ring-1 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.15)] dark:hover:shadow-[0_10px_40px_-10px_rgba(59,130,246,0.3)] rounded-2xl shadow-lg ring-blue-200/50 dark:ring-blue-800/50 hover:ring-blue-300/60 dark:hover:ring-blue-700/60 bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm">
                <div className="relative p-8 lg:p-10 flex flex-col h-full">
                  {/* Header */}
                  <div className="mb-8">
                    <div className="flex items-center gap-2 text-xs mb-3 text-gray-600 dark:text-gray-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
                      <span>Administração / Planos</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                      Editar Plano
                    </h1>
                    <p className="text-sm mt-1.5 text-gray-600 dark:text-gray-400">
                      Atualize as informações do plano
                    </p>
                  </div>

                  {/* Form */}
                  <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Basic Information Section */}
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                        Informações Básicas
                      </h2>
                      <div className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div>
                            <label
                              htmlFor={nameId}
                              className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                            >
                              Nome do Plano *
                            </label>
                            <div className="relative group/name">
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                                <TagIcon className="h-4 w-4" />
                              </div>
                              <input
                                id={nameId}
                                type="text"
                                value={formData.displayName}
                                onChange={(e) => setFormData((prev) => ({ ...prev, displayName: e.target.value }))}
                                disabled={isSubmitting}
                                className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                                placeholder="ex: Básico, Pro, Enterprise"
                                required
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={priceId}
                              className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                            >
                              Preço Mensal (R$) *
                            </label>
                            <div className="relative group/price">
                              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                                <CurrencyDollarIcon className="h-4 w-4" />
                              </div>
                              <input
                                id={priceId}
                                type="text"
                                value={formData.monthlyPriceFormatted}
                                onChange={handleMonthlyPriceChange}
                                disabled={isSubmitting}
                                className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                                placeholder="99,90"
                                required
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                            Preço Anual (R$) *
                          </label>
                          <div className="relative group/price">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <CurrencyDollarIcon className="h-4 w-4" />
                            </div>
                            <input
                              type="text"
                              value={formData.yearlyPriceFormatted}
                              onChange={handleYearlyPriceChange}
                              disabled={isSubmitting}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                              placeholder="970,00"
                              required
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Sugestão: 10% desconto no anual
                          </p>
                        </div>
                      </div>

                      <div className="mt-6">
                        <label
                          htmlFor={descriptionId}
                          className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                        >
                          Descrição
                        </label>
                        <div className="relative group/description">
                          <div className="absolute top-3 left-0 pl-3 flex items-start pointer-events-none text-gray-500 dark:text-gray-400">
                            <DocumentTextIcon className="h-4 w-4" />
                          </div>
                          <textarea
                            id={descriptionId}
                            value={formData.description}
                            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                            disabled={isSubmitting}
                            rows={4}
                            className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            placeholder="Descreva o plano, seu público-alvo e principais benefícios..."
                          />
                        </div>
                      </div>
                    </div>

                    {/* Limits Section */}
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                        Limites do Plano
                      </h2>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                        <div>
                          <label
                            htmlFor={usersId}
                            className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                          >
                            Usuários
                          </label>
                          <div className="relative group/users">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <UserGroupIcon className="h-4 w-4" />
                            </div>
                            <input
                              id={usersId}
                              type="number"
                              min="1"
                              value={formData.maxUsers}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  maxUsers: parseInt(e.target.value, 10) || 1,
                                }))
                              }
                              disabled={isSubmitting}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Número máximo de usuários
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor={complaintsId}
                            className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                          >
                            Reclamações
                          </label>
                          <div className="relative group/complaints">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <DocumentDuplicateIcon className="h-4 w-4" />
                            </div>
                            <input
                              id={complaintsId}
                              type="number"
                              min="1"
                              value={formData.maxComplaints}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  maxComplaints: parseInt(e.target.value, 10) || 1,
                                }))
                              }
                              disabled={isSubmitting}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Reclamações por mês
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor={documentsId}
                            className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                          >
                            Documentos
                          </label>
                          <div className="relative group/documents">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <FolderIcon className="h-4 w-4" />
                            </div>
                            <input
                              id={documentsId}
                              type="number"
                              min="1"
                              value={formData.maxDocuments}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  maxDocuments: parseInt(e.target.value, 10) || 1,
                                }))
                              }
                              disabled={isSubmitting}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Documentos por mês
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor={storageId}
                            className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300"
                          >
                            Storage (GB)
                          </label>
                          <div className="relative group/storage">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-500 dark:text-gray-400">
                              <CircleStackIcon className="h-4 w-4" />
                            </div>
                            <input
                              id={storageId}
                              type="number"
                              min="1"
                              value={formData.maxStorageGB}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  maxStorageGB: parseInt(e.target.value, 10) || 1,
                                }))
                              }
                              disabled={isSubmitting}
                              className="w-full rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-10 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                            />
                          </div>
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Armazenamento total
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Features Section */}
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                          Recursos Inclusos
                        </h2>
                        <button
                          type="button"
                          onClick={addFeature}
                          disabled={isSubmitting}
                          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors disabled:opacity-50"
                        >
                          <PlusIcon className="w-4 h-4 mr-2" />
                          Adicionar Recurso
                        </button>
                      </div>

                      <div className="space-y-3">
                        {formData.features.map((feature, index) => (
                          <div key={`feature-${index}`} className="flex items-center space-x-3">
                            <div className="flex-shrink-0">
                              <CheckIcon className="w-5 h-5 text-green-500 dark:text-green-400" />
                            </div>
                            <input
                              type="text"
                              value={feature}
                              onChange={(e) => updateFeature(index, e.target.value)}
                              disabled={isSubmitting}
                              className="flex-1 rounded-lg placeholder-gray-400 dark:placeholder-gray-500 ring-1 focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:outline-none transition px-4 py-2.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-gray-300 dark:ring-gray-600 border-0"
                              placeholder="ex: Sistema de reclamações básico"
                            />
                            {formData.features.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeFeature(index)}
                                disabled={isSubmitting}
                                className="flex-shrink-0 p-2 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition-colors disabled:opacity-50"
                              >
                                <XMarkIcon className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-8 border-t border-gray-200 dark:border-gray-700">
                      <button
                        type="button"
                        onClick={handleCancel}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto px-6 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full sm:w-auto inline-flex gap-2 shadow-lg ring-1 hover:shadow-xl transition-all duration-300 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 text-sm font-medium bg-gradient-to-r rounded-lg px-6 py-2.5 items-center justify-center ring-blue-600 dark:ring-blue-500 hover:ring-blue-700 dark:hover:ring-blue-400 text-white from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </AdminLayout>
  )
}

export default AdminEditPlanPage
