interface TypingIndicatorProps {
  userName?: string
}

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ userName = 'Paciente' }) => {
  return (
    <div className="flex justify-start">
      <div className="flex gap-2 max-w-[70%]">
        <div className="flex-shrink-0 h-8 w-8 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center">
          <span className="text-xs">✍️</span>
        </div>
        <div className="rounded-lg px-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-1">
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {userName} está digitando...
          </p>
        </div>
      </div>
    </div>
  )
}
