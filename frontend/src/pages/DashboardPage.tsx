import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { orderApi, productApi } from '../api'
import { useOrg } from '../context/OrgContext'
import {
  formatDate,
  formatMoney,
  formatUserName,
  orderStatusLabel,
  sourceLabel,
  toFaDigits,
} from '../lib/format'
import { Badge, Button, EmptyState, PageHeader, Panel, Spinner } from '../components/ui'

export function DashboardPage() {
  const { organization } = useOrg()
  const orgId = organization?.id
  const ordersQuery = useQuery({
    queryKey: ['orders', orgId],
    queryFn: () => orderApi.list(orgId!),
    enabled: Boolean(orgId),
  })
  const productsQuery = useQuery({
    queryKey: ['products', orgId],
    queryFn: () => productApi.list(orgId!),
    enabled: Boolean(orgId),
  })

  const orgOrders = useMemo(() => ordersQuery.data ?? [], [ordersQuery.data])
  const orgProducts = useMemo(() => productsQuery.data ?? [], [productsQuery.data])

  const drafts = orgOrders.filter((o) => o.status === 'DRAFT').length
  const confirmed = orgOrders.filter((o) => o.status === 'CONFIRMED').length
  const recent = [...orgOrders]
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .slice(0, 6)

  if (!organization) {
    return (
      <div>
        <PageHeader title="داشبورد" subtitle="برای شروع، یک فروشگاه بسازید یا به فروشگاهی دعوت شوید" />
        <Panel>
          <EmptyState
            title="هنوز فروشگاهی ندارید"
            description="فروشگاه خود را بسازید تا بتوانید سفارش و محصول ثبت کنید. اگر مالک فروشگاهی هستید، می‌توانید دیگران را به‌عنوان مدیر اضافه کنید."
            action={
              <Link to="/store">
                <Button>ایجاد فروشگاه</Button>
              </Link>
            }
          />
        </Panel>
      </div>
    )
  }

  if (ordersQuery.isLoading || productsQuery.isLoading) return <Spinner />

  return (
    <div>
      <PageHeader
        title={organization.name}
        subtitle="وضعیت سفارش‌ها و کاتالوگ فروشگاه فعال"
        actions={
          <>
            <Link to="/intake">
              <Button>ثبت سفارشات</Button>
            </Link>
            <Link to="/orders/new">
              <Button variant="secondary">سفارش دستی</Button>
            </Link>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="کل سفارش‌ها" value={toFaDigits(orgOrders.length)} />
        <Stat label="پیش‌نویس" value={toFaDigits(drafts)} accent="amber" />
        <Stat label="محصولات فعال" value={toFaDigits(orgProducts.filter((p) => p.is_active).length)} accent="leaf" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <Panel>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">آخرین سفارش‌ها</h2>
            <Link to="/orders" className="text-sm font-semibold text-sage hover:underline">
              مشاهده همه
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState
              title="هنوز سفارشی ندارید"
              description="از ورود هوشمند یا ثبت دستی شروع کنید."
              action={
                <Link to="/intake">
                  <Button>شروع ورود سفارش</Button>
                </Link>
              }
            />
          ) : (
            <>
            <div className="space-y-3 md:hidden">
              {recent.map((order) => (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="block rounded-xl border border-line bg-field p-3 shadow-[0_1px_3px_rgba(11,31,36,0.05)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sage">
                      #{toFaDigits(order.store_order_number)}
                    </span>
                    <Badge
                      tone={
                        order.status === 'DRAFT'
                          ? 'warn'
                          : order.status === 'CONFIRMED'
                            ? 'success'
                            : 'neutral'
                      }
                    >
                      {orderStatusLabel[order.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-sm">
                    {[order.buyer_first_name, order.buyer_last_name].filter(Boolean).join(' ') ||
                      '—'}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {sourceLabel[order.source] ?? order.source} · {formatDate(order.created_at)}
                    {order.created_by ? ` · ${formatUserName(order.created_by)}` : ''}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{formatMoney(order.total_price)}</p>
                </Link>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th className="pb-3 font-medium">شناسه</th>
                    <th className="pb-3 font-medium">خریدار</th>
                    <th className="pb-3 font-medium">منبع</th>
                    <th className="pb-3 font-medium">ثبت‌کننده</th>
                    <th className="pb-3 font-medium">وضعیت</th>
                    <th className="pb-3 font-medium">مبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((order) => (
                    <tr key={order.id} className="border-b border-line/60 last:border-0">
                      <td className="py-3">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-semibold text-sage hover:underline"
                        >
                          #{toFaDigits(order.store_order_number)}
                        </Link>
                        <div className="text-xs text-ink-soft">{formatDate(order.created_at)}</div>
                      </td>
                      <td className="py-3">
                        {[order.buyer_first_name, order.buyer_last_name]
                          .filter(Boolean)
                          .join(' ') || '—'}
                      </td>
                      <td className="py-3">{sourceLabel[order.source] ?? order.source}</td>
                      <td className="py-3">
                        <div className="truncate" title={formatUserName(order.created_by)}>
                          {formatUserName(order.created_by)}
                        </div>
                      </td>
                      <td className="py-3">
                        <Badge
                          tone={
                            order.status === 'DRAFT'
                              ? 'warn'
                              : order.status === 'CONFIRMED'
                                ? 'success'
                                : 'neutral'
                          }
                        >
                          {orderStatusLabel[order.status]}
                        </Badge>
                      </td>
                      <td className="py-3">{formatMoney(order.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">جمع‌بندی</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center justify-between rounded-xl bg-mist px-3 py-3">
              <span>تأیید شده</span>
              <strong>{toFaDigits(confirmed)}</strong>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-mist px-3 py-3">
              <span>پیش‌نویس نیازمند بررسی</span>
              <strong>{toFaDigits(drafts)}</strong>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-mist px-3 py-3">
              <span>محصولات کاتالوگ</span>
              <strong>{toFaDigits(orgProducts.length)}</strong>
            </li>
          </ul>
          <Link to="/products" className="mt-5 inline-block text-sm font-semibold text-sage hover:underline">
            مدیریت کاتالوگ ←
          </Link>
        </Panel>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  accent = 'sage',
}: {
  label: string
  value: string
  accent?: 'sage' | 'amber' | 'leaf'
}) {
  const bar = {
    sage: 'bg-sage',
    amber: 'bg-amber',
    leaf: 'bg-leaf',
  }[accent]

  return (
    <div className="rounded-2xl border border-white/40 bg-panel/70 p-5 shadow-[0_12px_40px_rgba(11,31,36,0.06)] backdrop-blur-xl dark:border-white/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
      <div className={`mb-3 h-1.5 w-10 rounded-full ${bar}`} />
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p>
    </div>
  )
}
