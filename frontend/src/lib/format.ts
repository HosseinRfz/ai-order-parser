import type { MembershipRole, OrderStatus, ProcessingStatus } from '../types'

const faDigits = '۰۱۲۳۴۵۶۷۸۹'

export function toFaDigits(value: string | number | null | undefined) {
  if (value === null || value === undefined) return '—'
  return String(value).replace(/\d/g, (d) => faDigits[Number(d)])
}

export function formatMoney(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return '—'
  const num = Number(value)
  if (Number.isNaN(num)) return String(value)
  const formatted = new Intl.NumberFormat('fa-IR').format(num)
  return `${formatted} ریال`
}

const faToEn: Record<string, string> = Object.fromEntries(
  [...faDigits].map((d, i) => [d, String(i)]),
)

/** Keep digits (and one decimal point); strip grouping separators. */
export function parsePriceInput(value: string): string {
  const normalized = value.replace(/[۰-۹]/g, (d) => faToEn[d] ?? d)
  let raw = ''
  let seenDot = false
  for (const ch of normalized) {
    if (ch >= '0' && ch <= '9') raw += ch
    else if (ch === '.' && !seenDot) {
      raw += '.'
      seenDot = true
    }
  }
  return raw
}

/** Group integer digits by thousands for price inputs. */
export function formatPriceInput(value: string): string {
  const raw = parsePriceInput(value)
  if (!raw) return ''
  const [intPart, decPart] = raw.split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decPart !== undefined ? `${grouped}.${decPart}` : grouped
}

export function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  } catch {
    return value
  }
}

/** `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">` in local timezone. */
export function toDatetimeLocalValue(iso?: string | null) {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(+d)) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Convert datetime-local value to ISO string for the API. */
export function fromDatetimeLocalValue(value: string) {
  const d = new Date(value)
  if (Number.isNaN(+d)) return new Date().toISOString()
  return d.toISOString()
}

export const orderStatusLabel: Record<OrderStatus, string> = {
  DRAFT: 'پیش‌نویس',
  PENDING: 'در انتظار',
  CONFIRMED: 'تأیید شده',
  PROCESSING: 'در حال پردازش',
  SHIPPED: 'ارسال شده',
  DELIVERED: 'تحویل شده',
  CANCELLED: 'لغو شده',
}

export const processingStatusLabel: Record<ProcessingStatus, string> = {
  PENDING: 'در انتظار',
  PROCESSING: 'در حال پردازش',
  COMPLETED: 'تکمیل شده',
  FAILED: 'ناموفق',
}

export const roleLabel: Record<MembershipRole, string> = {
  OWNER: 'مالک',
  ADMIN: 'مدیر',
  STAFF: 'کارمند',
}

export const sourceLabel: Record<string, string> = {
  MANUAL: 'دستی',
  CSV: 'فایل CSV',
  AI: 'هوش مصنوعی',
}

export function canManageCatalog(role?: MembershipRole | null) {
  return role === 'OWNER' || role === 'ADMIN'
}

export function canConfirmOrder(role?: MembershipRole | null) {
  return role === 'OWNER' || role === 'ADMIN'
}

export function canManageTeam(role?: MembershipRole | null) {
  return role === 'OWNER' || role === 'ADMIN'
}

export function formatUserName(user?: {
  username?: string
  first_name?: string
  last_name?: string
} | null) {
  if (!user) return '—'
  const full = [user.first_name, user.last_name].filter(Boolean).join(' ').trim()
  return full || user.username || '—'
}
