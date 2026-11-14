import { useEffect, useState } from 'react'

const datePartsFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('fa-IR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function formatPersianDate(date: Date) {
  const parts = Object.fromEntries(
    datePartsFormatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  ) as Record<string, string>

  return `${parts.weekday}، ${parts.day} ${parts.month} ${parts.year}`
}

export function DateTimeBadge({
  variant = 'panel',
  className = '',
}: {
  variant?: 'panel' | 'sidebar' | 'header' | 'auth'
  className?: string
}) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  if (variant === 'sidebar') {
    return (
      <div className={`rounded-xl border border-white/10 bg-white/5 px-3 py-2 ${className}`} aria-live="polite">
        <p className="text-sm font-bold tabular-nums text-white" dir="ltr">
          {timeFormatter.format(now)}
        </p>
        <p className="mt-0.5 text-[11px] leading-5 text-white/55">{formatPersianDate(now)}</p>
      </div>
    )
  }

  if (variant === 'header') {
    return (
      <div className={`min-w-0 text-left ${className}`} aria-live="polite" title={formatPersianDate(now)}>
        <p className="text-xs font-bold tabular-nums text-ink" dir="ltr">
          {timeFormatter.format(now)}
        </p>
        <p className="truncate text-[10px] text-ink-soft">{shortDateFormatter.format(now)}</p>
      </div>
    )
  }

  if (variant === 'auth') {
    return (
      <div className={`mb-4 text-center ${className}`} aria-live="polite">
        <p className="text-sm font-bold tabular-nums text-ink" dir="ltr">
          {timeFormatter.format(now)}
        </p>
        <p className="mt-0.5 text-xs text-ink-soft">{formatPersianDate(now)}</p>
      </div>
    )
  }

  return (
    <div className={`rounded-xl border border-line/80 bg-panel/90 px-3 py-2 ${className}`} aria-live="polite">
      <p className="text-sm font-bold tabular-nums text-ink" dir="ltr">
        {timeFormatter.format(now)}
      </p>
      <p className="mt-0.5 text-xs text-ink-soft">{formatPersianDate(now)}</p>
    </div>
  )
}
