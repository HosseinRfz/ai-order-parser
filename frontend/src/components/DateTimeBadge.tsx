import { useEffect, useState } from 'react'

const datePartsFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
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

  // روز هفته، چندم ماه، چه ماهی، چه سالی
  return `${parts.weekday}، ${parts.day} ${parts.month} ${parts.year}`
}

export function DateTimeBadge({ className = '' }: { className?: string }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div
      className={`fixed top-4 left-4 z-50 ${className}`}
      aria-live="polite"
      title="تاریخ و ساعت"
    >
      <div className="rounded-2xl border border-line/80 bg-panel/90 px-3.5 py-2.5 text-ink shadow-[0_12px_40px_rgba(11,31,36,0.14)] backdrop-blur dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
        <p className="text-sm font-bold tabular-nums tracking-wide" dir="ltr">
          {timeFormatter.format(now)}
        </p>
        <p className="mt-0.5 text-xs text-ink-soft">{formatPersianDate(now)}</p>
      </div>
    </div>
  )
}
