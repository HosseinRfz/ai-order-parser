import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Button, ErrorBanner, Input } from '../components/ui'
import { AuthLayout } from './LoginPage'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await register(form)
      navigate('/')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ثبت‌نام ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="ساخت حساب جدید"
      subtitle="پس از ثبت‌نام می‌توانید فروشگاه بسازید یا به فروشگاه موجود دعوت شوید"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="نام"
            value={form.first_name}
            onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
          />
          <Input
            label="نام خانوادگی"
            value={form.last_name}
            onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
          />
        </div>
        <Input
          label="نام کاربری"
          value={form.username}
          onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
          required
        />
        <Input
          label="ایمیل"
          type="email"
          value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
          required
        />
        <Input
          label="رمز عبور (حداقل ۸ کاراکتر)"
          type="password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          minLength={8}
          required
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'در حال ثبت‌نام…' : 'ثبت‌نام و ادامه'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-soft">
        قبلاً ثبت‌نام کرده‌اید؟{' '}
        <Link to="/login" className="font-semibold text-sage hover:underline">
          ورود
        </Link>
      </p>
    </AuthLayout>
  )
}
