import { useEffect, useId, useRef, useState } from 'react'
import type { Organization } from '../types'

export function StorePicker({
  organizations,
  value,
  onChange,
  appearance = 'light',
  menuPlacement = 'down',
  className = '',
}: {
  organizations: Organization[]
  value: number | ''
  onChange: (id: number) => void
  appearance?: 'light' | 'dark'
  menuPlacement?: 'up' | 'down'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selected = organizations.find((org) => org.id === value)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const isDark = appearance === 'dark'
  const triggerClass = isDark
    ? 'border-white/20 bg-white/10 text-white shadow-[0_8px_24px_rgba(0,0,0,0.2)] backdrop-blur-xl hover:bg-white/16'
    : 'border-line bg-field text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_1px_2px_rgba(11,31,36,0.06)] hover:bg-mist dark:border-white/15 dark:bg-field dark:hover:bg-white/10'
  const menuClass = isDark
    ? 'border-white/20 bg-[#12181e]/72 text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl'
    : 'border-line bg-field text-ink shadow-[0_18px_40px_rgba(11,31,36,0.14)] dark:border-white/15 dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)]'
  const optionIdle = isDark
    ? 'text-white/75 hover:bg-white/10 hover:text-white'
    : 'text-ink-soft hover:bg-mist/80 hover:text-ink'
  const optionActive = isDark
    ? 'bg-sage/30 text-leaf'
    : 'bg-sage/15 text-sage'

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        className={`flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${triggerClass}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="min-w-0 truncate text-right">
          {selected?.name || 'انتخاب فروشگاه'}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 opacity-70 transition ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path d="M5 7.5L10 12.5L15 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div
          id={listId}
          role="listbox"
          className={`absolute inset-x-0 z-[60] overflow-hidden rounded-2xl border backdrop-blur-xl ${
            menuPlacement === 'up'
              ? 'bottom-[calc(100%+0.4rem)]'
              : 'top-[calc(100%+0.4rem)]'
          } ${menuClass}`}
        >
          <div className="max-h-64 overflow-y-auto p-1.5">
            {organizations.map((org) => {
              const active = org.id === value
              return (
                <button
                  key={org.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-sm transition ${
                    active ? optionActive : optionIdle
                  }`}
                  onClick={() => {
                    onChange(org.id)
                    setOpen(false)
                  }}
                >
                  <span className="min-w-0 truncate font-medium">{org.name}</span>
                  {active ? (
                    <span className="shrink-0 text-[11px] font-semibold opacity-80">فعال</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
