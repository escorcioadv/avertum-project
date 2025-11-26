import { EnvelopeIcon, PhoneIcon, MapPinIcon } from '@heroicons/react/24/outline'

interface ContactSectionProps {
  contactId: string
  featuresId: string
  onPrivacyClick: () => void
  onTermsClick: () => void
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  contactId,
  featuresId,
  onPrivacyClick,
  onTermsClick
}) => {
  return (
    <footer id={contactId} className="bg-gray-900 border-gray-800 border-t w-full relative overflow-hidden">
      {/* Textured background with multiple overlays */}
      <div className="absolute inset-0 bg-gradient-to-br from-gray-800/40 via-gray-900/60 to-black/80"></div>

      {/* Dot pattern texture */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
          backgroundSize: '20px 20px'
        }}
      ></div>

      {/* Cross-hatch pattern */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `
            linear-gradient(90deg, transparent 24%, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.05) 26%, transparent 27%, transparent 74%, rgba(255,255,255,0.05) 75%, rgba(255,255,255,0.05) 76%, transparent 77%),
            linear-gradient(transparent 24%, rgba(255,255,255,0.05) 25%, rgba(255,255,255,0.05) 26%, transparent 27%, transparent 74%, rgba(255,255,255,0.05) 75%, rgba(255,255,255,0.05) 76%, transparent 77%)
          `,
          backgroundSize: '50px 50px'
        }}
      ></div>

      {/* Radial gradient overlay */}
      <div className="absolute inset-0 bg-gradient-radial from-transparent via-gray-800/20 to-gray-950/40 opacity-60"></div>

      {/* Brand color accent */}
      <div className="absolute inset-0 bg-gradient-to-t from-primary-950/10 via-transparent to-transparent"></div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Grid com 3 colunas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Coluna 1: Logo */}
          <div className="flex flex-col items-start">
            <img src="/logo.png" alt="Avertum" className="h-8 w-auto mb-4" />
            <p className="text-sm text-gray-400">© 2025 Avertum. Todos os direitos reservados.</p>
          </div>

          {/* Coluna 2: Produto */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Produto</h4>
            <ul className="space-y-2">
              <li>
                <a
                  href={`#${featuresId}`}
                  className="text-sm text-gray-400 hover:text-primary-400 transition-colors"
                >
                  Funcionalidades
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  className="text-sm text-gray-400 hover:text-primary-400 transition-colors"
                >
                  Preços
                </a>
              </li>
            </ul>
          </div>

          {/* Coluna 3: Empresa */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Empresa</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li className="flex items-start gap-2">
                <EnvelopeIcon className="h-5 w-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <a
                  href="mailto:contato@avertum.com.br"
                  className="hover:text-primary-400 transition-colors"
                >
                  contato@avertum.com.br
                </a>
              </li>
              <li className="flex items-start gap-2">
                <PhoneIcon className="h-5 w-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <a
                  href="tel:+5521986772563"
                  className="hover:text-primary-400 transition-colors"
                >
                  (21) 98677-2563
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPinIcon className="h-5 w-5 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Rua Dr. Mário Guimarães, 428 - Sala 702<br />
                  Centro, Nova Iguaçu - RJ
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Seção de links legais */}
        <div className="pt-6 border-t border-gray-800 flex flex-col md:flex-row justify-center items-center gap-4 text-sm text-gray-400">
          <button
            type="button"
            onClick={onPrivacyClick}
            className="hover:text-primary-400 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-400 rounded"
            aria-label="Abrir Política de Privacidade"
          >
            Política de Privacidade
          </button>
          <span className="hidden md:inline text-gray-600" aria-hidden="true">|</span>
          <button
            type="button"
            onClick={onTermsClick}
            className="hover:text-primary-400 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-400 rounded"
            aria-label="Abrir Termos de Uso"
          >
            Termos de Uso
          </button>
        </div>
      </div>
    </footer>
  )
}
