import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../api'
import { ApiError, clearTokens, getRefreshToken } from '../api/client'
import { useAuth } from '../context/AuthContext'
import {
  Button,
  ErrorBanner,
  Input,
  PageHeader,
  Panel,
  SuccessBanner,
} from '../components/ui'

function formatDeleteAccountError(err: unknown): string {
  if (!(err instanceof ApiError)) return 'حذف حساب ناموفق بود.'

  const message = err.message || ''
  const soleOwnerMatch = message.match(
    /only owner of these stores.*?first:\s*(.+?)\.?$/i,
  )
  if (soleOwnerMatch || /only owner/i.test(message)) {
    const stores = (soleOwnerMatch?.[1] || '').replace(/\.$/, '').trim()
    return stores
      ? `شما تنها مالک این فروشگاه‌ها هستید. ابتدا آن‌ها را از صفحه فروشگاه حذف کنید یا مالکیت را واگذار کنید: ${stores}.`
      : 'شما تنها مالک یک یا چند فروشگاه هستید. ابتدا آن‌ها را از صفحه فروشگاه حذف کنید یا مالکیت را واگذار کنید.'
  }

  if (/password is incorrect/i.test(message)) {
    return 'رمز عبور اشتباه است.'
  }

  return message || 'حذف حساب ناموفق بود.'
}

export function AccountPage() {
  const { user, refreshUser } = useAuth()
  const navigate = useNavigate()

  const [profile, setProfile] = useState({
    first_name: '',
    last_name: '',
    email: '',
  })
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const profileTimer = useRef<number | null>(null)
  const passwordTimer = useRef<number | null>(null)

  useEffect(() => {
    if (!user) return
    setProfile({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
    })
  }, [user])

  useEffect(() => {
    return () => {
      if (profileTimer.current) window.clearTimeout(profileTimer.current)
      if (passwordTimer.current) window.clearTimeout(passwordTimer.current)
    }
  }, [])

  function flash(
    setter: (value: string) => void,
    message: string,
    timerRef: { current: number | null },
  ) {
    setter(message)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setter(''), 3500)
  }

  async function onSaveProfile(e: FormEvent) {
    e.preventDefault()
    setProfileError('')
    setProfileSuccess('')
    setSavingProfile(true)
    try {
      await authApi.updateMe({
        first_name: profile.first_name.trim(),
        last_name: profile.last_name.trim(),
        email: profile.email.trim(),
      })
      await refreshUser()
      flash(setProfileSuccess, 'مشخصات حساب ذخیره شد.', profileTimer)
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'ذخیره مشخصات ناموفق بود.')
    } finally {
      setSavingProfile(false)
    }
  }

  async function onChangePassword(e: FormEvent) {
    e.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (passwords.new_password.length < 8) {
      setPasswordError('رمز عبور جدید باید حداقل ۸ کاراکتر باشد.')
      return
    }
    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordError('تکرار رمز عبور با رمز جدید یکسان نیست.')
      return
    }

    setSavingPassword(true)
    try {
      await authApi.updateMe({
        current_password: passwords.current_password,
        new_password: passwords.new_password,
      })
      setPasswords({ current_password: '', new_password: '', confirm_password: '' })
      flash(setPasswordSuccess, 'رمز عبور با موفقیت تغییر کرد.', passwordTimer)
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : 'تغییر رمز عبور ناموفق بود.')
    } finally {
      setSavingPassword(false)
    }
  }

  async function onDeleteAccount() {
    const ok = window.confirm(
      'حساب کاربری برای همیشه حذف شود؟ اگر تنها مالک فروشگاهی باشید، ابتدا آن فروشگاه را حذف یا مالکیت را واگذار کنید.',
    )
    if (!ok) return

    setDeleteError('')
    setDeleting(true)
    try {
      await authApi.deleteMe({
        password: deletePassword,
        refresh: getRefreshToken() || undefined,
      })
      clearTokens()
      navigate('/login', { replace: true })
      window.location.reload()
    } catch (err) {
      setDeleteError(formatDeleteAccountError(err))
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="حساب کاربری"
        subtitle="مشخصات شخصی را ویرایش کنید یا حساب را حذف کنید"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <h2 className="mb-4 text-lg font-bold">اطلاعات شخصی</h2>
          <form className="space-y-4" onSubmit={onSaveProfile}>
            {profileError ? <ErrorBanner message={profileError} /> : null}
            {profileSuccess ? <SuccessBanner message={profileSuccess} /> : null}
            <Input label="نام کاربری" value={user?.username || ''} disabled dir="ltr" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="نام"
                value={profile.first_name}
                onChange={(e) => {
                  setProfileSuccess('')
                  setProfile((p) => ({ ...p, first_name: e.target.value }))
                }}
              />
              <Input
                label="نام خانوادگی"
                value={profile.last_name}
                onChange={(e) => {
                  setProfileSuccess('')
                  setProfile((p) => ({ ...p, last_name: e.target.value }))
                }}
              />
            </div>
            <Input
              label="ایمیل"
              type="email"
              value={profile.email}
              onChange={(e) => {
                setProfileSuccess('')
                setProfile((p) => ({ ...p, email: e.target.value }))
              }}
              dir="ltr"
            />
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? 'در حال ذخیره…' : profileSuccess ? 'ذخیره شد' : 'ذخیره مشخصات'}
            </Button>
          </form>
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">تغییر رمز عبور</h2>
          <form className="space-y-4" onSubmit={onChangePassword}>
            {passwordError ? <ErrorBanner message={passwordError} /> : null}
            {passwordSuccess ? <SuccessBanner message={passwordSuccess} /> : null}
            <Input
              label="رمز عبور فعلی"
              type="password"
              value={passwords.current_password}
              onChange={(e) =>
                setPasswords((p) => ({ ...p, current_password: e.target.value }))
              }
              autoComplete="current-password"
              required
            />
            <Input
              label="رمز عبور جدید"
              type="password"
              value={passwords.new_password}
              onChange={(e) => setPasswords((p) => ({ ...p, new_password: e.target.value }))}
              autoComplete="new-password"
              minLength={8}
              required
            />
            <Input
              label="تکرار رمز عبور جدید"
              type="password"
              value={passwords.confirm_password}
              onChange={(e) =>
                setPasswords((p) => ({ ...p, confirm_password: e.target.value }))
              }
              autoComplete="new-password"
              minLength={8}
              required
            />
            <Button type="submit" disabled={savingPassword}>
              {savingPassword
                ? 'در حال ذخیره…'
                : passwordSuccess
                  ? 'تغییر کرد'
                  : 'تغییر رمز عبور'}
            </Button>
          </form>
        </Panel>
      </div>

      <Panel className="mt-6 border-danger/25">
        <h2 className="text-lg font-bold text-danger">حذف حساب کاربری</h2>
        <p className="mt-2 text-sm leading-7 text-ink-soft">
          با حذف حساب، دسترسی شما به همه فروشگاه‌ها قطع می‌شود. اگر تنها مالک یک فروشگاه باشید،
          ابتدا آن فروشگاه را از صفحه فروشگاه حذف کنید.
        </p>
        {deleteError ? (
          <div className="mt-3">
            <ErrorBanner message={deleteError} />
          </div>
        ) : null}
        <div className="mt-4 max-w-sm space-y-3">
          <Input
            label="رمز عبور برای تأیید"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoComplete="current-password"
            required
          />
          <Button
            type="button"
            variant="danger"
            disabled={deleting || !deletePassword}
            onClick={onDeleteAccount}
          >
            {deleting ? 'در حال حذف…' : 'حذف حساب کاربری'}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
