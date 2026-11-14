import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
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
      <p className="mt-5 text-center text-sm text-ink-soft">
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
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-sage/10 blur-3xl" />
        <div className="absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-amber/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.28]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(24,32,39,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(24,32,39,0.035) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="hidden lg:block">
          <p className="mb-4 text-sm font-semibold tracking-[0.2em] text-sage">ORDERPARSE</p>
          <h1 className="max-w-xl text-5xl font-extrabold leading-[1.15] text-ink">
            سفارشات خود را هوشمند مدیریت کنید
          </h1>
        </div>

        <div className="rounded-[28px] border border-line/80 bg-panel/90 p-6 shadow-[0_30px_80px_rgba(11,31,36,0.08)] backdrop-blur dark:shadow-[0_30px_80px_rgba(0,0,0,0.35)] sm:p-8">
          <div className="mb-6 lg:hidden">
            <p className="text-sm font-bold text-sage">OrderParse</p>
          </div>
          <h2 className="text-2xl font-extrabold text-ink">{title}</h2>
          <p className="mt-2 text-sm leading-7 text-ink-soft">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}
