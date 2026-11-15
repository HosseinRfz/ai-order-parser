import type { Order } from '../types'
import {
  formatDate,
  formatMoney,
  formatUserName,
  orderStatusLabel,
  sourceLabel,
  toFaDigits,
} from './format'

function buyerName(order: Order) {
  return (
    [order.buyer_first_name, order.buyer_last_name].filter(Boolean).join(' ') || '—'
  )
}

function itemCount(order: Order) {
  return (order.items ?? []).reduce((sum, item) => sum + (item.quantity || 0), 0)
}

function escapeCsv(value: string | number | null | undefined) {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function stamp() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function exportOrdersCsv(orders: Order[], storeName?: string) {
  const headers = [
    'شماره سفارش',
    'تاریخ',
    'خریدار',
    'تلفن',
    'شهر',
    'منبع',
    'ثبت‌کننده',
    'تعداد اقلام',
    'مبلغ',
    'وضعیت',
    'آدرس',
  ]

  const rows = orders.map((order) => [
    order.store_order_number,
    formatDate(order.created_at),
    buyerName(order),
    order.buyer_phone || '',
    order.city || '',
    sourceLabel[order.source] ?? order.source,
    formatUserName(order.created_by),
    itemCount(order),
    order.total_price ?? '',
    orderStatusLabel[order.status],
    order.address || '',
  ])

  const csv = ['\uFEFF' + headers.map(escapeCsv).join(',')]
    .concat(rows.map((row) => row.map(escapeCsv).join(',')))
    .join('\n')

  const name = storeName ? storeName.replace(/\s+/g, '-') : 'orders'
  downloadBlob(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    `orders-${name}-${stamp()}.csv`,
  )
}

export function exportOrdersPdf(orders: Order[], storeName?: string) {
  const title = storeName
    ? `خروجی سفارش‌ها — ${storeName}`
    : 'خروجی سفارش‌ها'
  const rowsHtml = orders
    .map(
      (order) => `
      <tr>
        <td>${escapeHtml(toFaDigits(order.store_order_number))}</td>
        <td>${escapeHtml(formatDate(order.created_at))}</td>
        <td>${escapeHtml(buyerName(order))}</td>
        <td dir="ltr">${escapeHtml(order.buyer_phone || '—')}</td>
        <td>${escapeHtml(order.city || '—')}</td>
        <td>${escapeHtml(sourceLabel[order.source] ?? order.source)}</td>
        <td>${escapeHtml(formatUserName(order.created_by))}</td>
        <td>${escapeHtml(toFaDigits(itemCount(order)))}</td>
        <td>${escapeHtml(formatMoney(order.total_price))}</td>
        <td>${escapeHtml(orderStatusLabel[order.status])}</td>
      </tr>`,
    )
    .join('')

  const html = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body {
      font-family: Tahoma, "Segoe UI", Vazirmatn, sans-serif;
      color: #182027;
      margin: 0;
      padding: 16px;
    }
    h1 { font-size: 18px; margin: 0 0 6px; }
    .meta { font-size: 12px; color: #5b6b75; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td {
      border: 1px solid #c5d0d6;
      padding: 6px 8px;
      text-align: right;
      vertical-align: top;
    }
    th { background: #e8f0ec; font-weight: 700; }
    tr:nth-child(even) td { background: #f7faf8; }
    @media print {
      .no-print { display: none !important; }
    }
    .actions { margin-bottom: 12px; }
    button {
      font: inherit;
      padding: 8px 14px;
      border-radius: 8px;
      border: 1px solid #1f6f66;
      background: #1f6f66;
      color: #fff;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="actions no-print">
    <button type="button" onclick="window.print()">چاپ / ذخیره PDF</button>
  </div>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">تعداد: ${escapeHtml(toFaDigits(orders.length))} سفارش · تاریخ خروجی: ${escapeHtml(formatDate(new Date().toISOString()))}</div>
  <table>
    <thead>
      <tr>
        <th>سفارش</th>
        <th>تاریخ</th>
        <th>خریدار</th>
        <th>تلفن</th>
        <th>شهر</th>
        <th>منبع</th>
        <th>ثبت‌کننده</th>
        <th>اقلام</th>
        <th>مبلغ</th>
        <th>وضعیت</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="10">سفارشی برای خروجی نیست.</td></tr>'}
    </tbody>
  </table>
  <script>
    window.addEventListener('load', function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`

  const win = window.open('', '_blank')
  if (!win) {
    throw new Error('پنجره خروجی مسدود شد. اجازه پاپ‌آپ را فعال کنید.')
  }
  win.document.open()
  win.document.write(html)
  win.document.close()
}
