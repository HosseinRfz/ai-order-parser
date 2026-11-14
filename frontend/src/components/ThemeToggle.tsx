import { useTheme } from '../context/ThemeContext'

function SunIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.56 1.56M17.51 17.51l1.56 1.56M2 12h2.2M19.8 12H22M4.93 19.07l1.56-1.56M17.51 6.49l1.56-1.56" />
    </svg>
  )
}

function MoonIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20.5 14.3A7.8 7.8 0 0 1 9.7 3.5 8.5 8.5 0 1 0 20.5 14.3z" />
    </svg>
  )
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { preference, isDark, setPreference } = useTheme()

  const lightActive = preference === 'light'
  const darkActive = preference === 'dark'
  const systemActive = preference === 'system'

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 ${className}`}
      role="group"
      aria-label="تم نمایش"
      title={
        systemActive
          ? 'تم: مطابق سیستم'
          : lightActive
            ? 'تم: روشن'
            : 'تم: تاریک'
      }
    >
      <div className="flex items-center gap-0.5 rounded-full border border-line/80 bg-panel/90 p-1 shadow-[0_12px_40px_rgba(11,31,36,0.14)] backdrop-blur dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
        <button
          type="button"
          onClick={() => setPreference(lightActive ? 'system' : 'light')}
          className={`grid h-10 w-10 place-items-center rounded-full transition ${
            lightActive
              ? 'bg-sage text-white'
              : systemActive && !isDark
                ? 'text-amber ring-1 ring-amber/40'
                : 'text-ink-soft hover:bg-mist hover:text-ink'
          }`}
          aria-label="حالت روشن"
          aria-pressed={lightActive}
        >
          <SunIcon className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setPreference(darkActive ? 'system' : 'dark')}
          className={`grid h-10 w-10 place-items-center rounded-full transition ${
            darkActive
              ? 'bg-sage text-white'
              : systemActive && isDark
                ? 'text-ink ring-1 ring-line'
                : 'text-ink-soft hover:bg-mist hover:text-ink'
          }`}
          aria-label="حالت تاریک"
          aria-pressed={darkActive}
        >
          <MoonIcon className="h-5 w-5" />
        </button>
      </div>
    </div>
  )
}
