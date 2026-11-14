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
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Panel>
            <h2 className="mb-4 text-lg font-bold">خریدار</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label="نام" value={[order.buyer_first_name, order.buyer_last_name].filter(Boolean).join(' ') || '—'} />
              <Field label="تلفن" value={order.buyer_phone || '—'} ltr />
              <Field label="کد پستی" value={order.postal_code || '—'} ltr />
              <div className="sm:col-span-2">
                <Field label="آدرس" value={order.address || '—'} />
              </div>
            </dl>

            <h2 className="mb-3 mt-8 text-lg font-bold">اقلام</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-line text-right text-ink-soft">
                    <th className="pb-2 font-medium">محصول</th>
                    <th className="pb-2 font-medium">تعداد</th>
                    <th className="pb-2 font-medium">قیمت واحد (ریال)</th>
                    <th className="pb-2 font-medium">جمع (ریال)</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id ?? `${item.product_name}-${item.quantity}`} className="border-b border-line/50">
                      <td className="py-2.5">{item.product_name}</td>
                      <td className="py-2.5">{toFaDigits(item.quantity)}</td>
                      <td className="py-2.5">{formatMoney(item.unit_price)}</td>
                      <td className="py-2.5">{formatMoney(item.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-between border-t border-line pt-4 text-sm">
              <span className="text-ink-soft">جمع کل</span>
              <strong>{formatMoney(order.total_price)}</strong>
            </div>
          </Panel>

          <Panel>
            <h2 className="mb-4 text-lg font-bold">وضعیت</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span>وضعیت سفارش</span>
                <Badge tone={isDraft ? 'warn' : 'success'}>{orderStatusLabel[order.status]}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>پردازش</span>
                <Badge tone="info">{processingStatusLabel[order.processing_status]}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>منبع</span>
                <span>{sourceLabel[order.source] ?? order.source}</span>
              </div>
            </div>

            {order.raw_input ? (
              <div className="mt-6">
                <h3 className="mb-2 font-bold">ورودی خام</h3>
                <pre className="max-h-64 overflow-auto rounded-xl bg-mist p-3 text-xs leading-6 whitespace-pre-wrap">
                  {order.raw_input}
                </pre>
              </div>
            ) : null}

            {!isDraft ? (
              <p className="mt-6 text-xs leading-6 text-ink-soft">
                فقط سفارش‌های پیش‌نویس قابل ویرایش هستند. برای سفارش جدید به لیست برگردید.
              </p>
            ) : null}

            <Button variant="secondary" className="mt-6 w-full" onClick={() => navigate('/orders')}>
              بازگشت به لیست
            </Button>
          </Panel>
        </div>
      )}
    </div>
  )
}

function Field({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="mt-1 font-medium" dir={ltr ? 'ltr' : undefined}>
        {value}
      </dd>
    </div>
  )
}
