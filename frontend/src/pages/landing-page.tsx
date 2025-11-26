import { useState, useId, useEffect, lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/auth-context'
import { PlansService, type Plan } from '../services/plans'

// Lazy load modais pesados (117KB total) para reduzir bundle inicial
// Importa diretamente dos arquivos (não de barrel) para garantir code splitting
const CheckoutModal = lazy(() => import('../features/checkout/checkout-modal').then(m => ({ default: m.CheckoutModal })))
const PrivacyPolicyModal = lazy(() => import('../components/legal/PrivacyPolicyModal').then(m => ({ default: m.PrivacyPolicyModal })))
const TermsOfServiceModal = lazy(() => import('../components/legal/TermsOfServiceModal').then(m => ({ default: m.TermsOfServiceModal })))

// Lazy load seções da landing page para otimizar performance
const FaqSection = lazy(() => import('../components/landing/faq-section').then(m => ({ default: m.FaqSection })))
const ContactSection = lazy(() => import('../components/landing/contact-section').then(m => ({ default: m.ContactSection })))

// Skeleton loaders para UX (import direto para não quebrar code splitting)
import { FaqSkeleton } from '../components/landing/faq-skeleton'
import { ContactSkeleton } from '../components/landing/contact-skeleton'

export function LandingPage() {
  const { user, isLoading } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [plans, setPlans] = useState<Plan[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false)
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY')
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)
  const featuresId = useId()
  const contactId = useId()

  // Fetch plans on component mount
  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setPlansLoading(true)
        const fetchedPlans = await PlansService.getPublicPlans()
        setPlans(PlansService.sortPlansByPrice(fetchedPlans))
      } catch (error) {
        console.error('Failed to fetch plans:', error)
        // Fallback plans are already handled in the service
      } finally {
        setPlansLoading(false)
      }
    }

    fetchPlans()
  }, [])

  // Handle scroll effect for sticky header
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const getBillingCycleLabel = (cycle: string): string => {
    const labels: Record<string, string> = {
      'MONTHLY': 'mês',
      'QUARTERLY': 'trimestre',
      'SEMIANNUALLY': 'semestre',
      'YEARLY': 'ano'
    }
    return labels[cycle] || 'mês'
  }

  const openCheckoutModal = (plan: Plan) => {
    setSelectedPlan(plan)
    setCheckoutModalOpen(true)
  }

  // Filter plans by selected billing cycle
  const filteredPlans = plans.filter(plan => plan.billingCycle === billingCycle)

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  // Landing page é sempre acessível, independente do estado de login

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className={`
        sticky top-0 z-40 w-full
        transition-all duration-300
        ${isScrolled
          ? 'bg-white/95 backdrop-blur-xl shadow-lg border-b border-gray-200'
          : 'bg-white/80 backdrop-blur-md border-b border-gray-200'
        }
      `}>
        <nav className="mx-auto max-w-7xl px-6 py-5 flex items-center justify-between">
          <Link to="/" className="flex items-center group">
            <img
              src="/logo.png"
              alt="OdontoGest Pro"
              className="h-8 w-auto group-hover:scale-105 transition-transform"
            />
          </Link>
          <div className="hidden md:flex items-center gap-8">
            <a className="text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors" href={`#${featuresId}`}>
              Funcionalidades
            </a>
            <a className="text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors" href="#pricing">
              Preços
            </a>
            <a className="text-sm font-medium text-gray-600 hover:text-primary-600 transition-colors" href={`#${contactId}`}>
              Contato
            </a>
          </div>
          <div className="hidden md:flex items-center">
            {user ? (
              <Link to={user.role === 'SUPER_ADMIN' || user.role === 'super_admin' ? '/admin' : '/dashboard'}
                className="button hover:from-blue-400 hover:to-indigo-400 shadow-blue-500/25 ring-1 ring-white/10 transition-colors text-sm font-medium text-white rounded-lg shadow-lg" style={{
                  '--h-button': '44px',
                  '--w-button': '130px',
                  '--round': '0.5rem',
                  cursor: 'pointer',
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  transition: 'all 0.25s ease',
                  background: 'radial-gradient(65.28% 65.28% at 50% 100%, rgba(59, 130, 246, 0.8) 0%, rgba(59, 130, 246, 0) 100%), linear-gradient(0deg, #3b82f6, #3b82f6)',
                  borderRadius: 'var(--round)',
                  border: 'none',
                  outline: 'none',
                  padding: '10px 18px'
                } as any}>
                  <span style={{color: 'white', fontSize: '14px', fontWeight: 500}}>Dashboard</span>
              </Link>
            ) : (
              <Link to="/login"
                className="button hover:from-blue-400 hover:to-indigo-400 shadow-blue-500/25 ring-1 ring-white/10 transition-colors text-sm font-medium text-white rounded-lg shadow-lg" style={{
                '--h-button': '44px',
                '--w-button': '130px',
                '--round': '0.5rem',
                cursor: 'pointer',
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                transition: 'all 0.25s ease',
                background: 'radial-gradient(65.28% 65.28% at 50% 100%, rgba(59, 130, 246, 0.8) 0%, rgba(59, 130, 246, 0) 100%), linear-gradient(0deg, #3b82f6, #3b82f6)',
                borderRadius: 'var(--round)',
                border: 'none',
                outline: 'none',
                padding: '10px 18px'
              } as any}>
                <div className="fold" style={{
                  zIndex: 1,
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  height: '1rem',
                  width: '1rem',
                  display: 'inline-block',
                  transition: 'all 0.5s ease-in-out',
                  background: 'radial-gradient(100% 75% at 55%, rgba(59, 130, 246, 0.8) 0%, rgba(59, 130, 246, 0) 100%)',
                  boxShadow: '0 0 3px black',
                  borderBottomLeftRadius: '0.5rem',
                  borderTopRightRadius: 'var(--round)'
                }}></div>
                <div className="points_wrapper" style={{
                  overflow: 'hidden',
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                  position: 'absolute',
                  zIndex: 1
                }}>
                  {[
                    { left: '10%', opacity: 1, duration: '2.35s', delay: '0.2s' },
                    { left: '30%', opacity: 0.7, duration: '2.5s', delay: '0.5s' },
                    { left: '25%', opacity: 0.8, duration: '2.2s', delay: '0.1s' },
                    { left: '44%', opacity: 0.6, duration: '2.05s', delay: '0s' },
                    { left: '50%', opacity: 1, duration: '1.9s', delay: '0s' },
                    { left: '75%', opacity: 0.5, duration: '1.5s', delay: '1.5s' },
                    { left: '88%', opacity: 0.9, duration: '2.2s', delay: '0.2s' },
                    { left: '58%', opacity: 0.8, duration: '2.25s', delay: '0.2s' },
                    { left: '98%', opacity: 0.6, duration: '2.6s', delay: '0.1s' },
                    { left: '65%', opacity: 1, duration: '2.5s', delay: '0.2s' }
                  ].map((point, index) => (
                    <div key={index} className="point" style={{
                      bottom: '-10px',
                      position: 'absolute',
                      animation: 'floating-points infinite ease-in-out',
                      pointerEvents: 'none',
                      width: '2px',
                      height: '2px',
                      backgroundColor: '#fff',
                      borderRadius: '9999px',
                      left: point.left,
                      opacity: point.opacity,
                      animationDuration: point.duration,
                      animationDelay: point.delay
                    }}></div>
                  ))}
                </div>
                <div className="inner" style={{
                  zIndex: 2,
                  gap: '4px',
                  position: 'relative',
                  width: '100%',
                  color: 'white',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  fontWeight: 500,
                  lineHeight: 1.5,
                  transition: 'color 0.2s ease-in-out'
                }}>
                  Entrar
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-rocket icon" style={{
                    width: '16px',
                    height: '16px',
                    transition: 'fill 0.1s linear'
                  }}>
                    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                  </svg>
                </div>
                <style dangerouslySetInnerHTML={{
                  __html: `
                    .button::before,
                    .button::after {
                      content: "";
                      position: absolute;
                      inset: var(--space);
                      transition: all 0.5s ease-in-out;
                      border-radius: calc(var(--round) - var(--space));
                      z-index: 0;
                    }
                    .button::before {
                      --space: 1px;
                      background: linear-gradient(177.95deg, rgba(255, 255, 255, 0.19) 0%, rgba(255, 255, 255, 0) 100%);
                    }
                    .button::after {
                      --space: 2px;
                      background: radial-gradient(65.28% 65.28% at 50% 100%, rgba(59, 130, 246, 0.8) 0%, rgba(59, 130, 246, 0) 100%), linear-gradient(0deg, #3b82f6, #3b82f6);
                    }
                    .button:active {
                      transform: scale(0.95);
                    }
                    .fold::after {
                      content: "";
                      position: absolute;
                      top: 0;
                      right: 0;
                      width: 150%;
                      height: 150%;
                      transform: rotate(45deg) translateX(0%) translateY(-18px);
                      background-color: #e8e8e8;
                      pointer-events: none;
                    }
                    .button:hover .fold {
                      margin-top: -1rem;
                      margin-right: -1rem;
                    }
                    @keyframes floating-points {
                      0% {
                        transform: translateY(0);
                      }
                      85% {
                        opacity: 0;
                      }
                      100% {
                        transform: translateY(-55px);
                        opacity: 0;
                      }
                    }
                    .button:focus svg.icon {
                      fill: white;
                    }
                    .button:hover svg.icon {
                      fill: transparent;
                      animation: dasharray 1s linear forwards, filled 0.1s linear forwards 0.95s;
                    }
                    @keyframes dasharray {
                      from {
                        stroke-dasharray: 0 0 0 0;
                      }
                      to {
                        stroke-dasharray: 68 68 0 0;
                      }
                    }
                    @keyframes filled {
                      to {
                        fill: white;
                      }
                    }
                  `
                }} />
              </Link>
            )}
          </div>
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="md:hidden p-2 rounded-lg bg-gray-100 hover:bg-gray-200 ring-1 ring-gray-200 text-gray-700 transition-colors"
            aria-label="Open menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" style={{strokeWidth: '1.5'}}>
              <path d="M4 12h16"></path>
              <path d="M4 18h16"></path>
              <path d="M4 6h16"></path>
            </svg>
          </button>
        </nav>
      </header>

      {/* Mobile Menu - Positioned outside header for proper fixed positioning */}
      <div
        className={`${isMobileMenuOpen ? 'block' : 'hidden'} fixed inset-0 z-50 bg-black/20 backdrop-blur-md`}
        onClick={() => setIsMobileMenuOpen(false)}
      >
        <div className="absolute right-4 top-4">
          <button
            onClick={() => setIsMobileMenuOpen(false)}
            className="p-2 rounded-lg bg-white shadow-lg ring-1 ring-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
            aria-label="Close menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" style={{strokeWidth: '1.5'}}>
              <path d="M18 6 6 18"></path>
              <path d="m6 6 12 12"></path>
            </svg>
          </button>
        </div>
        <div
          className="mx-auto mt-20 w-11/12 max-w-sm rounded-2xl bg-white shadow-xl ring-1 ring-gray-200 p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col gap-3">
            <a
              className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors text-gray-900"
              href={`#${featuresId}`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <span className="text-sm font-medium">Funcionalidades</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                className="h-4 w-4 text-gray-400"
                style={{strokeWidth: '1.5'}}>
                <path d="m9 18 6-6-6-6"></path>
              </svg>
            </a>
            <a
              className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors text-gray-900"
              href="#pricing"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <span className="text-sm font-medium">Preços</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                className="h-4 w-4 text-gray-400"
                style={{strokeWidth: '1.5'}}>
                <path d="m9 18 6-6-6-6"></path>
              </svg>
            </a>
            <a
              className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors text-gray-900"
              href={`#${contactId}`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <span className="text-sm font-medium">Contato</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                className="h-4 w-4 text-gray-400"
                style={{strokeWidth: '1.5'}}>
                <path d="m9 18 6-6-6-6"></path>
              </svg>
            </a>
          </div>
          <div className="mt-5 flex justify-center">
            {user ? (
              <Link
                to={user.role === 'SUPER_ADMIN' || user.role === 'super_admin' ? '/admin' : '/dashboard'}
                onClick={() => setIsMobileMenuOpen(false)}
                className="button hover:from-violet-400 hover:to-indigo-400 shadow-violet-500/25 ring-1 ring-white/10 transition-colors text-sm font-medium text-white rounded-xl shadow-lg" style={{
                  '--h-button': '40px',
                  '--w-button': '120px',
                  '--round': '0.75rem',
                  cursor: 'pointer',
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  transition: 'all 0.25s ease',
                  background: 'radial-gradient(65.28% 65.28% at 50% 100%, rgba(223, 113, 255, 0.8) 0%, rgba(223, 113, 255, 0) 100%), linear-gradient(0deg, #7a5af8, #7a5af8)',
                  borderRadius: 'var(--round)',
                  border: 'none',
                  outline: 'none',
                  padding: '8px 16px',
                  fontSize: '14px'
                } as any}>
                  <span style={{color: 'white', fontSize: '14px', fontWeight: 500}}>Dashboard</span>
              </Link>
            ) : (
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="button hover:from-violet-400 hover:to-indigo-400 shadow-violet-500/25 ring-1 ring-white/10 transition-colors text-sm font-medium text-white rounded-xl shadow-lg" style={{
                '--h-button': '40px',
                '--w-button': '120px',
                '--round': '0.75rem',
                cursor: 'pointer',
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                transition: 'all 0.25s ease',
                background: 'radial-gradient(65.28% 65.28% at 50% 100%, rgba(223, 113, 255, 0.8) 0%, rgba(223, 113, 255, 0) 100%), linear-gradient(0deg, #7a5af8, #7a5af8)',
                borderRadius: 'var(--round)',
                border: 'none',
                outline: 'none',
                padding: '8px 16px',
                fontSize: '14px'
              } as any}>
                <div className="inner" style={{
                  zIndex: 2,
                  gap: '4px',
                  position: 'relative',
                  width: '100%',
                  color: 'white',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '14px',
                  fontWeight: 500,
                  lineHeight: 1.5,
                  transition: 'color 0.2s ease-in-out'
                }}>
                  Entrar
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-rocket icon" style={{
                    width: '16px',
                    height: '16px',
                    transition: 'fill 0.1s linear'
                  }}>
                    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                  </svg>
                </div>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <main className="relative min-h-[80vh] sm:min-h-[85vh] md:min-h-[90vh] flex items-center justify-center overflow-x-hidden">
        {/* Modern Background */}
        <div className="absolute inset-0 w-full h-full bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
          {/* Subtle pattern overlay */}
          <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgb(0 0 0 / 0.15) 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        </div>
        {/* Gradient Overlay - Fade to White at Bottom */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white via-white/80 to-transparent dark:from-gray-900 dark:via-gray-900/80 pointer-events-none"></div>
        <section className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 sm:-mt-16 md:-mt-24">
          <div className="relative px-0 sm:px-4 md:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-2 px-3 h-8 rounded-full bg-gray-100 border border-gray-200 text-gray-700 text-xs font-medium">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a .5.5 0 0 1 .86.46l-1.92 6.02A 1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"></path>
                </svg>
                Inovando a odontologia
              </span>
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-medium text-gray-900 tracking-tighter mt-3 sm:mt-4 leading-tight">
                Transforme sua Clínica Odontológica com
                <span className="bg-clip-text text-transparent bg-gradient-to-r from-primary-600 to-primary-500"> Tecnologia Inteligente.</span>
              </h1>
              <p className="mt-2 sm:mt-3 text-sm sm:text-base md:text-lg lg:text-xl font-normal text-gray-600 leading-loose">
                Sistema completo de gestão odontológica que seus pacientes adoram—desenvolvido para compliance, satisfação e crescimento sustentável. Projetado para clínicas que priorizam a excelência no atendimento.
              </p>

              <div className="mt-4 sm:mt-5 md:mt-6 flex items-center justify-center">
                {user ? (
                  <Link
                    to={user.role === 'SUPER_ADMIN' || user.role === 'super_admin' ? '/admin' : '/dashboard'}
                    className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 md:px-8 h-12 sm:h-13 md:h-14 rounded-xl sm:rounded-2xl bg-primary-600 text-white shadow-lg hover:bg-primary-700 hover:translate-y-[-1px] active:translate-y-0 transition-all text-sm sm:text-base md:text-lg"
                  >
                    <span className="font-medium">Acessar Dashboard</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 sm:w-5 sm:h-5">
                      <path d="M5 12h14"></path>
                      <path d="m12 5 7 7-7 7"></path>
                    </svg>
                  </Link>
                ) : (
                  <a
                    href="#pricing"
                    className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 md:px-8 h-12 sm:h-13 md:h-14 rounded-xl sm:rounded-2xl bg-primary-600 text-white shadow-lg hover:bg-primary-700 hover:translate-y-[-1px] active:translate-y-0 transition-all text-sm sm:text-base md:text-lg"
                  >
                    <span className="font-medium">Começar Agora</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 sm:w-5 sm:h-5">
                      <path d="M5 12h14"></path>
                      <path d="m12 5 7 7-7 7"></path>
                    </svg>
                  </a>
                )}
              </div>


            </div>
          </div>
        </section>

      </main>

      {/* Features Section - Redesigned */}
      <section id={featuresId} className="py-20 px-6 bg-gradient-to-b from-white to-gray-50">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="text-center mb-16">
            <span className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-100 px-4 py-1.5 text-sm font-medium text-gray-700 mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"></path>
              </svg>
              Proteção Jurídica Preventiva
            </span>

            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Gestão Inteligente de Reclamações
            </h2>

            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Evite exposição pública negativa. Resolva reclamações de pacientes de forma privada,
              profissional e juridicamente segura — antes que cheguem ao Google ou Reclame Aqui.
            </p>
          </div>

          {/* Grid de Funcionalidades - 3 colunas */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">

            {/* Card 1: Gestão de Reclamações */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-red-50 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Central de Reclamações
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Canal privado e confidencial para pacientes registrarem insatisfações.
                Evite comentários negativos públicos no Google, Facebook ou Reclame Aqui.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Registro completo com anexos e histórico</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Workflow de resolução estruturado</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Respostas rápidas e documentadas</span>
                </li>
              </ul>
            </div>

            {/* Card 2: Proteção Jurídica */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-gray-100 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-700">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"></path>
                  <path d="M9 12l2 2 4-4"></path>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Proteção Jurídica
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Sistema desenvolvido por advogado especializado em odontologia.
                Toda interação é documentada para eventual defesa judicial.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Logs de auditoria imutáveis (LGPD)</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Termos de consentimento rastreáveis</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Relatórios para advogados</span>
                </li>
              </ul>
            </div>

            {/* Card 3: Documentos Inteligentes */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-purple-50 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-600">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                  <polyline points="10 9 9 9 8 9"></polyline>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Documentos & Contratos
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Templates jurídicos personalizáveis para consentimento informado,
                contratos de tratamento e termos LGPD-compliant.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Templates validados por advogado</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Assinatura digital rastreável</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Campos personalizáveis por clínica</span>
                </li>
              </ul>
            </div>

            {/* Card 4: NPS e Satisfação */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-green-50 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-600">
                  <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"></path>
                  <path d="m9 12 2 2 4-4"></path>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Pesquisa NPS
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Identifique pacientes insatisfeitos ANTES que publiquem avaliações negativas.
                Aja preventivamente com dados em tempo real.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Envio automático pós-consulta</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Alertas para notas baixas</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Dashboard de satisfação</span>
                </li>
              </ul>
            </div>

            {/* Card 5: Educação Continuada */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-amber-50 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-600">
                  <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"></path>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Educação & Prevenção
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Treine sua equipe em boas práticas de atendimento e compliance
                para reduzir reclamações na origem.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Cursos sobre LGPD odontológica</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Certificados de conclusão</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Biblioteca de boas práticas</span>
                </li>
              </ul>
            </div>

            {/* Card 6: Compliance LGPD */}
            <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
              <div className="h-14 w-14 rounded-xl bg-indigo-50 flex items-center justify-center mb-6">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600">
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Compliance LGPD & CFO
              </h3>
              <p className="text-gray-600 leading-relaxed mb-4">
                Total conformidade com LGPD e normas do CFO. Dados criptografados,
                auditoria completa e segurança de nível bancário.
              </p>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Criptografia AES-256 e TLS 1.3</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Trilhas de auditoria detalhadas</span>
                </li>
                <li className="flex items-start gap-2">
                  <svg className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                  <span>Multi-tenant isolado</span>
                </li>
              </ul>
            </div>

          </div>

          {/* Call-to-Action Final */}
          <div className="bg-gradient-to-br from-primary-600 to-primary-700 rounded-2xl p-10 text-center text-white shadow-2xl">
            <h3 className="text-3xl font-bold mb-4">
              Proteja sua clínica de avaliações negativas públicas
            </h3>
            <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
              Resolva problemas de forma privada, proteja sua reputação online e
              tenha documentação jurídica completa para eventual defesa.
            </p>
            <a
              href="#pricing"
              className="inline-flex items-center gap-2 bg-white text-primary-600 px-8 py-4 rounded-xl font-semibold hover:bg-gray-50 transition-colors shadow-lg"
            >
              Teste Grátis por 14 Dias
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14"></path>
                <path d="m12 5 7 7-7 7"></path>
              </svg>
            </a>
          </div>

        </div>
      </section>

      {/* Testimonials Section */}
      <div className="relative py-16 px-4 sm:py-20 sm:px-8 md:py-24 md:px-12">
        {/* Heading */}
        <div className="text-center mb-10 sm:mb-12 md:mb-14">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-primary-600">
              <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
              <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 1 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
            </svg>
            Depoimentos
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl text-gray-900 mb-4 font-light tracking-tighter">
            O que nossos clientes dizem
          </h2>
        </div>

        <div className="flex items-center justify-center overflow-hidden">
          <div className="relative w-full h-auto sm:h-96 max-w-7xl">
          <div className="container max-w-full hidden md:flex" style={{position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%'}}>
            {/* Back plates with glass morphism styling - Desktop only */}
            <div className="glass" style={{position: 'relative', width: '340px', height: '340px', background: 'linear-gradient(rgba(255,255,255,0.1), transparent)', border: '1px solid rgba(255, 255, 255, 0.1)', boxShadow: '0 25px 25px rgba(0, 0, 0, 0.25)', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: '0.5s', borderRadius: '1rem', margin: '0 -50px', backdropFilter: 'blur(10px)', transform: 'rotate(-10deg)', '--r': -32} as any}>
              <div className="absolute inset-4 rounded-xl bg-white text-neutral-900 shadow-2xl ring-1 ring-black/5 overflow-hidden">
                <div className="p-6">
                  {/* Quote badge */}
                  <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                      <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                      <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    </svg>
                  </div>

                  <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                    "O OdontoGest Pro transformou completamente nossa clínica. A gestão de queixas dos pacientes ficou muito mais eficiente e nossa satisfação NPS aumentou 40% — rápido, confiável e perfeito para nossa rotina."
                  </p>

                  {/* Author row */}
                  <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/b868b942-246c-46ca-812c-31b49fd61a16_3840w.jpg" alt="Dra. Ana Silva avatar" className="h-6 w-6 rounded-full object-cover" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">Dra. Ana Silva</div>
                        <div className="text-xs text-gray-600">Cirurgiã-Dentista, Clínica Sorriso</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                        <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                      </svg>
                      <span className="text-xs font-medium text-gray-900">5.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="glass" style={{position: 'relative', width: '340px', height: '340px', background: 'linear-gradient(rgba(255,255,255,0.08), transparent)', border: '1px solid rgba(255, 255, 255, 0.1)', boxShadow: '0 25px 25px rgba(0, 0, 0, 0.25)', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: '0.5s', borderRadius: '1rem', margin: '0 -50px', backdropFilter: 'blur(10px)', transform: 'rotate(-6deg)', '--r': -6} as any}>
              <div className="absolute inset-4 rounded-xl bg-white/90 text-neutral-900 shadow-xl ring-1 ring-black/5 backdrop-blur overflow-hidden">
                <div className="p-6">
                  {/* Quote badge */}
                  <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                      <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                      <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    </svg>
                  </div>

                  <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                    "Os relatórios de satisfação e análise de NPS mudaram completamente como vejo minha prática. O feedback dos pacientes em tempo real e a interface intuitiva tornaram as decisões muito mais assertivas."
                  </p>

                  {/* Author row */}
                  <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/149e33ce-f3dc-40ee-b985-cb0735411ff5_3840w.jpg" alt="Dr. Carlos Mendes avatar" className="h-6 w-6 rounded-full object-cover" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">Dr. Carlos Mendes</div>
                        <div className="text-xs text-gray-600">Periodontista, OdontoCenter</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                        <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                      </svg>
                      <span className="text-xs font-medium text-gray-900">5.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="glass" style={{position: 'relative', width: '340px', height: '340px', background: 'linear-gradient(rgba(255,255,255,0.06), transparent)', border: '1px solid rgba(255, 255, 255, 0.1)', boxShadow: '0 25px 25px rgba(0, 0, 0, 0.25)', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: '0.5s', borderRadius: '1rem', margin: '0 -50px', backdropFilter: 'blur(10px)', transform: 'rotate(0deg)', '--r': 0} as any}>
              <div className="absolute inset-4 rounded-xl bg-white/80 text-neutral-900 shadow-lg ring-1 ring-black/5 backdrop-blur overflow-hidden">
                <div className="p-6">
                  {/* Quote badge */}
                  <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                      <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                      <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    </svg>
                  </div>

                  <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                    "A segurança dos dados dos pacientes era minha maior preocupação ao escolher um sistema. A proteção multicamadas do OdontoGest Pro e conformidade total com LGPD me deram confiança para digitalizar totalmente."
                  </p>

                  {/* Author row */}
                  <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/890b16bf-eac1-46aa-b8b5-b74ae7a0d51a_3840w.jpg" alt="Dra. Mariana Costa avatar" className="h-6 w-6 rounded-full object-cover" />
                      <div>
                        <div className="text-xs font-medium text-gray-900">Dra. Mariana Costa</div>
                        <div className="text-xs text-gray-600">Ortodontista, SmileClinic</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                        <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                      </svg>
                      <span className="text-xs font-medium text-gray-900">5.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <style dangerouslySetInnerHTML={{
              __html: `
                .container:hover .glass {
                  transform: rotate(0deg) !important;
                  margin: 0 -30px !important;
                }
              `
            }} />
          </div>

          {/* Mobile Testimonials - Stack vertically */}
          <div className="md:hidden space-y-6 px-4">
            {/* Testimonial 1 */}
            <div className="rounded-xl bg-white text-neutral-900 shadow-xl ring-1 ring-black/5 overflow-hidden">
              <div className="p-6">
                <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                    <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                  </svg>
                </div>
                <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                  "O OdontoGest Pro transformou completamente nossa clínica. A gestão de queixas dos pacientes ficou muito mais eficiente e nossa satisfação NPS aumentou 40% — rápido, confiável e perfeito para nossa rotina."
                </p>
                <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/b868b942-246c-46ca-812c-31b49fd61a16_3840w.jpg" alt="Dra. Ana Silva avatar" className="h-6 w-6 rounded-full object-cover" />
                    <div>
                      <div className="text-xs font-medium text-gray-900">Dra. Ana Silva</div>
                      <div className="text-xs text-gray-600">Cirurgiã-Dentista, Clínica Sorriso</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                    </svg>
                    <span className="text-xs font-medium text-gray-900">5.0</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="rounded-xl bg-white text-neutral-900 shadow-xl ring-1 ring-black/5 overflow-hidden">
              <div className="p-6">
                <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                    <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                  </svg>
                </div>
                <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                  "Os relatórios de satisfação e análise de NPS mudaram completamente como vejo minha prática. O feedback dos pacientes em tempo real e a interface intuitiva tornaram as decisões muito mais assertivas."
                </p>
                <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/149e33ce-f3dc-40ee-b985-cb0735411ff5_3840w.jpg" alt="Dr. Carlos Mendes avatar" className="h-6 w-6 rounded-full object-cover" />
                    <div>
                      <div className="text-xs font-medium text-gray-900">Dr. Carlos Mendes</div>
                      <div className="text-xs text-gray-600">Periodontista, OdontoCenter</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                    </svg>
                    <span className="text-xs font-medium text-gray-900">5.0</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Testimonial 3 */}
            <div className="rounded-xl bg-white text-neutral-900 shadow-xl ring-1 ring-black/5 overflow-hidden">
              <div className="p-6">
                <div className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gray-50 ring-1 ring-gray-200 mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-gray-600">
                    <path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                    <path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"></path>
                  </svg>
                </div>
                <p className="text-sm leading-relaxed text-neutral-900 mb-4">
                  "A segurança dos dados dos pacientes era minha maior preocupação ao escolher um sistema. A proteção multicamadas do OdontoGest Pro e conformidade total com LGPD me deram confiança para digitalizar totalmente."
                </p>
                <div className="pt-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img src="https://hoirqrkdgbmvpwutwuwj-all.supabase.co/storage/v1/object/public/assets/assets/890b16bf-eac1-46aa-b8b5-b74ae7a0d51a_3840w.jpg" alt="Dra. Mariana Costa avatar" className="h-6 w-6 rounded-full object-cover" />
                    <div>
                      <div className="text-xs font-medium text-gray-900">Dra. Mariana Costa</div>
                      <div className="text-xs text-gray-600">Ortodontista, SmileClinic</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-primary-600">
                      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"></path>
                    </svg>
                    <span className="text-xs font-medium text-gray-900">5.0</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Pricing Section */}
      <div id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 bg-white py-16 sm:py-20 md:py-24 rounded-3xl">
        <div className="text-center mb-12 sm:mb-14 md:mb-16">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" data-lucide="zap" className="lucide lucide-zap h-4 w-4 text-primary-600">
              <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"></path>
            </svg>
            Preços simples e transparentes
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl text-gray-900 mb-4 font-light tracking-tighter">
            Escolha seu plano
          </h2>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
            Comece gratuitamente e evolua conforme sua clínica cresce. Todos os planos incluem compliance odontológico e suporte especializado.
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="flex justify-center mb-12">
          <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-1">
            <button
              type="button"
              onClick={() => setBillingCycle('MONTHLY')}
              className={`px-6 py-2.5 rounded-md text-sm font-medium transition-all ${
                billingCycle === 'MONTHLY'
                  ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
            >
              Mensal
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('YEARLY')}
              className={`px-6 py-2.5 rounded-md text-sm font-medium transition-all ${
                billingCycle === 'YEARLY'
                  ? 'bg-white dark:bg-gray-700 text-primary-600 dark:text-primary-400 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
            >
              Anual
              <span className="ml-2 text-xs bg-green-500 dark:bg-green-600 text-white px-2 py-0.5 rounded-full">
                Economize 16%
              </span>
            </button>
          </div>
        </div>

        {/* Dynamic Plans Grid */}
        {plansLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 max-w-5xl mx-auto items-center justify-start">
            {filteredPlans.map((plan, index) => {
              const isPopular = plan.popular
              const isEnterprise = plan.enterprise
              const scale = isPopular ? 'md:scale-100' : isEnterprise ? 'md:scale-105' : 'md:scale-95'
              const bgColor = isPopular ? 'bg-gray-50 border-gray-200' : 'bg-white border-gray-200'

              return (
                <div
                  key={plan.id}
                  className={`relative p-5 sm:p-6 md:p-7 rounded-xl border shadow-lg md:transform hover:shadow-xl transition-all duration-200 ${scale} ${bgColor} ${isEnterprise ? 'md:z-10 hover:-translate-y-1' : isPopular ? 'hover:-translate-y-0.5' : ''}`}
                >
                  {/* Popular Badge */}
                  {isPopular && (
                    <div className="absolute -top-3 left-4">
                      <span className="inline-flex items-center gap-1 ring-1 ring-gray-200 text-[11px] font-medium text-gray-600 bg-white rounded-full pt-1 pr-1 pb-1 pl-3">
                        Pro
                        <span className="inline-flex items-center gap-1 text-[10px] bg-primary-600 text-white rounded-full pt-1 pr-2 pb-1 pl-2">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3">
                            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path>
                          </svg>
                          Popular
                        </span>
                      </span>
                    </div>
                  )}

                  <div className="text-left">
                    <h3 className="text-sm sm:text-base md:text-lg font-medium text-gray-900 mb-2">{plan.displayName}</h3>
                    <div className="mb-4 flex items-end gap-2">
                      <span className={`text-gray-900 font-light tracking-tighter ${isEnterprise ? 'text-3xl sm:text-4xl md:text-5xl' : isPopular ? 'text-2xl sm:text-3xl md:text-4xl' : 'text-xl sm:text-2xl md:text-3xl'}`}>
                        {PlansService.formatPrice(plan.price, plan.currency)}
                      </span>
                      <span className="text-gray-600 text-xs sm:text-sm ml-1">
                        /{getBillingCycleLabel(plan.billingCycle)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-600 mb-5 sm:mb-6">{plan.description}</p>
                  </div>

                  {/* CTA Button */}
                  {isEnterprise ? (
                    <Link
                      to={'#' + contactId}
                      className={`w-full inline-flex items-center justify-center px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-colors mb-5 sm:mb-6 shadow-lg ${
                        isPopular
                          ? 'text-white bg-primary-600 hover:bg-primary-700 shadow-primary-600/20'
                          : 'text-gray-700 border border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      Contatar Vendas
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2 h-4 w-4">
                        <path d="M7 7h10v10"></path>
                        <path d="M7 17 17 7"></path>
                      </svg>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openCheckoutModal(plan)}
                      className={`w-full inline-flex items-center justify-center px-3 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-colors mb-5 sm:mb-6 shadow-lg ${
                        isPopular
                          ? 'text-white bg-primary-600 hover:bg-primary-700 shadow-primary-600/20'
                          : 'text-gray-700 border border-gray-200 bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      Começar Agora
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2 h-4 w-4">
                        <path d="M7 7h10v10"></path>
                        <path d="M7 17 17 7"></path>
                      </svg>
                    </button>
                  )}

                  <div className="border-t border-gray-200 border-dashed mb-6"></div>

                  {/* Features List */}
                  <ul className="space-y-2 sm:space-y-3">
                    {plan.features.map((feature, featureIndex) => (
                      <li key={featureIndex} className="flex items-start gap-2 sm:gap-3 text-xs sm:text-sm text-gray-600">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-green-600 flex-shrink-0">
                          <path d="M20 6 9 17l-5-5"></path>
                        </svg>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}

      </div>

      {/* FAQ Section - Lazy loaded para reduzir bundle inicial */}
      <Suspense fallback={<FaqSkeleton />}>
        <FaqSection />
      </Suspense>

      {/* Documentation Section */}
      <div id="docs" className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-16 sm:py-20 md:py-24 bg-gray-50">
        <div className="text-center mb-10 sm:mb-12 md:mb-14">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-primary-600">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
            </svg>
            Documentação
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl text-gray-900 mb-4 font-light tracking-tighter">
            Recursos e Guias
          </h2>
          <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
            Tudo que você precisa para começar a usar o OdontoGest Pro na sua clínica.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {/* Getting Started */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="h-12 w-12 rounded-xl bg-gray-100 ring-1 ring-gray-200 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-gray-700">
                <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
              </svg>
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">Primeiros Passos</h3>
            <p className="text-sm text-gray-600 mb-4">
              Aprenda a configurar sua conta, adicionar usuários e começar a gerenciar sua clínica.
            </p>
            <a href="#pricing" className="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
              Começar agora
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M5 12h14"></path>
                <path d="m12 5 7 7-7 7"></path>
              </svg>
            </a>
          </div>

          {/* Guides */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="h-12 w-12 rounded-xl bg-gray-100 ring-1 ring-gray-200 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-gray-700">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
              </svg>
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">Guias Detalhados</h3>
            <p className="text-sm text-gray-600 mb-4">
              Tutoriais passo a passo para usar todas as funcionalidades da plataforma.
            </p>
            <a href={`#${featuresId}`} className="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
              Ver funcionalidades
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M5 12h14"></path>
                <path d="m12 5 7 7-7 7"></path>
              </svg>
            </a>
          </div>

          {/* Support */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="h-12 w-12 rounded-xl bg-gray-100 ring-1 ring-gray-200 flex items-center justify-center mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 text-gray-700">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-2">Suporte</h3>
            <p className="text-sm text-gray-600 mb-4">
              Nossa equipe está pronta para ajudar com qualquer dúvida ou problema.
            </p>
            <a href={`#${contactId}`} className="text-sm font-medium text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
              Entrar em contato
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M5 12h14"></path>
                <path d="m12 5 7 7-7 7"></path>
              </svg>
            </a>
          </div>
        </div>
      </div>

      {/* Footer/Contact Section - Lazy loaded para reduzir bundle inicial */}
      <Suspense fallback={<ContactSkeleton />}>
        <ContactSection
          contactId={contactId}
          featuresId={featuresId}
          onPrivacyClick={() => setIsPrivacyModalOpen(true)}
          onTermsClick={() => setIsTermsModalOpen(true)}
        />
      </Suspense>

      {/* Modais com Lazy Loading - Carrega apenas quando clicado */}
      <Suspense fallback={null}>
        {isPrivacyModalOpen && (
          <PrivacyPolicyModal
            isOpen={isPrivacyModalOpen}
            onClose={() => setIsPrivacyModalOpen(false)}
          />
        )}
        {isTermsModalOpen && (
          <TermsOfServiceModal
            isOpen={isTermsModalOpen}
            onClose={() => setIsTermsModalOpen(false)}
          />
        )}
        {checkoutModalOpen && (
          <CheckoutModal
            isOpen={checkoutModalOpen}
            plan={selectedPlan}
            onClose={() => {
              setCheckoutModalOpen(false)
              setSelectedPlan(null)
            }}
          />
        )}
      </Suspense>
    </div>
  )
}