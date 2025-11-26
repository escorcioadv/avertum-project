interface AssigneeAvatarProps {
  assigneeName?: string
  size?: 'sm' | 'md' | 'lg'
}

export const AssigneeAvatar: React.FC<AssigneeAvatarProps> = ({
  assigneeName,
  size = 'sm'
}) => {
  if (!assigneeName) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <div className="h-5 w-5 rounded-full bg-gray-200 dark:bg-gray-700" />
        <span>Não atribuído</span>
      </div>
    )
  }

  const sizeClasses = {
    sm: 'h-5 w-5 text-[10px]',
    md: 'h-6 w-6 text-xs',
    lg: 'h-8 w-8 text-sm',
  }

  const initial = assigneeName.charAt(0).toUpperCase()

  return (
    <div
      className="flex items-center gap-1.5"
      role="group"
      aria-label={`Responsável: ${assigneeName}`}
    >
      <div
        className={`${sizeClasses[size]} bg-indigo-100 dark:bg-indigo-900 rounded-full flex items-center justify-center flex-shrink-0`}
      >
        <span className="font-medium text-indigo-600 dark:text-indigo-300">
          {initial}
        </span>
      </div>
      <span className="text-xs text-gray-700 dark:text-gray-300 truncate">
        {assigneeName}
      </span>
    </div>
  )
}
