export const ContactSkeleton: React.FC = () => {
  return (
    <footer className="bg-gray-900 border-gray-800 border-t w-full relative overflow-hidden" role="status" aria-label="Carregando seção de contato">
      {/* Background layers */}
      <div className="absolute inset-0 bg-gradient-to-br from-gray-800/40 via-gray-900/60 to-black/80"></div>
      <div className="absolute inset-0 opacity-20" style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
        backgroundSize: '20px 20px'
      }}></div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Grid com 3 colunas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          {/* Coluna 1: Logo */}
          <div className="flex flex-col items-start space-y-4">
            <div className="h-8 w-32 bg-gray-700 rounded animate-pulse"></div>
            <div className="h-4 w-48 bg-gray-700 rounded animate-pulse"></div>
          </div>

          {/* Coluna 2: Produto */}
          <div className="space-y-3">
            <div className="h-5 w-20 bg-gray-700 rounded animate-pulse mb-4"></div>
            <div className="h-4 w-32 bg-gray-700 rounded animate-pulse"></div>
            <div className="h-4 w-28 bg-gray-700 rounded animate-pulse"></div>
          </div>

          {/* Coluna 3: Empresa */}
          <div className="space-y-3">
            <div className="h-5 w-24 bg-gray-700 rounded animate-pulse mb-4"></div>
            <div className="flex items-start gap-2">
              <div className="h-5 w-5 bg-gray-700 rounded animate-pulse"></div>
              <div className="h-4 w-40 bg-gray-700 rounded animate-pulse"></div>
            </div>
            <div className="flex items-start gap-2">
              <div className="h-5 w-5 bg-gray-700 rounded animate-pulse"></div>
              <div className="h-4 w-32 bg-gray-700 rounded animate-pulse"></div>
            </div>
            <div className="flex items-start gap-2">
              <div className="h-5 w-5 bg-gray-700 rounded animate-pulse"></div>
              <div className="h-4 w-48 bg-gray-700 rounded animate-pulse"></div>
            </div>
          </div>
        </div>

        {/* Links legais */}
        <div className="pt-6 border-t border-gray-800 flex flex-col md:flex-row justify-center items-center gap-4">
          <div className="h-4 w-36 bg-gray-700 rounded animate-pulse"></div>
          <div className="h-4 w-24 bg-gray-700 rounded animate-pulse"></div>
        </div>
      </div>
    </footer>
  )
}
