import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { authApi } from '../api'
import { ApiError } from '../api/client'
import { Button, ErrorBanner, Input, SuccessBanner } from '../components/ui'
import { AuthLayout } from './LoginPage'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      await authApi.requestPasswordReset(email.trim())
      setSuccess(
        'اگر حسابی با این ایمیل وجود داشته باشد، پیوند بازیابی ارسال شده است. صندوق ورودی و اسپم را بررسی کنید.',
      )
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ارسال پیوند بازیابی ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="بازیابی رمز عبور"
      subtitle="ایمیل حساب خود را وارد کنید تا پیوند بازنشانی برایتان ارسال شود"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error ? <ErrorBanner message={error} /> : null}
        {success ? <SuccessBanner message={success} /> : null}
        <Input
          label="ایمیل"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          dir="ltr"
          required
        />
        <Button type="submit" className="w-full" disabled={busy || Boolean(success)}>
          {busy ? 'در حال ارسال…' : success ? 'ارسال شد' : 'ارسال پیوند بازیابی'}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-soft">
        <Link to="/login" className="font-semibold text-sage hover:underline">
          بازگشت به ورود
        </Link>
      </p>
    </AuthLayout>
  )
}
