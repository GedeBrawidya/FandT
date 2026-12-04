interface FandtLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  withText?: boolean
  className?: string
  textClassName?: string
}

export function FandtLogo({
  size = 'md',
  withText = false,
  className = '',
  textClassName = '',
}: FandtLogoProps) {
  const iconSizes = {
    sm: 'h-7 w-7 rounded-lg p-1',
    md: 'h-10 w-10 rounded-2xl p-1.5',
    lg: 'h-14 w-14 rounded-[20px] p-2',
    xl: 'h-16 w-16 rounded-[22px] p-2',
  }

  const textSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
    xl: 'text-4xl',
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className={`${iconSizes[size]} shrink-0 bg-[#FAF7F2] shadow-[0_4px_12px_rgba(30,22,12,0.08)] border border-stone-200/80 dark:border-white/15 flex items-center justify-center transition-transform hover:scale-105 overflow-hidden`}
      >
        <img
          src="/fandt-icon.png"
          alt="FandT Logo"
          className="h-full w-full object-contain"
        />
      </div>

      {withText && (
        <div className="flex flex-col leading-none">
          <span
            className={`font-black tracking-tighter text-stone-900 dark:text-stone-100 ${textSizes[size]} ${textClassName}`}
          >
            FandT
          </span>
          <span className="text-[9.5px] font-bold uppercase tracking-widest text-stone-400 dark:text-stone-500 mt-0.5">
            Personal Workspace
          </span>
        </div>
      )}
    </div>
  )
}
