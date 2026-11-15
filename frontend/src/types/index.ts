export type User = {
  id: number
  username: string
  email: string
  first_name: string
  last_name: string
}

export type Organization = {
  id: number
  name: string
  email: string
  phone: string
  website: string
  created_by: number | null
  created_at: string
  updated_at: string
}

export type MembershipRole = 'OWNER' | 'ADMIN' | 'STAFF'

export type Membership = {
  id: number
  user: number
  username: string
  email: string
  first_name: string
  last_name: string
  organization: number
  organization_name: string
  role: MembershipRole
  created_at: string
}

export type OrderStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'

export type ProcessingStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

export type OrderItem = {
  id?: number
  product_name: string
  quantity: number
  unit_price: string | null
  total_price?: string | null
}

export type OrderCreatedBy = {
  id: number
  username: string
  first_name: string
  last_name: string
}

export type Order = {
  id: number
  organization: number
  store_order_number: number
  source_order_number: string
  buyer_first_name: string
  buyer_last_name: string
  buyer_phone: string
  city: string
  postal_code: string
  address: string
  total_price: string | null
  status: OrderStatus
  processing_status: ProcessingStatus
  raw_input: string
  source: string
  created_by: OrderCreatedBy | null
  items: OrderItem[]
  created_at: string
  updated_at: string
}

export type Product = {
  id: number
  organization: number
  name: string
  description: string
  sku: string
  price: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ExtractedItem = {
  product_name?: string
  quantity?: number
  unit_price?: string | number | null
}

export type ExtractedOrderData = {
  buyer_first_name?: string
  buyer_last_name?: string
  buyer_phone?: string
  city?: string
  postal_code?: string
  address?: string
  items?: ExtractedItem[]
  [key: string]: unknown
}

export type ExtractedCreatedOrder = {
  order_id: number
  store_order_number: number
  order_status: OrderStatus
  attachment_id?: number
  data: ExtractedOrderData
}

export type AiExtractResponse = {
  message: string
  created_orders_count: number
  orders: ExtractedCreatedOrder[]
  order_id: number
  store_order_number: number
  order_status: OrderStatus
  data: ExtractedOrderData
}

export type FileUploadCsvResponse = {
  message: string
  created_orders_count: number
  orders: Array<{
    order_id: number
    store_order_number: number
    order_number: string
    status: OrderStatus
    attachment_id: number
  }>
}

export type FileUploadAiResponse = {
  message: string
  created_orders_count: number
  orders: ExtractedCreatedOrder[]
  order_id: number
  store_order_number: number
  order_status: OrderStatus
  attachment_id: number
  data: ExtractedOrderData
}

export type TokenPair = {
  access: string
  refresh: string
}

export type OrderFormValues = {
  organization: number
  buyer_first_name: string
  buyer_last_name: string
  buyer_phone: string
  city: string
  postal_code: string
  address: string
  created_at: string
  items: Array<{
    product_name: string
    quantity: number
    unit_price: string | null
  }>
}
