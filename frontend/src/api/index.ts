import { apiRequest } from './client'
import type {
  AiExtractResponse,
  FileUploadAiResponse,
  FileUploadCsvResponse,
  Membership,
  MembershipRole,
  Order,
  OrderFormValues,
  Organization,
  Product,
  TokenPair,
  User,
} from '../types'

export const authApi = {
  register: (payload: {
    username: string
    email: string
    password: string
    first_name?: string
    last_name?: string
  }) => apiRequest<User>('/auth/register/', { method: 'POST', body: payload, auth: false }),

  login: (payload: { username: string; password: string }) =>
    apiRequest<TokenPair>('/auth/login/', { method: 'POST', body: payload, auth: false }),

  me: () => apiRequest<User>('/auth/me/'),

  updateMe: (payload: {
    email?: string
    first_name?: string
    last_name?: string
    new_password?: string
  }) => apiRequest<User>('/auth/me/', { method: 'PATCH', body: payload }),

  deleteMe: (payload: { password: string; refresh?: string }) =>
    apiRequest<void>('/auth/me/', { method: 'DELETE', body: payload }),

  logout: (refresh: string) =>
    apiRequest<{ detail: string }>('/auth/logout/', { method: 'POST', body: { refresh } }),

  requestPasswordReset: (email: string) =>
    apiRequest<{ detail: string }>('/auth/password-reset/', {
      method: 'POST',
      body: { email },
      auth: false,
    }),

  confirmPasswordReset: (payload: {
    uid: string
    token: string
    new_password: string
    confirm_password: string
  }) =>
    apiRequest<{ detail: string }>('/auth/password-reset/confirm/', {
      method: 'POST',
      body: payload,
      auth: false,
    }),
}

export const orgApi = {
  list: () => apiRequest<Organization[]>('/organizations/'),
  create: (payload: Partial<Organization> & { name: string }) =>
    apiRequest<Organization>('/organizations/', { method: 'POST', body: payload }),
  get: (id: number) => apiRequest<Organization>(`/organizations/${id}/`),
  update: (id: number, payload: Partial<Organization>) =>
    apiRequest<Organization>(`/organizations/${id}/`, { method: 'PATCH', body: payload }),
  remove: (id: number) =>
    apiRequest<void>(`/organizations/${id}/`, { method: 'DELETE' }),

  myMemberships: () => apiRequest<Membership[]>('/organizations/memberships/'),
  memberships: (organizationId: number) =>
    apiRequest<Membership[]>(`/organizations/memberships/?organization=${organizationId}`),
  addMember: (payload: {
    username: string
    organization: number
    role: MembershipRole
  }) =>
    apiRequest<Membership>('/organizations/memberships/add/', {
      method: 'POST',
      body: payload,
    }),
  removeMember: (id: number) =>
    apiRequest<void>(`/organizations/memberships/${id}/remove/`, { method: 'DELETE' }),
  updateRole: (id: number, role: MembershipRole) =>
    apiRequest<Membership>(`/organizations/memberships/${id}/update-role/`, {
      method: 'PATCH',
      body: { role },
    }),
}

export const orderApi = {
  list: (organizationId: number) =>
    apiRequest<Order[]>(`/orders/?organization=${organizationId}`),
  get: (id: number) => apiRequest<Order>(`/orders/${id}/`),
  create: (payload: OrderFormValues) =>
    apiRequest<Order>('/orders/', { method: 'POST', body: payload }),
  update: (id: number, payload: Partial<OrderFormValues>) =>
    apiRequest<Order>(`/orders/${id}/`, { method: 'PATCH', body: payload }),
  confirm: (id: number) =>
    apiRequest<{ message: string; order_id: number; status: string }>(
      `/orders/${id}/confirm/`,
      { method: 'POST', body: {} },
    ),
  remove: (id: number) =>
    apiRequest<void>(`/orders/${id}/`, { method: 'DELETE' }),
}

export const productApi = {
  list: (organizationId: number) =>
    apiRequest<Product[]>(`/products/?organization=${organizationId}`),
  get: (id: number) => apiRequest<Product>(`/products/${id}/`),
  create: (payload: Omit<Product, 'id' | 'created_at' | 'updated_at'>) =>
    apiRequest<Product>('/products/', { method: 'POST', body: payload }),
  update: (id: number, payload: Partial<Product>) =>
    apiRequest<Product>(`/products/${id}/`, { method: 'PATCH', body: payload }),
  remove: (id: number) => apiRequest<void>(`/products/${id}/`, { method: 'DELETE' }),
}

export const aiApi = {
  extract: (payload: { organization: number; raw_text: string }) =>
    apiRequest<AiExtractResponse>('/ai/extract/', { method: 'POST', body: payload }),
}

export const filesApi = {
  upload: (organization: number, file: File) => {
    const formData = new FormData()
    formData.append('organization', String(organization))
    formData.append('file', file, file.name)
    return apiRequest<FileUploadCsvResponse | FileUploadAiResponse>('/files/upload/', {
      method: 'POST',
      formData,
    })
  },
}
