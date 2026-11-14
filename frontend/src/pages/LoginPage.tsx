import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { DateTimeBadge } from '../components/DateTimeBadge'
import { Button, ErrorBanner, Input } from '../components/ui'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ورود ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="ورود به OrderParse"
      subtitle="سفارش‌های متنی، تصویری و CSV را به پیش‌نویس ساخت‌یافته تبدیل کنید"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}
        <Input
          label="نام کاربری"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />
        <Input
          label="رمز عبور"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'در حال ورود…' : 'ورود'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/forgot-password" className="font-semibold text-sage hover:underline">
          رمز عبور را فراموش کرده‌اید؟
        </Link>
      </p>
      <p className="mt-3 text-center text-sm text-ink-soft">
        حساب ندارید؟{' '}
        <Link to="/register" className="font-semibold text-sage hover:underline">
          ثبت‌نام
        </Link>
      </p>
    </AuthLayout>
  )
}

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#7f9e94]/28 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-[#9aafa4]/26 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.22]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(40,55,50,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(40,55,50,0.04) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="relative flex min-h-screen items-center justify-center px-4 pt-10 pb-28">
        <div className="w-full max-w-[18.5rem] -translate-y-8 sm:max-w-sm">
          <DateTimeBadge variant="auth" />
          <div className="rounded-2xl border border-line bg-panel p-4 shadow-[0_20px_50px_rgba(11,31,36,0.1)] backdrop-blur-xl dark:border-white/10 dark:shadow-[0_20px_50px_rgba(0,0,0,0.35)] sm:p-5">
          <p className="mb-3 text-xs font-bold text-sage sm:text-sm">OrderParse</p>
          <h2 className="text-xl font-extrabold text-ink sm:text-2xl">{title}</h2>
          <p className="mt-1.5 text-xs leading-6 text-ink-soft sm:text-sm sm:leading-7">{subtitle}</p>
          <div className="mt-4 sm:mt-5">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
