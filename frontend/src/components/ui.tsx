import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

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
      'bg-panel text-ink border border-line hover:border-sage/40 hover:bg-mist',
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
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      {label ? <span className="text-sm font-medium text-ink-soft">{label}</span> : null}
      <input
        className="w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-sage focus:ring-4 focus:ring-sage/15"
        {...props}
      />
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
    <label className={`block space-y-1.5 ${className}`}>
      {label ? <span className="text-sm font-medium text-ink-soft">{label}</span> : null}
      <textarea
        className="w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-sage focus:ring-4 focus:ring-sage/15"
        {...props}
      />
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
  )
}

export function Select({
  label,
  error,
  children,
  className = '',
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className={`block space-y-1.5 ${className}`}>
      {label ? <span className="text-sm font-medium text-ink-soft">{label}</span> : null}
      <select
        className="w-full rounded-xl border border-line bg-panel px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-sage focus:ring-4 focus:ring-sage/15"
        {...props}
      >
        {children}
      </select>
      {error ? <span className="block text-xs text-danger">{error}</span> : null}
    </label>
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
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink-soft/80">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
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
      className={`rounded-2xl border border-line/80 bg-panel/90 p-5 shadow-[0_10px_40px_rgba(11,31,36,0.04)] backdrop-blur dark:shadow-[0_10px_40px_rgba(0,0,0,0.25)] ${className}`}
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
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-line bg-panel p-5 shadow-2xl">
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
