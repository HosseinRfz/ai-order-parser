import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { aiApi, filesApi } from '../api'
import { ApiError } from '../api/client'
import { useOrg } from '../context/OrgContext'
import { formatMoney, toFaDigits } from '../lib/format'
import { Button, ErrorBanner, PageHeader, Panel, Textarea } from '../components/ui'
import type {
  AiExtractResponse,
  ExtractedCreatedOrder,
  ExtractedOrderData,
  FileUploadAiResponse,
  FileUploadCsvResponse,
} from '../types'

const ACCEPTED_EXTENSIONS = ['.csv', '.pdf', '.jpg', '.jpeg', '.png', '.tif', '.tiff', '.bmp']

function isAcceptedFile(file: File) {
  const name = file.name.toLowerCase()
  return ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))
}

export function IntakePage() {
  const { organization } = useOrg()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [tab, setTab] = useState<'file' | 'text'>('file')
  const [rawText, setRawText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [csvResult, setCsvResult] = useState<FileUploadCsvResponse | null>(null)
  const [aiResult, setAiResult] = useState<{
    message: string
    orders: ExtractedCreatedOrder[]
  } | null>(null)
  const [pasteBusy, setPasteBusy] = useState(false)

  async function pasteFromClipboard() {
    setError('')
    setPasteBusy(true)
    try {
      if (!navigator.clipboard?.readText) {
        setError('دسترسی به کلیپ‌بورد در این مرورگر پشتیبانی نمی‌شود.')
        return
      }
      const text = (await navigator.clipboard.readText()).trim()
      if (!text) {
        setError('کلیپ‌بورد خالی است.')
        return
      }
      setRawText((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text))
    } catch {
      setError('خواندن کلیپ‌بورد ممکن نشد. اجازهٔ دسترسی را بررسی کنید.')
    } finally {
      setPasteBusy(false)
    }
  }

  function pickFile(next: File | null) {
    if (!next) {
      setFile(null)
      return
    }
    if (!isAcceptedFile(next)) {
      setError('فرمت فایل مجاز نیست. CSV، PDF یا تصویر انتخاب کنید.')
      return
    }
    if (next.size === 0) {
      setError('فایل خالی است. فایل CSV معتبر را دوباره انتخاب کنید.')
      setFile(null)
      return
    }
    setError('')
    setFile(next)
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!dragging) setDragging(true)
  }

  function onDragLeave(e: DragEvent) {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    e.stopPropagation()
    setDragging(false)
    const dropped = e.dataTransfer.files?.[0] ?? null
    pickFile(dropped)
  }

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
    if (file.size === 0) {
      setError('فایل خالی است. فایل CSV معتبر را دوباره انتخاب کنید.')
      return
    }
    setBusy(true)
    setError('')
    setCsvResult(null)
    setAiResult(null)
    try {
      const result = await filesApi.upload(orgId, file)
      await queryClient.invalidateQueries({ queryKey: ['orders', orgId] })
      if ('orders' in result && result.orders.length && 'order_number' in result.orders[0]) {
        setCsvResult(result as FileUploadCsvResponse)
      } else {
        const ai = result as FileUploadAiResponse
        setAiResult({
          message: ai.message,
          orders: ai.orders?.length
            ? ai.orders
            : [
                {
                  order_id: ai.order_id,
                  store_order_number: ai.store_order_number,
                  order_status: ai.order_status,
                  attachment_id: ai.attachment_id,
                  data: ai.data,
                },
              ],
        })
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
        message: result.message,
        orders: result.orders?.length
          ? result.orders
          : [
              {
                order_id: result.order_id,
                store_order_number: result.store_order_number,
                order_status: result.order_status,
                data: result.data,
              },
            ],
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
        title="ثبت سفارشات"
        subtitle="CSV، تصویر، PDF یا متن آزاد — یک یا چند سفارش در هر ورودی"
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
                فرمت‌های مجاز: CSV، PDF، JPG، PNG، TIFF، BMP (حداکثر ۱۰ مگابایت). اگر فایل چند
                سفارش داشته باشد، به‌صورت جداگانه ساخته می‌شوند. برای CSV از ستون‌های{' '}
                <code className="rounded bg-mist px-1 text-xs" dir="ltr">
                  order_number, buyer_*, city, product_name, quantity, unit_price
                </code>
                ؛ ستون اختیاری{' '}
                <code className="rounded bg-mist px-1 text-xs" dir="ltr">
                  created_at / order_date
                </code>{' '}
                برای تاریخ ثبت سفارش. در PDF/تصویر/متن اگر تاریخ ثبت در محتوا باشد تشخیص داده
                می‌شود.
              </p>
              {error ? <ErrorBanner message={error} /> : null}
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                onDragEnter={onDragOver}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 py-12 text-center transition ${
                  dragging
                    ? 'border-sage bg-sage/10 ring-4 ring-sage/15'
                    : 'border-sage/40 bg-mist/50 hover:bg-mist'
                }`}
              >
                <span className="text-sm font-semibold text-sage">
                  {dragging ? 'فایل را اینجا رها کنید' : 'فایل را بکشید و اینجا رها کنید'}
                </span>
                <span className="text-xs text-ink-soft">یا برای انتخاب از دستگاه کلیک کنید</span>
                <span className="mt-1 text-xs font-medium text-ink" dir="ltr">
                  {file
                    ? `${file.name} · ${(file.size / 1024).toFixed(1)} KB`
                    : 'هنوز فایلی انتخاب نشده'}
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".csv,.pdf,.jpg,.jpeg,.png,.tif,.tiff,.bmp"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <Button type="submit" disabled={busy || !file} className="w-full">
                {busy ? 'در حال پردازش…' : 'آپلود و ساخت پیش‌نویس'}
              </Button>
            </form>
          ) : (
            <form onSubmit={onExtract} className="space-y-4">
              <p className="text-sm leading-7 text-ink-soft">
                متن یک یا چند سفارش، فاکتور یا پیام مشتری را بچسبانید. اگر چند سفارش تشخیص داده
                شود، برای هرکدام پیش‌نویس جدا ساخته می‌شود.
              </p>
              {error ? <ErrorBanner message={error} /> : null}
              <div className="flex items-end justify-between gap-3">
                <span className="text-sm font-medium text-ink-soft">متن خام</span>
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0 px-3 py-2 text-xs"
                  disabled={pasteBusy || busy}
                  onClick={pasteFromClipboard}
                >
                  {pasteBusy ? 'در حال خواندن…' : 'چسباندن از کلیپ‌بورد'}
                </Button>
              </div>
              <Textarea
                rows={12}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={`سفارش ۱: علی رضایی ۰۹۱۲… یک لپ‌تاپ\nسفارش ۲: سارا احمدی ۰۹۱۳… دو ماوس`}
              />
              <Button type="submit" disabled={busy || !rawText.trim()} className="w-full">
                {busy ? 'در حال ثبت…' : 'ثبت سفارش'}
              </Button>
            </form>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-4 text-lg font-bold">نتیجه</h2>
          {!csvResult && !aiResult ? (
            <p className="text-sm leading-7 text-ink-soft">
              پس از پردازش، خلاصه سفارش‌های استخراج‌شده اینجا نمایش داده می‌شود.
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
                      شماره منبع {toFaDigits(o.order_number)} → سفارش #
                      {toFaDigits(o.store_order_number)}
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
            <div className="space-y-5">
              <div>
                <p className="text-sm font-semibold text-sage">{aiResult.message}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  تعداد سفارش ساخته‌شده: {toFaDigits(aiResult.orders.length)}
                </p>
              </div>
              {aiResult.orders.map((order) => (
                <div key={order.order_id} className="space-y-3 rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>سفارش #{toFaDigits(order.store_order_number)}</strong>
                    <Link to={`/orders/${order.order_id}`}>
                      <Button variant="secondary">مشاهده</Button>
                    </Link>
                  </div>
                  <ExtractPreview data={order.data} />
                </div>
              ))}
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
        <div>
          <dt className="text-xs text-ink-soft">شهر</dt>
          <dd>{String(data.city ?? '—')}</dd>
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
