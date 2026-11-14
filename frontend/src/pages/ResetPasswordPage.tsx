import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { authApi } from '../api'
import { ApiError } from '../api/client'
import { Button, ErrorBanner, Input, SuccessBanner } from '../components/ui'
import { AuthLayout } from './LoginPage'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const uid = params.get('uid') || ''
  const token = params.get('token') || ''
  const linkValid = Boolean(uid && token)

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  const missingLinkMessage = useMemo(
    () =>
      linkValid
        ? ''
        : 'پیوند بازیابی نامعتبر است. دوباره از صفحه فراموشی رمز درخواست دهید.',
    [linkValid],
  )

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!linkValid) {
      setError(missingLinkMessage)
      return
    }
    if (password.length < 8) {
      setError('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.')
      return
    }
    if (password !== confirm) {
      setError('تکرار رمز عبور با رمز جدید یکسان نیست.')
      return
    }

    setBusy(true)
    try {
      await authApi.confirmPasswordReset({
        uid,
        token,
        new_password: password,
        confirm_password: confirm,
      })
      setSuccess('رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.')
      window.setTimeout(() => navigate('/login', { replace: true }), 1600)
    } catch (err) {
      const raw = err instanceof ApiError ? err.message : ''
      setError(
        /invalid or expired/i.test(raw)
          ? 'پیوند بازیابی نامعتبر یا منقضی شده است. دوباره درخواست دهید.'
          : raw || 'بازنشانی رمز عبور ناموفق بود. پیوند ممکن است منقضی شده باشد.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="رمز عبور جدید"
      subtitle="رمز جدید حساب خود را تعیین کنید"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {missingLinkMessage && !error ? <ErrorBanner message={missingLinkMessage} /> : null}
        {error ? <ErrorBanner message={error} /> : null}
        {success ? <SuccessBanner message={success} /> : null}
        <Input
          label="رمز عبور جدید"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          disabled={!linkValid || Boolean(success)}
        />
        <Input
          label="تکرار رمز عبور جدید"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          disabled={!linkValid || Boolean(success)}
        />
        <Button
          type="submit"
          className="w-full"
          disabled={!linkValid || busy || Boolean(success)}
        >
          {busy ? 'در حال ذخیره…' : success ? 'انجام شد' : 'ذخیره رمز جدید'}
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
