import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useOrg } from '../../context/OrgContext'
import { roleLabel } from '../../lib/format'
import { DateTimeBadge } from '../DateTimeBadge'
import { StorePicker } from '../StorePicker'
import { Button } from '../ui'

const links = [
  { to: '/', label: 'خلاصه', end: true },
  { to: '/orders', label: 'سفارش‌های ثبت‌شده' },
  { to: '/intake', label: 'ثبت سفارشات' },
  { to: '/products', label: 'محصولات' },
  { to: '/store', label: 'فروشگاه' },
  { to: '/account', label: 'حساب کاربری' },
]

export function AppShell() {
  const { user, logout } = useAuth()
  const { organizations, organization, role, setOrganizationId } = useOrg()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-white/10 bg-sidebar text-white backdrop-blur-xl lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-l lg:border-white/10">
        <div className="flex min-h-full flex-col px-4 py-4 sm:px-5 sm:py-6 lg:h-full">
          <div className="mb-4 flex items-center justify-between gap-3 lg:mb-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage text-sm font-extrabold">
                OP
              </div>
              <div className="min-w-0">
                <p className="text-lg font-extrabold tracking-tight">OrderParse</p>
                <p className="hidden text-xs text-white/55 sm:block">ورود هوشمند سفارش</p>
              </div>
            </div>
          </div>

          <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition lg:py-2.5 ${
                    isActive
                      ? 'bg-white/12 text-white'
                      : 'text-white/65 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto hidden space-y-4 pt-8 lg:block">
            <DateTimeBadge variant="sidebar" />

            {organizations.length > 0 ? (
              <div className="space-y-1.5">
                <span className="block text-xs text-white/50">فروشگاه فعال</span>
                <StorePicker
                  appearance="dark"
                  menuPlacement="up"
                  organizations={organizations}
                  value={organization?.id ?? ''}
                  onChange={setOrganizationId}
                />
                {role ? (
                  <span className="block text-xs text-white/55">{roleLabel[role]}</span>
                ) : null}
              </div>
            ) : (
              <Button
                variant="ghost"
                className="w-full !justify-start !text-white/80 hover:!bg-white/10"
                onClick={() => navigate('/store')}
              >
                + ایجاد فروشگاه
              </Button>
            )}

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-md">
              <p className="text-sm font-semibold">
                {user?.first_name || user?.username}
              </p>
              <p className="truncate text-xs text-white/50">{user?.email}</p>
              <Button
                variant="ghost"
                className="mt-3 w-full !text-white/80 hover:!bg-white/10"
                onClick={() => navigate('/account')}
              >
                تنظیمات حساب
              </Button>
              <Button
                variant="ghost"
                className="mt-1 w-full !text-white/80 hover:!bg-white/10"
                onClick={async () => {
                  await logout()
                  navigate('/login')
                }}
              >
                خروج
              </Button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2.5 shadow-[0_4px_16px_rgba(11,31,36,0.06)] backdrop-blur-xl dark:border-white/10 sm:gap-3 sm:px-4 sm:py-3 lg:hidden">
          <DateTimeBadge variant="header" className="shrink-0" />
          {organizations.length > 0 ? (
            <StorePicker
              className="flex-1"
              appearance="light"
              organizations={organizations}
              value={organization?.id ?? ''}
              onChange={setOrganizationId}
            />
          ) : (
            <Button variant="secondary" className="flex-1" onClick={() => navigate('/store')}>
              ایجاد فروشگاه
            </Button>
          )}
          <Button variant="secondary" className="shrink-0 px-3" onClick={() => navigate('/account')}>
            حساب
          </Button>
          <Button
            variant="secondary"
            className="shrink-0 px-3"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            خروج
          </Button>
        </header>

        <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-line bg-panel px-6 py-3 shadow-[0_4px_16px_rgba(11,31,36,0.06)] backdrop-blur-xl dark:border-white/10 lg:flex lg:px-8">
          <DateTimeBadge variant="header" className="shrink-0" />
          {organizations.length > 0 ? (
            <div className="flex min-w-0 items-center gap-3">
              {role ? (
                <span className="hidden text-xs text-ink-soft xl:inline">{roleLabel[role]}</span>
              ) : null}
              <StorePicker
                className="w-72 max-w-full"
                appearance="light"
                organizations={organizations}
                value={organization?.id ?? ''}
                onChange={setOrganizationId}
              />
            </div>
          ) : (
            <Button variant="secondary" onClick={() => navigate('/store')}>
              ایجاد فروشگاه
            </Button>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 overflow-x-hidden px-4 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
