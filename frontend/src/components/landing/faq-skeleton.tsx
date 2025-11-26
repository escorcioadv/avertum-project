export const FaqSkeleton: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto py-16 sm:py-20 md:py-24 px-4 sm:px-6 bg-gray-50" role="status" aria-label="Carregando seção de perguntas frequentes">
      {/* Heading Skeleton */}
      <div className="text-center mb-10 sm:mb-12 md:mb-14">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1">
          <div className="h-4 w-4 rounded-full bg-gray-200 animate-pulse"></div>
          <div className="h-3 w-32 bg-gray-200 rounded animate-pulse"></div>
        </div>
        <div className="h-10 sm:h-12 lg:h-14 bg-gray-200 rounded-lg max-w-2xl mx-auto mb-4 animate-pulse"></div>
        <div className="h-6 sm:h-7 bg-gray-200 rounded-lg max-w-xl mx-auto animate-pulse"></div>
      </div>

      {/* FAQ Items Skeleton */}
      <div className="space-y-5">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="rounded-3xl border border-gray-200 ring-1 ring-gray-200 bg-white p-6 sm:p-8 animate-pulse"
          >
            <div className="flex items-start justify-between gap-6">
              <div className="h-6 sm:h-7 bg-gray-200 rounded flex-1"></div>
              <div className="h-8 w-8 rounded-full bg-gray-200 shrink-0"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
