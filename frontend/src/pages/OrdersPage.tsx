import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { orderApi } from '../api'
import { useOrg } from '../context/OrgContext'
import {
  formatDate,
  formatMoney,
  orderStatusLabel,
  sourceLabel,
  toFaDigits,
} from '../lib/format'
import { Badge, Button, EmptyState, PageHeader, Panel, Select, Spinner } from '../components/ui'
import type { OrderStatus } from '../types'

export function OrdersPage() {
  const { organization } = useOrg()
  const orgId = organization?.id
  const [status, setStatus] = useState<'ALL' | OrderStatus>('ALL')
  const [q, setQ] = useState('')
  const ordersQuery = useQuery({
    queryKey: ['orders', orgId],
    queryFn: () => orderApi.list(orgId!),
    enabled: Boolean(orgId),
  })

  const orders = useMemo(() => {
    let list = ordersQuery.data ?? []
    if (status !== 'ALL') list = list.filter((o) => o.status === status)
    if (q.trim()) {
      const needle = q.trim().toLowerCase()
      list = list.filter((o) => {
        const buyer = `${o.buyer_first_name} ${o.buyer_last_name} ${o.buyer_phone}`.toLowerCase()
        return buyer.includes(needle) || String(o.id).includes(needle)
      })
    }
    return [...list].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  }, [ordersQuery.data, status, q])

  if (ordersQuery.isLoading) return <Spinner />

  return (
    <div>
      <PageHeader
        title="سفارش‌ها"
        subtitle="پیش‌نویس‌ها را بررسی، ویرایش و تأیید کنید"
        actions={
          <>
            <Link to="/intake">
              <Button variant="secondary">ورود از فایل / AI</Button>
            </Link>
            <Link to="/orders/new">
              <Button>سفارش جدید</Button>
            </Link>
          </>
        }
      />

      <Panel className="mb-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <input
            className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sage focus:ring-4 focus:ring-sage/15"
            placeholder="جستجو بر اساس نام، تلفن یا شناسه…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Select value={status} onChange={(e) => setStatus(e.target.value as 'ALL' | OrderStatus)}>
            <option value="ALL">همه وضعیت‌ها</option>
            {Object.entries(orderStatusLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </Panel>

      <Panel>
        {orders.length === 0 ? (
          <EmptyState
            title="سفارشی پیدا نشد"
            description="فیلتر را عوض کنید یا یک سفارش جدید بسازید."
            action={
              <Link to="/orders/new">
                <Button>ثبت سفارش</Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-line text-right text-ink-soft">
                  <th className="pb-3 font-medium">سفارش</th>
                  <th className="pb-3 font-medium">خریدار</th>
                  <th className="pb-3 font-medium">منبع</th>
                  <th className="pb-3 font-medium">اقلام</th>
                  <th className="pb-3 font-medium">مبلغ</th>
                  <th className="pb-3 font-medium">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-b border-line/60 last:border-0 hover:bg-mist/50">
                    <td className="py-3.5">
                      <Link
                        to={`/orders/${order.id}`}
                        className="font-semibold text-sage hover:underline"
                      >
                        #{toFaDigits(order.id)}
                      </Link>
                      <div className="text-xs text-ink-soft">{formatDate(order.created_at)}</div>
                    </td>
                    <td className="py-3.5">
                      <div>
                        {[order.buyer_first_name, order.buyer_last_name].filter(Boolean).join(' ') ||
                          'بدون نام'}
                      </div>
                      <div className="text-xs text-ink-soft" dir="ltr">
                        {order.buyer_phone || '—'}
                      </div>
                    </td>
                    <td className="py-3.5">{sourceLabel[order.source] ?? order.source}</td>
                    <td className="py-3.5">{toFaDigits(order.items?.length ?? 0)}</td>
                    <td className="py-3.5">{formatMoney(order.total_price)}</td>
                    <td className="py-3.5">
                      <Badge
                        tone={
                          order.status === 'DRAFT'
                            ? 'warn'
                            : order.status === 'CONFIRMED'
                              ? 'success'
                              : order.status === 'CANCELLED'
                                ? 'danger'
                                : 'info'
                        }
                      >
                        {orderStatusLabel[order.status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
