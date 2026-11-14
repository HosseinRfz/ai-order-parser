import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useOrg } from '../../context/OrgContext'
import { roleLabel } from '../../lib/format'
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
      <aside className="border-b border-line/70 bg-sidebar text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-l lg:border-white/10">
        <div className="flex min-h-full flex-col px-5 py-6 lg:h-full">
          <div className="mb-8">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-sage text-sm font-extrabold">
                OP
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-tight">OrderParse</p>
                <p className="text-xs text-white/55">ورود هوشمند سفارش</p>
              </div>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${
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
            {organizations.length > 0 ? (
              <label className="block space-y-1.5">
                <span className="text-xs text-white/50">فروشگاه فعال</span>
                <select
                  className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 text-sm text-white outline-none"
                  value={organization?.id ?? ''}
                  onChange={(e) => setOrganizationId(Number(e.target.value))}
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id} className="bg-sidebar text-white">
                      {org.name}
                    </option>
                  ))}
                </select>
                {role ? (
                  <span className="block text-xs text-white/55">{roleLabel[role]}</span>
                ) : null}
              </label>
            ) : (
              <Button
                variant="ghost"
                className="w-full !justify-start !text-white/80 hover:!bg-white/10"
                onClick={() => navigate('/store')}
              >
                + ایجاد فروشگاه
              </Button>
            )}

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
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
        <header className="flex items-center justify-between gap-3 border-b border-line/70 bg-panel/70 px-4 py-3 backdrop-blur lg:hidden">
          {organizations.length > 0 ? (
            <select
              className="min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink"
              value={organization?.id ?? ''}
              onChange={(e) => setOrganizationId(Number(e.target.value))}
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          ) : (
            <Button variant="secondary" className="flex-1" onClick={() => navigate('/store')}>
              ایجاد فروشگاه
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            خروج
          </Button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
