import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { orderApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import {
  canConfirmOrder,
  formatDate,
  formatMoney,
  formatUserName,
  orderStatusLabel,
  processingStatusLabel,
  sourceLabel,
  toFaDigits,
} from '../lib/format'
import { Badge, Button, ErrorBanner, PageHeader, Panel, Spinner } from '../components/ui'
import { OrderForm } from '../components/OrderForm'

export function OrderDetailPage() {
  const { id } = useParams()
  const orderId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { organization, role } = useOrg()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => orderApi.get(orderId),
    enabled: Number.isFinite(orderId),
  })

  const confirmMutation = useMutation({
    mutationFn: () => orderApi.confirm(orderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] })
      await queryClient.invalidateQueries({ queryKey: ['orders', organization?.id] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => orderApi.remove(orderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['orders', organization?.id] })
      navigate('/orders')
    },
  })

  if (orderQuery.isLoading) return <Spinner />
  if (orderQuery.isError || !orderQuery.data) {
    return <ErrorBanner message="سفارش پیدا نشد." />
  }

  const order = orderQuery.data
  if (organization && order.organization !== organization.id) {
    return (
      <ErrorBanner message="این سفارش متعلق به فروشگاه فعال نیست. فروشگاه مربوط را انتخاب کنید." />
    )
  }
  const isDraft = order.status === 'DRAFT'
  const canEdit = isDraft
  const canConfirm = isDraft && canConfirmOrder(role)
  const items = order.items ?? []
  const itemCount = items.reduce((sum, item) => sum + (item.quantity || 0), 0)

  return (
    <div>
      <PageHeader
        title={`سفارش #${toFaDigits(order.store_order_number)}`}
        subtitle={`${sourceLabel[order.source] ?? order.source} · ${formatDate(order.created_at)}`}
        actions={
          <>
            <Link to="/orders">
              <Button variant="ghost">بازگشت</Button>
            </Link>
            {canEdit ? (
              <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
                {editing ? 'لغو ویرایش' : 'ویرایش پیش‌نویس'}
              </Button>
            ) : null}
            {canConfirm ? (
              <Button
                disabled={confirmMutation.isPending || deleteMutation.isPending}
                onClick={async () => {
                  setError('')
                  try {
                    await confirmMutation.mutateAsync()
                  } catch (err) {
                    setError(err instanceof ApiError ? err.message : 'تأیید سفارش ناموفق بود.')
                  }
                }}
              >
                {confirmMutation.isPending ? 'در حال تأیید…' : 'تأیید سفارش'}
              </Button>
            ) : null}
            <Button
              variant="danger"
              disabled={deleteMutation.isPending}
              onClick={async () => {
                if (
                  !window.confirm(
                    `سفارش #${order.store_order_number} حذف شود؟ این کار قابل بازگشت نیست.`,
                  )
                ) {
                  return
                }
                setError('')
                try {
                  await deleteMutation.mutateAsync()
                } catch (err) {
                  setError(err instanceof ApiError ? err.message : 'حذف سفارش ناموفق بود.')
                }
              }}
            >
              {deleteMutation.isPending ? 'در حال حذف…' : 'حذف سفارش'}
            </Button>
          </>
        }
      />

      {error ? (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      ) : null}

      {editing && organization ? (
        <Panel>
          <OrderForm
            organizationId={organization.id}
            initial={order}
            submitLabel="ذخیره تغییرات"
            onSubmit={async (values) => {
              try {
                await orderApi.update(order.id, values)
                await queryClient.invalidateQueries({ queryKey: ['order', orderId] })
                await queryClient.invalidateQueries({ queryKey: ['orders', organization.id] })
                setEditing(false)
              } catch (err) {
                throw new Error(err instanceof ApiError ? err.message : 'ویرایش ناموفق بود.')
              }
            }}
          />
        </Panel>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel className="lg:col-span-2">
              <h2 className="mb-4 text-lg font-bold">اطلاعات خریدار</h2>
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <Field label="نام" value={order.buyer_first_name || '—'} />
                <Field label="نام خانوادگی" value={order.buyer_last_name || '—'} />
                <Field label="تلفن" value={order.buyer_phone || '—'} ltr />
                <Field label="شهر" value={order.city || '—'} />
                <Field label="کد پستی" value={order.postal_code || '—'} ltr />
                <div className="sm:col-span-2">
                  <Field label="آدرس کامل" value={order.address || '—'} />
                </div>
              </dl>
            </Panel>

            <Panel>
              <h2 className="mb-4 text-lg font-bold">خلاصه سفارش</h2>
              <dl className="space-y-3 text-sm">
                <Field label="شماره فروشگاهی" value={`#${toFaDigits(order.store_order_number)}`} />
                <Field
                  label="شماره منبع / فاکتور"
                  value={order.source_order_number || '—'}
                  ltr={Boolean(order.source_order_number)}
                />
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-ink-soft">وضعیت سفارش</dt>
                  <dd>
                    <Badge tone={isDraft ? 'warn' : order.status === 'CANCELLED' ? 'danger' : 'success'}>
                      {orderStatusLabel[order.status]}
                    </Badge>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-ink-soft">وضعیت پردازش</dt>
                  <dd>
                    <Badge tone="info">{processingStatusLabel[order.processing_status]}</Badge>
                  </dd>
                </div>
                <Field label="منبع ثبت" value={sourceLabel[order.source] ?? order.source} />
                <Field label="ثبت‌کننده" value={formatUserName(order.created_by)} />
                <Field label="تعداد اقلام" value={toFaDigits(itemCount)} />
                <Field label="مبلغ کل" value={formatMoney(order.total_price)} />
                <Field label="تاریخ ثبت" value={formatDate(order.created_at)} />
                <Field label="آخرین به‌روزرسانی" value={formatDate(order.updated_at)} />
              </dl>
            </Panel>
          </div>

          <Panel>
            <h2 className="mb-4 text-lg font-bold">اقلام سفارش</h2>
            {items.length === 0 ? (
              <p className="text-sm text-ink-soft">اقلامی برای این سفارش ثبت نشده است.</p>
            ) : (
              <>
                <div className="space-y-2 md:hidden">
                  {items.map((item, index) => (
                    <div
                      key={item.id ?? `${item.product_name}-${index}`}
                      className="rounded-xl border border-line bg-field p-3 text-sm shadow-[0_1px_3px_rgba(11,31,36,0.05)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium">
                          <span className="text-ink-soft">{toFaDigits(index + 1)}. </span>
                          {item.product_name}
                        </p>
                        <span className="shrink-0 text-xs text-ink-soft">
                          ×{toFaDigits(item.quantity)}
                        </span>
                      </div>
                      <div className="mt-2 flex justify-between gap-2 text-xs text-ink-soft">
                        <span>واحد: {formatMoney(item.unit_price)}</span>
                        <span className="font-semibold text-ink">
                          {formatMoney(item.total_price)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-right text-ink-soft">
                        <th className="pb-2 font-medium">ردیف</th>
                        <th className="pb-2 font-medium">محصول</th>
                        <th className="pb-2 font-medium">تعداد</th>
                        <th className="pb-2 font-medium">قیمت واحد (ریال)</th>
                        <th className="pb-2 font-medium">جمع (ریال)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, index) => (
                        <tr
                          key={item.id ?? `${item.product_name}-${index}`}
                          className="border-b border-line/50"
                        >
                          <td className="py-2.5">{toFaDigits(index + 1)}</td>
                          <td className="py-2.5 font-medium">{item.product_name}</td>
                          <td className="py-2.5">{toFaDigits(item.quantity)}</td>
                          <td className="py-2.5">{formatMoney(item.unit_price)}</td>
                          <td className="py-2.5">{formatMoney(item.total_price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
                  <span className="text-ink-soft">
                    {toFaDigits(items.length)} نوع کالا · {toFaDigits(itemCount)} عدد
                  </span>
                  <strong className="text-base">جمع کل: {formatMoney(order.total_price)}</strong>
                </div>
              </>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-4 text-lg font-bold">ورودی خام / منبع داده</h2>
            {order.raw_input ? (
              <pre className="max-h-80 overflow-auto rounded-xl bg-mist p-4 text-xs leading-7 whitespace-pre-wrap">
                {order.raw_input}
              </pre>
            ) : (
              <p className="text-sm text-ink-soft">
                ورودی خامی برای این سفارش ثبت نشده است (معمولاً برای سفارش‌های دستی).
              </p>
            )}
          </Panel>

          {!isDraft ? (
            <p className="text-xs leading-6 text-ink-soft">
              فقط سفارش‌های پیش‌نویس قابل ویرایش هستند.
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}

function Field({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-1 font-medium break-words" dir={ltr ? 'ltr' : undefined}>
        {value}
      </dd>
    </div>
  )
}
