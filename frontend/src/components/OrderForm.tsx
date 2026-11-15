import { useState, type FormEvent } from 'react'
import type { Order, OrderFormValues } from '../types'
import {
  formatPriceInput,
  fromDatetimeLocalValue,
  parsePriceInput,
  toDatetimeLocalValue,
} from '../lib/format'
import { Button, Input, Textarea } from './ui'

type Props = {
  organizationId: number
  initial?: Partial<Order>
  submitLabel: string
  onSubmit: (values: OrderFormValues) => Promise<void>
}

type Line = { product_name: string; quantity: number; unit_price: string }

export function OrderForm({ organizationId, initial, submitLabel, onSubmit }: Props) {
  const [buyer, setBuyer] = useState({
    buyer_first_name: initial?.buyer_first_name ?? '',
    buyer_last_name: initial?.buyer_last_name ?? '',
    buyer_phone: initial?.buyer_phone ?? '',
    city: initial?.city ?? '',
    postal_code: initial?.postal_code ?? '',
    address: initial?.address ?? '',
  })
  const [items, setItems] = useState<Line[]>(
    initial?.items?.length
      ? initial.items.map((i) => ({
          product_name: i.product_name,
          quantity: i.quantity,
          unit_price: formatPriceInput(i.unit_price ?? ''),
        }))
      : [{ product_name: '', quantity: 1, unit_price: '' }],
  )
  const [createdAtLocal, setCreatedAtLocal] = useState(() =>
    toDatetimeLocalValue(initial?.created_at),
  )
  const [busy, setBusy] = useState(false)
  const [pasteBusy, setPasteBusy] = useState(false)
  const [error, setError] = useState('')
  const [pasteHint, setPasteHint] = useState('')

  function updateItem(index: number, patch: Partial<Line>) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  async function pasteFromClipboard() {
    setError('')
    setPasteHint('')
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

      const phoneMatch = text.match(/(?:\+98|0)?9\d{9}/)
      const postalMatch = text.match(/\b\d{10}\b/)
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)

      setBuyer((prev) => {
        const next = { ...prev }
        if (phoneMatch && !prev.buyer_phone.trim()) {
          let phone = phoneMatch[0]
          if (phone.startsWith('+98')) phone = `0${phone.slice(3)}`
          next.buyer_phone = phone
        }
        if (postalMatch && !prev.postal_code.trim()) {
          next.postal_code = postalMatch[0]
        }
        if (!prev.address.trim()) {
          next.address = text
        } else if (!text.includes(prev.address)) {
          next.address = `${prev.address.trim()}\n${text}`
        }
        if (!prev.buyer_first_name.trim() && lines[0] && !/\d/.test(lines[0]) && lines[0].length < 40) {
          const parts = lines[0].split(/\s+/)
          next.buyer_first_name = parts[0] || ''
          next.buyer_last_name = parts.slice(1).join(' ')
        }
        return next
      })
      setPasteHint('متن کلیپ‌بورد در فرم قرار گرفت.')
    } catch {
      setError('خواندن کلیپ‌بورد ممکن نشد. اجازهٔ دسترسی را بررسی کنید.')
    } finally {
      setPasteBusy(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const cleanItems = items
      .filter((i) => i.product_name.trim())
      .map((i) => {
        const price = parsePriceInput(i.unit_price)
        return {
          product_name: i.product_name.trim(),
          quantity: Number(i.quantity) || 1,
          unit_price: price === '' ? null : price,
        }
      })

    if (!cleanItems.length) {
      setError('حداقل یک قلم کالا لازم است.')
      return
    }

    if (!createdAtLocal.trim()) {
      setError('تاریخ ثبت سفارش لازم است.')
      return
    }

    setBusy(true)
    try {
      await onSubmit({
        organization: organizationId,
        ...buyer,
        created_at: fromDatetimeLocalValue(createdAtLocal),
        items: cleanItems,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره سفارش ناموفق بود.')
      setBusy(false)
      return
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}
      {pasteHint ? (
        <div className="rounded-xl border border-sage/25 bg-sage/10 px-4 py-3 text-sm text-sage">
          {pasteHint}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">اطلاعات خریدار</h3>
        <Button
          type="button"
          variant="secondary"
          className="px-3 py-2 text-xs"
          disabled={pasteBusy || busy}
          onClick={pasteFromClipboard}
        >
          {pasteBusy ? 'در حال خواندن…' : 'چسباندن از کلیپ‌بورد'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="نام خریدار"
          value={buyer.buyer_first_name}
          onChange={(e) => setBuyer((b) => ({ ...b, buyer_first_name: e.target.value }))}
        />
        <Input
          label="نام خانوادگی"
          value={buyer.buyer_last_name}
          onChange={(e) => setBuyer((b) => ({ ...b, buyer_last_name: e.target.value }))}
        />
        <Input
          label="تلفن"
          value={buyer.buyer_phone}
          onChange={(e) => setBuyer((b) => ({ ...b, buyer_phone: e.target.value }))}
          dir="ltr"
        />
        <Input
          label="شهر"
          value={buyer.city}
          onChange={(e) => setBuyer((b) => ({ ...b, city: e.target.value }))}
        />
        <Input
          label="کد پستی"
          value={buyer.postal_code}
          onChange={(e) => setBuyer((b) => ({ ...b, postal_code: e.target.value }))}
          dir="ltr"
        />
        <Input
          label="تاریخ ثبت سفارش"
          type="datetime-local"
          value={createdAtLocal}
          onChange={(e) => setCreatedAtLocal(e.target.value)}
          required
          dir="ltr"
        />
      </div>

      <Textarea
        label="آدرس"
        rows={3}
        value={buyer.address}
        onChange={(e) => setBuyer((b) => ({ ...b, address: e.target.value }))}
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">اقلام سفارش</h3>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              setItems((prev) => [...prev, { product_name: '', quantity: 1, unit_price: '' }])
            }
          >
            + قلم جدید
          </Button>
        </div>

        {items.map((item, index) => (
          <div
            key={index}
            className="grid gap-3 rounded-2xl border border-line bg-mist p-3 sm:grid-cols-[1.4fr_0.5fr_0.8fr_auto]"
          >
            <Input
              label="نام محصول"
              value={item.product_name}
              onChange={(e) => updateItem(index, { product_name: e.target.value })}
              required
            />
            <Input
              label="تعداد"
              type="number"
              min={1}
              value={item.quantity}
              onChange={(e) => updateItem(index, { quantity: Number(e.target.value) })}
              required
            />
            <Input
              label="قیمت واحد (ریال)"
              value={item.unit_price}
              onChange={(e) =>
                updateItem(index, { unit_price: formatPriceInput(e.target.value) })
              }
              inputMode="decimal"
              dir="ltr"
            />
            <div className="flex items-end">
              <Button
                type="button"
                variant="ghost"
                disabled={items.length === 1}
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
              >
                حذف
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Button type="submit" disabled={busy}>
        {busy ? 'در حال ذخیره…' : submitLabel}
      </Button>
    </form>
  )
}
