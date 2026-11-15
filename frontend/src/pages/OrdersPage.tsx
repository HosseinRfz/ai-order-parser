import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { orderApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import {
  canConfirmOrder,
  formatDate,
  formatMoney,
  formatPriceInput,
  formatUserName,
  orderStatusLabel,
  parsePriceInput,
  sourceLabel,
  toFaDigits,
} from '../lib/format'
import { exportOrdersCsv, exportOrdersPdf } from '../lib/orderExport'
import {
  Badge,
  Button,
  EmptyState,
  ErrorBanner,
  Input,
  PageHeader,
  Panel,
  Select,
  Spinner,
} from '../components/ui'
import type { Order, OrderStatus } from '../types'

function orderAmount(order: Order) {
  if (order.total_price === null || order.total_price === '') return null
  const n = Number(order.total_price)
  return Number.isFinite(n) ? n : null
}

function orderItemCount(order: Order) {
  return (order.items ?? []).reduce((sum, item) => sum + (item.quantity || 0), 0)
}

type OrderFilters = {
  status: 'ALL' | OrderStatus
  buyer: string
  city: string
  minAmount: string
  maxAmount: string
  dateFrom: string
  dateTo: string
}

const emptyFilters: OrderFilters = {
  status: 'ALL',
  buyer: '',
  city: '',
  minAmount: '',
  maxAmount: '',
  dateFrom: '',
  dateTo: '',
}

export function OrdersPage() {
  const { organization, role } = useOrg()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const orgId = organization?.id
  const canConfirm = canConfirmOrder(role)
  const [draft, setDraft] = useState<OrderFilters>(emptyFilters)
  const [applied, setApplied] = useState<OrderFilters>(emptyFilters)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [exportError, setExportError] = useState('')

  const ordersQuery = useQuery({
    queryKey: ['orders', orgId],
    queryFn: () => orderApi.list(orgId!),
    enabled: Boolean(orgId),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => orderApi.remove(id),
  })

  const confirmMutation = useMutation({
    mutationFn: (id: number) => orderApi.confirm(id),
  })

  async function refreshOrders() {
    await queryClient.invalidateQueries({ queryKey: ['orders', orgId] })
  }

  const orders = useMemo(() => {
    let list = ordersQuery.data ?? []
    const { status, buyer, city, minAmount, maxAmount, dateFrom, dateTo } = applied

    if (status !== 'ALL') {
      list = list.filter((o) => o.status === status)
    }

    if (buyer.trim()) {
      const needle = buyer.trim().toLowerCase()
      list = list.filter((o) => {
        const hay = `${o.buyer_first_name} ${o.buyer_last_name} ${o.buyer_phone}`.toLowerCase()
        return hay.includes(needle)
      })
    }

    if (city.trim()) {
      const needle = city.trim().toLowerCase()
      list = list.filter((o) => (o.city || '').toLowerCase().includes(needle))
    }

    const minRaw = parsePriceInput(minAmount)
    const maxRaw = parsePriceInput(maxAmount)
    const min = minRaw ? Number(minRaw) : null
    const max = maxRaw ? Number(maxRaw) : null

    if (min !== null || max !== null) {
      list = list.filter((o) => {
        const amount = orderAmount(o)
        if (amount === null) return false
        if (min !== null && amount < min) return false
        if (max !== null && amount > max) return false
        return true
      })
    }

    if (dateFrom) {
      const from = new Date(`${dateFrom}T00:00:00`)
      list = list.filter((o) => new Date(o.created_at) >= from)
    }
    if (dateTo) {
      const to = new Date(`${dateTo}T23:59:59.999`)
      list = list.filter((o) => new Date(o.created_at) <= to)
    }

    return [...list].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  }, [ordersQuery.data, applied])

  useEffect(() => {
    const visible = new Set(orders.map((o) => o.id))
    setSelectedIds((prev) => prev.filter((id) => visible.has(id)))
  }, [orders])

  const summary = useMemo(() => {
    let totalAmount = 0
    let hasAmount = false
    let totalItems = 0

    for (const order of orders) {
      totalItems += orderItemCount(order)
      const amount = orderAmount(order)
      if (amount !== null) {
        totalAmount += amount
        hasAmount = true
      }
    }

    return {
      count: orders.length,
      items: totalItems,
      amount: hasAmount ? totalAmount : null,
    }
  }, [orders])

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds.includes(o.id)),
    [orders, selectedIds],
  )
  const selectedDrafts = useMemo(
    () => selectedOrders.filter((o) => o.status === 'DRAFT'),
    [selectedOrders],
  )
  const allVisibleSelected =
    orders.length > 0 && orders.every((o) => selectedIds.includes(o.id))
  const someVisibleSelected = selectedIds.length > 0 && !allVisibleSelected

  function toggleOne(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelectedIds([])
      return
    }
    setSelectedIds(orders.map((o) => o.id))
  }

  function applyFilters() {
    setApplied({ ...draft })
  }

  function clearFilters() {
    setDraft(emptyFilters)
    setApplied(emptyFilters)
  }

  const exportOrders = useMemo(() => {
    if (!selectedIds.length) return orders
    const selected = new Set(selectedIds)
    return orders.filter((order) => selected.has(order.id))
  }, [orders, selectedIds])

  function runExport(kind: 'csv' | 'pdf') {
    setExportError('')
    if (!exportOrders.length) {
      setExportError('سفارشی برای خروجی وجود ندارد.')
      return
    }
    try {
      if (kind === 'csv') exportOrdersCsv(exportOrders, organization?.name)
      else exportOrdersPdf(exportOrders, organization?.name)
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'خروجی‌گیری ناموفق بود.')
    }
  }

  async function confirmOne(order: Order) {
    if (!window.confirm(`سفارش #${order.store_order_number} تأیید شود؟`)) return
    setError('')
    setBusyId(order.id)
    try {
      await confirmMutation.mutateAsync(order.id)
      await refreshOrders()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تأیید سفارش ناموفق بود.')
    } finally {
      setBusyId(null)
    }
  }

  async function deleteOne(order: Order) {
    if (
      !window.confirm(
        `سفارش #${order.store_order_number} حذف شود؟ این کار قابل بازگشت نیست.`,
      )
    ) {
      return
    }
    setError('')
    setBusyId(order.id)
    try {
      await deleteMutation.mutateAsync(order.id)
      setSelectedIds((prev) => prev.filter((id) => id !== order.id))
      await refreshOrders()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'حذف سفارش ناموفق بود.')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmSelected() {
    if (!selectedDrafts.length) {
      setError('بین موارد انتخاب‌شده پیش‌نویسی برای تأیید نیست.')
      return
    }
    if (
      !window.confirm(
        `${toFaDigits(selectedDrafts.length)} پیش‌نویس تأیید شود؟`,
      )
    ) {
      return
    }
    setError('')
    setBulkBusy(true)
    try {
      for (const order of selectedDrafts) {
        await confirmMutation.mutateAsync(order.id)
      }
      setSelectedIds([])
      await refreshOrders()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تأیید گروهی ناموفق بود.')
      await refreshOrders()
    } finally {
      setBulkBusy(false)
    }
  }

  async function deleteSelected() {
    if (!selectedOrders.length) return
    if (
      !window.confirm(
        `${toFaDigits(selectedOrders.length)} سفارش حذف شود؟ این کار قابل بازگشت نیست.`,
      )
    ) {
      return
    }
    setError('')
    setBulkBusy(true)
    try {
      for (const order of selectedOrders) {
        await deleteMutation.mutateAsync(order.id)
      }
      setSelectedIds([])
      await refreshOrders()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'حذف گروهی ناموفق بود.')
      await refreshOrders()
    } finally {
      setBulkBusy(false)
    }
  }

  if (ordersQuery.isLoading) return <Spinner />

  return (
    <div>
      <PageHeader
        title="سفارش‌های ثبت‌شده"
        subtitle="پیش‌نویس‌ها را بررسی، ویرایش و تأیید کنید"
        actions={
          <>
            <Link to="/intake">
              <Button variant="secondary">ورود فایل</Button>
            </Link>
            <Link to="/orders/new">
              <Button>سفارش جدید</Button>
            </Link>
          </>
        }
      />

      <Panel className="mb-4">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            applyFilters()
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            <Select
              label="وضعیت"
              value={draft.status}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  status: e.target.value as 'ALL' | OrderStatus,
                }))
              }
            >
              <option value="ALL">همه وضعیت‌ها</option>
              {Object.entries(orderStatusLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Input
              label="خریدار"
              placeholder="نام، نام خانوادگی یا تلفن"
              value={draft.buyer}
              onChange={(e) => setDraft((prev) => ({ ...prev, buyer: e.target.value }))}
            />
            <Input
              label="شهر"
              placeholder="نام شهر"
              value={draft.city}
              onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
              list="order-city-suggestions"
            />
            <datalist id="order-city-suggestions">
              {[
                ...new Set(
                  (ordersQuery.data ?? [])
                    .map((o) => (o.city || '').trim())
                    .filter(Boolean),
                ),
              ]
                .sort((a, b) => a.localeCompare(b, 'fa'))
                .map((name) => (
                  <option key={name} value={name} />
                ))}
            </datalist>
            <Input
              label="حداقل مبلغ (ریال)"
              placeholder="۱۰۰,۰۰۰"
              value={draft.minAmount}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  minAmount: formatPriceInput(e.target.value),
                }))
              }
              inputMode="decimal"
              dir="ltr"
            />
            <Input
              label="حداکثر مبلغ (ریال)"
              placeholder="۵,۰۰۰,۰۰۰"
              value={draft.maxAmount}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  maxAmount: formatPriceInput(e.target.value),
                }))
              }
              inputMode="decimal"
              dir="ltr"
            />
            <Input
              label="از تاریخ"
              type="date"
              value={draft.dateFrom}
              onChange={(e) => setDraft((prev) => ({ ...prev, dateFrom: e.target.value }))}
              dir="ltr"
            />
            <Input
              label="تا تاریخ"
              type="date"
              value={draft.dateTo}
              onChange={(e) => setDraft((prev) => ({ ...prev, dateTo: e.target.value }))}
              dir="ltr"
            />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={clearFilters}>
              پاک کردن فیلترها
            </Button>
            <Button type="submit">اعمال فیلتر</Button>
          </div>
        </form>
      </Panel>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Panel className="!p-4">
          <div className="text-xs text-ink-soft">تعداد سفارش‌ها</div>
          <div className="mt-1 text-xl font-bold">{toFaDigits(summary.count)}</div>
        </Panel>
        <Panel className="!p-4">
          <div className="text-xs text-ink-soft">مجموع اقلام</div>
          <div className="mt-1 text-xl font-bold">{toFaDigits(summary.items)}</div>
        </Panel>
        <Panel className="!p-4">
          <div className="text-xs text-ink-soft">مجموع مبلغ</div>
          <div className="mt-1 text-xl font-bold">
            {summary.amount === null ? '—' : formatMoney(summary.amount)}
          </div>
        </Panel>
      </div>

      <Panel className="mb-4 !p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">
            {selectedIds.length
              ? `خروجی از ${toFaDigits(selectedIds.length)} سفارش انتخاب‌شده`
              : `خروجی از ${toFaDigits(orders.length)} سفارش فیلترشده`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!exportOrders.length}
              onClick={() => runExport('csv')}
            >
              خروجی CSV
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!exportOrders.length}
              onClick={() => runExport('pdf')}
            >
              خروجی PDF
            </Button>
          </div>
        </div>
        {exportError ? (
          <div className="mt-3">
            <ErrorBanner message={exportError} />
          </div>
        ) : null}
      </Panel>

      {selectedIds.length > 0 ? (
        <Panel className="mb-4 !p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              {toFaDigits(selectedIds.length)} سفارش انتخاب شده
              {selectedDrafts.length
                ? ` · ${toFaDigits(selectedDrafts.length)} پیش‌نویس`
                : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              {canConfirm ? (
                <Button
                  disabled={bulkBusy || !selectedDrafts.length}
                  onClick={confirmSelected}
                >
                  {bulkBusy ? 'در حال انجام…' : 'تأیید انتخاب‌شده‌ها'}
                </Button>
              ) : null}
              <Button variant="danger" disabled={bulkBusy} onClick={deleteSelected}>
                حذف انتخاب‌شده‌ها
              </Button>
              <Button
                variant="ghost"
                disabled={bulkBusy}
                onClick={() => setSelectedIds([])}
              >
                لغو انتخاب
              </Button>
            </div>
          </div>
        </Panel>
      ) : null}

      {error ? (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      ) : null}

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
          <>
            <div className="mb-3 flex items-center gap-2 md:hidden">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                ref={(el) => {
                  if (el) el.indeterminate = someVisibleSelected
                }}
                onChange={toggleAllVisible}
                aria-label="انتخاب همه"
              />
              <span className="text-xs text-ink-soft">انتخاب همه</span>
            </div>

            <div className="space-y-3 md:hidden">
              {orders.map((order) => {
                const checked = selectedIds.includes(order.id)
                const buyerName =
                  [order.buyer_first_name, order.buyer_last_name]
                    .filter(Boolean)
                    .join(' ') || 'بدون نام'
                return (
                  <div
                    key={order.id}
                    className={`rounded-xl border p-3 shadow-[0_1px_3px_rgba(11,31,36,0.05)] ${
                      checked
                        ? 'border-sage/45 bg-sage/5'
                        : 'border-line bg-field'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={() => toggleOne(order.id)}
                        aria-label={`انتخاب سفارش ${order.store_order_number}`}
                      />
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-right"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-sage">
                            #{toFaDigits(order.store_order_number)}
                          </span>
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
                        </div>
                        <p className="mt-1 truncate text-sm">{buyerName}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {order.city ? `${order.city} · ` : ''}
                          {sourceLabel[order.source] ?? order.source} ·{' '}
                          {toFaDigits(orderItemCount(order))} قلم
                          {order.created_by
                            ? ` · ${formatUserName(order.created_by)}`
                            : ''}
                        </p>
                        <p className="mt-1 text-sm font-semibold">
                          {formatMoney(order.total_price)}
                        </p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {formatDate(order.created_at)}
                        </p>
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 border-t border-line/60 pt-3">
                      {canConfirm && order.status === 'DRAFT' ? (
                        <Button
                          className="px-3 py-1.5 text-xs"
                          disabled={busyId === order.id || bulkBusy}
                          onClick={() => confirmOne(order)}
                        >
                          تأیید
                        </Button>
                      ) : null}
                      <Button
                        variant="danger"
                        className="px-3 py-1.5 text-xs"
                        disabled={busyId === order.id || bulkBusy}
                        onClick={() => deleteOne(order)}
                      >
                        حذف
                      </Button>
                      <Button
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        جزئیات
                      </Button>
                    </div>
                  </div>
                )
              })}
              <div className="rounded-xl bg-mist/50 px-3 py-3 text-sm font-semibold">
                جمع: {toFaDigits(summary.count)} سفارش · {toFaDigits(summary.items)} قلم ·{' '}
                {summary.amount === null ? '—' : formatMoney(summary.amount)}
              </div>
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[960px] table-fixed text-sm">
                <colgroup>
                  <col className="w-10" />
                  <col className="w-[7.5rem]" />
                  <col className="w-[11rem]" />
                  <col className="w-[6rem]" />
                  <col className="w-[8rem]" />
                  <col className="w-[4.5rem]" />
                  <col className="w-[8.5rem]" />
                  <col className="w-[6.5rem]" />
                  <col />
                </colgroup>
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th className="pb-3 pl-2 text-center font-medium">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someVisibleSelected
                        }}
                        onChange={toggleAllVisible}
                        aria-label="انتخاب همه"
                      />
                    </th>
                    <th className="pb-3 font-medium">سفارش</th>
                    <th className="pb-3 font-medium">خریدار</th>
                    <th className="pb-3 font-medium">منبع</th>
                    <th className="pb-3 font-medium">ثبت‌کننده</th>
                    <th className="pb-3 font-medium">اقلام</th>
                    <th className="pb-3 font-medium">مبلغ</th>
                    <th className="pb-3 font-medium">وضعیت</th>
                    <th className="pb-3 font-medium">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const checked = selectedIds.includes(order.id)
                    const buyerName =
                      [order.buyer_first_name, order.buyer_last_name]
                        .filter(Boolean)
                        .join(' ') || 'بدون نام'
                    return (
                      <tr
                        key={order.id}
                        className={`cursor-pointer border-b border-line/60 last:border-0 hover:bg-mist/50 ${
                          checked ? 'bg-sage/5' : ''
                        }`}
                        onClick={() => navigate(`/orders/${order.id}`)}
                      >
                        <td
                          className="py-3.5 pl-2 text-center align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOne(order.id)}
                            aria-label={`انتخاب سفارش ${order.store_order_number}`}
                          />
                        </td>
                        <td className="py-3.5 align-middle">
                          <Link
                            to={`/orders/${order.id}`}
                            className="font-semibold text-sage hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            #{toFaDigits(order.store_order_number)}
                          </Link>
                          <div className="mt-0.5 text-xs leading-5 text-ink-soft">
                            {formatDate(order.created_at)}
                          </div>
                        </td>
                        <td className="py-3.5 align-middle">
                          <div className="truncate leading-6" title={buyerName}>
                            {buyerName}
                          </div>
                          <div
                            className="mt-0.5 truncate text-xs leading-5 text-ink-soft"
                            title={order.buyer_phone || undefined}
                          >
                            <bdi dir="ltr">{order.buyer_phone || '—'}</bdi>
                          </div>
                          {order.city ? (
                            <div className="mt-0.5 truncate text-xs leading-5 text-ink-soft">
                              {order.city}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 align-middle whitespace-nowrap">
                          {sourceLabel[order.source] ?? order.source}
                        </td>
                        <td className="py-3.5 align-middle">
                          <div className="truncate" title={formatUserName(order.created_by)}>
                            {formatUserName(order.created_by)}
                          </div>
                        </td>
                        <td className="py-3.5 align-middle">
                          {toFaDigits(orderItemCount(order))}
                        </td>
                        <td className="py-3.5 align-middle whitespace-nowrap">
                          {formatMoney(order.total_price)}
                        </td>
                        <td className="py-3.5 align-middle">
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
                        <td
                          className="py-3.5 align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {canConfirm && order.status === 'DRAFT' ? (
                              <Button
                                className="px-3 py-1.5 text-xs"
                                disabled={busyId === order.id || bulkBusy}
                                onClick={() => confirmOne(order)}
                              >
                                {busyId === order.id && confirmMutation.isPending
                                  ? '…'
                                  : 'تأیید'}
                              </Button>
                            ) : null}
                            <Button
                              variant="danger"
                              className="px-3 py-1.5 text-xs"
                              disabled={busyId === order.id || bulkBusy}
                              onClick={() => deleteOne(order)}
                            >
                              حذف
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line bg-mist/40 font-semibold">
                    <td className="py-3.5" colSpan={5}>
                      جمع فیلترشده
                    </td>
                    <td className="py-3.5">{toFaDigits(summary.items)}</td>
                    <td className="py-3.5">
                      {summary.amount === null ? '—' : formatMoney(summary.amount)}
                    </td>
                    <td className="py-3.5" colSpan={2}>
                      {toFaDigits(summary.count)} سفارش
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}
