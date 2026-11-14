import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { aiApi, filesApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import { formatMoney, toFaDigits } from '../lib/format'
import { Button, ErrorBanner, PageHeader, Panel, Textarea } from '../components/ui'
import type {
  AiExtractResponse,
  ExtractedOrderData,
  FileUploadAiResponse,
  FileUploadCsvResponse,
} from '../types'

export function IntakePage() {
  const { organization } = useOrg()
  const queryClient = useQueryClient()
  const [tab, setTab] = useState<'file' | 'text'>('file')
  const [rawText, setRawText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [csvResult, setCsvResult] = useState<FileUploadCsvResponse | null>(null)
  const [aiResult, setAiResult] = useState<{
    orderId: number
    message: string
    data: ExtractedOrderData
  } | null>(null)

  if (!organization) {
    return <ErrorBanner message="ابتدا یک فروشگاه بسازید یا انتخاب کنید." />
  }

  const orgId = organization.id

  async function onUpload(e: FormEvent) {
    e.preventDefault()
    if (!file) {
      setError('یک فایل انتخاب کنید.')
      return
    }
    setBusy(true)
    setError('')
    setCsvResult(null)
    setAiResult(null)
    try {
      const result = await filesApi.upload(orgId, file)
      await queryClient.invalidateQueries({ queryKey: ['orders', orgId] })
      if ('created_orders_count' in result) {
        setCsvResult(result)
      } else {
        const ai = result as FileUploadAiResponse
        setAiResult({ orderId: ai.order_id, message: ai.message, data: ai.data })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'آپلود ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  async function onExtract(e: FormEvent) {
    e.preventDefault()
    if (!rawText.trim()) {
      setError('متن سفارش را وارد کنید.')
      return
    }
    setBusy(true)
    setError('')
    setCsvResult(null)
    setAiResult(null)
    try {
      const result: AiExtractResponse = await aiApi.extract({
        organization: orgId,
        raw_text: rawText.trim(),
      })
      await queryClient.invalidateQueries({ queryKey: ['orders', orgId] })
      setAiResult({
        orderId: result.order_id,
        message: result.message,
        data: result.data,
      })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'استخراج ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="ورود هوشمند"
        subtitle="CSV، تصویر، PDF یا متن آزاد را به پیش‌نویس سفارش تبدیل کنید"
      />

      <div className="mb-4 flex gap-2">
        <Button
          variant={tab === 'file' ? 'primary' : 'secondary'}
          onClick={() => setTab('file')}
        >
          آپلود فایل
        </Button>
        <Button
          variant={tab === 'text' ? 'primary' : 'secondary'}
          onClick={() => setTab('text')}
        >
          متن سفارش
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Panel>
          {tab === 'file' ? (
            <form onSubmit={onUpload} className="space-y-4">
              <p className="text-sm leading-7 text-ink-soft">
                فرمت‌های مجاز: CSV، PDF، JPG، PNG، TIFF، BMP (حداکثر ۱۰ مگابایت). برای CSV از
                ستون‌های{' '}
                <code className="rounded bg-mist px-1 text-xs" dir="ltr">
                  order_number, buyer_*, product_name, quantity, unit_price
                </code>{' '}
                استفاده کنید.
              </p>
              {error ? <ErrorBanner message={error} /> : null}
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-sage/40 bg-mist/50 px-6 py-10 text-center transition hover:bg-mist">
                <span className="text-sm font-semibold text-sage">انتخاب یا رها کردن فایل</span>
                <span className="text-xs text-ink-soft">
                  {file ? file.name : 'هنوز فایلی انتخاب نشده'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".csv,.pdf,.jpg,.jpeg,.png,.tif,.tiff,.bmp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <Button type="submit" disabled={busy || !file} className="w-full">
                {busy ? 'در حال پردازش…' : 'آپلود و ساخت پیش‌نویس'}
              </Button>
            </form>
          ) : (
            <form onSubmit={onExtract} className="space-y-4">
              <p className="text-sm leading-7 text-ink-soft">
                متن پیام مشتری، فاکتور یا سفارش را بچسبانید. مدل DeepSeek اطلاعات را استخراج می‌کند.
              </p>
              {error ? <ErrorBanner message={error} /> : null}
              <Textarea
                label="متن خام"
                rows={12}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`مثلاً:\nسلام، علی رضایی هستم ۰۹۱۲۳۴۵۶۷۸۹\nیک لپ‌تاپ و دو ماوس می‌خوام\nآدرس: شیراز، خیابان …`}
              />
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? 'در حال استخراج…' : 'استخراج با AI'}
              </Button>
            </form>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">نتیجه</h2>
          {!csvResult && !aiResult ? (
            <p className="text-sm leading-7 text-ink-soft">
              پس از پردازش، خلاصه سفارش استخراج‌شده اینجا نمایش داده می‌شود.
            </p>
          ) : null}

          {csvResult ? (
            <div className="space-y-4">
              <p className="text-sm text-sage font-semibold">{csvResult.message}</p>
              <p className="text-sm">
                تعداد سفارش ساخته‌شده: {toFaDigits(csvResult.created_orders_count)}
              </p>
              <ul className="space-y-2">
                {csvResult.orders.map((o) => (
                  <li
                    key={o.order_id}
                    className="flex items-center justify-between rounded-xl bg-mist px-3 py-3 text-sm"
                  >
                    <span>
                      شماره منبع {toFaDigits(o.order_number)} → سفارش #{toFaDigits(o.order_id)}
                    </span>
                    <Link to={`/orders/${o.order_id}`} className="font-semibold text-sage">
                      مشاهده
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {aiResult ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-sage">{aiResult.message}</p>
                <Link to={`/orders/${aiResult.orderId}`}>
                  <Button variant="secondary">باز کردن سفارش #{toFaDigits(aiResult.orderId)}</Button>
                </Link>
              </div>
              <ExtractPreview data={aiResult.data} />
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  )
}

function ExtractPreview({ data }: { data: ExtractedOrderData }) {
  const items = data.items ?? []
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid gap-2 rounded-xl bg-mist p-3 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-ink-soft">خریدار</dt>
          <dd>
            {[data.buyer_first_name, data.buyer_last_name].filter(Boolean).join(' ') || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-soft">تلفن</dt>
          <dd dir="ltr">{String(data.buyer_phone ?? '—')}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-ink-soft">آدرس</dt>
          <dd>{String(data.address ?? '—')}</dd>
        </div>
      </dl>

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div key={idx} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{item.product_name || `قلم ${toFaDigits(idx + 1)}`}</strong>
              <span className="text-ink-soft">
                تعداد {toFaDigits(item.quantity ?? 1)} ·{' '}
                {formatMoney(item.unit_price ?? null)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
