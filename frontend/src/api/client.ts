const API_BASE = import.meta.env.VITE_API_BASE ?? '/api/v1'

const ACCESS_KEY = 'op_access'
const REFRESH_KEY = 'op_refresh'

export class ApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? extractErrorMessage(body) ?? `خطای ${status}`)
    this.status = status
    this.body = body
  }
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY)
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY, access)
  localStorage.setItem(REFRESH_KEY, refresh)
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

function joinMessages(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (Array.isArray(value)) {
    const parts = value.filter((item): item is string => typeof item === 'string')
    return parts.length ? parts.join('، ') : undefined
  }
  return undefined
}

function extractErrorMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const data = body as Record<string, unknown>

  if (typeof data.detail === 'string') return data.detail
  const nonField = joinMessages(data.non_field_errors)
  if (nonField) return nonField
  if (typeof data.error === 'string') return data.error
  if (typeof data.message === 'string') return data.message

  const parts: string[] = []
  for (const [key, value] of Object.entries(data)) {
    if (key === 'non_field_errors') continue
    const text = joinMessages(value)
    if (text) {
      parts.push(
        key === 'password' || key === 'current_password' || key === 'new_password' || key === 'confirm_password'
          ? text
          : `${key}: ${text}`,
      )
    }
  }
  return parts.length ? parts.join(' | ') : undefined
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken()
  if (!refresh) return null

  const res = await fetch(`${API_BASE}/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })

  if (!res.ok) {
    clearTokens()
    return null
  }

  const data = (await res.json()) as { access: string; refresh?: string }
  localStorage.setItem(ACCESS_KEY, data.access)
  if (data.refresh) localStorage.setItem(REFRESH_KEY, data.refresh)
  return data.access
}

async function ensureFreshAccess(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

type RequestOptions = {
  method?: string
  body?: unknown
  formData?: FormData
  auth?: boolean
  signal?: AbortSignal
}

export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, formData, auth = true, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {}

  if (!formData) headers['Content-Type'] = 'application/json'

  if (auth) {
    const token = getAccessToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const doFetch = (access?: string | null) => {
    const nextHeaders = { ...headers }
    if (auth && access) nextHeaders.Authorization = `Bearer ${access}`
    return fetch(`${API_BASE}${path}`, {
      method,
      headers: nextHeaders,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal,
    })
  }

  let res = await doFetch()

  if (res.status === 401 && auth) {
    const newAccess = await ensureFreshAccess()
    if (newAccess) res = await doFetch(newAccess)
  }

  if (res.status === 204) return undefined as T

  const text = await res.text()
  const data = text ? safeJson(text) : null

  if (!res.ok) throw new ApiError(res.status, data)

  return data as T
}

function safeJson(text: string) {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
