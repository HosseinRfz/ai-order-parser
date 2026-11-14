import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

function EyeIcon({ className = '' }: { className?: string }) {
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
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon({ className = '' }: { className?: string }) {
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
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2.8 2.8 0 0 0 3.9 3.9" />
      <path d="M9.9 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.4 17.4 0 0 1-3.2 4.4" />
      <path d="M6.1 6.1C3.9 7.7 2 12 2 12s3.5 7 10 7a10.4 10.4 0 0 0 4.4-1" />
    </svg>
  )
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}) {
  const styles = {
    primary:
      'bg-sage text-white hover:bg-sage-bright shadow-[0_8px_20px_rgba(31,111,102,0.25)]',
    secondary:
      'bg-panel/60 text-ink border border-white/35 backdrop-blur-md hover:border-sage/40 hover:bg-mist dark:border-white/10',
    ghost: 'bg-transparent text-ink-soft hover:bg-mist',
    danger: 'bg-danger text-white hover:opacity-90',
  }[variant]

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  )
}

export function Input({
  label,
  error,
  className = '',
  type,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword ? (visible ? 'text' : 'password') : type

  return (
    <label className={`mx-auto block w-full max-w-[17.5rem] space-y-1.5 sm:mx-0 sm:max-w-none ${className}`}>
      {label ? <span className="text-sm font-medium text-ink-soft">{label}</span> : null}
      <span className="relative block">
        <input
          type={inputType}
          className={`w-full rounded-xl border border-white/35 bg-panel/50 px-3 py-2 text-sm text-ink outline-none backdrop-blur-md transition focus:border-sage focus:ring-4 focus:ring-sage/15 dark:border-white/10 sm:px-3.5 sm:py-2.5 ${
            isPassword ? 'pe-11' : ''
          }`}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            tabIndex={-1}
            className="absolute end-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-soft transition hover:bg-mist hover:text-ink"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
            title={visible ? 'پنهان کردن' : 'نمایش'}
          >
            {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
          </button>
        ) : null}
      </span>
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  )
}

export function Textarea({
  label,
  error,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }) {
  return (
    <label className={`mx-auto block w-full max-w-[17.5rem] space-y-1.5 sm:mx-0 sm:max-w-none ${className}`}>
      {label ? <span className="text-sm font-medium text-ink-soft">{label}</span> : null}
      <textarea
        className="w-full rounded-xl border border-white/35 bg-panel/50 px-3 py-2 text-sm text-ink outline-none backdrop-blur-md transition focus:border-sage focus:ring-4 focus:ring-sage/15 dark:border-white/10 sm:px-3.5 sm:py-2.5"
        {...props}
      />
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  )
}

type OptionProps = { value?: string | number; children?: ReactNode; disabled?: boolean }

function collectSelectOptions(children: ReactNode) {
  const options: { value: string; label: string; disabled?: boolean }[] = []
  Children.forEach(children, (child) => {
    if (!isValidElement(child) || child.type !== 'option') return
    const el = child as ReactElement<OptionProps>
    options.push({
      value: String(el.props.value ?? ''),
      label: String(el.props.children ?? ''),
      disabled: el.props.disabled,
    })
  })
  return options
}

export function Select({
  label,
  error,
  children,
  className = '',
  value,
  onChange,
  disabled,
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const options = collectSelectOptions(children)
  const current = String(value ?? '')
  const selected = options.find((option) => option.value === current)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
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

  function pick(next: string) {
    setOpen(false)
    if (!onChange) return
    onChange({
      target: { value: next },
      currentTarget: { value: next },
    } as ChangeEvent<HTMLSelectElement>)
  }

  return (
    <div className={`mx-auto block w-full max-w-[17.5rem] space-y-1.5 sm:mx-0 sm:max-w-none ${className}`}>
      {label ? <span className="block text-sm font-medium text-ink-soft">{label}</span> : null}
      <div ref={rootRef} className="relative">
        <button
          type="button"
          disabled={disabled}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/40 bg-panel/65 px-3 py-2 text-sm text-ink shadow-[0_8px_24px_rgba(11,31,36,0.06)] outline-none backdrop-blur-xl transition hover:bg-panel/80 focus:border-sage focus:ring-4 focus:ring-sage/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 sm:px-3.5 sm:py-2.5"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
        >
          <span className="min-w-0 truncate text-right">{selected?.label || 'انتخاب کنید'}</span>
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
            className="absolute inset-x-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-2xl border border-white/40 bg-panel/85 text-ink shadow-[0_24px_60px_rgba(11,31,36,0.16)] backdrop-blur-xl dark:border-white/10 dark:bg-[#171c21]/92 dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
          >
            <div className="max-h-64 overflow-y-auto p-1.5">
              {options.map((option) => {
                const active = option.value === current
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={option.disabled}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      active
                        ? 'bg-sage/15 font-medium text-sage'
                        : 'text-ink-soft hover:bg-mist/80 hover:text-ink'
                    }`}
                    onClick={() => pick(option.value)}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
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
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'success' | 'warn' | 'danger' | 'info'
}) {
  const styles = {
    neutral: 'bg-mist-deep text-ink-soft',
    success: 'bg-sage/10 text-sage',
    warn: 'bg-amber-soft/60 text-ink',
    danger: 'bg-danger/10 text-danger',
    info: 'bg-mist-deep text-ink-soft',
  }[tone]

  return (
    <span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${styles}`}>
      {children}
    </span>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm leading-6 text-ink-soft/80">{subtitle}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap gap-2 sm:justify-end">{actions}</div>
      ) : null}
    </div>
  )
}

export function Panel({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-2xl border border-white/40 bg-panel/70 p-3 shadow-[0_12px_40px_rgba(11,31,36,0.06)] backdrop-blur-xl dark:border-white/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.35)] sm:p-5 ${className}`}
    >
      {children}
    </section>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-mist text-2xl text-sage">◇</div>
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {description ? <p className="max-w-md text-sm text-ink-soft/80">{description}</p> : null}
      {action}
    </div>
  )
}

export function Spinner({ label = 'در حال بارگذاری…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-ink-soft">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-sage/30 border-t-sage" />
      {label}
    </div>
  )
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
      {message}
    </div>
  )
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-sage/25 bg-sage/10 px-4 py-3 text-sm font-medium text-sage"
    >
      {message}
    </div>
  )
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-ink/45 backdrop-blur-sm"
        aria-label="بستن"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-white/40 bg-panel/70 p-5 shadow-2xl backdrop-blur-xl dark:border-white/10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-ink-soft hover:bg-mist"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
