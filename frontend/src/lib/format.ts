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
